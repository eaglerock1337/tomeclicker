import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { formatTable, runPhase } from '#lib/sim/index.ts';

// `npm run sim`: every persona through act-1. Reports only; targets are
// deferred (design 0014 §5), so nothing here asserts on pacing.
describe('balance sim: act-1', () => {
	it('runs all personas and writes the report', () => {
		const start = performance.now();
		const report = runPhase('act-1');
		report.wallMs = Math.round(performance.now() - start);

		mkdirSync('sim-report', { recursive: true });
		writeFileSync('sim-report/act-1.json', JSON.stringify(report, null, 2) + '\n');

		console.log(`\n${formatTable(report)}\n`);
		console.log(`wall time: ${(report.wallMs / 1000).toFixed(1)} s -> sim-report/act-1.json\n`);
	});
});
