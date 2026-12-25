import { z } from 'zod';
import { WEAPON_KINDS, type WeaponKindId } from '#lib/config/config-loader.ts';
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
	.object({
		base: modifiers.refine((base) => Object.keys(base).length > 0),
		special,
		/** The name on an arsenal tile, where the full name doesn't fit. Default: the full name */
		short: z.string().min(1).optional()
	})
	.strict();
/** What a hand item is beyond its stats (0023): a weapon kind and a follow-up base chance. */
const handPiece = piece
	.extend({
		slot: z.enum(handSlots),
		name: z.string().min(1).optional(),
		kind: z.enum(WEAPON_KINDS).optional(),
		followUpBase: z.number().min(0).max(1).optional()
	})
	.superRefine((hand, ctx) => {
		const issue = (path: string, message: string) =>
			ctx.addIssue({ code: 'custom', path: [path], message });
		// A main-hand weapon sets the kind; an off-hand one follows up with the main hand's
		if (hand.slot === 'off-hand' && hand.kind) issue('kind', 'an off-hand item has no kind');
		if (hand.slot !== 'off-hand' && !hand.kind)
			issue('kind', 'a main-hand or either-hand item needs a kind');
		if (hand.slot === 'main-hand' && hand.followUpBase !== undefined) {
			issue('followUpBase', 'only an off-hand or either-hand weapon follows up');
		}
		if (hand.slot === 'either-hand' && hand.followUpBase === undefined) {
			issue('followUpBase', 'an either-hand weapon needs a followUpBase');
		}
	});
const gearFile = z
	.object({
		zone: z.string(),
		maxLevel: z.number().int().positive(),
		/** Main-stat multiplier at maxLevel; level 1 is x1 (0024 §4) */
		statScaleAtMax: z.number().min(1),
		/** What each level found for a slot adds to the worn item's main stats (0024 §4) */
		slotBonusPerLevel: z.number().nonnegative(),
		/** The full five-piece bonus, scaled like a special by the lowest refine */
		armorSetPercentPerStat: z.number().nonnegative(),
		mastery: z
			.object({
				tierExp: z.number().positive(),
				costGrowth: z.number().nonnegative(),
				/** Mastery a new item starts at, up to 1 */
				startLevel: z.number().min(0).max(1),
				/** Share of the first step's price that reaches mastery 1; the rest reaches 2 */
				firstLevelShare: z.number().min(0).max(1),
				expPerRefine: z.number().nonnegative(),
				surplusCopyShare: z.number().nonnegative()
			})
			.strict(),
		drops: z
			.object({
				chancePerKill: z.number().min(0).max(1),
				chestItems: z.number().int().nonnegative()
			})
			.strict(),
		/** Share of its attack an either-hand weapon counts in the off hand (0023) */
		offhandShare: z.number().min(0).max(1),
		items: z.record(
			z.string(),
			z
				.object({
					hand: handPiece,
					armor: piece
				})
				.strict()
		)
	})
	.strict();

export type GearSlot = (typeof ARMOR_SLOTS)[number] | (typeof handSlots)[number];
export type EquipmentSlot = Exclude<GearSlot, 'either-hand'>;
export type GearItem = z.infer<typeof piece> & {
	/** Main-hand and either-hand weapons (0023) */
	kind?: WeaponKindId;
	/** Off-hand and either-hand weapons: base chance of a follow-up (0023) */
	followUpBase?: number;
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
