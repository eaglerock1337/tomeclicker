/**
 * What worn jewelry gives (design 0024 §5). Pure, and shared by the game and the
 * balance sim. A piece has no refining and no mastery: its level is its drop count.
 */

import type { Combatant, Regen } from '#lib/adventure/combat.ts';
import type { GearBonuses } from '#lib/adventure/gear.ts';
import {
	ECONOMY_STATS,
	type EconomyStat,
	type JewelryConfig,
	type JewelryItem
} from '#lib/config/jewelry.ts';

const combatStats = ['maxHp', 'attack', 'defense', 'speed'] as const;

type Curves = Pick<JewelryConfig, 'maxLevel' | 'statScaleAtMax' | 'specialExponent'>;

export interface WornJewelry {
	item: JewelryItem;
	level: number;
	/** What its slot adds to its main stats (slot-bonus.ts). Default: none */
	slotBonus?: number;
}

export type EconomyBonuses = Record<EconomyStat, number>;

/** A piece's level is its drop count, up to the cap (0006 §7). */
export function jewelryLevel(drops: number, { maxLevel }: { maxLevel: number }): number {
	return Math.min(maxLevel, drops);
}

/** Main-stat multiplier at a level, and the share of its full specials a piece pays. */
export function jewelryScale(level: number, rules: Curves): { main: number; special: number } {
	return {
		main: 1 + ((rules.statScaleAtMax - 1) * (level - 1)) / (rules.maxLevel - 1),
		special: (level / rules.maxLevel) ** rules.specialExponent
	};
}

/**
 * A piece with its set's bonus: every found piece of the set adds the one stat it favors
 * to the others' specials, so each of 4 pizza slices boosts 4 stats (0024 §6).
 */
export function withSet(item: JewelryItem, found: readonly JewelryItem[]): JewelryItem {
	const others = found.filter(
		(other) => item.set && other.set === item.set && other.id !== item.id
	);
	if (others.length === 0) return item;
	const special = { ...item.special };
	for (const other of others) {
		for (const stat of combatStats) {
			const extra = other.special[stat];
			if (extra) special[stat] = (special[stat] ?? 0) + extra;
		}
	}
	return { ...item, special };
}

/** A piece's chance to heal at a level, if it has one (0027 §2). */
export function jewelryRegen({ regen }: JewelryItem, level: number): Regen | undefined {
	if (!regen) return undefined;
	return { share: regen.share, chance: chanceAt(regen, level) };
}

/** A piece's base chance to dodge at a level: 0 if it has none (0030). */
export function jewelryDodge({ dodge }: JewelryItem, level: number): number {
	return dodge ? chanceAt(dodge, level) : 0;
}

function chanceAt(
	{ chance, chancePerLevel, maxChance }: NonNullable<JewelryItem['dodge']>,
	level: number
): number {
	return Math.min(maxChance, chance + chancePerLevel * (level - 1));
}

/** What one piece gives at a level, all of it in shares (0.02 is +2%). */
export function jewelryBonus({ item, level, slotBonus = 0 }: WornJewelry, rules: Curves) {
	const scale = jewelryScale(level, rules);
	const { special } = scale;
	const main = scale.main * (1 + slotBonus);
	const share = (stat: (typeof combatStats)[number]) =>
		main * ((item.base.all ?? 0) + (item.base[stat] ?? 0)) +
		special * ((item.special.all ?? 0) + (item.special[stat] ?? 0));
	return {
		percent: Object.fromEntries(combatStats.map((s) => [s, share(s)])) as unknown as Combatant,
		economy: Object.fromEntries(
			ECONOMY_STATS.map((s) => [s, special * (item.special[s] ?? 0)])
		) as EconomyBonuses
	};
}

/** Everything worn, added up: bonuses in gear's shape, and the capped economy specials. */
export function jewelryTotals(
	worn: readonly WornJewelry[],
	rules: Curves & Pick<JewelryConfig, 'caps'>
): { bonuses: GearBonuses; economy: EconomyBonuses } {
	const none = () => ({ maxHp: 0, attack: 0, defense: 0, speed: 0 });
	const bonuses: GearBonuses = { flat: none(), percent: none() };
	const economy: EconomyBonuses = { dropChance: 0, masteryExp: 0, statExp: 0 };
	const items = worn.map(({ item }) => item);
	for (const piece of worn) {
		const bonus = jewelryBonus({ ...piece, item: withSet(piece.item, items) }, rules);
		for (const stat of combatStats) bonuses.percent[stat] += bonus.percent[stat];
		for (const stat of ECONOMY_STATS) economy[stat] += bonus.economy[stat];
		// One regen: only the zone 1 amulet has it, and there is one amulet slot
		const regen = jewelryRegen(piece.item, piece.level);
		if (regen) bonuses.regen = regen;
		const dodge = jewelryDodge(piece.item, piece.level);
		if (dodge) bonuses.dodge = (bonuses.dodge ?? 0) + dodge;
	}
	// Drop chance is capped on the chance it makes (rollRunLoot), these on their sum
	economy.masteryExp = Math.min(rules.caps.masteryExp, economy.masteryExp);
	economy.statExp = Math.min(rules.caps.statExp, economy.statExp);
	return { bonuses, economy };
}
