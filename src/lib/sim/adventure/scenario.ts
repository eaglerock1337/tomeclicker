/**
 * Adventure sim scenarios (design 0014, for 0006 §11's scaling pass).
 *
 * A scenario is sim input, NOT game content: placeholder zones (`zone-1`,
 * `zone-2`), areas (`area-1..5`) and enemies with basic stat blocks and
 * rewards, plus player stat profiles and the policy's knobs. Gamey-boi edits
 * the YAML (tests/sim/adventure-scenarios.yaml) to tune; the combat, time
 * and reward rules all come from the game's own adventure code.
 *
 * An enemy is either an explicit stat block or a λ (lambda) and a template:
 * the draft's one-number-per-enemy form (design/drafts/adventure-scaling.md
 * §3), resolved to an explicit block when the scenario loads.
 */

import { z } from 'zod';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { PHYSICAL_STATS, type Enemy, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { drawLineup, type Weighted } from '#lib/adventure/spawns.ts';
import { meanEnemySpeed } from '#lib/adventure/time.ts';
import type { Rng } from '#lib/utils/rng.ts';

const nonNegative = z.number().min(0);
const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const statName = z.enum(['strength', 'agility', 'willpower', 'endurance']);
const placeholderId = (kind: string) =>
	z.string().regex(new RegExp(`^${kind}-\\d+$`), `expected a placeholder id like ${kind}-1`);

const RewardsSchema = z
	.object({
		/** Stat EXP per kill, split over the area's stats by its favour (rules.favouredShare) */
		statExp: nonNegative,
		charExp: nonNegative,
		ap: nonNegative
	})
	.strict();

const ExplicitEnemySchema = z
	.object({
		maxHp: positive,
		attack: nonNegative,
		defense: nonNegative,
		speed: nonNegative,
		rewards: RewardsSchema
	})
	.strict();

const TemplateName = z.enum(['regular', 'boss']);

/** An enemy as written in the YAML: a stat block, or λ against a template. */
const EnemyInputSchema = z.union([
	ExplicitEnemySchema,
	z.object({ lambda: positive, template: TemplateName, rewards: RewardsSchema }).strict()
]);

/** Per-λ multipliers of a template (draft §3). */
const TemplateSchema = z
	.object({ maxHp: positive, attack: positive, defense: positive, speed: positive })
	.strict();

const AreaSchema = z
	.object({
		id: placeholderId('area'),
		favouredStats: z.array(statName).min(1).max(4),
		/** Character EXP to set out (0006 §8b); forfeited on a death */
		entryCharExp: nonNegative.default(0),
		/** Zone enemy id → spawn weight (0006 §8a) */
		spawns: z.record(placeholderId('enemy'), positive)
	})
	.strict();

/** Areas per zone (0006 §8a: "5 areas per zone stays"); area 5 holds the boss. */
export const AREAS_PER_ZONE = 5;

const ZoneSchema = z
	.object({
		id: placeholderId('zone'),
		/** The zone's graded pool, weakest first (0006 §8a) */
		enemies: z.record(placeholderId('enemy'), EnemyInputSchema),
		/** Ends area 5's run */
		boss: EnemyInputSchema,
		areas: z.array(AreaSchema).length(AREAS_PER_ZONE)
	})
	.strict()
	.superRefine((zone, ctx) => {
		zone.areas.forEach((area, i) => {
			if (area.id !== `area-${i + 1}`) {
				ctx.addIssue({
					code: 'custom',
					path: ['areas', i, 'id'],
					message: `expected area-${i + 1}`
				});
			}
			const unique = new Set(area.favouredStats);
			if (unique.size !== area.favouredStats.length) {
				ctx.addIssue({
					code: 'custom',
					path: ['areas', i, 'favouredStats'],
					message: 'duplicate stat'
				});
			}
			// 0006 §10: areas 1–4 favour one or two stats; area 5 gives all four
			const isBossArea = i === AREAS_PER_ZONE - 1;
			if (isBossArea ? unique.size !== 4 : unique.size > 2) {
				ctx.addIssue({
					code: 'custom',
					path: ['areas', i, 'favouredStats'],
					message: isBossArea
						? 'area 5 favours all four stats'
						: 'areas 1-4 favour one or two stats'
				});
			}
			for (const id of Object.keys(area.spawns)) {
				if (!(id in zone.enemies)) {
					ctx.addIssue({
						code: 'custom',
						path: ['areas', i, 'spawns', id],
						message: `unknown enemy ${id}`
					});
				}
			}
		});
	});

const StatsSchema = z
	.object({
		strength: nonNegative,
		agility: nonNegative,
		willpower: nonNegative,
		endurance: nonNegative
	})
	.strict();

const ScenarioSchema = z
	.object({
		/** One seed for every number the sim prints */
		seed: z.number().int().min(0),
		/** Sets the stat cap (5 × level, 0006 §1). Fixed: character levels aren't simulated yet */
		characterLevel: positiveInt,
		rules: z
			.object({
				/** Wins in an area that open the next one (0006 §8a) */
				areaUnlockCompletions: positiveInt,
				/** Share of a kill's stat EXP that goes to the area's favoured stats; the rest to the others (draft §4.3) */
				favouredShare: z.number().gt(0).max(1)
			})
			.strict(),
		/** Enemy stat blocks per λ, for enemies written as `lambda` + `template` */
		templates: z.object({ regular: TemplateSchema, boss: TemplateSchema }).strict(),
		table: z.object({ runs: positiveInt }).strict(),
		/** Per-area threshold sweep (draft §16 items 2 and 5), uniform stat level L, no gear */
		thresholds: z
			.object({
				/** The two win rates whose first level is reported */
				lowWinRate: z.number().gt(0).lt(1),
				highWinRate: z.number().gt(0).lt(1),
				/** Run times are reported at the high level plus each of these */
				plusLevels: z.array(positiveInt).min(1),
				/** The sweep gives up here and reports "-" */
				maxLevel: positiveInt,
				/** Concentration multipliers M on attack, defense and speed (not HP); sim-only, draft §8 */
				concentration: z.array(positive).min(1)
			})
			.strict(),
		/** Single-stat sensitivity (draft §16 item 4): +bump to one stat from an all-equal start */
		sensitivity: z
			.object({
				bump: positiveInt,
				cases: z.array(z.object({ area: z.string(), level: positiveInt }).strict()).min(1)
			})
			.strict(),
		progression: z
			.object({
				startProfiles: z.array(z.string()).min(1),
				/** The greedy policy farms the deepest area at or above this win rate */
				winRateThreshold: z.number().min(0).max(1),
				/** Real runs played between policy decisions */
				runsPerDecision: positiveInt,
				/** Monte Carlo runs behind each win-rate estimate the policy reads */
				estimateRuns: positiveInt,
				maxHours: positive
			})
			.strict(),
		profiles: z.array(z.object({ id: z.string(), stats: StatsSchema }).strict()).min(1),
		zones: z.array(ZoneSchema).min(1)
	})
	.strict()
	.superRefine((s, ctx) => {
		s.zones.forEach((zone, i) => {
			if (zone.id !== `zone-${i + 1}`) {
				ctx.addIssue({
					code: 'custom',
					path: ['zones', i, 'id'],
					message: `expected zone-${i + 1}`
				});
			}
		});
		const profileIds = new Set(s.profiles.map((p) => p.id));
		s.progression.startProfiles.forEach((id, i) => {
			if (!profileIds.has(id)) {
				ctx.addIssue({
					code: 'custom',
					path: ['progression', 'startProfiles', i],
					message: `unknown profile ${id}`
				});
			}
		});
	});

type RawScenario = z.infer<typeof ScenarioSchema>;
export type ScenarioEnemy = z.infer<typeof ExplicitEnemySchema>;
export type ScenarioZone = Omit<RawScenario['zones'][number], 'enemies' | 'boss'> & {
	enemies: Record<string, ScenarioEnemy>;
	boss: ScenarioEnemy;
};
export type ScenarioArea = z.infer<typeof AreaSchema>;
/** A validated scenario, every enemy an explicit stat block. */
export type Scenario = Omit<RawScenario, 'zones'> & { zones: ScenarioZone[] };

/** Turns a `lambda` + `template` enemy into its stat block (draft §3). */
function resolveEnemy(
	enemy: z.infer<typeof EnemyInputSchema>,
	templates: RawScenario['templates']
): ScenarioEnemy {
	if (!('lambda' in enemy)) return enemy;
	const t = templates[enemy.template];
	return {
		maxHp: t.maxHp * enemy.lambda,
		attack: t.attack * enemy.lambda,
		defense: t.defense * enemy.lambda,
		speed: t.speed * enemy.lambda,
		rewards: enemy.rewards
	};
}

/**
 * Validates parsed scenario YAML
 * @throws {Error} naming each bad path
 */
export function loadScenario(data: unknown): Scenario {
	const result = ScenarioSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid adventure scenario: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	const raw = result.data;
	return {
		...raw,
		zones: raw.zones.map((zone) => ({
			...zone,
			enemies: Object.fromEntries(
				Object.entries(zone.enemies).map(([id, e]) => [id, resolveEnemy(e, raw.templates)])
			),
			boss: resolveEnemy(zone.boss, raw.templates)
		}))
	};
}

/** An area ready to simulate: its place, its spawn table and its boss. */
export interface SimArea {
	/** `zone-1/area-3` */
	key: string;
	zoneIndex: number;
	areaIndex: number;
	favouredStats: readonly PhysicalStat[];
	entryCharExp: number;
	spawns: readonly Weighted<Enemy>[];
	/** Spawn-weighted mean enemy speed (the boss is not a spawn), what travel time divides by */
	meanEnemySpeed: number;
	boss?: Enemy;
}

/**
 * A scenario enemy as the game's Enemy. Its stat EXP goes `favouredShare` to
 * the area's favoured stats and the rest to the others (all of it to the
 * favoured stats by default, and all four stats favoured take it evenly).
 */
export function toEnemy(
	enemy: ScenarioEnemy,
	favoured: readonly PhysicalStat[],
	favouredShare = 1
): Enemy {
	const { rewards, ...block } = enemy;
	const others = PHYSICAL_STATS.filter((s) => !favoured.includes(s));
	const split = others.length === 0 ? 1 : favouredShare;
	const statExp: Partial<Record<PhysicalStat, number>> = Object.fromEntries(
		favoured.map((s) => [s, (rewards.statExp * split) / favoured.length])
	);
	if (split < 1) {
		for (const s of others) statExp[s] = (rewards.statExp * (1 - split)) / others.length;
	}
	return {
		...block,
		rewards: {
			statExp,
			charExp: rewards.charExp,
			ap: rewards.ap
		}
	};
}

/** Every area of the scenario, in progression order (zone by zone). */
export function simAreas(scenario: Scenario): SimArea[] {
	return scenario.zones.flatMap((zone, zoneIndex) =>
		zone.areas.map((area, areaIndex) => {
			const favouredStats = PHYSICAL_STATS.filter((s) => area.favouredStats.includes(s));
			const isBossArea = areaIndex === AREAS_PER_ZONE - 1;
			const share = scenario.rules.favouredShare;
			const spawns = Object.entries(area.spawns).map(([id, weight]) => ({
				value: toEnemy(zone.enemies[id], favouredStats, share),
				weight
			}));
			return {
				key: `${zone.id}/${area.id}`,
				zoneIndex,
				areaIndex,
				favouredStats,
				entryCharExp: area.entryCharExp,
				spawns,
				meanEnemySpeed: meanEnemySpeed(spawns),
				boss: isBossArea ? toEnemy(zone.boss, favouredStats, share) : undefined
			};
		})
	);
}

/** The area's lineup drawer, for estimateAdventure and real runs alike. */
export function areaLineup(area: SimArea, fights: number): (rng: Rng) => Enemy[] {
	return (rng) => drawLineup(area.spawns, fights, rng, area.boss);
}

export function profileStats(scenario: Scenario, id: string): PhysicalStats {
	const profile = scenario.profiles.find((p) => p.id === id);
	if (!profile) throw new Error(`unknown profile ${id}`);
	return { ...profile.stats };
}
