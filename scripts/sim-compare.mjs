// Balance sim PR report (design 0014 rollout step 5). Turns the sim's JSON
// report for a PR, and optionally for its base, into a markdown comment:
// pacing milestones per persona with the change against the base.
// Report only: targets are deferred (0014 §5), so nothing here fails a build.
//
// Usage: node scripts/sim-compare.mjs <head.json> [base.json]
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * The parts of the sim's JSON report (src/lib/sim/report.ts) this script reads.
 * @typedef {{ seconds: number | null }} Hit
 * @typedef {{ fraction: number, upTo: string }} Availability
 * @typedef {{ personaId: string, personaName: string, endReason: string, milestones: Record<string, Hit>, upgradeAvailable?: Availability }} Result
 * @typedef {{ phase: string, settings: { stepSeconds: number, idleTickMs: number }, labels?: Record<string, string>, wallMs?: number, results: Result[] }} Report
 */

/** Hidden marker that lets the workflow find and update its own comment. */
export const MARKER = '<!-- tomeclicker-sim-report -->';

/** A change of at least this fraction is bolded so it stands out (not a target). */
const HIGHLIGHT = 0.1;

/** @param {number | null | undefined} s */
const minutes = (s) => (s === null || s === undefined ? '-' : (s / 60).toFixed(1));

/**
 * Fallback column label for reports without `labels`:
 * `level:2` → `L2`, `adventure:unlocked` → `Adventure`, `upgrade:x` → `x`.
 * @param {string} id
 */
export function label(id) {
	const [kind, name] = id.split(':');
	if (kind === 'level') return `L${name}`;
	if (kind === 'adventure') return 'Adventure';
	return name ?? id;
}

/**
 * One cell: head minutes, and the change against base when there is one.
 * @param {number | null} head
 * @param {number | null | undefined} base undefined when there is no base run
 */
export function cell(head, base) {
	if (base === undefined) return minutes(head);
	if (head === base) return minutes(head);
	if (head === null || base === null) return `${minutes(head)} (was ${minutes(base)})`;
	const delta = (head - base) / 60;
	const text = `${minutes(head)} (${delta > 0 ? '+' : ''}${delta.toFixed(1)})`;
	return base > 0 && Math.abs(head - base) / base >= HIGHLIGHT ? `**${text}**` : text;
}

/**
 * The upgrade-ready share (0015 decision 6) as a whole percent, with the change
 * against base in percentage points when it moved. Reports from before the
 * metric existed have none, shown as "-".
 * @param {Availability | undefined} head
 * @param {Availability | undefined | null} base null when there is no base run
 */
export function readyCell(head, base) {
	if (!head) return '-';
	const pct = Math.round(head.fraction * 100);
	if (!base) return `${pct}%`;
	const delta = pct - Math.round(base.fraction * 100);
	return delta === 0 ? `${pct}%` : `${pct}% (${delta > 0 ? '+' : ''}${delta} pp)`;
}

/**
 * Markdown for the PR comment. `pacingIds` defaults to the milestones the
 * report has for its first persona; the sim reports milestones in phase order.
 * @param {Report} head
 * @param {Report | null} base
 * @param {string[]} [pacingIds]
 */
export function compare(head, base, pacingIds) {
	const ids = pacingIds ?? Object.keys(head.results[0]?.milestones ?? {});
	const baseBy = new Map((base?.results ?? []).map((r) => [r.personaId, r]));
	const lines = [
		MARKER,
		`### Balance sim: ${head.phase}`,
		'',
		base
			? 'Minutes of game time on this PR, with the change against the base branch in brackets. Bold: a change of 10% or more.'
			: 'Minutes of game time on this PR. The base branch has no sim report to compare with.',
		'',
		`| Persona | ${ids.map((id) => head.labels?.[id] ?? label(id)).join(' | ')} | Upgrade ready | Ended |`,
		`| --- | ${ids.map(() => '---:').join(' | ')} | ---: | --- |`
	];
	let changed = 0;
	for (const r of head.results) {
		const b = baseBy.get(r.personaId);
		const cells = ids.map((id) => {
			const h = r.milestones[id]?.seconds ?? null;
			const was = b ? (b.milestones[id]?.seconds ?? null) : undefined;
			if (was !== undefined && was !== h) changed++;
			return cell(h, was);
		});
		const ended = r.endReason === 'done' ? 'done' : '**time limit**';
		const ready = readyCell(r.upgradeAvailable, b?.upgradeAvailable);
		lines.push(`| ${r.personaName} | ${cells.join(' | ')} | ${ready} | ${ended} |`);
	}
	lines.push(
		'',
		'Upgrade ready: the share of game time, up to the adventure unlock, with at least one upgrade affordable (the navbar cue).'
	);
	lines.push('');
	if (base) {
		lines.push(
			changed === 0
				? 'No milestone moved.'
				: `${changed} milestone time${changed === 1 ? '' : 's'} changed.`
		);
		const added = head.results.filter((r) => !baseBy.has(r.personaId)).map((r) => r.personaName);
		if (added.length) lines.push(`New personas (no base to compare): ${added.join(', ')}.`);
	}
	const wall = head.wallMs !== undefined ? `, wall time ${(head.wallMs / 1000).toFixed(1)} s` : '';
	lines.push(
		'',
		`<sub>Step ${head.settings.stepSeconds} s, idle tick ${head.settings.idleTickMs} ms${wall}. Seeded, so the same code gives the same numbers. Full JSON in the run's artifacts.</sub>`
	);
	return lines.join('\n') + '\n';
}

/** @param {string | undefined} path @returns {Report | null} */
function read(path) {
	return path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	const [headPath, basePath] = process.argv.slice(2);
	const head = read(headPath);
	if (!head) {
		console.error('usage: sim-compare.mjs <head.json> [base.json]');
		process.exit(2);
	}
	process.stdout.write(compare(head, read(basePath)));
}
