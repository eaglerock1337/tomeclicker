/**
 * What gear a run drops (design 0024 §1, rules from 0006 §4 and 0017).
 *
 * Pure. Rolled from the run's own seed when it ends, so nothing pending is
 * saved: a reload mid-run replays to the same loot. The `drops` stream keeps
 * these rolls apart from the fights.
 */
import type { GearConfig, GearItem } from '#lib/config/gear.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

/**
 * Items found on a run, in the order they fell, chest last. `pools` holds, per
 * kill in fight order, the items that enemy can drop (empty for one with none).
 * The caller leaves out a defeat, which forfeits everything (0017).
 * `chances`, per kill, replaces the configured drop chance: the sim's drop
 * multipliers and its boss jewelry, which has rates of its own.
 */
export function rollLoot<T = GearItem>(
	seed: number,
	pools: readonly (readonly T[])[],
	won: boolean,
	{ drops }: Pick<GearConfig, 'drops'>,
	chances?: readonly number[]
): T[] {
	const rng = createSeededRng(seed);
	const pick = <U>(from: readonly U[]): U => from[Math.floor(rng.next('drops') * from.length)];
	const loot: T[] = [];
	for (const [i, pool] of pools.entries()) {
		const chance = chances?.[i] ?? drops.chancePerKill;
		if (rng.next('drops') < chance && pool.length > 0) loot.push(pick(pool));
	}
	// One pick per kill weights the chest by kills
	const sources = pools.filter((pool) => pool.length > 0);
	if (won && sources.length > 0) {
		for (let i = 0; i < drops.chestItems; i++) loot.push(pick(pick(sources)));
	}
	return loot;
}
