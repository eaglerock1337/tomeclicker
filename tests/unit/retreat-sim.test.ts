import { describe, expect, it } from 'vitest';
import { masteryFromExp } from '#lib/adventure/gear.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { Arsenal, itemKey } from '#lib/sim/adventure/arsenal.ts';
import { loadGearProgression, simGear } from '#lib/sim/adventure/gear-config.ts';
import { gearWorld } from '#lib/sim/adventure/gear-progression.ts';
import {
	kpEffects,
	loadRetreatConfig,
	type RetreatConfig,
	type RetreatVariant
} from '#lib/sim/adventure/retreat-config.ts';
import { formatRetreats, playRuns, type RetreatWorld } from '#lib/sim/adventure/retreat.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import scenarioYaml from '../sim/adventure-scenarios.yaml';
import gearSimYaml from '../sim/gear-progression.yaml';
import configYaml from '../sim/retreat.yaml';

const adventure = loadAdventure();
const scenario = loadScenario(scenarioYaml);
const gearConfig = loadGearProgression(gearSimYaml);
const simulated = simGear(gearYaml, gearConfig, scenario);

/** The bundled file with its own nodes and variant: tests never depend on its tuning. */
function config(edit: (c: RetreatConfig) => void = () => {}): RetreatConfig {
	const copy = structuredClone(loadRetreatConfig(configYaml));
	copy.kp.lifetime = { all: { charExp: 1, statExp: 0.5, ap: 0.1 } };
	copy.nodes = {
		big: {
			costs: [1, 2],
			levels: [
				{ charExp: 50, statExp: 20, combat: 2 },
				{ charExp: 100, statExp: 40, combat: 3 }
			]
		},
		small: {
			costs: [1],
			levels: [{ ap: 2, unlockWins: 8, firstKillsReturn: true, startUpgrades: { discipline: 3 } }]
		}
	};
	copy.variants = [variant()];
	edit(copy);
	return copy;
}

function variant(over: Partial<RetreatVariant> = {}): RetreatVariant {
	return {
		id: 'test',
		headline: false,
		buys: ['big', 'small', 'big'],
		openZones: 1,
		spendBossKpNow: true,
		skipBossRuns: [],
		secondWind: true,
		spendsLateAp: true,
		...over
	};
}

describe('retreat sim: config', () => {
	it('loads the bundled file', () => {
		expect(loadRetreatConfig(configYaml).variants.length).toBeGreaterThan(0);
	});

	it.each([
		['a cost without a level', (c: RetreatConfig) => c.nodes.big.costs.push(1)],
		['an unknown node', (c: RetreatConfig) => c.variants[0].buys.push('nope')],
		['too many levels', (c: RetreatConfig) => c.variants[0].buys.push('small')],
		['an unknown lifetime bonus', (c: RetreatConfig) => (c.variants[0].lifetime = 'nope')],
		['an unknown AP upgrade', (c: RetreatConfig) => c.thenCheapest.push('nope')],
		['an unknown persona', (c: RetreatConfig) => (c.policies[0].persona = 'nope')],
		[
			'an unknown upgrade',
			(c: RetreatConfig) => (c.nodes.small.levels[0].startUpgrades = { nope: 1 })
		]
	])('rejects %s', (_, edit) => {
		expect(() => loadRetreatConfig(config(edit))).toThrow(/invalid retreat config/);
	});

	it('buys down the list until the KP runs out, and multiplies the sources', () => {
		const c = config();
		expect(kpEffects(c, variant(), 0)).toMatchObject({ charExp: 1, combat: 1, unlockWins: 0 });
		expect(kpEffects(c, variant(), 1)).toMatchObject({ charExp: 50, ap: 1 });
		// The third buy costs 2, so 3 KP leaves 1 unspent
		expect(kpEffects(c, variant(), 3)).toMatchObject({ charExp: 50, ap: 2, unlockWins: 8 });
		expect(kpEffects(c, variant({ lifetime: 'all' }), 4)).toMatchObject({
			charExp: 100 * 5,
			statExp: 40 * 3,
			firstKillsReturn: true,
			startUpgrades: { discipline: 3 }
		});
	});
});

