/**
 * Spawn draws (design 0006 §8a): each area draws its run's enemies from the
 * zone's pool with its own weights, and area 5's run ends with the zone boss.
 * Draws use the `spawns` RNG stream, so the spawn table can change without
 * shifting the combat rolls. The roaming boss has a stream of its own.
 */

import type { Rng } from '#lib/utils/rng.ts';

export interface Weighted<T> {
	value: T;
	weight: number;
}

/** Picks one entry with probability proportional to its weight. */
export function pickWeighted<T>(entries: readonly Weighted<T>[], rng: Rng): T {
	for (const e of entries) {
		// A negative weight could still leave a positive total and skew every roll
		if (!Number.isFinite(e.weight) || e.weight < 0) {
			throw new RangeError(`pickWeighted needs finite weights >= 0, got ${e.weight}`);
		}
	}
	const total = entries.reduce((sum, e) => sum + e.weight, 0);
	if (!(total > 0)) throw new RangeError('pickWeighted needs at least one positive weight');
	let roll = rng.next('spawns') * total;
	for (const e of entries) {
		roll -= e.weight;
		if (roll < 0) return e.value;
	}
	// Floating-point leftovers land on the last positive entry
	return entries.filter((e) => e.weight > 0).at(-1)!.value;
}

/**
 * Draws a run's lineup: `fights` weighted draws, the last replaced by the
 * boss when there is one.
 */
export function drawLineup<T>(
	spawns: readonly Weighted<T>[],
	fights: number,
	rng: Rng,
	boss?: T
): T[] {
	if (!Number.isInteger(fights) || fights < 1) {
		throw new RangeError(`drawLineup needs at least 1 fight, got ${fights}`);
	}
	const draws = boss === undefined ? fights : fights - 1;
	const lineup = Array.from({ length: draws }, () => pickWeighted(spawns, rng));
	if (boss !== undefined) lineup.push(boss);
	return lineup;
}

/**
 * Lets the roaming boss take one fight of a lineup (0006 §8a): each fight rolls
 * `chance` in turn, and the first hit replaces that enemy. At most one a run. A
 * lineup ending in the zone boss keeps it: `protectLast` leaves that fight out.
 */
export function placeRoamingBoss<T>(
	lineup: readonly T[],
	roamingBoss: T,
	chance: number,
	rng: Rng,
	protectLast = false
): T[] {
	const open = protectLast ? lineup.length - 1 : lineup.length;
	const at = chance > 0 ? lineup.findIndex((_, i) => i < open && rng.next('roaming') < chance) : -1;
	return at < 0 ? [...lineup] : lineup.with(at, roamingBoss);
}

/** Chance that a run with this many open fights meets the roaming boss. */
export function roamingRunChance(chance: number, openFights: number): number {
	return 1 - (1 - chance) ** openFights;
}
