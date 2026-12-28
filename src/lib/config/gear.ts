import { z } from 'zod';
import { ITEM_ART_NAMES } from '#lib/data/item-icons.ts';
import { ELEMENTS, WEAPON_KINDS, type WeaponKindId } from '#lib/config/config-loader.ts';
import { ARMOR_SLOTS, loadZones, type ZonesConfig } from '#lib/config/zones.ts';
import gearYaml from './gear.yaml';

const handSlots = ['main-hand', 'off-hand', 'either-hand'] as const;
const bonusStats = z.enum(['maxHp', 'attack', 'defense', 'speed']);
const modifiers = z.partialRecord(bonusStats, z.number().positive());
const special = z
	.object({
		flat: modifiers.optional(),
		percent: modifiers.optional(),
		/** Points added to a worn shield's block chance, 0.2 for +20 points (0024 §4) */
		blockChance: z.number().positive().max(1).optional(),
		/** Points added to a worn off-hand weapon's base follow-up chance */
		followUpChance: z.number().positive().max(1).optional(),
		/** A main-hand weapon's chance to add `share` of a hit as elemental damage. Only the chance is trained */
		elemental: z
			.object({
				element: z.enum(ELEMENTS),
				chance: z.number().positive().max(1),
				share: z.number().positive()
			})
			.strict()
			.optional()
	})
	.strict()
	.refine(
		({ flat = {}, percent = {}, blockChance, followUpChance, elemental }) =>
			Object.keys(flat).length + Object.keys(percent).length > 0 ||
			blockChance !== undefined ||
			followUpChance !== undefined ||
			elemental !== undefined,
		'expected at least one magical bonus'
	);
const piece = z
	.object({
		base: modifiers.refine((base) => Object.keys(base).length > 0),
		special,
		/** The name on an arsenal tile, where the full name doesn't fit. Default: the full name */
		short: z.string().min(1).optional(),
		/** Its own drawing (data/item-icons.ts). Default: its slot's glyph */
		icon: z.enum(ITEM_ART_NAMES).optional(),
		/** The description under the item's stats, the operator's to write */
		flavor: z.string().min(1).optional(),
		/** The enemy that drops it. Default: the one its save id names */
		from: z.string().optional()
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
		if (hand.slot !== 'main-hand' && hand.special.elemental)
			issue('special', 'only a main-hand weapon adds elemental damage');
		if (hand.slot === 'main-hand' && hand.followUpBase !== undefined) {
			issue('followUpBase', 'only an off-hand or either-hand weapon follows up');
		}
		if (hand.slot === 'either-hand' && hand.followUpBase === undefined) {
			issue('followUpBase', 'an either-hand weapon needs a followUpBase');
		}
	});
