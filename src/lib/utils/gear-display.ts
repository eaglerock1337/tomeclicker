import { loadGear, type GearSlot } from '#lib/config/gear.ts';
import { levelScale } from '#lib/adventure/gear.ts';
import type { Combatant } from '#lib/adventure/combat.ts';
import { ALWAYS_EXACT_BELOW, formatPercent, formatValue } from '#lib/utils/format.ts';

export const gearRules = loadGear();

export const combatStats = [
	['maxHp', 'max HP'],
	['attack', 'attack'],
	['defense', 'defense'],
	['speed', 'speed']
] as const satisfies readonly [keyof Combatant, string][];

export function slotLabel(slot: GearSlot): string {
	return slot.replace('-', ' ');
}

const fractionalStat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatCombatStat(value: number): string {
	return Math.abs(value) < ALWAYS_EXACT_BELOW
		? fractionalStat.format(value)
		: formatValue(value, { narrow: true });
}

export function bonusText(value: number, isPercent = false): string {
	return `+${isPercent ? formatPercent(value, 2) : formatCombatStat(value)}`;
}

/** Main-stat multiplier of an item at a refine level. */
export const refineScale = (level: number) => levelScale(level, gearRules);

/** An item's bonuses at `scale` of the values in gear.yaml. */
export function itemEffects(values: Partial<Combatant>, scale: number, isPercent = false) {
	return combatStats
		.filter(([stat]) => values[stat])
		.map(([stat, label]) => `${bonusText(values[stat]! * scale, isPercent)} ${label}`)
		.join(' · ');
}
