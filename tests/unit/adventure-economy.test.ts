import { describe, it, expect } from 'vitest';
import {
	expectedRun,
	combatantFromStats,
	resolveFight,
	type PhysicalStats
} from '#lib/adventure/combat.ts';
import { unarmedCombatant } from '#lib/adventure/gear.ts';
import { estimateAdventure } from '#lib/adventure/estimate.ts';
import { addRewards, emptyRewards, runRewards, type Enemy } from '#lib/adventure/rewards.ts';
import { drawLineup, pickWeighted } from '#lib/adventure/spawns.ts';
import {
	roundSeconds,
	meanEnemySpeed,
	runSeconds,
	runTimeFromEstimate,
	prepareSeconds,
	recoverSeconds,
	defeatRecoverSeconds
} from '#lib/adventure/time.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

const adventure = loadAdventure();
const time = adventure.time;
it('holds early rounds steady and ramps to the late game floor', () => {
	expect([1, 5, 15, 25, 100].map((speed) => roundSeconds(speed, time))).toEqual([
		5, 5, 3.75, 2.5, 2.5
	]);
});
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

describe('run time (0006 §11, §14)', () => {
	it('loads the time block and rejects bad values, naming the path', () => {
		const bad = structuredClone(adventure);
		bad.time.secondsPerRound = 0;
		expect(() => loadAdventureFromData(bad)).toThrow(/time\.secondsPerRound/);
		const extra = structuredClone(adventure) as unknown as { time: Record<string, unknown> };
		extra.time.typo = 1;
		expect(() => loadAdventureFromData(extra)).toThrow(/invalid adventure configuration/);
	});

	it('each phase falls linearly from its base at a speed ratio of 1 to base × minShare at maxSpeedRatio', () => {
		const { maxSpeedRatio, minShare } = time.phaseSpeed;
		const at = (player: number, enemyMean: number) => ({
			prepare: prepareSeconds({ player, enemyMean }, time),
			recover: recoverSeconds({ player, enemyMean }, time)
		});
		const prep = time.prepare.baseSeconds;
		const rec = time.recover.baseSeconds;
		// §14: about 30 s each, placeholders; gamey-boi round 4: 15 s at r >= 3
		expect([prep, rec, maxSpeedRatio, minShare]).toEqual([30, 30, 3, 0.5]);
		// Equal or slower than the area: no saving
		expect(at(10, 10)).toEqual({ prepare: prep, recover: rec });
		expect(at(2, 10)).toEqual({ prepare: prep, recover: rec });
		// Halfway up the ratio range: halfway down to the floor
		expect(at(20, 10).prepare).toBeCloseTo(prep * 0.75, 12);
		expect(at(20, 10).recover).toBeCloseTo(rec * 0.75, 12);
		// Past maxSpeedRatio nothing more is saved
		expect(at(30, 10).prepare).toBeCloseTo(prep * minShare, 12);
		expect(at(1e9, 10).recover).toBeCloseTo(rec * minShare, 12);
	});

	it('the phases are scale-free, guard zero and negative speeds, and take an upgrade multiplier', () => {
		const { baseSeconds: prep } = time.prepare;
		const floor = prep * time.phaseSpeed.minShare;
		expect(prepareSeconds({ player: 250, enemyMean: 100 }, time)).toBeCloseTo(
			prepareSeconds({ player: 2.5, enemyMean: 1 }, time),
			12
		);
		// A zero-speed area counts as the largest ratio; a zero or negative player as 1
		expect(prepareSeconds({ player: 5, enemyMean: 0 }, time)).toBeCloseTo(floor, 12);
		expect(prepareSeconds({ player: 0, enemyMean: 0 }, time)).toBe(prep);
		expect(prepareSeconds({ player: -5, enemyMean: 10 }, time)).toBe(prep);
		// The seam for a later upgrade: scales both, 0 removes them, negatives count as 0
		const speeds = { player: 5, enemyMean: 4 };
		expect(prepareSeconds(speeds, time, 0.5)).toBeCloseTo(prepareSeconds(speeds, time) / 2, 12);
		expect(recoverSeconds(speeds, time, 0)).toBe(0);
		expect(recoverSeconds(speeds, time, -3)).toBe(0);
	});

	it('meanEnemySpeed is the spawn-weighted mean', () => {
		const spawns = [
			{ value: { speed: 2 }, weight: 1 },
			{ value: { speed: 6 }, weight: 3 }
		];
		// (1 × 2 + 3 × 6) / 4
		expect(meanEnemySpeed(spawns)).toBe(5);
		expect(() => meanEnemySpeed([{ value: { speed: 2 }, weight: 0 }])).toThrow(RangeError);
	});

	it('a won run is prepare + rounds × secondsPerRound + recover', () => {
		const speeds = { player: 5, enemyMean: 4 };
		const s = runSeconds({ rounds: 30, won: true }, speeds, time);
		expect(s).toBeCloseTo(
			prepareSeconds(speeds, time) + 30 * time.secondsPerRound + recoverSeconds(speeds, time),
			10
		);
		// The upgrade seam removes the phases
		expect(runSeconds({ rounds: 30, won: true }, speeds, time, 0)).toBeCloseTo(
			30 * time.secondsPerRound,
			10
		);
	});

	it('a loss recovers for R × (1 + extraShare × decay), longer than a return (0021 §6)', () => {
		const speeds = { player: 5, enemyMean: 4 };
		const R = recoverSeconds(speeds, time);
		const share = time.defeatRecover.extraShare;
		expect(defeatRecoverSeconds(speeds, time)).toBeCloseTo(R * (1 + share), 10);
		expect(defeatRecoverSeconds(speeds, time, 1, 0.5)).toBeCloseTo(R * (1 + share * 0.5), 10);
		// Fully decayed it is a plain return, never shorter
		expect(defeatRecoverSeconds(speeds, time, 1, 0)).toBeCloseTo(R, 10);
		expect(runSeconds({ rounds: 30, won: false }, speeds, time)).toBeCloseTo(
			prepareSeconds(speeds, time) + 30 * time.secondsPerRound + defeatRecoverSeconds(speeds, time),
			10
		);
	});

	it('mean time is linear in the mean rounds, and runs/hour is its inverse', () => {
		const speeds = { player: 5, enemyMean: 4 };
		const t = runTimeFromEstimate({ meanRounds: 20, winRate: 1 }, speeds, time);
		const expected = runSeconds({ rounds: 20, won: true }, speeds, time);
		expect(t.meanSeconds).toBeCloseTo(expected, 10);
		expect(t.runsPerHour).toBeCloseTo(3600 / expected, 10);
	});

	it('mean time mixes the return and the defeat recovery by win rate', () => {
		const speeds = { player: 5, enemyMean: 4 };
		const none = runTimeFromEstimate({ meanRounds: 20, winRate: 0 }, speeds, time).meanSeconds;
		const half = runTimeFromEstimate({ meanRounds: 20, winRate: 0.5 }, speeds, time).meanSeconds;
		expect(none).toBeCloseTo(runSeconds({ rounds: 20, won: false }, speeds, time), 10);
		const gap = recoverSeconds(speeds, time) - defeatRecoverSeconds(speeds, time);
		expect(half - none).toBeCloseTo(0.5 * gap, 10);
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
	// pool's spawn-weighted mean speed: both enemies are speed 2
	const drawn = { meanEnemySpeed: 2 };

	it('matches expectedRun exactly for the same seed and lineup', () => {
		const stats = at(8);
		const e = estimateAdventure(stats, draw, 7, adventure, { runs: 200, ...drawn });
		// The estimate's player is the unarmed 0023 combatant (default kind range), same as live
		const r = expectedRun(unarmedCombatant(stats, adventure), draw, 7, adventure, 200);
		expect(e).toMatchObject(r);
	});

	it('replays exactly for a seed and adds time and rewards', () => {
		const a = estimateAdventure(at(8), draw, 3, adventure, {
			runs: 100,
			entryCharExp: 10,
			...drawn
		});
		const b = estimateAdventure(at(8), draw, 3, adventure, {
			runs: 100,
			entryCharExp: 10,
			...drawn
		});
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

	it('takes the mean enemy speed from a fixed lineup, and needs it for a drawn one', () => {
		const lineup = Array.from({ length: fights }, () => foe());
		const fixed = estimateAdventure(at(50), lineup, 1, adventure, { runs: 10 });
		const given = estimateAdventure(at(50), lineup, 1, adventure, {
			runs: 10,
			meanEnemySpeed: foe().speed
		});
		expect(fixed).toEqual(given);
		expect(() => estimateAdventure(at(50), draw, 1, adventure, { runs: 10 })).toThrow(RangeError);
	});

	it('plays a player override instead of the stat-derived block', () => {
		const lineup = Array.from({ length: fights }, () => foe());
		const stats = at(4);
		const base = unarmedCombatant(stats, adventure);
		const plain = estimateAdventure(stats, lineup, 1, adventure, { runs: 20 });
		const same = estimateAdventure(stats, lineup, 1, adventure, { runs: 20, player: base });
		expect(same).toEqual(plain);
		// Attack 4 against 10 HP and 1 defense takes 3 hits; ×5 attack takes 1
		const boosted = estimateAdventure(stats, lineup, 1, adventure, {
			runs: 20,
			player: { ...base, attack: base.attack * 5 }
		});
		expect(boosted.meanRounds).toBeLessThan(plain.meanRounds);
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
