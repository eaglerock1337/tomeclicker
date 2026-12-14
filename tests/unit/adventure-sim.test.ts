import { describe, it, expect } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import {
	areaLineup,
	loadScenario,
	profileStats,
	simAreas,
	toEnemy,
	type Scenario
} from '#lib/sim/adventure/scenario.ts';
import { areaTable, compact, formatAreaTable } from '#lib/sim/adventure/table.ts';
import { formatProgression, runProgression } from '#lib/sim/adventure/progression.ts';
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

	it('rejects names, bad area layouts and unknown references, naming the path', () => {
		const named = structuredClone(scenario) as unknown as { zones: { id: string }[] };
		named.zones[0].id = 'subway';
		expect(() => loadScenario(named)).toThrow(/zones\.0\.id/);

		const outOfOrder = structuredClone(scenario);
		outOfOrder.zones[1].id = 'zone-3';
		expect(() => loadScenario(outOfOrder)).toThrow(/expected zone-2/);

		const swapped = structuredClone(scenario);
		swapped.zones[0].areas[0].id = 'area-2';
		expect(() => loadScenario(swapped)).toThrow(/expected area-1/);

		const bossArea = structuredClone(scenario);
		bossArea.zones[0].areas[4].favouredStats = ['strength'];
		expect(() => loadScenario(bossArea)).toThrow(/area 5 favours all four/);

		const wide = structuredClone(scenario);
		wide.zones[0].areas[0].favouredStats = ['strength', 'agility', 'willpower'];
		expect(() => loadScenario(wide)).toThrow(/one or two stats/);

		const dup = structuredClone(scenario);
		dup.zones[0].areas[0].favouredStats = ['strength', 'strength'];
		expect(() => loadScenario(dup)).toThrow(/duplicate stat/);

		const unknown = structuredClone(scenario);
		unknown.zones[0].areas[0].spawns = { 'enemy-9': 1 };
		expect(() => loadScenario(unknown)).toThrow(/unknown enemy enemy-9/);

		const start = structuredClone(scenario);
		start.progression.startProfiles = ['nobody'];
		expect(() => loadScenario(start)).toThrow(/unknown profile nobody/);
	});

	it('splits an enemy’s stat EXP evenly over the area’s favoured stats', () => {
		const enemy = toEnemy(scenario.zones[0].enemies['enemy-1'], ['strength', 'endurance']);
		const per = scenario.zones[0].enemies['enemy-1'].rewards.statExp / 2;
		expect(enemy.rewards.statExp).toEqual({ strength: per, endurance: per });
		expect(enemy).not.toHaveProperty('rewards.statExp.agility');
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

	it('a capped profile walks zone 1 and kills its boss', () => {
		const r = runProgression(small({ maxHours: 3 }), adventure, 'capped');
		const at = (id: string) => r.milestones.find((m) => m.id === id)!.seconds;
		expect(at('stats:cap')).not.toBeNull();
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
});
