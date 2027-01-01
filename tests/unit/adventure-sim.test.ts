import { describe, it, expect } from 'vitest';
import { loadAdventure, loadApUpgrades } from '#lib/config/config-loader.ts';
import {
	areaLineup,
	loadScenario,
	profileStats,
	simAreas,
	type Scenario
} from '#lib/sim/adventure/scenario.ts';
import { toEnemy } from '#lib/adventure/areas.ts';
import { loadZones } from '#lib/config/zones.ts';
import { areaTable, compact, formatAreaTable } from '#lib/sim/adventure/table.ts';
import { formatProgression, runProgression } from '#lib/sim/adventure/progression.ts';
import { AdventureSpending } from '#lib/sim/adventure/spending.ts';
import {
	evaluate,
	formatSensitivity,
	formatThresholdTable,
	scenarioStatCap,
	sensitivityTable,
	thresholdTable,
	uniformStats,
	withConcentration
} from '#lib/sim/adventure/thresholds.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import scenarioYaml from '../sim/adventure-scenarios.yaml';

const adventure = loadAdventure();
const scenario = loadScenario(scenarioYaml);

/** The bundled scenario with a short horizon and few Monte Carlo runs, so tests stay fast. */
function small(overrides: Partial<Scenario['progression']> = {}): Scenario {
	const s = structuredClone(scenario);
	s.table.runs = 20;
	s.progression = { ...s.progression, estimateRuns: 20, maxHours: 0.5, ...overrides };
	return s;
}

describe('adventure scenario (design 0014, 0006 §11)', () => {
	it('loads the bundled placeholder scenario', () => {
		expect(scenario.zones.map((z) => z.id)).toEqual(['zone-1', 'zone-2']);
		expect(simAreas(scenario).map((a) => a.key)).toHaveLength(10);
		expect(profileStats(scenario, 'unlock')).toEqual({
			strength: 5,
			agility: 5,
			willpower: 5,
			endurance: 5
		});
		expect(() => profileStats(scenario, 'nobody')).toThrow(/unknown profile/);
	});

	it('rejects an unknown start profile, naming the path', () => {
		const raw = structuredClone(scenarioYaml) as { progression: { startProfiles: string[] } };
		raw.progression.startProfiles = ['nobody'];
		expect(() => loadScenario(raw)).toThrow(/unknown profile nobody/);
	});

	it('rejects an exclusive purchase from the opposite side', () => {
		const raw = structuredClone(scenarioYaml) as {
			progression: { spending: { active: { id: string; level: number }[] } };
		};
		raw.progression.spending.active = [{ id: 'long-haul', level: 1 }];
		expect(() => loadScenario(raw)).toThrow(/progression\.spending\.active\.0.*long-haul/);
	});

	it('runs in the world it is given, the game’s zones by default', () => {
		expect(scenario.zones).toEqual(loadZones().zones);
		const world = loadZones();
		world.zones = world.zones.slice(0, 1);
		expect(simAreas(loadScenario(scenarioYaml, world))).toHaveLength(5);
	});

	it('splits an enemy’s stat EXP evenly over the area’s favoured stats', () => {
		const enemy = toEnemy('enemy-1', scenario.zones[0].enemies['enemy-1'], [
			'strength',
			'endurance'
		]);
		const per = scenario.zones[0].enemies['enemy-1'].rewards.statExp / 2;
		expect(enemy.rewards.statExp).toEqual({ strength: per, endurance: per });
		expect(enemy).not.toHaveProperty('rewards.statExp.agility');
	});

	it('gives the favoured stats their share of stat EXP and the others the rest (draft §4.3)', () => {
		const areas = simAreas(scenario);
		const zone = scenario.zones[0];
		const share = scenario.rules.favouredShare;
		const e = areas[0].spawns[0].value; // zone-1/area-1 enemy-1, favours STR + END
		const total = zone.enemies['enemy-1'].rewards.statExp;
		expect(e.rewards.statExp.strength).toBeCloseTo((total * share) / 2, 10);
		expect(e.rewards.statExp.endurance).toBeCloseTo((total * share) / 2, 10);
		expect(e.rewards.statExp.agility).toBeCloseTo((total * (1 - share)) / 2, 10);
		expect(e.rewards.statExp.willpower).toBeCloseTo((total * (1 - share)) / 2, 10);
		// Area 5 favours all four: 25% each, of the boss's stat EXP at level 5
		const boss = areas[4].boss!;
		const atLevel = scenario.rules.enemyLevels.statExpGrowth ** (areas[4].level! - 1);
		for (const s of ['strength', 'agility', 'willpower', 'endurance'] as const) {
			expect(boss.rewards.statExp[s]).toBeCloseTo((zone.boss.rewards.statExp * atLevel) / 4, 8);
		}
	});

	it('counts an area’s spawn-weighted mean enemy speed, boss excluded', () => {
		const area = simAreas(scenario)[0];
		// weights 60/35/5 over λ 3.68, 4.945, 7.475 at 0.9 λ
		expect(area.meanEnemySpeed).toBeCloseTo(0.9 * (0.6 * 3.68 + 0.35 * 4.945 + 0.05 * 7.475), 10);
	});

	it('ends only area 5’s run with the zone boss', () => {
		const areas = simAreas(scenario);
		const fights = adventure.run.fights;
		const boss = areas[4].boss!;
		expect(areas.slice(0, 4).every((a) => a.boss === undefined)).toBe(true);
		const lineup = areaLineup(areas[4], fights)(createSeededRng(1));
		expect(lineup).toHaveLength(fights);
		expect(lineup.at(-1)).toBe(boss);
		expect(areaLineup(areas[0], fights)(createSeededRng(1))).not.toContain(boss);
	});
});

