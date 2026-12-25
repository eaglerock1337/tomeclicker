/**
 * The slot bonus (design 0024 §4): everything found for a slot raises the main
 * stats of whatever is worn in it. Derived from item levels, so nothing is saved.
 * Pure, and shared by the game and the balance sim.
 */

import type { EquipmentSlot, GearSlot } from '#lib/config/gear.ts';
import type { JewelrySlot } from '#lib/config/jewelry.ts';

/** A slot with a bonus of its own. Repeated slots (rings) share one. */
export type BonusSlot = EquipmentSlot | JewelrySlot;

export type SlotTotals = Partial<Record<BonusSlot, number>>;

/**
 * The item levels found for each slot, worn or not. An either-hand weapon fits
 * both hands, so it counts in full for each. Jewelry's level is its copies.
 */
export function slotTotals(
	found: Iterable<{ slot: GearSlot | JewelrySlot; level: number }>
): SlotTotals {
	const totals: SlotTotals = {};
	for (const { slot, level } of found) {
		const fits: readonly BonusSlot[] = slot === 'either-hand' ? ['main-hand', 'off-hand'] : [slot];
		for (const at of fits) totals[at] = (totals[at] ?? 0) + level;
	}
	return totals;
}

/**
 * share x sqrt(slot total / the top level of one item), as a share of the worn
 * item's main stats (0.25 is +25%): one maxed item gives the full share, and the
 * curve pays from the first level and never stops.
 */
export function slotBonus(
	total: number,
	{ slotBonusShare, maxLevel }: { slotBonusShare: number; maxLevel: number }
): number {
	return slotBonusShare * Math.sqrt(total / maxLevel);
}
