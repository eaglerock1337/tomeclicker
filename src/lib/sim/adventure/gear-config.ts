/**
 * The gear progression sim's settings (tests/sim/gear-progression.yaml): overrides
 * of gear.yaml and the policy knobs. The items are the game's own.
 */

import { z } from 'zod';
import { gearRulesFor, loadGearFromData, type GearConfig } from '#lib/config/gear.ts';
import { loadJewelry, type JewelryConfig } from '#lib/config/jewelry.ts';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';

const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const nonNegative = z.number().min(0);
const chance = z.number().min(0).max(1);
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
				firstLevelShare: chance,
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
				economyWeight: nonNegative,
				/**
				 * Goes on to the next area to unlock from this win rate, under
				 * winRateThreshold: the player who idles the wins and moves on
				 */
				pushAt: chance.optional(),
				/** Records each area's arrival, and when its win rate first reaches this */
				arrivalGoodRate: chance.optional()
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
		/** The items are jewelry.yaml's */
		jewelry: z
			.object({
				slots: z
					.object({
						amulet: z.number().int().nonnegative(),
						ring: z.number().int().nonnegative()
					})
					.strict()
			})
			.strict()
	})
	.strict();

type RawConfig = z.infer<typeof ConfigSchema>;
export type GearProgressionConfig = Omit<RawConfig, 'jewelry'> & {
	jewelry: JewelryConfig & Pick<RawConfig['jewelry'], 'slots'>;
};

/** Every zone's gear: gear.yaml's, with overrides. */
export interface SimGear {
	/** The rules, and every zone's items */
	config: GearConfig;
	/** The same rules with a zone's own mastery EXP tier, by zone id */
	byZone: ReadonlyMap<string, GearConfig>;
}

export function loadGearProgression(
	data: unknown,
	world: ZonesConfig = loadZones()
): GearProgressionConfig {
	const result = ConfigSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid gear progression config: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return {
		...result.data,
		jewelry: { ...loadJewelry(world), slots: result.data.jewelry.slots }
	};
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
	const config = loadGearFromData(rules, world);
	const zones = [config.zone, ...Object.keys(config.zones)];
	return { config, byZone: new Map(zones.map((zone) => [zone, gearRulesFor(config, zone)])) };
}
