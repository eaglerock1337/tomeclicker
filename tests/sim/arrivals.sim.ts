import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import { gearWorld, percentile } from '#lib/sim/adventure/gear-progression.ts';
import { loadRetreatConfig } from '#lib/sim/adventure/retreat-config.ts';
import { playRuns, type RunSummary } from '#lib/sim/adventure/retreat.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import arrivalsYaml from './arrivals.yaml';
import gearSimYaml from './gear-progression.yaml';
import configYaml from './retreat.yaml';

// `npm run sim -- arrivals`: each zone 1 area's win rate as it opens and the
// climb from there, then boss and retreat hours from the adventure unlock, per
// path. Not part of a plain `npm run sim`. Reports only (0014 §5).
const median = (values: (number | null | undefined)[]) => {
	const at = percentile(
		values.map((v) => v ?? Infinity),
		0.5
	);
	return Number.isFinite(at) ? at : null;
};
const fixed = (value: number | null, digits: number) => value?.toFixed(digits) ?? '-';

function areaLines(runs: RunSummary[], keys: string[]): string[] {
	return keys.map((key) => {
		const all = runs.map((r) => r.arrivals[key]);
		const opened = all.filter((a) => a !== undefined);
		const at = median(all.map((a) => a && a.openSeconds / 3600));
		const rate = median(opened.map((a) => a.openRate * 100));
		const climb = median(
			opened.map((a) => (a.goodSeconds === null ? null : (a.goodSeconds - a.openSeconds) / 60))
		);
		return `  ${key}  opens ${fixed(at, 2)} h  win ${fixed(rate, 0)}%  good after ${fixed(climb, 0)} min  (${opened.length}/${all.length})`;
	});
}

describe('balance sim: area arrivals', () => {
	it('prints the arrival and boss table', () => {
		const adventure = loadAdventure();
		const scenario = loadScenario(scenarioYaml);
		const { variant: id, ...player } = arrivalsYaml as {
			variant: string;
			pushAt: number;
			arrivalGoodRate: number;
		};
		const base = gearSimYaml as { policy: object };
		const gearConfig = loadGearProgression({ ...base, policy: { ...base.policy, ...player } });
		const config = loadRetreatConfig(configYaml);
		const gear = gearWorld(
			scenario,
			adventure,
			gearConfig,
			simGear(gearYaml, gearConfig, scenario)
		);
		const world = { gear, config, adventure, openings: new Map() };
		const variant = config.variants.find((v) => v.id === id)!;
		const keys = gear.areas.filter((a) => a.zoneIndex === 0).map((a) => a.key);
		for (const policy of config.policies) {
			const seeds = Array.from({ length: config.seeds }, (_, i) => scenario.seed + i);
			const results = seeds.map((seed) => playRuns(world, variant, policy, seed));
			console.log(`\n${policy.path}, run 1`);
			console.log(
				areaLines(
					results.map((r) => r[0]),
					keys
				).join('\n')
			);
			for (let k = 0; k < (variant.runs ?? config.runs); k++) {
				const runs = results.flatMap((r) => r[k] ?? []);
				const hours = (mark: 'boss1' | 'retreat') =>
					fixed(median(runs.map((r) => r.hours[mark] && r.hours[mark] - r.openingHours)), 1);
				console.log(
					`  run ${k + 1}, from the unlock: boss ${hours('boss1')} h, retreat ${hours('retreat')} h`
				);
			}
		}
	});
});
