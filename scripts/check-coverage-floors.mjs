// Coverage ratchet guard (ROADMAP: health pass). Fails when this branch lowers
// any coverage floor in vitest.config.ts relative to the base ref, unless the
// operator authorized the drop by labelling the PR `coverage-drop`
// (ALLOW_DROP=true). Raising floors is always fine; vitest autoUpdate does that.
//
// Usage: node scripts/check-coverage-floors.mjs <base-ref>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CONFIG = 'vitest.config.ts';
const METRICS = ['lines', 'functions', 'branches', 'statements'];

function floors(source) {
	const out = {};
	for (const m of METRICS) {
		const match = source.match(new RegExp(`\\b${m}:\\s*([\\d.]+)`));
		if (match) out[m] = Number(match[1]);
	}
	return out;
}

const baseRef = process.argv[2];
if (!baseRef) {
	console.error('usage: check-coverage-floors.mjs <base-ref>');
	process.exit(2);
}

const base = floors(execFileSync('git', ['show', `${baseRef}:${CONFIG}`], { encoding: 'utf8' }));
const head = floors(readFileSync(CONFIG, 'utf8'));

const lowered = METRICS.filter((m) => m in base && !(head[m] >= base[m]));
if (lowered.length === 0) {
	console.log('Coverage floors kept or raised:', JSON.stringify(head));
	process.exit(0);
}

const detail = lowered.map((m) => `${m} ${base[m]} -> ${head[m] ?? 'removed'}`).join(', ');
if (process.env.ALLOW_DROP === 'true') {
	console.log(
		`::notice::Coverage floors lowered (${detail}), authorized by the coverage-drop label.`
	);
	process.exit(0);
}
console.error(
	`::error::Coverage floors lowered (${detail}). A drop needs operator sign-off: the coverage-drop label on the PR.`
);
process.exit(1);
