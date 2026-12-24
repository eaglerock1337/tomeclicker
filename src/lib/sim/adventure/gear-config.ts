/**
 * The gear progression sim's candidate numbers (tests/sim/gear-progression.yaml):
 * jewelry, the next zone's item set, overrides of gear.yaml and the policy
 * knobs. Gear items are validated by the game's own loader, so a candidate set
 * can move into gear.yaml unchanged.
 */

import { z } from 'zod';
import type { SetGearConfig } from '#lib/adventure/gear.ts';
import { loadGearFromData } from '#lib/config/gear.ts';
import type { ZonesConfig } from '#lib/config/zones.ts';

export const JEWELRY_SLOTS = ['amulet', 'ring', 'charm'] as const;
export type JewelrySlot = (typeof JEWELRY_SLOTS)[number];

/** Bonuses that change the economy, not the fight. A new one is added here and where it applies. */
export const ECONOMY_STATS = ['dropChance', 'masteryExp', 'statExp'] as const;
export type EconomyStat = (typeof ECONOMY_STATS)[number];

const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const nonNegative = z.number().min(0);
const chance = z.number().min(0).max(1);
const modifiers = z.partialRecord(z.enum(['maxHp', 'attack', 'defense', 'speed']), positive);

const JewelryItem = z
	.object({
		id: z.string().min(1),
		slot: z.enum(JEWELRY_SLOTS),
		zone: z.string(),
		/** `boss`: the zone boss's kills (and the chest). `any`: every kill in the zone */
		source: z.enum(['boss', 'any']),
		/** Rolled on its own for each kill of the source */
		chancePerKill: chance,
		/** The first kill of its source always gives one (0024 kit §4.1) */
		firstKill: z.boolean().optional(),
		/** `boss` pieces only: false keeps it out of the chest */
		chest: z.boolean().optional(),
		/** Main stats at level 1, as shares of the stat: 0.02 is +2% (0024 §5) */
		base: modifiers.optional(),
		/** Specials at full level */
		special: z
			.object({
				flat: modifiers.optional(),
				percent: modifiers.optional(),
				/** Added multipliers: 0.1 is +10% */
				economy: z.partialRecord(z.enum(ECONOMY_STATS), positive).optional()
			})
			.strict()
			.optional()
	})
	.strict();
export type JewelryItem = z.infer<typeof JewelryItem>;

const Overrides = z
	.object({
		maxLevel: positiveInt,
		statScaleAtMax: z.number().min(1),
		armorSetPercentPerStat: nonNegative,
		offhandShare: chance,
		mastery: z
			.object({
				tierExp: positive,
				costGrowth: nonNegative,
				startLevel: chance,
				expPerRefine: nonNegative,
				surplusCopyShare: nonNegative
			})
			.partial()
			.strict(),
		drops: z
			.object({ chancePerKill: chance, chestItems: z.number().int().nonnegative() })
			.partial()
			.strict(),
		/** Replaces an enemy's whole entry, in gear.yaml's shape */
		items: z.record(z.string(), z.unknown())
	})
	.partial()
	.strict();

const ConfigSchema = z
	.object({
		seeds: positiveInt,
		startProfile: z.string(),
		/** On all stat EXP from the start: 2 is Second Wind already bought */
		statExpMultiplier: positive,
		policy: z
			.object({
				winRateThreshold: chance,
				runsPerDecision: positiveInt,
				estimateRuns: positiveInt,
				/** Estimates are made on the player's block rounded to steps of this ratio */
				estimateStep: z.number().gt(1),
				/** Which comes first once the areas are open: stat EXP below the cap, or copies */
				farmOrder: z.enum(['stats', 'copies']),
				/** Farm for copies while an item of a reachable area is under this refine */
				farmRefineTarget: positiveInt,
				/** What +100% of an economy special is worth to the loadout, in log combat power */
				economyWeight: nonNegative
			})
			.strict(),
		maxHours: positive,
		baselineMaxHours: positive,
		paths: z.array(z.enum(['none', 'active', 'passive'])).min(1),
		/** The next zone's gate: the win rate at its area 1 that counts as through */
		gate: z.object({ zone: z.string(), winRate: chance }).strict(),
		/** Refine and mastery steps a full set is reported at */
		setSteps: z.object({ refine: z.array(positiveInt), mastery: z.array(positiveInt) }).strict(),
		/** Runs won in a later zone before it counts as farmed */
		zoneWins: positiveInt,
		gearOverrides: Overrides.optional(),
		/** Armor sets beyond gear.yaml's zone, by zone id */
		zones: z.record(
			z.string(),
			z
				.object({
					tierExp: positive,
					armorSetPercentPerStat: nonNegative,
					items: z.record(z.string(), z.unknown())
				})
				.strict()
		),
		jewelry: z
			.object({
				maxLevel: z.number().int().min(2),
				/** Main-stat multiplier at maxLevel; linear from x1 at level 1 */
				statScaleAtMax: z.number().min(1),
				/** Specials pay (level / maxLevel) to this power */
				specialExponent: positive,
				/** Whether a won run's chest can pick a boss's jewelry, weighted as one kill */
				bossInChest: z.boolean(),
				slots: z
					.object({
						amulet: z.number().int().nonnegative(),
						ring: z.number().int().nonnegative(),
						charm: z.number().int().nonnegative()
					})
					.strict(),
				items: z.array(JewelryItem)
			})
			.strict()
	})
	.strict();

export type GearProgressionConfig = z.infer<typeof ConfigSchema>;

/** Every zone's gear: gear.yaml's (with overrides) and the sim's own sets. */
export interface SimGear {
	/** The rules, and every zone's items */
	config: SetGearConfig;
	/** The same rules with a zone's own mastery EXP tier, by zone id */
	byZone: ReadonlyMap<string, SetGearConfig>;
}

export function loadGearProgression(data: unknown): GearProgressionConfig {
	const result = ConfigSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid gear progression config: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	const ids = result.data.jewelry.items.map((item) => item.id);
	if (new Set(ids).size !== ids.length) {
		throw new Error('invalid gear progression config: duplicate jewelry id');
	}
	return result.data;
}

/**
 * @param gearData - parsed gear.yaml
 * @throws {Error} from the game's gear loader on a bad item set
 */
export function simGear(
	gearData: unknown,
	sim: GearProgressionConfig,
	world: ZonesConfig
): SimGear {
	const raw = gearData as Record<string, unknown> & {
		mastery: object;
		drops: object;
		items: object;
	};
	const over = sim.gearOverrides ?? {};
	const rules = {
		...raw,
		...over,
		mastery: { ...raw.mastery, ...over.mastery },
		drops: { ...raw.drops, ...over.drops },
		items: { ...raw.items, ...over.items }
	};
	const first = loadGearFromData(rules, world);
	const zones = Object.entries(sim.zones).map(([zone, set]) =>
		loadGearFromData(
			{
				...rules,
				zone,
				armorSetPercentPerStat: set.armorSetPercentPerStat,
				mastery: { ...rules.mastery, tierExp: set.tierExp },
				items: set.items
			},
			world
		)
	);
	const config: SetGearConfig = {
		...first,
		items: [first, ...zones].flatMap((gear) => gear.items),
		zoneSets: Object.fromEntries(zones.map((z) => [z.zone, z.armorSetPercentPerStat]))
	};
	return {
		config,
		byZone: new Map(
			[first, ...zones].map((gear) => [gear.zone, { ...config, mastery: gear.mastery }])
		)
	};
}
