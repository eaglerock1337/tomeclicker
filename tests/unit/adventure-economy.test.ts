import { describe, it, expect } from 'vitest';
import {
	expectedRun,
	combatantFromStats,
	resolveFight,
	type PhysicalStats
} from '#lib/adventure/combat.ts';
import { estimateAdventure } from '#lib/adventure/estimate.ts';
import { addRewards, emptyRewards, runRewards, type Enemy } from '#lib/adventure/rewards.ts';
import { drawLineup, pickWeighted } from '#lib/adventure/spawns.ts';
import { runSeconds, runTimeFromEstimate, travelSeconds } from '#lib/adventure/time.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

const adventure = loadAdventure();
const time = adventure.time;
const fights = adventure.run.fights;

/** An Rng that always returns the same roll. */
const fixedRng = (x: number): Rng => ({ next: () => x });

const at = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function foe(overrides: Partial<Enemy> = {}): Enemy {
	return {
		maxHp: 10,
		attack: 4,
		defense: 1,
		speed: 2,
		rewards: { statExp: { strength: 10 }, charExp: 100, ap: 2 },
		...overrides
	};
}

describe('run time (0006 §11)', () => {
	it('loads the time block and rejects bad values, naming the path', () => {
		const bad = structuredClone(adventure);
		bad.time.secondsPerRound = 0;
		expect(() => loadAdventureFromData(bad)).toThrow(/time\.secondsPerRound/);
		const extra = structuredClone(adventure) as unknown as { time: Record<string, unknown> };
		extra.time.typo = 1;
		expect(() => loadAdventureFromData(extra)).toThrow(/invalid adventure configuration/);
	});

	it('travel is the base at Agility 0, halves at agilityHalvesAt, and keeps falling', () => {
		const t = time.travel;
		expect(travelSeconds(0, time)).toBe(Math.max(t.minSeconds, t.baseSeconds));
		expect(travelSeconds(t.agilityHalvesAt, time)).toBeCloseTo(
			Math.max(t.minSeconds, t.baseSeconds / 2),
			10
		);
		expect(travelSeconds(20, time)).toBeLessThan(travelSeconds(10, time));
	});

	it('travel never drops below minSeconds, and negative Agility counts as 0', () => {
		expect(travelSeconds(1e9, time)).toBe(time.travel.minSeconds);
		expect(travelSeconds(-5, time)).toBe(travelSeconds(0, time));
	});

	it('a run is travel + rounds × secondsPerRound + fights × secondsPerFight', () => {
		const s = runSeconds({ rounds: 30, fightsFought: 12 }, 5, time);
		expect(s).toBeCloseTo(
			travelSeconds(5, time) + 30 * time.secondsPerRound + 12 * time.secondsPerFight,
			10
		);
	});

	it('mean time counts the fatal fight of lost runs, and runs/hour is its inverse', () => {
		// Half the runs won all 12; half died in their 5th fight (4 won)
		const estimate = { meanRounds: 20, winRate: 0.5, meanFightsWon: (12 + 4) / 2 };
		const t = runTimeFromEstimate(estimate, 5, time);
		const expected =
			(runSeconds({ rounds: 20, fightsFought: 12 }, 5, time) +
				runSeconds({ rounds: 20, fightsFought: 5 }, 5, time)) /
			2;
		expect(t.meanSeconds).toBeCloseTo(expected, 10);
		expect(t.runsPerHour).toBeCloseTo(3600 / expected, 10);
	});
});

describe('runRewards (0006 §8a, §8b)', () => {
	const lineup = [
		foe({ rewards: { statExp: { strength: 10 }, charExp: 100, ap: 1 } }),
		foe({ rewards: { statExp: { agility: 20 }, charExp: 200, ap: 2 } }),
		foe({ rewards: { statExp: { strength: 40, endurance: 5 }, charExp: 400, ap: 4 } })
	];

	it('a won run pays every enemy, minus the entry cost', () => {
		const r = runRewards(lineup, { won: true, fightsWon: 3 }, 50);
		expect(r).toEqual({
			statExp: { strength: 50, agility: 20, willpower: 0, endurance: 5 },
			charExp: 650,
			ap: 7
		});
	});

	it('a death keeps the stat EXP of the enemies beaten, loses AP and char EXP, and forfeits the entry cost', () => {
		const r = runRewards(lineup, { won: false, fightsWon: 2 }, 50);
		expect(r).toEqual({
			statExp: { strength: 10, agility: 20, willpower: 0, endurance: 0 },
			charExp: -50,
			ap: 0
		});
	});

	it('addRewards accumulates with a scale', () => {
		const a = runRewards(lineup, { won: true, fightsWon: 3 });
		const sum = addRewards(addRewards(emptyRewards(), a), a, 0.5);
		expect(sum.statExp.strength).toBe(75);
		expect(sum.charExp).toBe(1050);
		expect(sum.ap).toBe(10.5);
	});
});

