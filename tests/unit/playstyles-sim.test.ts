import { beforeAll, describe, expect, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import { gearWorld } from '#lib/sim/adventure/gear-progression.ts';
import {
	formatAreas,
	formatGear,
	formatPace,
	loadPlaystyles,
	playStyle,
	type Playstyle,
	type PlaystyleConfig
} from '#lib/sim/adventure/playstyles.ts';
import { loadRetreatConfig } from '#lib/sim/adventure/retreat-config.ts';
import type { RunSummary } from '#lib/sim/adventure/retreat.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from '../sim/adventure-scenarios.yaml';
import gearSimYaml from '../sim/gear-progression.yaml';
import configYaml from '../sim/playstyles.yaml';
import retreatYaml from '../sim/retreat.yaml';

const adventure = loadAdventure();
const scenario = loadScenario(scenarioYaml);
const gearSim = gearSimYaml as { policy: object };
const retreat = retreatYaml as { policies: object[] };
const gearConfig = loadGearProgression({
	...gearSim,
	policy: { ...gearSim.policy, estimateRuns: 20, arrivalGoodRate: 0.75 }
});
const gear = gearWorld(scenario, adventure, gearConfig, simGear(gearYaml, gearConfig, scenario));
const styles: PlaystyleConfig = { ...loadPlaystyles(configYaml), seeds: 1, journeys: 1 };

/** One player's first journey, on the hold-clicker who unlocks adventure soonest. */
function play(attention?: object, style: Partial<Playstyle> = {}, player = {}): RunSummary {
	const config = loadRetreatConfig({
		...retreat,
		policies: [{ path: 'active', persona: 'holder', homeUntilLevel: 0, attention, ...player }]
	});
	const world = { gear, config, adventure, openings: new Map() };
	const base = loadPlaystyles({
		...(configYaml as object),
		styles: [{ id: 'test', about: 'a test' }]
	}).styles[0];
	return playStyle(world, styles, { ...base, ...style }, config.policies[0])[0][0];
}

describe('playstyles sim', () => {
	let steady: RunSummary;
	beforeAll(() => {
		steady = play();
	});

	it('loads every bundled style as a retreat sim player', () => {
		const players = styles.styles.map(({ player }) => ({ ...retreat.policies[0], ...player }));
		expect(loadRetreatConfig({ ...retreat, policies: players }).policies).toHaveLength(
			styles.styles.length
		);
	});

	it('leaves the slot empty only for a player who is away', () => {
		const slow = play({ delay: 120 });
		expect(steady.idleHours).toBe(0);
		expect(slow.done).toBe(true);
		expect(slow.idleHours).toBeGreaterThan(0);
		expect(slow.hours.retreat!).toBeGreaterThan(steady.hours.retreat!);
	});

	it('finishes with check-ins while auto-retry outspends its entries', () => {
		const apFirst = ['light-pack', 'packed-lunch', 'auto-retry'].map((id) => ({ id, level: 1 }));
		const visits = play({ every: 600 }, { apFirst });
		expect(visits.purchases.slice(0, 3).map((p) => p.id)).toEqual(apFirst.map(({ id }) => id));
		expect(visits.done).toBe(true);
	});

	it('researches at home from one visit to the next until the level it waits for', () => {
		const every = 600;
		const home = play({ every }, {}, { homeUntilLevel: 5 });
		const waited = (home.hours.level5! - home.openingHours) * 3600;
		expect(home.restHours).toBeGreaterThan(0);
		expect(waited % every).toBeCloseTo(0, 3);
	});

	it('hands the empty slot to auto-farm once it is bought', () => {
		const apFirst = [
			{ id: 'hard-lessons', level: 1 },
			{ id: 'well-rounded', level: 1 },
			{ id: 'seasoned', level: 1 },
			{ id: 'auto-farm', level: 1 }
		];
		const farmer = play({ every: 600 }, { apFirst });
		expect(farmer.purchases.some((p) => p.id === 'auto-farm')).toBe(true);
		expect(farmer.idleHours).toBeLessThan(play({ every: 600 }).idleHours);
	});

	it('buys by price without a list', () => {
		const [first, second] = play(undefined, { apList: false }).purchases;
		expect(first.cost).toBeLessThanOrEqual(second.cost);
	});

	it('prints each style, its areas and its gear', () => {
		const result = { style: 'steady', path: 'active' as const, seeds: [[steady]] };
		expect(formatPace([result])).toContain('steady');
		expect(formatAreas(result)).toContain('zone-1/area-5');
		expect(formatGear([result], ['boss1'])).toContain('7 +');
	});

	it('reports a player who runs out of time before the retreat', () => {
		const config = loadRetreatConfig({ ...retreat, maxHours: 1 });
		const world = { gear, config, adventure, openings: new Map() };
		const seeds = playStyle(world, styles, styles.styles[0], config.policies[0]);
		expect(seeds[0][0].done).toBe(false);
		const result = { style: 'short', path: 'active' as const, seeds };
		expect(formatPace([result])).toMatch(/ - .*0\/1/);
		expect(formatGear([result], ['retreat'])).toContain('- +-/-');
	});

	it('rejects an unknown variant', () => {
		const config = loadRetreatConfig(retreatYaml);
		const world = { gear, config, adventure, openings: new Map() };
		expect(() =>
			playStyle(world, { ...styles, variant: 'nope' }, styles.styles[0], config.policies[0])
		).toThrow('unknown variant');
	});
});
