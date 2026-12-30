import { gearRulesFor, loadGear, type GearItem, type GearSlot } from '#lib/config/gear.ts';
import type { ItemArtName } from '#lib/data/item-icons.ts';
import type { ARMOR_SLOTS } from '#lib/config/zones.ts';
import { isJewelry, loadJewelry, type JewelryItem, type JewelrySlot } from '#lib/config/jewelry.ts';
import { jewelryScale, jewelryDodge, jewelryRegen } from '#lib/adventure/jewelry.ts';
import { levelScale, masteryCost } from '#lib/adventure/gear.ts';
import { bonusType, type BonusType } from '#lib/adventure/slot-bonus.ts';
import type { LoadoutSlot, OwnedGear, OwnedItem } from '#lib/adventure/arsenal.ts';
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

/** Where an item is worn. An item's own type is named by bonusTypeLabel. */
export function slotLabel(slot: GearSlot | LoadoutSlot): string {
	return slot === 'off-hand' ? 'offhand' : slot.replace('-', ' ');
}

/**
 * An item type's name. Each hand type trains its own mastery, so its name has to
 * tell them apart (operator, 2026-12-28). A switch weapon goes in either hand.
 */
const BONUS_TYPE_NAMES: Partial<Record<BonusType, string>> = {
	'main-hand-heavy': 'slow main',
	'main-hand-normal': 'main',
	'main-hand-light': 'fast main',
	'either-hand': 'switch',
	'off-hand-weapon': 'offhand'
};

export function bonusTypeLabel(type: BonusType): string {
	return BONUS_TYPE_NAMES[type] ?? type.replace('-', ' ');
}

/** Which glyph an item or an empty slot shows (icons/ItemIcon.svelte). */
export type ItemIconName =
	(typeof ARMOR_SLOTS)[number] | JewelrySlot | 'weapon' | 'offhand' | 'shield' | ItemArtName;

