/**
 * Configuration loader for game balance and upgrade definitions
 * Loads YAML config files and validates them with Zod schemas
 */

import { z } from 'zod';
import adventureYaml from './adventure.yaml';
import balanceYaml from './balance.yaml';
import upgradesYaml from './upgrades.yaml';

// Zod schema for upgrade definitions
const UpgradeConfigSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string(),
	effect: z.string(),
	baseCost: z.number().positive(),
	costMultiplier: z.number().positive(),
	maxLevel: z.number().int().positive(),
	category: z.enum(['click', 'research', 'studying', 'special']),
	effectType: z.enum([
		'clickMultiplier',
		'clickCrit',
		'clickCritDamage',
		'clickMultiplierPercent',
		'researchSpeed',
		'researchPower',
		'researchCrit',
		'researchCritDamage',
		'researchMultiplierPercent',
		'studyingSpeed',
		'studyingEfficiency',
		'statGain',
		'statGainPercent',
		'statGainMultiplier',
		'studyingCrit',
		'studyingCritDamage',
		'levelUp',
		'discipline',
		'critChance',
		'critDamage',
		'globalIdleSpeed',
		'idleExp',
		'idleFocus',
		'studyingCost'
	]),
	effectValue: z.number(),
	minLevel: z.number().int().positive().optional()
});

// Type inference from Zod schema
export type UpgradeConfig = z.infer<typeof UpgradeConfigSchema>;

// Schema for the entire upgrades YAML file
const UpgradesFileSchema = z.record(z.string(), UpgradeConfigSchema);

/**
 * Loads and validates upgrade definitions from parsed YAML data
 * @param yamlData - Parsed YAML data object
 * @returns Validated upgrade configurations indexed by ID
 * @throws {Error} If validation fails
 */
export function loadUpgradesFromData(yamlData: unknown): Record<string, UpgradeConfig> {
	try {
		// Validate against schema
		const validated = UpgradesFileSchema.parse(yamlData);
		return validated;
	} catch (error) {
		if (error instanceof z.ZodError) {
			throw new Error(
				`invalid upgrade configuration: ${error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
				{ cause: error }
			);
		}
		throw new Error(`failed to load upgrades: ${error}`, { cause: error });
	}
}

/**
 * Loads upgrade definitions from the bundled YAML file
 * Uses Rollup YAML plugin to import and parse at build time
 * This makes it work synchronously in both dev and production
 */
export function loadUpgrades(): Record<string, UpgradeConfig> {
	return loadUpgradesFromData(upgradesYaml);
}

const positive = z.number().positive();
const positiveInt = z.number().int().positive();

// strict() so a typo'd key fails loudly instead of silently using nothing
const BalanceSchema = z
	.object({
		unlocks: z
			.object({
				header: positive,
				menu: positive,
				upgrades: positive,
				trainingLevel: positiveInt,
				statsLevel: positiveInt,
				statTrainingLevel: positiveInt,
				adventureGoalLevel: positiveInt,
				upgradePreviewLevel: positiveInt
			})
			.strict(),
		levels: z
			.object({
				baseCost: positive,
				costMultiplier: positive,
				powerMultiplier: positive,
				cap: positiveInt,
				retreatCapGain: positiveInt
			})
			.strict(),
		stats: z
			.object({
				baseCost: positive,
				costMultiplier: positive,
				adventureRequirement: positiveInt,
				expBase: positive,
				expGrowth: positive,
				expRounding: positiveInt,
				studyingCostBase: positive,
				studyingCostExponent: positive,
				levelsPerCharacterLevel: positiveInt,
				minCharacterLevel: positiveInt
			})
			.strict(),
		actions: z
			.object({
				studying: z
					.object({ baseCost: positive, reward: positive, baseDuration: positive })
					.strict(),
				ruminate: z
					.object({ baseReward: positive, baseDuration: positive, minDuration: positive })
					.strict(),
				meditationDisassociate: z.object({ cost: positive, duration: positive }).strict()
			})
			.strict(),
		crit: z
			.object({
				baseDamage: positive,
				chanceCap: z.number().positive().max(1),
				damageCap: positive
			})
			.strict()
	})
	.strict();

export type BalanceConfig = z.infer<typeof BalanceSchema>;

/**
 * Validates parsed balance YAML
 * @throws {Error} naming each bad path if validation fails
 */
export function loadBalanceFromData(yamlData: unknown): BalanceConfig {
	const result = BalanceSchema.safeParse(yamlData);
	if (!result.success) {
		throw new Error(
			`invalid balance configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Loads the bundled balance.yaml */
export function loadBalance(): BalanceConfig {
	return loadBalanceFromData(balanceYaml);
}

// Adventure combat constants (design 0006 §9a). strict() for the same reason
// as BalanceSchema. Every value is a placeholder until the scaling pass.
const AdventureSchema = z
	.object({
		combat: z
			.object({
				stats: z
					.object({
						attackPerStrength: positive,
						speedPerAgility: positive,
						defensePerWillpower: positive,
						hpPerEndurance: positive
					})
					.strict(),
				damage: z
					.object({
						defenseFactor: z.number().min(0),
						// A share of the attacker's attack, so the floor scales with it
						minDamageShare: positive.max(1)
					})
					.strict(),
				speed: z
					.object({
						// Excess speed ratio (own / opponent − 1) at which the chance is 100%
						secondActionFullAt: positive,
						thirdActionFullAt: positive
					})
					.strict()
					.refine((s) => s.thirdActionFullAt > s.secondActionFullAt, {
						message: 'thirdActionFullAt must be above secondActionFullAt',
						path: ['thirdActionFullAt']
					}),
				roundCap: positiveInt
			})
			.strict(),
		run: z.object({ fights: positiveInt }).strict(),
		estimate: z.object({ runs: positiveInt, winChanceRuns: positiveInt }).strict(),
		// Run time (0006 §11), read by src/lib/adventure/time.ts
		time: z
			.object({
				// The two phases around a run's fights (0006 §14)
				prepare: z.object({ baseSeconds: z.number().min(0) }).strict(),
				recover: z.object({ baseSeconds: z.number().min(0) }).strict(),
				// How speed shortens both: linearly from the base at a ratio of 1 down to
				// base × minShare at maxSpeedRatio, where ratio = player speed / the
				// area's mean enemy speed
				phaseSpeed: z
					.object({
						maxSpeedRatio: z.number().gt(1),
						minShare: z.number().min(0).max(1)
					})
					.strict(),
				secondsPerRound: positive,
				maxTickSeconds: positive
			})
			.strict()
	})
	.strict();

export type AdventureConfig = z.infer<typeof AdventureSchema>;

/**
 * Validates parsed adventure YAML
 * @throws {Error} naming each bad path if validation fails
 */
export function loadAdventureFromData(yamlData: unknown): AdventureConfig {
	const result = AdventureSchema.safeParse(yamlData);
	if (!result.success) {
		throw new Error(
			`invalid adventure configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Loads the bundled adventure.yaml */
export function loadAdventure(): AdventureConfig {
	return loadAdventureFromData(adventureYaml);
}
