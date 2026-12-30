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
import { worldAreas, type Area, type EnemyRules } from '#lib/adventure/areas.ts';
import {
	loadAdventure,
	loadApUpgrades,
	loadUpgrades,
	type AdventureConfig
} from '#lib/config/config-loader.ts';
import { loadGear, type GearConfig } from '#lib/config/gear.ts';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';

export { AREAS_PER_ZONE } from '#lib/config/zones.ts';
export { areaLineup } from '#lib/adventure/areas.ts';

const nonNegative = z.number().min(0);
const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const SpendingPath = z.enum(['none', 'active', 'passive']);
const Purchase = z.object({ id: z.string(), level: positiveInt }).strict();
const SpendingPolicy = z
	.object({
		paths: z.array(SpendingPath).min(1),
		disciplineLevel: nonNegative.int().max(loadUpgrades().discipline.maxLevel),
		/** Fraction of travel time spent holding Practice on the active path. */
		holdShare: z.number().min(0).max(1),
		active: z.array(Purchase),
		passive: z.array(Purchase)
	})
	.strict();

export type AdventurePath = z.infer<typeof SpendingPath>;
export type ApPurchaseTarget = z.infer<typeof Purchase>;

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
				maxHours: positive,
				spending: SpendingPolicy.optional()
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
		const spending = s.progression.spending;
		if (!spending) return;
		const ap = loadApUpgrades();
		for (const path of ['active', 'passive'] as const) {
			spending[path].forEach(({ id, level }, i) => {
				const cell = Object.hasOwn(ap.cells, id) ? ap.cells[id] : undefined;
				const exclusive = cell && ap.grid.exclusive.rows.includes(cell.row);
				const opposite =
					exclusive &&
					ap.grid.exclusive.columns.some((column) => column === cell.column && column !== path);
				if (
					(!cell && !Object.hasOwn(ap.scalers, id)) ||
					(cell && level > cell.costs.length) ||
					opposite
				) {
					ctx.addIssue({
						code: 'custom',
						path: ['progression', 'spending', path, i],
						message: `invalid purchase target ${id} level ${level} for ${path}`
					});
				}
			});
		}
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

const gearOf = new WeakMap<Scenario, GearConfig>();

/**
 * Every area of the scenario's world, in progression order (zone by zone), with
 * its enemies built under the live 0023 rules (kind range and damage, shield
 * and offhand weapon from their drops): the same builders the game uses.
 */
export function simAreas(
	scenario: Scenario,
	adventure: AdventureConfig = loadAdventure()
): SimArea[] {
	return worldAreas(scenario, simRules(scenario, adventure));
}

/** The rules simAreas builds its enemies under */
export function simRules(scenario: Scenario, adventure: AdventureConfig): EnemyRules {
	let gear = gearOf.get(scenario);
	if (!gear) gearOf.set(scenario, (gear = loadGear(scenario)));
	return { gear, adventure };
}

export function profileStats(scenario: Scenario, id: string): PhysicalStats {
	const profile = scenario.profiles.find((p) => p.id === id);
	if (!profile) throw new Error(`unknown profile ${id}`);
	return { ...profile.stats };
}
