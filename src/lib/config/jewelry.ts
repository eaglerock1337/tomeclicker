/** Jewelry and charm data (design 0024 §5): jewelry.yaml, validated and named. */

import { z } from 'zod';
import { ITEM_ART_NAMES } from '#lib/data/item-icons.ts';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';
import jewelryYaml from './jewelry.yaml';

export const JEWELRY_SLOTS = ['amulet', 'ring', 'charm'] as const;
export type JewelrySlot = (typeof JEWELRY_SLOTS)[number];
/** The slots you wear. A charm has none: every one found always counts (0024 §6) */
export const WORN_JEWELRY_SLOTS = ['amulet', 'ring', 'ring-2'] as const;
export type WornJewelrySlot = (typeof WORN_JEWELRY_SLOTS)[number];

/** Specials that change what a run pays, not the fight. A new one is added here and where it applies. */
export const ECONOMY_STATS = ['dropChance', 'masteryExp', 'statExp'] as const;
export type EconomyStat = (typeof ECONOMY_STATS)[number];

/** What a boss piece or a charm falls from; `any` is every kill in the zone. */
const SOURCES = ['zone-boss', 'roaming-boss', 'either-boss', 'any'] as const;
export type JewelrySource = (typeof SOURCES)[number];

const positive = z.number().positive();
const chance = z.number().min(0).max(1);
/** A chance that grows with the piece: `chance` at level 1, `chancePerLevel` more a level, up to `maxChance` */
const growingChance = {
	chance,
	chancePerLevel: z.number().nonnegative(),
	maxChance: chance
};
const combat = ['all', 'maxHp', 'attack', 'defense', 'speed'] as const;

export const JewelryItemSchema = z
	.object({
		/** `zone-1/amulet`: the save key */
		id: z.string().regex(/^zone-\d+\/[a-z][a-z0-9-]*$/),
		name: z.string().min(1).optional(),
		short: z.string().min(1).optional(),
		/** Its own drawing (data/item-icons.ts). Default: its slot's glyph */
		icon: z.enum(ITEM_ART_NAMES).optional(),
		/** The description under the item's stats, the operator's to write */
		flavor: z.string().min(1).optional(),
		slot: z.enum(JEWELRY_SLOTS),
		source: z.enum(SOURCES),
		/** Rolled on its own for each kill of the source */
		chancePerKill: chance,
		/** The first kill of its source always gives one */
		firstKill: z.boolean().optional(),
		/** False keeps a boss's piece out of the chest */
		chest: z.boolean().optional(),
		/** Found pieces of one set widen each other's specials (adventure/jewelry.ts) */
		set: z.string().min(1).optional(),
		/** A chance each round to heal `share` of max HP (0027 §2) */
		regen: z
			.object({ share: chance, ...growingChance })
			.strict()
			.optional(),
		/** A base chance to dodge each hit, before speed's (0030) */
		dodge: z.object(growingChance).strict().optional(),
		/** Main stats at level 1, as shares of the player's stat */
		base: z.partialRecord(z.enum(combat), positive).default({}),
		/** Specials at maxLevel, as shares */
		special: z.partialRecord(z.enum([...combat, ...ECONOMY_STATS]), positive).default({})
	})
	.strict()
	.refine((item) => !item.firstKill || item.source.endsWith('-boss'), {
		message: 'only a boss gives a first-kill piece',
		path: ['firstKill']
	})
	.refine((item) => !item.set || item.slot === 'charm', {
		message: 'only charms, which always count, form a set',
		path: ['set']
	});

const JewelryFileSchema = z
	.object({
		maxLevel: z.number().int().min(2),
		statScaleAtMax: z.number().min(1),
		/** What each level found for a slot adds to the worn item's main stats (0024 §4) */
		slotBonusPerLevel: z.number().nonnegative(),
		specialExponent: positive,
		bossInChest: z.boolean(),
		/** The zone whose boss opens a slot. The other slots are always open */
		slotAfterBoss: z.partialRecord(z.enum(WORN_JEWELRY_SLOTS), z.string()),
		caps: z.object({ dropChancePerKill: chance, masteryExp: positive, statExp: positive }).strict(),
		items: z.array(JewelryItemSchema)
	})
	.strict();

export type JewelryItem = Omit<z.infer<typeof JewelryItemSchema>, 'name'> & {
	name: string;
	zone: string;
};
export type JewelryConfig = Omit<z.infer<typeof JewelryFileSchema>, 'items'> & {
	items: JewelryItem[];
};

/** Tells jewelry from gear: gear drops name an enemy, jewelry a source. */
export function isJewelry(item: object): item is JewelryItem {
	return 'source' in item;
}

/** Whether a piece goes in a slot: either ring slot takes any ring. */
export function fitsJewelrySlot({ slot }: { slot: JewelrySlot }, worn: WornJewelrySlot): boolean {
	return slot === worn || (slot === 'ring' && worn === 'ring-2');
}

/** Always active: it is never worn, never locked and gets no slot bonus (0024 §6). */
export function isCharm({ slot }: { slot: string }): boolean {
	return slot === 'charm';
}

/** The name zones.yaml gives a boss's piece, by its source and slot. */
function zoneName(world: ZonesConfig, zoneId: string, item: z.infer<typeof JewelryItemSchema>) {
	const zone = world.zones.find((z) => z.id === zoneId);
	const named = {
		'zone-boss': zone?.boss.jewelry,
		'roaming-boss': zone?.roamingBoss.jewelry,
		'either-boss': zone?.rareJewelry,
		any: undefined
	}[item.source];
	return named?.slot === item.slot ? named.name : undefined;
}

/**
 * Checks and names a list of pieces: the game's, or a sim candidate's.
 * @throws {Error} naming the bad piece
 */
export function namedJewelry(
	items: readonly z.infer<typeof JewelryItemSchema>[],
	world: ZonesConfig
): JewelryItem[] {
	const fail = (message: string) => new Error(`invalid jewelry configuration: ${message}`);
	const seen = new Set<string>();
	return items.map((item) => {
		const [zone] = item.id.split('/');
		if (seen.has(item.id)) throw fail(`duplicate jewelry id ${item.id}`);
		seen.add(item.id);
		if (!world.zones.some((z) => z.id === zone)) throw fail(`unknown zone ${zone}`);
		const name = item.name ?? zoneName(world, zone, item);
		if (!name) throw fail(`${item.id} needs a name`);
		return { ...item, name, zone };
	});
}

export function loadJewelryFromData(
	data: unknown,
	world: ZonesConfig = loadZones()
): JewelryConfig {
	const parsed = JewelryFileSchema.safeParse(data);
	if (!parsed.success) {
		throw new Error(
			`invalid jewelry configuration: ${parsed.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: parsed.error }
		);
	}
	for (const [slot, zone] of Object.entries(parsed.data.slotAfterBoss)) {
		if (!world.zones.some((z) => z.id === zone)) {
			throw new Error(`invalid jewelry configuration: ${slot} waits for unknown zone ${zone}`);
		}
	}
	return { ...parsed.data, items: namedJewelry(parsed.data.items, world) };
}

export function loadJewelry(world?: ZonesConfig): JewelryConfig {
	return loadJewelryFromData(jewelryYaml, world);
}