describe('spawns (0006 §8a)', () => {
	const table = [
		{ value: 'a', weight: 1 },
		{ value: 'b', weight: 3 },
		{ value: 'c', weight: 0 }
	];

	it('picks in proportion to weight, on the spawns stream', () => {
		expect(pickWeighted(table, fixedRng(0))).toBe('a');
		expect(pickWeighted(table, fixedRng(0.24))).toBe('a');
		expect(pickWeighted(table, fixedRng(0.26))).toBe('b');
		expect(pickWeighted(table, fixedRng(0.999999))).toBe('b');
		const streams: string[] = [];
		pickWeighted(table, { next: (s) => (streams.push(s), 0.5) });
		expect(streams).toEqual(['spawns']);
	});

	it('rejects a table with no positive weight', () => {
		expect(() => pickWeighted([{ value: 'a', weight: 0 }], fixedRng(0))).toThrow(RangeError);
	});

	it('draws a full lineup, ending with the boss when there is one', () => {
		expect(drawLineup(table, 4, fixedRng(0.5))).toEqual(['b', 'b', 'b', 'b']);
		expect(drawLineup(table, 4, fixedRng(0), 'boss')).toEqual(['a', 'a', 'a', 'boss']);
	});
});

describe('estimateAdventure', () => {
	const pool = [
		{ value: foe(), weight: 2 },
		{ value: foe({ maxHp: 20, attack: 6 }), weight: 1 }
	];
	const draw = (rng: Rng) => drawLineup(pool, fights, rng);

	it('matches expectedRun exactly for the same seed and lineup', () => {
		const stats = at(8);
		const e = estimateAdventure(stats, draw, 7, adventure, { runs: 200 });
		const r = expectedRun(combatantFromStats(stats, adventure.combat), draw, 7, adventure, 200);
		expect(e).toMatchObject(r);
	});

	it('replays exactly for a seed and adds time and rewards', () => {
		const a = estimateAdventure(at(8), draw, 3, adventure, { runs: 100, entryCharExp: 10 });
		const b = estimateAdventure(at(8), draw, 3, adventure, { runs: 100, entryCharExp: 10 });
		expect(a).toEqual(b);
		expect(a.runsPerHour).toBeCloseTo(3600 / a.meanSeconds, 10);
		expect(a.perHour.ap).toBeCloseTo(a.perRun.ap * a.runsPerHour, 8);
		expect(a.perHour.statExp.strength).toBeGreaterThan(0);
	});

	it('a strong player wins every run and earns the full payout', () => {
		const lineup = Array.from({ length: fights }, () => foe());
		const e = estimateAdventure(at(50), lineup, 1, adventure, { runs: 20 });
		expect(e.winRate).toBe(1);
		expect(e.perRun.ap).toBe(2 * fights);
		expect(e.perRun.charExp).toBe(100 * fights);
	});

	it('defaults to adventure.estimate.runs and rejects a bad run count', () => {
		const lineup = Array.from({ length: fights }, () => foe());
		expect(estimateAdventure(at(50), lineup, 1, adventure).runs).toBe(adventure.estimate.runs);
		expect(() => estimateAdventure(at(50), lineup, 1, adventure, { runs: 0 })).toThrow(RangeError);
	});

	it('more Agility shortens the run', () => {
		const lineup = Array.from({ length: fights }, () => foe());
		const slow = estimateAdventure({ ...at(50), agility: 0 }, lineup, 1, adventure, { runs: 20 });
		const fast = estimateAdventure(at(50), lineup, 1, adventure, { runs: 20 });
		expect(fast.meanSeconds).toBeLessThan(slow.meanSeconds);
	});
});

describe('input guards', () => {
	it('drawLineup rejects fewer than 1 fight', () => {
		const rng = createSeededRng(1);
		expect(() => drawLineup([{ value: 'a', weight: 1 }], 0, rng, 'boss')).toThrow(RangeError);
	});
	it('pickWeighted rejects negative weights even when the total is positive', () => {
		const rng = createSeededRng(1);
		const entries = [
			{ value: 'a', weight: 2 },
			{ value: 'b', weight: -1 }
		];
		expect(() => pickWeighted(entries, rng)).toThrow(RangeError);
	});
	it('a player who starts at 0 HP loses without acting', () => {
		const combat = loadAdventure().combat;
		const p = combatantFromStats(
			{ strength: 10, agility: 10, willpower: 10, endurance: 10 },
			combat
		);
		const e = { ...p, maxHp: 1 };
		const fight = resolveFight(p, e, createSeededRng(1), combat, { playerHp: 0 });
		expect(fight.winner).toBe('enemy');
		expect(fight.rounds).toBe(0);
	});
});