export function itemIcon(item: GearItem | JewelryItem): ItemIconName {
	if (item.icon) return item.icon;
	if (isJewelry(item)) return item.slot;
	if (item.slot === 'main-hand' || item.slot === 'either-hand') return 'weapon';
	if (item.slot === 'off-hand') return bonusType(item) === 'shield' ? 'shield' : 'offhand';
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

/**
 * The two gear bonuses' player-facing names (operator, 2026-12-25, 0024 §4). The
 * code and saves call them `mastery` and the slot bonus: what a player reads as
 * expertise is `mastery` here.
 */
export const ITEM_BONUS_NAME = 'expertise';
export const SLOT_BONUS_NAME = 'mastery';

/**
 * A main stat in two parts: the item's own value, and what the slot bonus adds to it
 * (0024 §4). The second is the difference of the two rounded values, so the
 * parts shown always add up to the rounded total, which is what combat uses.
 */
export function mainParts(
	base: number,
	total: number,
	isPercent = false
): { value: string; power: string } {
	const unit = isPercent ? 100 : 1;
	const round = (value: number) => Number((value * unit).toFixed(DECIMALS)) / unit;
	const added = round(total) - round(base);
	return {
		value: bonusText(round(base), isPercent),
		power: round(added) ? bonusText(added, isPercent) : ''
	};
}

/** Mastery EXP it takes an item of a zone to reach a mastery level. */
function masteryTotal(level: number, zoneId: string): number {
	const rules = gearRulesFor(gearRules, zoneId);
	let total = 0;
	for (let at = 0; at < level; at++) total += masteryCost(at, rules);
	return total;
}

/**
 * How far an item's specials are trained toward the most they can reach at its
 * current level (0024 §3: the eventual maximum is never shown).
 */
export function training({ item, level, mastery, masteryInto }: OwnedGear): {
	exp: number;
	goal: number;
	/** 0 to 1 */
	share: number;
	full: boolean;
} {
	const goal = masteryTotal(level, item.zone);
	const exp = masteryTotal(mastery, item.zone) + masteryInto;
	const full = mastery >= level;
	return { exp, goal, share: full ? 1 : exp / goal, full };
}

/**
 * What a gear.yaml `special` is called (operator, 2026-12-25). Jewelry has no
 * mastery: its bonus grows with its level alone (0024 §5).
 */
export const bonusLabel = (owned: OwnedItem) =>
	isJewelry(owned.item) ? 'level bonus' : `${ITEM_BONUS_NAME} bonus`;

/** A slot total, `1,204`. */
export const totalText = (total: number) => formatValue(total, { narrow: true });

/** Main-stat multiplier of an item at a refine level. */
export const refineScale = (level: number) => levelScale(level, gearRules);

/** Every special of a gear item at full expertise, in the order they are listed. */
export function specialValues({ special }: GearItem) {
	const stats = (['flat', 'percent'] as const).flatMap((kind) =>
		combatStats.map(([stat, label]) => ({
			stat: `${kind}-${stat}`,
			label: label as string,
			full: special[kind]?.[stat] ?? 0,
			isPercent: kind === 'percent'
		}))
	);
	const chances = [
		{ stat: 'blockChance', label: 'block chance', full: special.blockChance ?? 0, isPercent: true },
		{
			stat: 'followUpChance',
			label: 'follow-up chance',
			full: special.followUpChance ?? 0,
			isPercent: true
		},
		{ stat: 'dodgeChance', label: 'dodge chance', full: special.dodgeChance ?? 0, isPercent: true },
		{
			stat: 'elemental',
			label: `${special.elemental?.element} chance`,
			full: special.elemental?.chance ?? 0,
			isPercent: true
		}
	];
	return [...stats, ...chances].filter(({ full }) => full);
}

/** An item's bonuses at `scale` of the values in gear.yaml. */
export function itemEffects(values: Partial<Combatant>, scale: number) {
	return combatStats
		.filter(([stat]) => values[stat])
		.map(([stat, label]) => `${bonusText(values[stat]! * scale)} ${label}`)
		.join(' · ');
}

const JEWELRY_LABELS = {
	all: 'all stats',
	...(Object.fromEntries(combatStats) as Record<(typeof combatStats)[number][0], string>),
	dropChance: 'gear drop chance',
	masteryExp: `${ITEM_BONUS_NAME} EXP`,
	statExp: 'adventure stat EXP'
} satisfies Record<keyof JewelryItem['special'], string>;

/**
 * One line per bonus a piece gives at a level: its label and its own value now,
 * `+2.000%`. Main stats also give what the slot's bonus adds, as `power`.
 */
export function jewelryLines(item: JewelryItem, level: number, slotBonus = 0) {
	const scale = jewelryScale(level, jewelryRules);
	const lines = (values: Partial<JewelryItem['special']>, by: number, bonus = 0) =>
		Object.entries(values).map(([stat, value]) => ({
			stat,
			label: JEWELRY_LABELS[stat as keyof typeof JEWELRY_LABELS],
			...mainParts(value * by, value * by * (1 + bonus), true)
		}));
	return {
		main: lines(item.base, scale.main, slotBonus),
		special: lines(item.special, scale.special)
	};
}

/** A piece's chance to heal, in words, or null without one (0027 §2). */
export function regenText(item: JewelryItem, level: number): string | null {
	const regen = jewelryRegen(item, level);
	if (!regen) return null;
	return `${shortPercent(regen.chance)} chance each round to heal ${shortPercent(regen.share)} of your full HP.`;
}

/** A piece's base chance to dodge, in words, or null without one (0030). */
export function dodgeText(item: JewelryItem, level: number): string | null {
	const chance = jewelryDodge(item, level);
	return chance
		? `${shortPercent(chance)} chance to dodge a hit, and more if you are faster.`
		: null;
}

/** Trimmed by hand: "10%", not formatPercent's "10.000%" */
function shortPercent(share: number): string {
	return `${Number((share * 100).toFixed(1))}%`;
}

/** Everything a charm gives now, one line per bonus: a stat it raises twice is added up. */
export function charmLines({ item, level }: { item: JewelryItem; level: number }) {
	const scale = jewelryScale(level, jewelryRules);
	const totals = new Map<keyof typeof JEWELRY_LABELS, number>();
	for (const [values, by] of [
		[item.base, scale.main],
		[item.special, scale.special]
	] as const) {
		for (const [stat, value] of Object.entries(values) as [keyof typeof JEWELRY_LABELS, number][])
			totals.set(stat, (totals.get(stat) ?? 0) + value * by);
	}
	return [...totals].map(([stat, value]) => ({
		stat,
		label: JEWELRY_LABELS[stat],
		value: bonusText(value, true)
	}));
}

/** A run can bring home several of one item: one line each, with how many */
export function countLoot(loot: string[]): [string, number][] {
	const counts = new Map<string, number>();
	for (const item of loot) counts.set(item, (counts.get(item) ?? 0) + 1);
	return [...counts];
}