const armorPiece = piece.refine(
	({ special }) => !special.elemental,
	'only a main-hand weapon adds elemental damage'
);
const itemSet = z.record(z.string(), z.object({ hand: handPiece, armor: armorPiece }).strict());
const armorSetPercentPerStat = z.number().nonnegative();
const tierExp = z.number().positive();
const gearFile = z
	.object({
		/** The first zone: `items`, the set bonus and `mastery.tierExp` are its own */
		zone: z.string(),
		maxLevel: z.number().int().positive(),
		/** Main-stat multiplier at maxLevel; level 1 is x1 (0024 §4) */
		statScaleAtMax: z.number().min(1),
		/** What each level found for a slot adds to the worn item's main stats (0024 §4) */
		slotBonusPerLevel: z.number().nonnegative(),
		/** The full five-piece bonus, scaled like a special by the lowest refine */
		armorSetPercentPerStat,
		mastery: z
			.object({
				tierExp,
				costGrowth: z.number().nonnegative(),
				/** Mastery a new item starts at, up to 1 */
				startLevel: z.number().min(0).max(1),
				/** Share of the first step's price that reaches mastery 1; the rest reaches 2 */
				firstLevelShare: z.number().min(0).max(1),
				expPerRefine: z.number().nonnegative(),
				surplusCopyShare: z.number().nonnegative(),
				/** Share of its mastery levels an item keeps through a retreat (0024 §2) */
				retreatKept: z.number().min(0).max(1),
				/** Mastery EXP multiplier until back at the best-ever mastery */
				catchUp: z.number().min(1)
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
		items: itemSet,
		/** Every later zone, by id. All other rules are shared */
		zones: z
			.record(z.string(), z.object({ tierExp, armorSetPercentPerStat, items: itemSet }).strict())
			.default({})
	})
	.strict();

export type GearSlot = (typeof ARMOR_SLOTS)[number] | (typeof handSlots)[number];
export type EquipmentSlot = Exclude<GearSlot, 'either-hand'>;
export type GearItem = Omit<z.infer<typeof piece>, 'from'> & {
	/** Main-hand and either-hand weapons (0023) */
	kind?: WeaponKindId;
	/** Off-hand and either-hand weapons: base chance of a follow-up (0023) */
	followUpBase?: number;
	id: string;
	name: string;
	zone: string;
	/** Who drops it. Not always the enemy in `id`, which is only the save key */
	enemyId: string;
	slot: GearSlot;
};
export type GearConfig = Omit<z.infer<typeof gearFile>, 'items' | 'zones'> & {
	/** Every zone's items, in zone order */
	items: GearItem[];
	zones: Record<string, { tierExp: number; armorSetPercentPerStat: number }>;
};

/** The rules one zone's items train and pay by: its own EXP tier and set bonus. */
export function gearRulesFor(gear: GearConfig, zoneId: string): GearConfig {
	const own = gear.zones[zoneId];
	if (!own) return gear;
	const { tierExp, armorSetPercentPerStat } = own;
	return { ...gear, armorSetPercentPerStat, mastery: { ...gear.mastery, tierExp } };
}

export function loadGearFromData(data: unknown, world: ZonesConfig = loadZones()): GearConfig {
	const parsed = gearFile.safeParse(data);
	if (!parsed.success) {
		throw new Error(
			`invalid gear configuration: ${parsed.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: parsed.error }
		);
	}
	const { items, zones: later, ...rules } = parsed.data;
	// A sim's world can be smaller than the game's
	const zones = Object.entries(later).filter(([id]) => world.zones.some((z) => z.id === id));
	return {
		...rules,
		zones: Object.fromEntries(zones.map(([id, { items: _items, ...own }]) => [id, own])),
		items: [
			...zoneItems(rules.zone, items, world),
			...zones.flatMap(([id, own]) => zoneItems(id, own.items, world))
		]
	};
}

/** One zone's items, checked against its enemies and named after who drops them. */
function zoneItems(zoneId: string, items: z.infer<typeof itemSet>, world: ZonesConfig): GearItem[] {
	const zone = world.zones.find((zone) => zone.id === zoneId);
	if (!zone) throw new Error(`invalid gear configuration: unknown zone ${zoneId}`);

	for (const id of Object.keys(items)) {
		if (!Object.hasOwn(zone.enemies, id)) {
			throw new Error(`invalid gear configuration: unknown regular enemy ${id}`);
		}
	}
	const dropped = new Set<string>();
	/** The enemy a piece falls from: each gives one hand item and one armor piece. */
	const dropper = (kind: 'hand' | 'armor', enemyId: string) => {
		if (!Object.hasOwn(zone.enemies, enemyId)) {
			throw new Error(`invalid gear configuration: unknown regular enemy ${enemyId}`);
		}
		if (dropped.has(`${enemyId}/${kind}`)) {
			throw new Error(`invalid gear configuration: ${enemyId} drops two ${kind} items`);
		}
		dropped.add(`${enemyId}/${kind}`);
		return zone.enemies[enemyId].items;
	};
	return Object.keys(zone.enemies).flatMap((id): GearItem[] => {
		if (!Object.hasOwn(items, id)) {
			throw new Error(`invalid gear configuration: missing items for ${id}`);
		}
		const { from: handFrom = id, ...hand } = items[id].hand;
		const { from: armorFrom = id, ...armor } = items[id].armor;
		const handDropper = dropper('hand', handFrom);
		return [
			{
				...hand,
				name: hand.name ?? handDropper.hand.name,
				id: `${id}/hand`,
				zone: zone.id,
				enemyId: handFrom
			},
			{
				...armor,
				...dropper('armor', armorFrom).armor,
				id: `${id}/armor`,
				zone: zone.id,
				enemyId: armorFrom
			}
		];
	});
}

/**
 * The gear as it dropped before the item themes (0024 §6), when every item fell from
 * the enemy its id names. Only for replaying a run saved then.
 */
export function preThemeGear(gear: GearConfig): GearConfig {
	return {
		...gear,
		items: gear.items.map((item) => ({ ...item, enemyId: item.id.split('/')[0] }))
	};
}

export function loadGear(world?: ZonesConfig): GearConfig {
	return loadGearFromData(gearYaml, world);
}
