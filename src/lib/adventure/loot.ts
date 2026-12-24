/**
 * What gear a run drops (design 0024 §1, rules from 0006 §4 and 0017).
 *
 * Pure. Rolled from the run's own seed when it ends, so nothing pending is
 * saved: a reload mid-run replays to the same loot. The `drops` stream keeps
 * these rolls apart from the fights.
 */
import { ROAMING_BOSS_ID } from '#lib/adventure/areas.ts';
import type { GearConfig, GearItem } from '#lib/config/gear.ts';
import type { JewelryConfig, JewelryItem, JewelrySource } from '#lib/config/jewelry.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

/**
 * Items found on a run, in the order they fell, chest last. `pools` holds, per
 * kill in fight order, the items that enemy can drop (empty for one with none).
 * The caller leaves out a defeat, which forfeits everything (0017).
 * `chances`, per kill, replaces the configured drop chance: a drop chance
 * special, and boss jewelry, which has rates of its own.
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

/** Keeps jewelry's rolls off the stream rollLoot draws from the same run seed. */
const JEWELRY_SEED_SALT = 0x6a65776c;

/** Which kills can drop a piece. */
export function dropsFrom(source: JewelrySource, enemyId: string): boolean {
	return (
		source === 'any' ||
		(enemyId === 'boss' && source !== 'roaming-boss') ||
		(enemyId === ROAMING_BOSS_ID && source !== 'zone-boss')
	);
}

/**
 * Everything a run brings home: gear and the chest by rollLoot's rules, then each
 * jewelry piece's own roll per kill (0024 §5). `dropBonus` is the worn drop chance
 * special: it moves regular enemies' gear only, never jewelry or the chest.
 */
export function rollRunLoot(
	seed: number,
	/** The run's kills in fight order, each with the gear its enemy can drop */
	kills: readonly { id: string; gear: readonly GearItem[] }[],
	won: boolean,
	dropBonus: number,
	zoneId: string,
	gear: Pick<GearConfig, 'drops'>,
	jewelry: Pick<JewelryConfig, 'bossInChest' | 'caps' | 'items'>
): (GearItem | JewelryItem)[] {
	const pieces = jewelry.items.filter((item) => item.zone === zoneId);
	const inChest = jewelry.bossInChest
		? pieces.filter((item) => item.source !== 'any' && item.chest !== false)
		: [];
	const pools = kills.map(({ id, gear }) => [
		...gear,
		...inChest.filter((item) => dropsFrom(item.source, id))
	]);
	const base = gear.drops.chancePerKill;
	const chance = Math.min(Math.max(base, jewelry.caps.dropChancePerKill), base * (1 + dropBonus));
	// A boss's jewelry rolls below at its own rates, so it gets no gear roll here
	const chances = kills.map((kill) => (kill.gear.length > 0 ? chance : 0));
	const loot = rollLoot<GearItem | JewelryItem>(seed, pools, won, gear, chances);
	const rng = createSeededRng((seed ^ JEWELRY_SEED_SALT) >>> 0);
	for (const { id } of kills) {
		for (const item of pieces) {
			if (dropsFrom(item.source, id) && rng.next('drops') < item.chancePerKill) loot.push(item);
		}
	}
	return loot;
}
