import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import {
	formatGearSummary,
	gearWorld,
	runGearProgression,
	summarizeAreas,
	summarizeMilestones
} from '#lib/sim/adventure/gear-progression.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import configYaml from './gear-progression.yaml';

// `npm run sim -- gear-progression`: adventure with drops, refining, mastery and
// jewelry over time, against the same player with no gear. Not part of a plain
// `npm run sim` (vitest.sim.config.ts). Reports only (0014 §5).
// Tune by editing tests/sim/gear-progression.yaml.
describe('balance sim: gear progression', () => {
	it('prints time to each gear milestone per path, and writes the report', () => {
		const start = performance.now();
		const scenario = loadScenario(scenarioYaml);
		// GEAR_STAT_EXP=1 plays without Second Wind, the slow end of the range
		const statExp = process.env.GEAR_STAT_EXP;
		const config = loadGearProgression(
			statExp ? { ...(configYaml as object), statExpMultiplier: Number(statExp) } : configYaml
		);
		const world = gearWorld(scenario, loadAdventure(), config, simGear(gearYaml, config, scenario));
		const seeds = Array.from({ length: config.seeds }, (_, i) => scenario.seed + i);
		const paths = config.paths.map((path) => {
			const gear = seeds.map((seed) => runGearProgression(world, path, seed));
			const baseline = seeds.map((seed) => runGearProgression(world, path, seed, false));
			console.log(`\n${formatGearSummary(path, gear, baseline)}`);
			return {
				path,
				milestones: summarizeMilestones(gear),
				areas: summarizeAreas(gear),
				baseline: {
					milestones: summarizeMilestones(baseline),
					areas: summarizeAreas(baseline)
				},
				runs: gear
			};
		});
		const wallMs = Math.round(performance.now() - start);

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/gear-progression.json',
			JSON.stringify({ version: 1, config, seeds, paths, wallMs }, null, 2) + '\n'
		);
		console.log(
			`\nwall time: ${(wallMs / 1000).toFixed(1)} s -> sim-report/gear-progression.json\n`
		);
	});
});
