/**
 * What an adventure run pays (design 0006 §8, §8a, §8b, §10).
 *
 * Pure. Enemies carry basic stat blocks plus their rewards (0006 §11: "basic
 * stat blocks for enemies for now"). A won run pays everything its enemies
 * give. A death keeps the stat EXP of every enemy already beaten that run
 * but loses the run's AP and character EXP, and the entry cost (0006 §8a,
 * §8b). Loot is not modelled yet (0006 §4 drop tables are open).
 */

import type { Combatant, PhysicalStats, RunResult } from '#lib/adventure/combat.ts';

export type PhysicalStat = keyof PhysicalStats;

/** The four physical stats, in display order (0006 §1). */
export const PHYSICAL_STATS: readonly PhysicalStat[] = [
	'strength',
	'agility',
	'willpower',
	'endurance'
];

/** What one kill gives. */
export interface EnemyRewards {
	/** Stat EXP per stat (0006 §10: straight from kills, by the area's favoured stats) */
	statExp: Partial<Record<PhysicalStat, number>>;
	/** Character EXP, paid only if the run is won (0006 §8b) */
	charExp: number;
	/** Adventure points, paid only if the run is won (0006 §8a) */
	ap: number;
}

/** An enemy: a combat stat block plus its rewards. */
export interface Enemy extends Combatant {
	rewards: EnemyRewards;
}

/** A run's payout. */
export interface RunRewards {
	statExp: Record<PhysicalStat, number>;
	/** Net character EXP: the kills' EXP minus the entry cost on a win, minus the entry cost on a death */
	charExp: number;
	ap: number;
}

export function emptyRewards(): RunRewards {
	return { statExp: { strength: 0, agility: 0, willpower: 0, endurance: 0 }, charExp: 0, ap: 0 };
}

/**
 * Totals what a run pays. `enemies` is the run's lineup in fight order; only
 * the first `fightsWon` of them were beaten.
 */
export function runRewards(
	enemies: readonly Pick<Enemy, 'rewards'>[],
	run: Pick<RunResult, 'won' | 'fightsWon'>,
	entryCharExp = 0
): RunRewards {
	const total = emptyRewards();
	let charExp = 0;
	let ap = 0;
	for (const enemy of enemies.slice(0, run.fightsWon)) {
		for (const stat of PHYSICAL_STATS) total.statExp[stat] += enemy.rewards.statExp[stat] ?? 0;
		charExp += enemy.rewards.charExp;
		ap += enemy.rewards.ap;
	}
	total.charExp = (run.won ? charExp : 0) - entryCharExp;
	total.ap = run.won ? ap : 0;
	return total;
}

/** Adds `b × scale` into `a`, in place. */
export function addRewards(a: RunRewards, b: RunRewards, scale = 1): RunRewards {
	for (const stat of PHYSICAL_STATS) a.statExp[stat] += b.statExp[stat] * scale;
	a.charExp += b.charExp * scale;
	a.ap += b.ap * scale;
	return a;
}
