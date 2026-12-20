import { z } from 'zod';
import { ARMOR_SLOTS, loadZones, type ZonesConfig } from '#lib/config/zones.ts';
import gearYaml from './gear.yaml';

const handSlots = ['main-hand', 'off-hand', 'either-hand'] as const;
const bonusStats = z.enum(['maxHp', 'attack', 'defense', 'speed']);
const modifiers = z.partialRecord(bonusStats, z.number().positive());
const special = z
	.object({ flat: modifiers.optional(), percent: modifiers.optional() })
	.strict()
	.refine(
		({ flat = {}, percent = {} }) => Object.keys(flat).length + Object.keys(percent).length > 0,
		'expected at least one magical bonus'
	);
const piece = z
	.object({ base: modifiers.refine((base) => Object.keys(base).length > 0), special })
	.strict();
const gearFile = z
	.object({
		zone: z.string(),
		maxLevel: z.number().int().positive(),
		growthPerLevel: z.number().nonnegative(),
		armorSetPercentPerStat: z.number().nonnegative(),
		items: z.record(
			z.string(),
			z
				.object({
					hand: piece.extend({ slot: z.enum(handSlots), name: z.string().min(1).optional() }),
					armor: piece
				})
				.strict()
		)
	})
	.strict();

export type GearSlot = (typeof ARMOR_SLOTS)[number] | (typeof handSlots)[number];
export type EquipmentSlot = Exclude<GearSlot, 'either-hand'>;
export type GearItem = z.infer<typeof piece> & {
	id: string;
	name: string;
	zone: string;
	enemyId: string;
	slot: GearSlot;
};
export type GearConfig = Omit<z.infer<typeof gearFile>, 'items'> & { items: GearItem[] };

export function loadGearFromData(data: unknown, world: ZonesConfig = loadZones()): GearConfig {
	const parsed = gearFile.safeParse(data);
	if (!parsed.success) {
		throw new Error(
			`invalid gear configuration: ${parsed.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: parsed.error }
		);
	}
	const { items, ...rules } = parsed.data;
	const zone = world.zones.find((zone) => zone.id === rules.zone);
	if (!zone) throw new Error(`invalid gear configuration: unknown zone ${rules.zone}`);

	for (const id of Object.keys(items)) {
		if (!Object.hasOwn(zone.enemies, id)) {
			throw new Error(`invalid gear configuration: unknown regular enemy ${id}`);
		}
	}
	return {
		...rules,
		items: Object.entries(zone.enemies).flatMap(([enemyId, enemy]): GearItem[] => {
			if (!Object.hasOwn(items, enemyId)) {
				throw new Error(`invalid gear configuration: missing items for ${enemyId}`);
			}
			const { hand, armor } = items[enemyId];
			return [
				{
					...hand,
					name: hand.name ?? enemy.items.hand.name,
					id: `${enemyId}/hand`,
					zone: zone.id,
					enemyId
				},
				{
					...armor,
					name: enemy.items.armor.name,
					slot: enemy.items.armor.slot,
					id: `${enemyId}/armor`,
					zone: zone.id,
					enemyId
				}
			];
		})
	};
}

export function loadGear(world?: ZonesConfig): GearConfig {
	return loadGearFromData(gearYaml, world);
}