describe('retreat sim: what a retreat does to gear (0024 §2)', () => {
	const item = simulated.config.items[0];
	const key = itemKey(item);
	const jewel = gearConfig.jewelry.items[0];
	const rules = simulated.byZone.get(item.zone)!;
	const enemy = { ...scenario.zones[0].enemies[item.enemyId], id: item.enemyId };
	const kill = {
		...enemy,
		rewards: { statExp: { strength: 1000 }, charExp: 0, ap: 0 }
	};
	const lost = { won: false, fightsWon: 1 };

	function owned() {
		const arsenal = new Arsenal(simulated, gearConfig, adventure, createSeededRng(1), 3);
		for (let i = 0; i < 30; i++) arsenal.addCopy(item);
		arsenal.items.get(key)!.itemExp = 5_000_000;
		arsenal.jewelry.set(jewel.id, 4);
		return arsenal;
	}

	it('keeps refine and half the mastery, locked until the item drops again', () => {
		const arsenal = owned();
		const before = masteryFromExp(5_000_000, rules).level;
		arsenal.retreat();
		expect(arsenal.owned(item)).toBeUndefined();
		expect(arsenal.need(item.zone, item.enemyId, 1)).toBeGreaterThan(0);
		arsenal.equip({ strength: 5, agility: 5, willpower: 5, endurance: 5 }, enemy);
		expect(arsenal.worn()).toEqual([]);
		expect(arsenal.wornJewelry()).toEqual([]);

		arsenal.addCopy(item);
		expect(arsenal.owned(item)).toMatchObject({ level: 31, mastery: Math.floor(before / 2) });
	});

	it('never lifts an item above the mastery it had', () => {
		const arsenal = owned();
		arsenal.items.get(key)!.itemExp = 0;
		arsenal.retreat();
		expect(arsenal.items.get(key)!.itemExp).toBe(0);
	});

	it('earns mastery faster until it is back at its best', () => {
		const gained = (retreats: boolean) => {
			const arsenal = owned();
			if (retreats) {
				arsenal.retreat();
				arsenal.addCopy(item);
			}
			arsenal.equip({ strength: 5, agility: 5, willpower: 5, endurance: 5 }, enemy);
			const record = arsenal.items.get(key)!;
			const before = record.itemExp;
			arsenal.collect(1, item.zone, [kill], lost);
			return record.itemExp - before;
		};
		// The retreated item has one more refine, worth a little mastery EXP itself
		expect(gained(true) / gained(false)).toBeCloseTo(3, 1);
	});

	it("can bring an item back on its enemy's first kill of the run", () => {
		const arsenal = owned();
		// Take the once-a-lifetime pickup first
		arsenal.collect(1, item.zone, [kill], lost);
		arsenal.retreat();
		arsenal.collect(2, item.zone, [kill], lost);
		expect(arsenal.owned(item)).toBeUndefined();
		arsenal.retreat(true);
		arsenal.collect(3, item.zone, [kill], lost);
		expect(arsenal.owned(item)).toBeDefined();
	});
});

// Whole runs on the real Game: seconds each, more under coverage
describe('retreat sim: runs', { timeout: 30_000 }, () => {
	const openings: RetreatWorld['openings'] = new Map();
	const play = (over: Partial<RetreatVariant>, edit: (c: RetreatConfig) => void = () => {}) => {
		const c = config((copy) => {
			copy.runs = 2;
			copy.maxHours = 20;
			edit(copy);
		});
		const fast = {
			...gearConfig,
			policy: { ...gearConfig.policy, estimateRuns: 20, estimateStep: 1.1 }
		};
		const gear = gearWorld(scenario, adventure, fast, simulated);
		return playRuns({ gear, config: c, adventure, openings }, variant(over), c.policies[0], 1);
	};

	it('records each area’s arrival for a player who moves on early (0006 §8c)', () => {
		const c = config((copy) => {
			copy.runs = 1;
			copy.maxHours = 20;
		});
		const player = (pushAt?: number) => {
			const policy = {
				...gearConfig.policy,
				estimateRuns: 20,
				estimateStep: 1.1,
				arrivalGoodRate: 0.75,
				pushAt
			};
			const gear = gearWorld(scenario, adventure, { ...gearConfig, policy }, simulated);
			return playRuns({ gear, config: c, adventure, openings }, variant(), c.policies[0], 1)[0];
		};
		const early = player(0.1);
		const areas = [1, 2, 3, 4, 5].map((n) => early.arrivals[`zone-1/area-${n}`]);
		expect(early.openingHours).toBeGreaterThan(0);
		expect(areas[0].openSeconds).toBe(0);
		for (const [i, area] of areas.entries()) {
			if (i > 0) expect(area.openSeconds).toBeGreaterThan(areas[i - 1].openSeconds);
			expect(area.goodSeconds).toBeGreaterThanOrEqual(area.openSeconds);
		}
		// Moving on early is a different run from waiting for a safe area
		expect(player().arrivals).not.toEqual(early.arrivals);
		expect(play({ buys: [] })[0].arrivals).toEqual({});
	});

	it('raises the cap, resets the run, and pays KP for the retreat and each first boss', () => {
		const runs = play({});
		expect(runs.map((r) => r.done)).toEqual([true, true]);
		const [first, second] = runs;
		const { zoneBoss, roamingBoss } = config().kp;
		const [perRetreat] = config().kp.perRetreat;
		expect(first.kpAtStart).toBe(0);
		expect(first.kpAtEnd).toBeGreaterThanOrEqual(perRetreat + zoneBoss['zone-1']);
		expect(first.kpAtEnd).toBeLessThanOrEqual(
			perRetreat + zoneBoss['zone-1'] + roamingBoss['zone-1']
		);
		expect(second.kpAtStart).toBe(first.kpAtEnd);
		expect(first.hours.level6).toBeNull();
		expect(second.hours.level6).not.toBeNull();
		expect(second.hours.retreat!).toBeLessThan(first.hours.retreat!);
		expect(play({})).toEqual(runs);

		const table = formatRetreats([{ variant: 'test', path: 'active', seeds: [runs] }]);
		expect(table).toContain('1/1');
	});

	it('stops at a run that never meets its gate', () => {
		const runs = play({ buys: [] }, (c) => (c.gates = [{ ap: 1e9, exp: 1 }]));
		expect(runs).toHaveLength(1);
		expect(runs[0]).toMatchObject({ done: false });
		expect(runs[0].hours.retreat).toBeNull();
		expect(formatRetreats([{ variant: 'test', path: 'active', seeds: [runs] }])).toContain('0/1');
	});

	it('can fix the KP, skip the boss and leave Second Wind unbought', () => {
		const [first] = play({
			kpAtRetreat: [2],
			skipBossRuns: [1],
			secondWind: false,
			spendsLateAp: false,
			runs: 1
		});
		expect(first.kpAtEnd).toBe(2);
		expect(first.hours.boss1).toBeNull();
	});
});
