import { loadGear, type GearItem, type GearSlot } from '#lib/config/gear.ts';
import type { ARMOR_SLOTS } from '#lib/config/zones.ts';
import { isJewelry, loadJewelry, type JewelryItem, type JewelrySlot } from '#lib/config/jewelry.ts';
import { jewelryScale } from '#lib/adventure/jewelry.ts';
import { levelScale, masteryCost } from '#lib/adventure/gear.ts';
import type { OwnedGear, OwnedItem } from '#lib/managers/adventure-manager.ts';
import type { Combatant } from '#lib/adventure/combat.ts';
import { ALWAYS_EXACT_BELOW, formatPercent, formatValue } from '#lib/utils/format.ts';

export const gearRules = loadGear();
export const jewelryRules = loadJewelry();

export const combatStats = [
	['maxHp', 'max HP'],
	['attack', 'attack'],
	['defense', 'defense'],
	['speed', 'speed']
] as const satisfies readonly [keyof Combatant, string][];

export function slotLabel(slot: GearSlot | JewelrySlot): string {
	return slot.replace('-', ' ');
}

/** Which glyph an item or an empty slot shows (icons/ItemIcon.svelte). */
export type ItemIconName =
	(typeof ARMOR_SLOTS)[number] | JewelrySlot | 'weapon' | 'offhand' | 'shield';

export function itemIcon(item: GearItem | JewelryItem): ItemIconName {
	if (isJewelry(item)) return item.slot;
	if (item.slot === 'main-hand' || item.slot === 'either-hand') return 'weapon';
	// An off-hand item that follows up is a weapon, otherwise a shield (0023)
	if (item.slot === 'off-hand') return item.followUpBase === undefined ? 'shield' : 'offhand';
	return item.slot;
}

/** Three places, so one item level or a new item's special visibly moves (operator, 2026-12-24) */
const DECIMALS = 3;
const wholeStat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const fractionalStat = new Intl.NumberFormat(undefined, {
	minimumFractionDigits: DECIMALS,
	maximumFractionDigits: DECIMALS
});

/** Whole numbers stay bare; anything else keeps every place, so its width holds as it grows. */
export function formatCombatStat(value: number): string {
	if (Math.abs(value) >= ALWAYS_EXACT_BELOW) return formatValue(value, { narrow: true });
	const rounded = Number(value.toFixed(DECIMALS));
	return (Number.isInteger(rounded) ? wholeStat : fractionalStat).format(rounded);
}

export function valueText(value: number, isPercent = false): string {
	return isPercent ? formatPercent(value, DECIMALS) : formatCombatStat(value);
}

export function bonusText(value: number, isPercent = false): string {
	return `+${valueText(value, isPercent)}`;
}

/** Mastery EXP it takes to reach a mastery level. */
function masteryTotal(level: number): number {
	let total = 0;
	for (let at = 0; at < level; at++) total += masteryCost(at, gearRules);
	return total;
}

/**
 * How far an item's specials are trained toward the most they can reach at its
 * current level (0024 §3: the eventual maximum is never shown).
 */
export function training({ level, mastery, masteryInto }: OwnedGear): {
	exp: number;
	goal: number;
	/** 0 to 1 */
	share: number;
	full: boolean;
} {
	const goal = masteryTotal(level);
	const exp = masteryTotal(mastery) + masteryInto;
	const full = mastery >= level;
	return { exp, goal, share: full ? 1 : exp / goal, full };
}

/**
 * What a gear.yaml `special` is called (operator, 2026-12-25). Jewelry has no
 * mastery: its bonus grows with its level alone (0024 §5).
 */
export const bonusLabel = (owned: OwnedItem) =>
	isJewelry(owned.item) ? 'level bonus' : 'mastery bonus';

/** The slot bonus's player-facing name, the operator's choice (0024 §4), here alone. */
export const SLOT_BONUS_NAME = 'expertise';

/** A slot total, `1,204`. */
export const totalText = (total: number) => formatValue(total, { narrow: true });

/** Main-stat multiplier of an item at a refine level. */
export const refineScale = (level: number) => levelScale(level, gearRules);

/** An item's bonuses at `scale` of the values in gear.yaml. */
export function itemEffects(values: Partial<Combatant>, scale: number, isPercent = false) {
	return combatStats
		.filter(([stat]) => values[stat])
		.map(([stat, label]) => `${bonusText(values[stat]! * scale, isPercent)} ${label}`)
		.join(' · ');
}

const JEWELRY_LABELS = {
	all: 'all stats',
	...(Object.fromEntries(combatStats) as Record<(typeof combatStats)[number][0], string>),
	dropChance: 'gear drop chance',
	masteryExp: 'mastery EXP',
	statExp: 'adventure stat EXP'
} satisfies Record<keyof JewelryItem['special'], string>;

/**
 * One line per bonus a piece gives at a level: its label and value now, `+2.000%`.
 * Main stats take the slot's bonus.
 */
export function jewelryLines(item: JewelryItem, level: number, slotBonus = 0) {
	const scale = jewelryScale(level, jewelryRules);
	const lines = (values: Partial<JewelryItem['special']>, by: number) =>
		Object.entries(values).map(([stat, value]) => ({
			stat,
			label: JEWELRY_LABELS[stat as keyof typeof JEWELRY_LABELS],
			value: bonusText(value * by, true)
		}));
	return {
		main: lines(item.base, scale.main * (1 + slotBonus)),
		special: lines(item.special, scale.special)
	};
}
