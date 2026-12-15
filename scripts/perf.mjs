#!/usr/bin/env node
// Performance harness for the runes migration (design 0011 §5).
//
// Builds the app, serves it with `vite preview`, loads a fixture save, and
// sits on Practice, Upgrades, Stats and (when unlocked) Adventure while recording CDP metrics, long
// tasks and frame times. It runs unthrottled and at 4x CPU throttling.
//
//   npm run perf -- --save tests/fixtures/saves/l3-studying.json
//   npm run perf -- --save <file> --update-baseline   # record perf/baselines/<save>.json
//
// Options: --save <file>  --duration <s> (default 20)  --no-build
//          --update-baseline  --port <n> (default 4173)
// Env: CHROMIUM_PATH to use a specific Chromium binary instead of Playwright's.
//
// Not a CI gate: shared runners are too noisy (0011 §5).

import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { cpus, hostname } from 'node:os';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i === -1 ? fallback : args[i + 1];
};
const flag = (name) => args.includes(`--${name}`);

const savePath = opt('save', null);
const durationMs = Number(opt('duration', '20')) * 1000;
const port = Number(opt('port', '4173'));
// One baseline per fixture save: perf/baselines/<save name>.json.
const saveName = savePath ? basename(savePath, '.json') : 'fresh';
const baselinePath = resolve(`perf/baselines/${saveName}.json`);
const latestPath = resolve('perf/latest.json');

// Soft budget: flag any metric more than 10% worse than baseline (0011 §5).
const BUDGET = 0.1;
// Totals of a few ms swing by more than 10% run to run. Below this absolute
// change a duration or count isn't flagged. Frame times have no floor.
const NOISE_FLOOR = 5;
const THROTTLES = [1, 4];
// Nav buttons are icon-only, so find them by their lucide icon. Stats'
// BarChart3 is an alias, so match either class name.
const PAGES = {
	practice: '.menu button:has(svg.lucide-mouse-pointer)',
	upgrades: '.menu button:has(svg.lucide-trending-up)',
	stats: '.menu button:has(svg.lucide-chart-column, svg.lucide-bar-chart-3)',
	// Needs level >= ADVENTURE_GOAL_LEVEL; skipped in saves that haven't got there
	adventure: '.menu button:has(svg.lucide-compass)'
};

// The live localStorage key is per save-format major (save-schema.ts liveKey):
// 1.x saves go in the original key and the build migrates them, 2.x in its own.
function liveKeyFor(saveJson) {
	const major = Number(String(JSON.parse(saveJson).saveVersion ?? '1').split('.')[0]);
	return major <= 1 ? 'tomeclicker_save' : `tomeclicker_save_v${major}`;
}

function percentile(sorted, p) {
	if (sorted.length === 0) return 0;
	return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function waitForServer(url, timeoutMs = 30_000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			// not up yet
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`preview server did not start at ${url}`);
}

async function measurePage(page, cdp, name) {
	const button = page.locator(PAGES[name]);
	if ((await button.count()) === 0) {
		console.warn(`  ${name}: not unlocked in this save, skipped`);
		return null;
	}
	await button.first().click();

	// Collectors live in the page: long tasks and rAF frame times.
	await page.evaluate(() => {
		const w = window;
		w.__perf = { longTasks: [], frames: [] };
		w.__perfObserver = new PerformanceObserver((list) => {
			for (const e of list.getEntries()) w.__perf.longTasks.push(e.duration);
		});
		w.__perfObserver.observe({ type: 'longtask' });
		let last = performance.now();
		const tick = (t) => {
			w.__perf.frames.push(t - last);
			last = t;
			w.__perfRaf = requestAnimationFrame(tick);
		};
		w.__perfRaf = requestAnimationFrame(tick);
	});

	const metric = async () =>
		Object.fromEntries(
			(await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])
		);
	const before = await metric();
	await page.waitForTimeout(durationMs);
	const after = await metric();

	const collected = await page.evaluate(() => {
		const w = window;
		cancelAnimationFrame(w.__perfRaf);
		w.__perfObserver.disconnect();
		return w.__perf;
	});
	const frames = collected.frames.slice(1).sort((a, b) => a - b); // first is partial
	const ms = (k) => Math.round((after[k] - before[k]) * 1000);

	return {
		scriptMs: ms('ScriptDuration'),
		layoutMs: ms('LayoutDuration'),
		recalcStyleMs: ms('RecalcStyleDuration'),
		longTaskCount: collected.longTasks.length,
		longTaskTotalMs: Math.round(collected.longTasks.reduce((a, b) => a + b, 0)),
		frameP50Ms: +percentile(frames, 50).toFixed(1),
		frameP95Ms: +percentile(frames, 95).toFixed(1),
		frameP99Ms: +percentile(frames, 99).toFixed(1)
	};
}

