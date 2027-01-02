/**
 * Adventure zone content: schema and loader for zones.yaml (design 0005 §3,
 * 0006 §6, §8a, §10).
 *
 * The schema enforces the structure the operator settled, so content edits
 * can't drift from it: 5 areas per zone with the boss in area 5, a graded pool
 * of 5 regular enemies, one gear set per zone (3 weapons, 2 shields, each
 * armor slot once), and boss jewelry (zone boss amulet, roaming boss ring).
 * Numbers are free: they belong to the scaling pass.
 */

import { z } from 'zod';
import { WEAPON_KINDS } from '#lib/config/config-loader.ts';
import zonesYaml from './zones.yaml';

/** Areas per zone (0006 §8a: "5 areas per zone stays"); area 5 holds the zone boss. */
export const AREAS_PER_ZONE = 5;
/** Regular enemies per zone (0006 §8a): with the two bosses, 7 bestiary records a zone. */
export const ENEMIES_PER_ZONE = 5;

/** Armor slots (0006 §6), each covered once by a zone's set. */
export const ARMOR_SLOTS = ['helm', 'gauntlets', 'breastplate', 'legs', 'boots'] as const;
/** Hand items across a zone's 5 enemies: 3 weapons and 2 shields (0006 §8a). */
export const HAND_ITEMS_PER_ZONE = { weapon: 3, shield: 2 } as const;

const nonNegative = z.number().min(0);
const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const statName = z.enum(['strength', 'agility', 'willpower', 'endurance']);
const name = z.string().min(1);
const structuralId = (kind: string) =>
	z.string().regex(new RegExp(`^${kind}-\\d+$`), `expected an id like ${kind}-1`);

const RewardsSchema = z
	.object({
		/** Stat EXP per kill, split over the area's stats by rules.favouredShare */
		statExp: nonNegative,
		/** Base character EXP, paid only on a won run (0006 §8b) */
		charExp: nonNegative,
		/** Base AP, paid only on a won run */
		ap: nonNegative
	})
	.strict();

/** A stat block given directly, or λ times a template (draft §3). */
const explicitBlock = {
	maxHp: positive,
	attack: nonNegative,
	defense: nonNegative,
	speed: nonNegative
};
const templateBlock = { lambda: positive, template: z.enum(['regular', 'boss']) };

const ItemName = z.object({ name }).strict();
const HandItemSchema = ItemName.extend({ kind: z.enum(['weapon', 'shield']) }).strict();
const ArmorItemSchema = ItemName.extend({ slot: z.enum(ARMOR_SLOTS) }).strict();
const jewelry = <S extends 'amulet' | 'ring'>(slot: z.ZodType<S>) =>
	ItemName.extend({ slot }).strict();

const share = z.number().min(0).max(1);

/**
 * A per-enemy override of the traits its drop implies (0023, optional and
 * rare): `kind` sets its damage range and attack multiplier, and `offhand`
 * replaces the shield or offhand weapon the drop gives, field by field over the
 * global bands in adventure.yaml. `none` removes it. A weapon needs a
 * followUpBase from here or from its drop.
 */
const TraitsSchema = z
	.object({
		kind: z.enum(WEAPON_KINDS).optional(),
		offhand: z
			.discriminatedUnion('type', [
				z.object({ type: z.literal('none') }).strict(),
				z
					.object({
						type: z.literal('shield'),
						deflectChance: share.optional(),
						blockChance: share.optional(),
						blockShare: share.optional()
					})
					.strict(),
				z
					.object({
						type: z.literal('weapon'),
						followUpBase: share.optional(),
						/** False: parry only, no follow-ups */
						followUps: z.boolean().optional(),
						parryChance: share.optional(),
						parryShare: share.optional()
					})
					.strict()
			])
			.optional()
	})
	.strict();

export type EnemyTraits = z.infer<typeof TraitsSchema>;

/** An enemy with the given extra fields, as an explicit stat block or a λ block. */
function enemySchema<T extends z.ZodRawShape>(extra: T) {
	const base = {
		name,
		/** The name in the narrow header strip, when the full one is too long for it */
		short: name.optional(),
		/** The bestiary entry's prose, the operator's to write (0007 "A second story") */
		story: z.string().min(1),
		rewards: RewardsSchema,
		traits: TraitsSchema.optional(),
		...extra
	};
	return z.union([
		z.object({ ...base, ...explicitBlock }).strict(),
		z.object({ ...base, ...templateBlock }).strict()
	]);
}

