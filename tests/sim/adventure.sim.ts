import { mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import { areaTable, formatAreaTable } from '#lib/sim/adventure/table.ts';
import { formatProgression, runProgression } from '#lib/sim/adventure/progression.ts';
import {
	formatSensitivity,
	formatThresholdTable,
	sensitivityTable,
	thresholdTable
} from '#lib/sim/adventure/thresholds.ts';
import scenarioYaml from './adventure-scenarios.yaml';

// `npm run sim`: the adventure economy per profile and area, the per-area
// threshold sweep (per Concentration multiplier), stat sensitivity, then a greedy
// progression from the adventure unlock. Reports only (0014 §5): the scaling
// pass (0006 §11) reads these numbers; nothing here asserts on pacing.
// Tune by editing src/lib/config/adventure.yaml and tests/sim/adventure-scenarios.yaml.
describe('balance sim: adventure', () => {
	it('prints the area table and the progression, and writes the report', () => {
		const start = performance.now();
		const adventure = loadAdventure();
		const scenario = loadScenario(scenarioYaml);

		const table = areaTable(scenario, adventure);
		// Sweep only progression. The area and threshold tables use the original seed.
		const count = z.coerce
			.number()
			.int()
			.positive()
			.parse(process.env.ADVENTURE_SEEDS ?? 1);
		const seeds = Array.from({ length: count }, (_, i) => scenario.seed + i);
		const paths = scenario.progression.spending?.paths ?? (['none'] as const);
		const progression = seeds.flatMap((seed) =>
			scenario.progression.startProfiles.flatMap((id) =>
				paths.map((path) => runProgression({ ...scenario, seed }, adventure, id, path))
			)
		);
		const thresholds = scenario.thresholds.concentration.map((m) =>
			thresholdTable(scenario, adventure, m)
		);
		const sensitivity = sensitivityTable(scenario, adventure);
		const wallMs = Math.round(performance.now() - start);

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/adventure.json',
			JSON.stringify(
				{
					version: 2,
					seed: scenario.seed,
					spendingPolicy: scenario.progression.spending,
					table,
					thresholds,
					sensitivity,
					progression,
					wallMs
				},
				null,
				2
			) + '\n'
		);

		console.log(`\n${formatAreaTable(table)}\n`);
		for (const t of thresholds) console.log(`${formatThresholdTable(t)}\n`);
		console.log(`${formatSensitivity(sensitivity)}\n`);
		for (const p of progression) console.log(`${formatProgression(p)}\n`);
		console.log(`wall time: ${(wallMs / 1000).toFixed(1)} s -> sim-report/adventure.json\n`);
	});
});
