/**
 * The slot bonus (design 0024 §4): everything found of one type raises the main
 * stats of the item of that type you wear. A type is an item's slot, except in the
 * hands, where each type of weapon and the shield has its own (operator,
 * 2026-12-26). Derived from item levels, so nothing is saved.
 * Pure, and shared by the game and the balance sim.
 */

import type { GearItem } from '#lib/config/gear.ts';
import { isCharm, isJewelry, type JewelryItem, type JewelrySlot } from '#lib/config/jewelry.ts';
import type { WeaponKindId } from '#lib/config/config-loader.ts';
import type { ARMOR_SLOTS } from '#lib/config/zones.ts';

/** An item type with a bonus of its own. Repeated slots (rings) share one. */
export type BonusType =
	| `main-hand-${WeaponKindId}`
	| 'either-hand'
	| 'off-hand-weapon'
	| 'shield'
	| (typeof ARMOR_SLOTS)[number]
	| JewelrySlot;

export type SlotTotals = Partial<Record<BonusType, number>>;

/** The type an item counts for, whichever hand it is in. */
export function bonusType(item: GearItem | JewelryItem): BonusType {
	if (isJewelry(item)) return item.slot;
	if (item.slot === 'main-hand') return `main-hand-${item.kind!}`;
	// An off-hand item that follows up is a weapon, otherwise a shield (0023)
	if (item.slot === 'off-hand')
		return item.followUpBase === undefined ? 'shield' : 'off-hand-weapon';
	return item.slot;
}

/** The item levels found of each type, worn or not. Jewelry's level is its copies. Charms get none. */
export function slotTotals(
	found: Iterable<{ item: GearItem | JewelryItem; level: number }>
): SlotTotals {
	const totals: SlotTotals = {};
	for (const { item, level } of found) {
		if (isCharm(item)) continue;
		const type = bonusType(item);
		totals[type] = (totals[type] ?? 0) + level;
	}
	return totals;
}

/**
 * What the slot total adds to the worn item's main stats, as a share (0.1 is
 * +10%): the same for every level, with no limit.
 */
export function slotBonus(
	total: number,
	{ slotBonusPerLevel }: { slotBonusPerLevel: number }
): number {
	return slotBonusPerLevel * total;
}