const RegularEnemySchema = enemySchema({
	/** One hand item and one armor piece (0006 §8a) */
	items: z.object({ hand: HandItemSchema, armor: ArmorItemSchema }).strict()
});
const ZoneBossSchema = enemySchema({ jewelry: jewelry(z.literal('amulet')) });
const RoamingBossSchema = enemySchema({ jewelry: jewelry(z.literal('ring')) });

/**
 * The zone's one long run that opens the next zone (0027 §1). Optional: a zone
 * without one opens the next with a single win against its boss.
 */
const MarathonSchema = z
	.object({
		name,
		/** An equal share for each area, in order; the roaming boss is the last */
		fights: z.number().int().min(AREAS_PER_ZONE),
		/**
		 * The last enemy's speed, as a multiple of its own: it climbs evenly from 1.
		 * Every enemy then fights at the zone's first level, or the levels would
		 * decide the run instead (0030). Absent: the levels climb with the areas.
		 */
		speedClimb: z.number().min(1).optional(),
		/** Character EXP to set out, as an area's */
		entryCharExp: nonNegative,
		/** Said on the marathon's card, so a loss tells the player what to work on (§3) */
		challenge: z.string().min(1)
	})
	.strict();

const AreaSchema = z
	.object({
		id: structuralId('area'),
		name,
		/** The level its enemies fight at (rules.enemyLevels). Absent: level 1 numbers, no level shown */
		level: positiveInt.optional(),
		/** A line or two shown under the area's name in the picker; the operator's to write */
		description: z.string().min(1).optional(),
		favouredStats: z.array(statName).min(1).max(4),
		/** Character EXP to set out (0006 §8b); forfeited on a death */
		entryCharExp: nonNegative,
		/** Zone enemy id → spawn weight (0006 §8a) */
		spawns: z.record(structuralId('enemy'), positive),
		/** Overrides rules.entryScaling for this area, key by key (zone 1's area 5, 0018 round 4) */
		entryScaling: z
			.object({ perVictory: z.number().min(0), exponent: positive })
			.partial()
			.strict()
			.optional()
	})
	.strict();

