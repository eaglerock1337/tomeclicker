import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import { gearWorld } from '#lib/sim/adventure/gear-progression.ts';
import {
	formatAreas,
	formatGear,
	formatPace,
	loadPlaystyles,
	playStyle
} from '#lib/sim/adventure/playstyles.ts';
import { loadRetreatConfig } from '#lib/sim/adventure/retreat-config.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import arrivalsYaml from './arrivals.yaml';
import gearSimYaml from './gear-progression.yaml';
import configYaml from './playstyles.yaml';
import retreatYaml from './retreat.yaml';

// `npm run sim -- playstyles`: one journey up to the first retreat for each way to
// play in playstyles.yaml. Runs only when named. Reports only (0014 §5).
describe('balance sim: playstyles', () => {
	it('prints pace, areas and gear for each style, and writes the report', () => {
		const start = performance.now();
		const adventure = loadAdventure();
		const scenario = loadScenario(scenarioYaml);
		const styles = loadPlaystyles(configYaml);
		const journeys = Number(process.env.PLAYSTYLE_JOURNEYS ?? styles.journeys);
		const only = process.env.PLAYSTYLES?.split(',');
		const played = styles.styles.filter(({ id, extra }) => (only ? only.includes(id) : !extra));
		// Each style's player goes through the retreat sim's own checks
		const retreat = retreatYaml as { policies: object[] };
		const config = loadRetreatConfig({
			...retreat,
			policies: played.map(({ player }) => ({ ...retreat.policies[0], ...player }))
		});
		const { pushAt, arrivalGoodRate } = arrivalsYaml as Record<string, number>;
		const base = gearSimYaml as { policy: object };
		const worldWith = (gearOverrides?: object) => {
			const gearConfig = loadGearProgression({
				...base,
				policy: { ...base.policy, pushAt, arrivalGoodRate },
				gearOverrides
			});
			const items = simGear(gearYaml, gearConfig, scenario);
			const gear = gearWorld(scenario, adventure, gearConfig, items);
			return { gear, config, adventure, openings: new Map() };
		};
		const shared = worldWith();
		const results = played.map((style, i) => {
			const policy = config.policies[i];
			const world = style.gearOverrides ? worldWith(style.gearOverrides) : shared;
			const seeds = playStyle(world, { ...styles, journeys }, style, policy);
			return { style: style.id, path: policy.path, seeds };
		});
		const wallMs = Math.round(performance.now() - start);

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/playstyles.json',
			JSON.stringify({ version: 1, journeys, results, wallMs }, null, 2) + '\n'
		);
		console.log('\nmedian hours from the start of each journey (- = not reached)\n');
		console.log(formatPace(results));
		console.log(`\n${formatGear(results, ['boss1', 'statsCap', 'retreat'])}`);
		results.forEach((result, i) => {
			console.log(`\n${result.style}: ${played[i].about}. per player, first journey`);
			console.log(formatAreas(result));
		});
		console.log(`\nwall time: ${(wallMs / 1000).toFixed(1)} s -> sim-report/playstyles.json\n`);
	});
});
