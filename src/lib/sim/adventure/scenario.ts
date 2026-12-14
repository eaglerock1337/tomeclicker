/**
 * Adventure sim scenarios (design 0014, for 0006 §11's scaling pass).
 *
 * A scenario is sim input, NOT game content: placeholder zones (`zone-1`,
 * `zone-2`), areas (`area-1..5`) and enemies with basic stat blocks and
 * rewards, plus player stat profiles and the policy's knobs. Gamey-boi edits
 * the YAML (tests/sim/adventure-scenarios.yaml) to tune; the combat, time
 * and reward rules all come from the game's own adventure code.
 */

import { z } from 'zod';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { PHYSICAL_STATS, type Enemy, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { drawLineup, type Weighted } from '#lib/adventure/spawns.ts';
import type { Rng } from '#lib/utils/rng.ts';

const nonNegative = z.number().min(0);
const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const statName = z.enum(['strength', 'agility', 'willpower', 'endurance']);
const placeholderId = (kind: string) =>
	z.string().regex(new RegExp(`^${kind}-\\d+$`), `expected a placeholder id like ${kind}-1`);

const EnemySchema = z
	.object({
		maxHp: positive,
		attack: nonNegative,
		defense: nonNegative,
		speed: nonNegative,
		rewards: z
			.object({
				/** Stat EXP per kill, split evenly over the area's favoured stats */
				statExp: nonNegative,
				charExp: nonNegative,
				ap: nonNegative
			})
			.strict()
	})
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
		enemies: z.record(placeholderId('enemy'), EnemySchema),
		/** Ends area 5's run */
		boss: EnemySchema,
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
				areaUnlockCompletions: positiveInt
			})
			.strict(),
		table: z.object({ runs: positiveInt }).strict(),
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

export type Scenario = z.infer<typeof ScenarioSchema>;
export type ScenarioEnemy = z.infer<typeof EnemySchema>;
export type ScenarioZone = z.infer<typeof ZoneSchema>;
export type ScenarioArea = z.infer<typeof AreaSchema>;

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
	return result.data;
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
	boss?: Enemy;
}

/** A scenario enemy as the game's Enemy, its stat EXP split over the area's favoured stats. */
export function toEnemy(enemy: ScenarioEnemy, favoured: readonly PhysicalStat[]): Enemy {
	const { rewards, ...block } = enemy;
	const share = rewards.statExp / favoured.length;
	return {
		...block,
		rewards: {
			statExp: Object.fromEntries(favoured.map((s) => [s, share])),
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
			return {
				key: `${zone.id}/${area.id}`,
				zoneIndex,
				areaIndex,
				favouredStats,
				entryCharExp: area.entryCharExp,
				spawns: Object.entries(area.spawns).map(([id, weight]) => ({
					value: toEnemy(zone.enemies[id], favouredStats),
					weight
				})),
				boss: isBossArea ? toEnemy(zone.boss, favouredStats) : undefined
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
