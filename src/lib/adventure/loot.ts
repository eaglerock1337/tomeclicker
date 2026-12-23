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
 */
export function rollLoot(
	seed: number,
	pools: readonly (readonly GearItem[])[],
	won: boolean,
	{ drops }: Pick<GearConfig, 'drops'>
): GearItem[] {
	const rng = createSeededRng(seed);
	const pick = <T>(from: readonly T[]): T => from[Math.floor(rng.next('drops') * from.length)];
	const loot: GearItem[] = [];
	for (const pool of pools) {
		if (rng.next('drops') < drops.chancePerKill && pool.length > 0) loot.push(pick(pool));
	}
	// One pick per kill weights the chest by kills
	const sources = pools.filter((pool) => pool.length > 0);
	if (won && sources.length > 0) {
		for (let i = 0; i < drops.chestItems; i++) loot.push(pick(pick(sources)));
	}
	return loot;
}