async function run() {
	if (!flag('no-build')) execSync('npm run build', { stdio: 'inherit' });

	const url = `http://localhost:${port}/`;
	const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
		stdio: 'ignore'
	});
	const results = {
		recordedAt: new Date().toISOString(),
		save: savePath ? basename(savePath) : null,
		durationS: durationMs / 1000,
		// Timings only compare on the same machine.
		host: `${hostname()} (${cpus().length}x ${cpus()[0]?.model ?? 'unknown cpu'})`,
		runs: {}
	};
	let browser;
	try {
		await waitForServer(url);
		browser = await chromium.launch(
			process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
		);
		const save = savePath ? readFileSync(resolve(savePath), 'utf8') : null;
		if (!save) console.warn('No --save given: a fresh save is too light to show much (0011 §5).');

		for (const rate of THROTTLES) {
			const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
			// Load the fixture before the app boots. Only on the first navigation,
			// so the game's own autosave isn't overwritten afterwards.
			if (save) {
				await context.addInitScript(
					({ key, s }) => {
						if (!sessionStorage.getItem('__perfSeeded')) {
							localStorage.setItem(key, s);
							sessionStorage.setItem('__perfSeeded', '1');
						}
					},
					{ key: liveKeyFor(save), s: save }
				);
			}
			const page = await context.newPage();
			const cdp = await context.newCDPSession(page);
			await cdp.send('Performance.enable');
			await cdp.send('Emulation.setCPUThrottlingRate', { rate });
			await page.goto(url);
			await page.waitForSelector('.menu, main', { timeout: 15_000 });
			await page.waitForTimeout(1000); // let the save load and the first ticks settle

			const key = `cpu${rate}x`;
			results.runs[key] = {};
			console.log(`\n${key}`);
			for (const name of Object.keys(PAGES)) {
				const r = await measurePage(page, cdp, name);
				if (r) results.runs[key][name] = r;
				if (r) console.log(`  ${name}: measured`);
			}
			await context.close();
		}
	} finally {
		await browser?.close();
		server.kill();
	}
	return results;
}

function compare(results) {
	if (!existsSync(baselinePath)) {
		console.log(`\nNo baseline for ${saveName} yet. Record one with --update-baseline.`);
		return;
	}
	const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
	if (baseline.host !== results.host) {
		console.warn(
			`\nBaseline was recorded on ${baseline.host}; this is ${results.host}. Deltas mean little.`
		);
	}
	if (baseline.save !== results.save) {
		console.warn(`\nBaseline used save ${baseline.save}, this run used ${results.save}.`);
	}
	let flagged = 0;
	console.log('\nmetric                         baseline      now    delta');
	for (const [run, pages] of Object.entries(results.runs)) {
		for (const [pageName, metrics] of Object.entries(pages)) {
			const base = baseline.runs?.[run]?.[pageName];
			if (!base) continue;
			for (const [k, v] of Object.entries(metrics)) {
				const b = base[k];
				const delta = b === 0 ? (v === 0 ? 0 : Infinity) : (v - b) / b;
				const over = delta > BUDGET && (k.startsWith('frame') || v - b > NOISE_FLOOR);
				if (over) flagged++;
				const label = `${run}/${pageName}/${k}`.padEnd(30);
				const pct = Number.isFinite(delta) ? `${(delta * 100).toFixed(1)}%` : 'new';
				console.log(
					`${label} ${String(b).padStart(8)} ${String(v).padStart(8)} ${pct.padStart(8)}${over ? '  <-- over budget' : ''}`
				);
			}
		}
	}
	console.log(
		flagged
			? `\n${flagged} metric(s) over the ${BUDGET * 100}% soft budget (ignoring changes under ${NOISE_FLOOR}). Investigate before the next commit.`
			: '\nAll metrics within budget.'
	);
}

const results = await run();
mkdirSync('perf', { recursive: true });
writeFileSync(latestPath, JSON.stringify(results, null, '\t') + '\n');
console.log(`\nWrote ${latestPath}`);
if (flag('update-baseline')) {
	mkdirSync(dirname(baselinePath), { recursive: true });
	writeFileSync(baselinePath, JSON.stringify(results, null, '\t') + '\n');
	console.log(`Wrote ${baselinePath}`);
} else {
	compare(results);
}
