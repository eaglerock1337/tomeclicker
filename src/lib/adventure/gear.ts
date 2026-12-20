import type { Combatant } from '#lib/adventure/combat.ts';
import type { EquipmentSlot, GearConfig, GearItem } from '#lib/config/gear.ts';
import { ARMOR_SLOTS } from '#lib/config/zones.ts';

export interface EquippedGear {
	item: GearItem;
	level: number;
}

export interface GearBonuses {
	flat: Combatant;
	percent: Combatant;
}

const combatStats = ['maxHp', 'attack', 'defense', 'speed'] as const;

function emptyBonuses(): Combatant {
	return { maxHp: 0, attack: 0, defense: 0, speed: 0 };
}

/** Fit fixed slots first so a flexible weapon cannot block another item. */
export function fitGear<T extends { slot: GearItem['slot'] }>(
	items: readonly T[]
): Partial<Record<EquipmentSlot, T>> | undefined {
	const equipped: Partial<Record<EquipmentSlot, T>> = {};
	const flexible: T[] = [];
	for (const item of items) {
		if (item.slot === 'either-hand') {
			flexible.push(item);
		} else {
			if (equipped[item.slot]) return undefined;
			equipped[item.slot] = item;
		}
	}
	for (const item of flexible) {
		if (!equipped['main-hand']) equipped['main-hand'] = item;
		else if (!equipped['off-hand']) equipped['off-hand'] = item;
		else return undefined;
	}
	return equipped;
}

export function gearBonuses(loadout: readonly EquippedGear[], config: GearConfig): GearBonuses {
	if (
		new Set(loadout.map(({ item }) => `${item.zone}/${item.id}`)).size !== loadout.length ||
		!fitGear(loadout.map(({ item }) => item))
	) {
		throw new RangeError('gear loadout has duplicate pieces or occupied slots');
	}
	const flat = emptyBonuses();
	const percent = emptyBonuses();
	const levelScale = (level: number) => 1 + config.growthPerLevel * (level - 1);
	const setLevels = new Map<GearItem['slot'], number>();
	for (const { item, level } of loadout) {
		if (!Number.isInteger(level) || level < 1 || level > config.maxLevel) {
			throw new RangeError(`invalid gear level ${level} for ${item.id}`);
		}
		const scale = levelScale(level);
		for (const stat of combatStats) {
			flat[stat] += scale * ((item.base[stat] ?? 0) + (item.special.flat?.[stat] ?? 0));
			percent[stat] += scale * (item.special.percent?.[stat] ?? 0);
		}
		if (item.zone === config.zone) setLevels.set(item.slot, level);
	}
	if (ARMOR_SLOTS.every((slot) => setLevels.has(slot))) {
		const lowest = Math.min(...ARMOR_SLOTS.map((slot) => setLevels.get(slot)!));
		for (const stat of combatStats) {
			percent[stat] += config.armorSetPercentPerStat * levelScale(lowest);
		}
	}
	return { flat, percent };
}

export function applyGear(player: Combatant, bonuses: GearBonuses): Combatant {
	const result = { ...player };
	for (const stat of combatStats) {
		result[stat] = (player[stat] + bonuses.flat[stat]) * (1 + bonuses.percent[stat]);
	}
	return result;
}