describe('adventure area table', () => {
	it('covers every profile × area and replays exactly', () => {
		const a = areaTable(small(), adventure);
		expect(a).toHaveLength(scenario.profiles.length * 10);
		expect(areaTable(small(), adventure)).toEqual(a);
		const text = formatAreaTable(a);
		expect(text).toContain('unlock  zone-1/area-1');
		expect(text).toContain('AP/h');
	});

	it('a stronger profile wins zone-1 area-1 at least as often', () => {
		const rows = areaTable(small(), adventure).filter((r) => r.area === 'zone-1/area-1');
		const rate = (p: string) => rows.find((r) => r.profile === p)!.winRate;
		expect(rate('capped')).toBeGreaterThanOrEqual(rate('unlock'));
	});

	it('compacts big numbers', () => {
		expect(compact(950)).toBe('950');
		expect(compact(12_345)).toBe('12.3k');
		expect(compact(4_500_000)).toBe('4.5M');
		expect(compact(2e9)).toBe('2.0B');
	});
});

describe('adventure progression', () => {
	it('is deterministic for a seed and stops at the time limit', () => {
		const a = runProgression(small(), adventure, 'unlock');
		expect(runProgression(small(), adventure, 'unlock')).toEqual(a);
		expect(a.endReason).toBe('time-limit');
		expect(a.endSeconds).toBeGreaterThanOrEqual(0.5 * 3600);
		expect(a.runs).toBeGreaterThan(0);
		expect(a.statCap).toBe(25);
		const spent = Object.values(a.secondsByArea).reduce((x, y) => x + y, 0);
		expect(spent).toBeCloseTo(a.endSeconds, 6);
	});

	it('levels stats through the stat EXP curve and records first clears in order', () => {
		const r = runProgression(small({ maxHours: 2 }), adventure, 'unlock');
		const start = profileStats(scenario, 'unlock');
		expect(r.finalStats.strength).toBeGreaterThan(start.strength);
		const first = r.milestones.find((m) => m.id === 'clear:zone-1/area-1')!;
		expect(first.seconds).not.toBeNull();
		const second = r.milestones.find((m) => m.id === 'clear:zone-1/area-2')!;
		if (second.seconds !== null) expect(second.seconds).toBeGreaterThan(first.seconds!);
		expect(formatProgression(r)).toContain('clear zone-1/area-1');
	});

	it('a capped profile with no gear walks zone 1 but not its boss (0006 §8c)', () => {
		const r = runProgression(small({ maxHours: 3 }), adventure, 'capped');
		const at = (id: string) => r.milestones.find((m) => m.id === id)!.seconds;
		expect(at('stats:cap')).not.toBeNull();
		expect(at('clear:zone-1/area-4')).not.toBeNull();
		expect(at('boss:zone-1')).toBeNull();
		expect(at('enter:zone-2')).toBeNull();
	});

	it('a profile strong enough walks zone 1 and kills its boss', () => {
		const s = small({ maxHours: 3, startProfiles: ['strong'] });
		s.profiles = [
			{ id: 'strong', stats: { strength: 40, agility: 40, willpower: 40, endurance: 40 } }
		];
		s.characterLevel = 8; // a stat cap of 40
		const r = runProgression(s, adventure, 'strong');
		const at = (id: string) => r.milestones.find((m) => m.id === id)!.seconds;
		expect(at('boss:zone-1')).not.toBeNull();
		// Zone 2 is entered only once one of its areas is safe, after the boss in any case
		const entered = at('enter:zone-2');
		if (entered !== null) expect(entered).toBeGreaterThanOrEqual(at('boss:zone-1')!);
		expect(r.totals.ap).toBeGreaterThan(0);
	});

	it('ends as done once every milestone is reached', () => {
		const easy = small({ maxHours: 50 });
		easy.characterLevel = 1000; // stat cap far above anything needed
		for (const zone of easy.zones) {
			for (const e of [...Object.values(zone.enemies), zone.boss]) {
				e.maxHp = 1;
				e.attack = 0;
			}
		}
		easy.rules.areaUnlockCompletions = 1;
		const s = structuredClone(easy);
		s.profiles = [
			{ id: 'x', stats: { strength: 100, agility: 100, willpower: 100, endurance: 100 } }
		];
		s.progression.startProfiles = ['x'];
		s.characterLevel = 20; // cap 100: the profile starts at it
		const r = runProgression(s, adventure, 'x');
		expect(r.endReason).toBe('done');
		expect(r.deaths).toBe(0);
		expect(r.milestones.every((m) => m.seconds !== null)).toBe(true);
	});

	const unlock = (s: ReturnType<typeof small>) => () => profileStats(s, 'unlock');

	it('buys recovery at the defeat that opens it if the AP is already available', () => {
		const s = small();
		s.progression.spending!.active = [{ id: 'defeat-recovery', level: 1 }];
		const ap = loadApUpgrades().scalers['defeat-recovery'];
		const buyer = new AdventureSpending(s, adventure, unlock(s), 'active', createSeededRng(s.seed));
		expect(buyer.settle(ap.baseCost, 'zone-1/area-1', 'won', 10)).toBe(false);
		const { defeats } = ap.opens as { defeats: number };
		for (let n = 1; n < defeats; n++) {
			expect(buyer.settle(0, 'zone-1/area-1', 'lost', 15)).toBe(false);
		}
		expect(buyer.settle(0, 'zone-1/area-1', 'lost', 20)).toBe(true);
		expect(buyer.purchases).toEqual([
			{
				id: 'defeat-recovery',
				level: 1,
				seconds: 20,
				cost: ap.baseCost,
				balance: 0,
				exclusiveSide: null
			}
		]);
		expect(buyer.manager.getJourneyAp()).toBe(ap.baseCost);
		expect(buyer.manager.getApTravelEffects().defeatDecay).toBe(ap.effect.defeatExtraDecay);
	});

	it('banks repeat winnings until the player has a chance to spend them', () => {
		const s = small();
		s.progression.spending!.passive = [{ id: 'light-pack', level: 1 }];
		const cost = loadApUpgrades().cells['light-pack'].costs[0];
		const buyer = new AdventureSpending(
			s,
			adventure,
			unlock(s),
			'passive',
			createSeededRng(s.seed)
		);
		expect(buyer.settle(cost, 'zone-1/area-1', 'repeat', 10)).toBe(false);
		expect(buyer.manager.getAp()).toBe(cost);
		expect(buyer.settle(1, 'zone-1/area-1', 'won', 20)).toBe(true);
		expect(buyer.purchases[0]).toMatchObject({ seconds: 20, balance: 1 });
	});

	it('replays spending paths with exclusive purchases, balances and distinct travel savings', () => {
		const s = small({ maxHours: 0.5 });
		for (const zone of s.zones) {
			for (const e of [...Object.values(zone.enemies), zone.boss]) {
				e.maxHp = 1;
				e.attack = 0;
				e.rewards.ap *= 100;
			}
		}
		const none = runProgression(s, adventure, 'capped');
		const active = runProgression(s, adventure, 'capped', 'active');
		const passive = runProgression(s, adventure, 'capped', 'passive');
		expect(none).toEqual(runProgression(s, adventure, 'capped', 'none'));
		expect(none.purchases).toEqual([]);
		expect(none.apBalance).toBe(none.totals.ap);
		for (const result of [active, passive]) {
			expect(runProgression(s, adventure, 'capped', result.path)).toEqual(result);
			expect(result.totals.ap - result.apSpent).toBeCloseTo(result.apBalance);
			expect(
				result.purchases.filter((p) => p.exclusiveSide !== null).map((p) => p.exclusiveSide)
			).toEqual(expect.arrayContaining([result.path]));
			expect(result.purchases.every((p) => p.balance >= 0)).toBe(true);
		}
		expect(active.purchases.some((p) => p.id === 'long-haul')).toBe(false);
		expect(passive.purchases.some((p) => p.id === 'quick-march')).toBe(false);
		expect(formatProgression(active)).toContain('quick-march level 1');
		expect(formatProgression(passive)).toContain('long-haul level 1');
		expect(active.quickMarchSecondsSaved).toBeGreaterThan(0);
		expect(active.longHaulSecondsSaved).toBe(0);
		expect(passive.quickMarchSecondsSaved).toBe(0);
		expect(passive.longHaulSecondsSaved).toBeGreaterThan(0);
		s.progression.runsPerDecision = 1;
		const manual = runProgression(s, adventure, 'capped', 'passive');
		expect(manual.purchases.some((p) => p.id === 'long-haul')).toBe(true);
		expect(manual.longHaulSecondsSaved).toBe(0);
	});
});