const ZoneSchema = z
	.object({
		id: structuralId('zone'),
		name,
		/** A few sentences shown under the zone's name once it's open; the operator's to write */
		description: z.string().min(1).optional(),
		/** The zone's graded pool, weakest first (0006 §8a, 0007 §1 numbering) */
		enemies: z.record(structuralId('enemy'), RegularEnemySchema),
		/** Ends area 5's run */
		boss: ZoneBossSchema,
		/** Turns up in place of a fight once the zone boss is beaten (rules.roamingBossChance) */
		roamingBoss: RoamingBossSchema,
		/** Either boss can drop it, at a low chance; a ring in some zones, an amulet in others */
		rareJewelry: jewelry(z.enum(['amulet', 'ring'])),
		/** Former λ by regular enemy, only for replaying runs saved before the rebalance (0031) */
		retiredStrengths: z.record(structuralId('enemy'), positive).optional(),
		/** The same for the zone boss, before it got stronger (0031) */
		retiredBossStrength: positive.optional(),
		marathon: MarathonSchema.optional(),
		areas: z.array(AreaSchema).length(AREAS_PER_ZONE)
	})
	.strict()
	.superRefine((zone, ctx) => {
		const issue = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: 'custom', path, message });

		const enemyIds = Object.keys(zone.enemies);
		if (enemyIds.length !== ENEMIES_PER_ZONE) {
			issue(['enemies'], `a zone has ${ENEMIES_PER_ZONE} regular enemies, got ${enemyIds.length}`);
		}
		enemyIds.forEach((id, i) => {
			if (id !== `enemy-${i + 1}`) issue(['enemies', id], `expected enemy-${i + 1}`);
		});

		for (const id of Object.keys(zone.retiredStrengths ?? {})) {
			if (!(id in zone.enemies)) issue(['retiredStrengths', id], `unknown enemy ${id}`);
		}

		// One gear set per zone (0006 §8a)
		const items = Object.values(zone.enemies).map((e) => e.items);
		for (const [kind, count] of Object.entries(HAND_ITEMS_PER_ZONE)) {
			const got = items.filter((i) => i.hand.kind === kind).length;
			if (got !== count) issue(['enemies'], `a zone has ${count} ${kind}s, got ${got}`);
		}
		for (const slot of ARMOR_SLOTS) {
			const got = items.filter((i) => i.armor.slot === slot).length;
			if (got !== 1) issue(['enemies'], `a zone has one ${slot}, got ${got}`);
		}

		// A half-levelled zone would leave the bestiary with no lowest level
		const levelled = zone.areas.filter((area) => area.level !== undefined).length;
		if (levelled !== 0 && levelled !== zone.areas.length) {
			issue(['areas'], 'give every area of a zone a level, or none');
		}

		zone.areas.forEach((area, i) => {
			if (area.id !== `area-${i + 1}`) issue(['areas', i, 'id'], `expected area-${i + 1}`);
			const unique = new Set(area.favouredStats);
			if (unique.size !== area.favouredStats.length) {
				issue(['areas', i, 'favouredStats'], 'duplicate stat');
			}
			// 0006 §10: areas 1–4 favour one or two stats; area 5 gives all four
			const isBossArea = i === AREAS_PER_ZONE - 1;
			if (isBossArea ? unique.size !== 4 : unique.size > 2) {
				issue(
					['areas', i, 'favouredStats'],
					isBossArea ? 'area 5 favours all four stats' : 'areas 1-4 favour one or two stats'
				);
			}
			for (const id of Object.keys(area.spawns)) {
				if (!(id in zone.enemies)) issue(['areas', i, 'spawns', id], `unknown enemy ${id}`);
			}
		});
	});

const TemplateSchema = z
	.object({ maxHp: positive, attack: positive, defense: positive, speed: positive })
	.strict();

const ZonesFileSchema = z
	.object({
		rules: z
			.object({
				/** Completions of an area that open the next one (0006 §8a) */
				areaUnlockCompletions: positiveInt,
				/** Share of a kill's stat EXP for the area's favoured stats; the rest to the others (draft §4.3) */
				favouredShare: z.number().gt(0).max(1),
				/**
				 * Entry growth with the area's victories this journey (0018, draft §1):
				 * × (1 + perVictory × victories)^exponent
				 */
				entryScaling: z.object({ perVictory: z.number().min(0), exponent: positive }).strict(),
				/** Chance that a fight is the roaming boss, once the zone boss is beaten (0006 §8a) */
				roamingBossChance: z.number().min(0).max(1),
				/**
				 * What each enemy level past 1 multiplies by, compounding, and the levels
				 * every retreat adds to each levelled area (0006 §8c)
				 */
				enemyLevels: z
					.object({
						statGrowth: positive,
						statExpGrowth: positive,
						perRetreat: z.number().int().min(0)
					})
					.strict(),
				/**
				 * How many zones can be entered; later ones stay locked whatever the
				 * player has beaten. Optional: no limit when absent
				 */
				openZones: positiveInt.optional()
			})
			.strict(),
		templates: z.object({ regular: TemplateSchema, boss: TemplateSchema }).strict(),
		zones: z.array(ZoneSchema).min(1)
	})
	.strict()
	.superRefine((file, ctx) => {
		file.zones.forEach((zone, i) => {
			if (zone.id !== `zone-${i + 1}`) {
				ctx.addIssue({
					code: 'custom',
					path: ['zones', i, 'id'],
					message: `expected zone-${i + 1}`
				});
			}
		});
	});

type RawZones = z.infer<typeof ZonesFileSchema>;
type RawZone = RawZones['zones'][number];

/** A resolved stat block: what a template enemy becomes on load. */
export interface StatBlock {
	maxHp: number;
	attack: number;
	defense: number;
	speed: number;
}

type Resolved<T> = Omit<T, 'lambda' | 'template' | keyof StatBlock> & StatBlock;

