import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import { gearWorld } from '#lib/sim/adventure/gear-progression.ts';
import { loadRetreatConfig } from '#lib/sim/adventure/retreat-config.ts';
import { formatRetreats, playRuns } from '#lib/sim/adventure/retreat.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import gearSimYaml from './gear-progression.yaml';
import configYaml from './retreat.yaml';

// `npm run sim -- retreat`: runs 1-3 across retreats, with candidate KP nodes
// (0012 §30). Not part of a plain `npm run sim` (vitest.sim.config.ts).
// RETREAT_VARIANTS=none,C-2kp plays only those; without it, only the headline
// ones. Allow about 30 s a variant. Reports only (0014 §5).
// Tune by editing tests/sim/retreat.yaml.
describe('balance sim: retreats', () => {
	it('prints each variant run by run, and writes the report', () => {
		const start = performance.now();
		const adventure = loadAdventure();
		const scenario = loadScenario(scenarioYaml);
		const gearConfig = loadGearProgression(gearSimYaml);
		const config = loadRetreatConfig(configYaml);
		const gear = gearWorld(
			scenario,
			adventure,
			gearConfig,
			simGear(gearYaml, gearConfig, scenario)
		);
		const world = { gear, config, adventure, openings: new Map() };
		const only = process.env.RETREAT_VARIANTS?.split(',');
		const seeds = Array.from({ length: config.seeds }, (_, i) => scenario.seed + i);
		const results = config.variants
			.filter(({ id, headline }) => (only ? only.includes(id) : headline))
			.flatMap((variant) =>
				config.policies.map((policy) => ({
					variant: variant.id,
					path: policy.path,
					seeds: seeds.map((seed) => playRuns(world, variant, policy, seed))
				}))
			);
		const wallMs = Math.round(performance.now() - start);

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/retreat.json',
			JSON.stringify({ version: 1, config, seeds, results, wallMs }, null, 2) + '\n'
		);
		console.log(`\nmedian hours from the start of each run (- = not reached)\n`);
		console.log(formatRetreats(results));
		console.log(`\nwall time: ${(wallMs / 1000).toFixed(1)} s -> sim-report/retreat.json\n`);
	});
});
