/**
 * Adventure sim scenarios (design 0014, for 0006 §11's scaling pass).
 *
 * A scenario is the sim's own input: the seed, player stat profiles, the
 * policy's knobs and the sweep settings (tests/sim/adventure-scenarios.yaml).
 * The world it fights in is the game's: zones, enemies, rewards and the area
 * rules come from src/lib/config/zones.yaml, and combat, time and rewards from
 * the game's adventure code, so the sim always runs the real game content.
 */

import { z } from 'zod';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { worldAreas, type Area } from '#lib/adventure/areas.ts';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';

export { AREAS_PER_ZONE } from '#lib/config/zones.ts';
export { areaLineup } from '#lib/adventure/areas.ts';

const nonNegative = z.number().min(0);
const positive = z.number().positive();
const positiveInt = z.number().int().positive();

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
		profiles: z.array(z.object({ id: z.string(), stats: StatsSchema }).strict()).min(1)
	})
	.strict()
	.superRefine((s, ctx) => {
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

/** A validated scenario, with the game's world (zones.yaml) it runs in. */
export type Scenario = z.infer<typeof ScenarioSchema> & ZonesConfig;
/** An area as the sim plays it: the game's own. */
export type SimArea = Area;

/**
 * Validates parsed scenario YAML and pairs it with the world, the game's
 * zones.yaml unless a test passes another
 * @throws {Error} naming each bad path
 */
export function loadScenario(data: unknown, world: ZonesConfig = loadZones()): Scenario {
	const result = ScenarioSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid adventure scenario: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return { ...result.data, rules: world.rules, zones: world.zones };
}

/** Every area of the scenario's world, in progression order (zone by zone). */
export function simAreas(scenario: Scenario): SimArea[] {
	return worldAreas(scenario);
}

export function profileStats(scenario: Scenario, id: string): PhysicalStats {
	const profile = scenario.profiles.find((p) => p.id === id);
	if (!profile) throw new Error(`unknown profile ${id}`);
	return { ...profile.stats };
}