describe('adventure thresholds (draft §16)', () => {
	/** A small sweep: few Monte Carlo runs per cell, and only the cases under test. */
	function quick(): Scenario {
		const s = structuredClone(scenario);
		s.table.runs = 40;
		return s;
	}
	const area = (key: string) => simAreas(scenario).find((a) => a.key === key)!;

	it('applies Concentration to attack, defense and speed but not HP', () => {
		expect(withConcentration({ maxHp: 50, attack: 10, defense: 4, speed: 8 }, 1.5)).toEqual({
			maxHp: 50,
			attack: 15,
			defense: 6,
			speed: 12
		});
	});

	it('reads the run-1 stat cap from the character level', () => {
		expect(scenarioStatCap(scenario)).toBe(25);
		expect(uniformStats(7)).toEqual({ strength: 7, agility: 7, willpower: 7, endurance: 7 });
	});

	it('wins more at a higher level, and replays exactly', () => {
		const s = quick();
		const a = area('zone-1/area-1');
		const win = (level: number) => evaluate(a, uniformStats(level), 1, s, adventure).winRate;
		expect(win(5)).toBeLessThan(win(10));
		expect(win(30)).toBe(1);
		expect(evaluate(a, uniformStats(8), 1, s, adventure)).toEqual(
			evaluate(a, uniformStats(8), 1, s, adventure)
		);
	});

	it('finds each area’s 10% and 90% levels in order, later areas needing more', () => {
		const s = quick();
		s.thresholds.plusLevels = [5];
		const t = thresholdTable(s, adventure, 1);
		expect(t.statCap).toBe(25);
		expect(t.rows).toHaveLength(10);
		for (const r of t.rows) {
			expect(r.lowLevel).not.toBeNull();
			expect(r.highLevel).not.toBeNull();
			expect(r.highLevel!).toBeGreaterThanOrEqual(r.lowLevel!);
			// More levels, shorter runs
			expect(r.secondsPlus[0].seconds!).toBeLessThan(r.secondsAtHigh!);
		}
		const z1 = t.rows.slice(0, 5).map((r) => r.highLevel!);
		expect(z1).toEqual([...z1].sort((x, y) => x - y));
		expect(t.rows[5].highLevel!).toBeGreaterThan(t.rows[4].highLevel!);
		const text = formatThresholdTable(t);
		expect(text).toContain('Concentration x1.0');
		expect(text).toContain('zone-2/area-5');
		expect(text).toContain('*'); // zone 2 needs more than the cap of 25
	});

	it('Concentration lowers the level an area needs', () => {
		const s = quick();
		const plain = thresholdTable(s, adventure, 1);
		const held = thresholdTable(s, adventure, 2);
		plain.rows.forEach((r, i) => {
			expect(held.rows[i].highLevel!).toBeLessThan(r.highLevel!);
		});
	});

	it('reports "-" for a threshold the sweep never reaches', () => {
		const s = quick();
		s.thresholds.maxLevel = 3;
		const t = thresholdTable(s, adventure, 1);
		expect(t.rows[0].highLevel).toBeNull();
		expect(t.rows[0].secondsAtHigh).toBeNull();
		expect(t.rows[0].secondsPlus.every((p) => p.seconds === null)).toBe(true);
		expect(formatThresholdTable(t)).toContain('-');
	});

	it('bumps one stat at a time from an all-equal start', () => {
		const s = quick();
		const rows = sensitivityTable(s, adventure);
		expect(rows.map((r) => `${r.area}/${r.level}`)).toEqual([
			'zone-1/area-3/13',
			'zone-1/area-5/18'
		]);
		for (const r of rows) {
			expect(Object.keys(r.bumped)).toEqual(['strength', 'agility', 'willpower', 'endurance']);
			expect(r.bumped.strength.winRate).toBeGreaterThanOrEqual(r.base.winRate);
		}
		expect(formatSensitivity(rows)).toContain('+3 willpower');
		s.sensitivity.cases = [{ area: 'zone-9/area-1', level: 5 }];
		expect(() => sensitivityTable(s, adventure)).toThrow(/unknown area/);
	});
});