export type ZoneEnemy = Resolved<RawZone['enemies'][string]>;
export type ZoneBoss = Resolved<RawZone['boss']>;
export type RoamingBoss = Resolved<RawZone['roamingBoss']>;
export type ZoneArea = RawZone['areas'][number];
export type Zone = Omit<
	RawZone,
	'enemies' | 'boss' | 'roamingBoss' | 'retiredStrengths' | 'retiredBossStrength'
> & {
	/** Former stat blocks by enemy id (zones.yaml retiredStrengths) */
	retired?: Record<string, StatBlock>;
	/** The zone boss's former stat block (zones.yaml retiredBossStrength) */
	retiredBoss?: StatBlock;
	enemies: Record<string, ZoneEnemy>;
	boss: ZoneBoss;
	roamingBoss: RoamingBoss;
};
/** The validated world: rules and zones, every enemy an explicit stat block. */
export interface ZonesConfig {
	rules: RawZones['rules'];
	zones: Zone[];
}

/** Turns a `lambda` + `template` enemy into its stat block (draft §3); explicit blocks pass through. */
function resolve<T extends object>(enemy: T, templates: RawZones['templates']): Resolved<T> {
	if (!('lambda' in enemy)) return enemy as unknown as Resolved<T>;
	const { lambda, template, ...rest } = enemy as T & {
		lambda: number;
		template: keyof RawZones['templates'];
	};
	return { ...rest, ...statsFor(lambda, templates[template]) } as unknown as Resolved<T>;
}

/** λ times a template */
function statsFor(lambda: number, t: StatBlock): StatBlock {
	return {
		maxHp: t.maxHp * lambda,
		attack: t.attack * lambda,
		defense: t.defense * lambda,
		speed: t.speed * lambda
	};
}

/** The world with its former strengths, only for replaying a run saved then (0031). */
export function preRebalanceWorld(world: ZonesConfig): ZonesConfig {
	return {
		...world,
		zones: world.zones.map((zone) => ({
			...zone,
			enemies: Object.fromEntries(
				Object.entries(zone.enemies).map(([id, e]) => [id, { ...e, ...zone.retired?.[id] }])
			)
		}))
	};
}

/** The world with its former zone bosses, only for replaying a run saved then (0031). */
export function preBossWorld(world: ZonesConfig): ZonesConfig {
	return {
		...world,
		zones: world.zones.map((zone) => ({ ...zone, boss: { ...zone.boss, ...zone.retiredBoss } }))
	};
}

/**
 * The world after this many retreats: every area level is `perRetreat` higher
 * for each one (0006 §8c). Zones without levels don't change.
 */
export function worldAtRetreat(world: ZonesConfig, retreatCount: number): ZonesConfig {
	const added = world.rules.enemyLevels.perRetreat * retreatCount;
	if (added === 0) return world;
	return {
		...world,
		zones: world.zones.map((zone) => ({
			...zone,
			areas: zone.areas.map((area) =>
				area.level === undefined ? area : { ...area, level: area.level + added }
			)
		}))
	};
}

/**
 * Validates parsed zones YAML
 * @throws {Error} naming each bad path
 */
export function loadZonesFromData(data: unknown): ZonesConfig {
	const result = ZonesFileSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid zones configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	const raw = result.data;
	return {
		rules: raw.rules,
		zones: raw.zones.map(({ retiredStrengths, retiredBossStrength, ...zone }) => ({
			...zone,
			...(retiredBossStrength && {
				retiredBoss: statsFor(retiredBossStrength, raw.templates.boss)
			}),
			...(retiredStrengths && {
				retired: Object.fromEntries(
					Object.entries(retiredStrengths).map(([id, lambda]) => [
						id,
						statsFor(lambda, raw.templates.regular)
					])
				)
			}),
			enemies: Object.fromEntries(
				Object.entries(zone.enemies).map(([id, e]) => [id, resolve(e, raw.templates)])
			),
			boss: resolve(zone.boss, raw.templates),
			roamingBoss: resolve(zone.roamingBoss, raw.templates)
		}))
	};
}

/** Loads the bundled zones.yaml */
export function loadZones(): ZonesConfig {
	return loadZonesFromData(zonesYaml);
}
