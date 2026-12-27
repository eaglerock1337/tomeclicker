/**
 * Pure calculation functions for game mechanics
 * These functions are extracted from the Game class for better testability and modularity
 */

import type { Upgrade } from '#lib/game.ts';
import {
	BASE_LEVEL_COST,
	LEVEL_COST_MULTIPLIER,
	STUDYING_BASE_DURATION,
	RUMINATE_BASE_DURATION,
	RUMINATE_BASE_REWARD,
	STUDYING_REWARD,
	LEVEL_POWER_MULTIPLIER,
	CRIT_CHANCE_CAP,
	CRIT_DAMAGE_CAP,
	BASE_CRIT_DAMAGE,
	STAT_EXP_BASE,
	STAT_EXP_GROWTH,
	STAT_EXP_ROUNDING,
	RUMINATE_MIN_DURATION,
	STAT_STUDYING_COST_BASE,
	STAT_STUDYING_COST_EXPONENT,
	STAT_LEVELS_PER_CHARACTER_LEVEL,
	STAT_MIN_CHARACTER_LEVEL
} from '#lib/constants/game.ts';

/**
 * Calculates the EXP cost to reach the next level
 * Uses exponential scaling: BASE_LEVEL_COST * LEVEL_COST_MULTIPLIER^(level-1)
 *
 * @param currentLevel - The player's current level
 * @returns EXP required for next level
 *
 * @example
 * calculateLevelUpCost(1) // 1,000
 * calculateLevelUpCost(2) // 1,000,000
 * calculateLevelUpCost(3) // 1,000,000,000
 */
export function calculateLevelUpCost(currentLevel: number): number {
	return BASE_LEVEL_COST * Math.pow(LEVEL_COST_MULTIPLIER, currentLevel - 1);
}

/**
 * Calculates the current cost to purchase the next level of an upgrade
 *
 * Special handling:
 * - Discipline upgrade uses pure multiplicative cost (no Math.floor)
 * - Other upgrades use floored exponential cost
 *
 * @param upgrade - The upgrade to calculate cost for
 * @returns EXP cost for next level
 *
 * @example
 * const focusedPractice = { baseCost: 50, costMultiplier: 1.15, currentLevel: 0, id: 'focused-practice' }
 * calculateUpgradeCost(focusedPractice) // 50
 *
 * const discipline = { baseCost: 100000, costMultiplier: 10, currentLevel: 1, id: 'discipline' }
 * calculateUpgradeCost(discipline) // 1,000,000
 */
export function calculateUpgradeCost(upgrade: Upgrade): number {
	// Special handling for Discipline (multiplicative cost like level ups)
	if (upgrade.id === 'discipline') {
		return upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.currentLevel);
	}

	return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.currentLevel));
}

type Upgrades = { [key: string]: Upgrade };

/** `base` plus effectValue × level over every upgrade of one effect type. */
function sumEffect(upgrades: Upgrades, type: Upgrade['effectType'], base = 0): number {
	let total = base;
	for (const upgrade of Object.values(upgrades)) {
		if (upgrade.effectType === type) total += upgrade.effectValue * upgrade.currentLevel;
	}
	return total;
}

/** Speed from upgrades that take seconds off a base duration. Separate upgrades multiply. */
function speedFromSecondsOff(
	upgrades: Upgrades,
	type: Upgrade['effectType'],
	baseMs: number,
	minMs: number
): number {
	const base = baseMs / 1000;
	let multiplier = 1;
	for (const upgrade of Object.values(upgrades)) {
		if (upgrade.effectType === type) {
			const secondsOff = upgrade.effectValue * upgrade.currentLevel;
			multiplier *= base / Math.max(minMs / 1000, base - secondsOff);
		}
	}
	return multiplier;
}

export function calculateStudyingSpeedMultiplier(upgrades: Upgrades): number {
	// 1 second is the shortest a study session gets
	return speedFromSecondsOff(upgrades, 'studyingSpeed', STUDYING_BASE_DURATION, 1000);
}

/** Lower is cheaper. Each level takes its cut from what's left, so it never reaches 0. */
export function calculateStudyingCostMultiplier(upgrades: Upgrades): number {
	let multiplier = 1;
	for (const upgrade of Object.values(upgrades)) {
		if (upgrade.effectType === 'studyingEfficiency') {
			multiplier *= Math.pow(1 - upgrade.effectValue, upgrade.currentLevel);
		}
	}
	return multiplier;
}

export function calculateRuminateExpBonus(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'researchPower');
}

export function calculateGlobalIdleSpeedMultiplier(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'globalIdleSpeed', 1);
}

export function calculateRuminateSpeedMultiplier(upgrades: Upgrades): number {
	return speedFromSecondsOff(
		upgrades,
		'researchSpeed',
		RUMINATE_BASE_DURATION,
		RUMINATE_MIN_DURATION
	);
}

/**
 * Calculates the stat EXP required to reach the next level (v0.1.5+ stat system)
 * Uses the formula: 100 × (1.5 ^ statLevel), rounded to nearest 5
 *
 * Special case: Level 0 → 1 requires exactly 100 stat EXP to unlock
 *
 * @param currentStatLevel - The current level of the stat
 * @returns Stat EXP required to reach the next level
 *
 * @example
 * calculateStatExpRequired(0) // 100 (Level 0 → 1, unlock stat)
 * calculateStatExpRequired(1) // 150 (Level 1 → 2)
 * calculateStatExpRequired(2) // 225 (Level 2 → 3)
 * calculateStatExpRequired(3) // 340 (Level 3 → 4)
 * calculateStatExpRequired(10) // 5,830 (Level 10 → 11)
 */
export function calculateStatExpRequired(currentStatLevel: number): number {
	// Level 0 → 1 costs the curve's base (expBase in balance.yaml), unrounded
	if (currentStatLevel === 0) {
		return STAT_EXP_BASE;
	}

	// Level 1+: Exponential scaling with base 1.5
	// Level 1 → 2: 150, Level 2 → 3: 225, Level 3 → 4: 340, etc.
	const rawCost = STAT_EXP_BASE * Math.pow(STAT_EXP_GROWTH, currentStatLevel);
	return Math.round(rawCost / STAT_EXP_ROUNDING) * STAT_EXP_ROUNDING;
}

/**
 * Calculates the character EXP cost to start stat studying (v0.1.5+ studying economy)
 * Uses the formula: 100,000 × (statLevel ^ 1.3)
 *
 * Special case: Level 0 studying costs 100,000 character EXP (unlock cost)
 *
 * @param currentStatLevel - The current level of the stat being studied
 * @returns Character EXP cost to start studying this stat
 *
 * @example
 * calculateStatStudyingCost(0) // 100,000 (Study to unlock stat at level 1)
 * calculateStatStudyingCost(1) // 100,000 (Study Strength 1→2)
 * calculateStatStudyingCost(5) // 900,000 (Study Strength 5→6)
 * calculateStatStudyingCost(10) // 2,800,000 (Study Strength 10→11)
 * calculateStatStudyingCost(20) // 13,000,000 (Study Strength 20→21)
 */
export function calculateStatStudyingCost(currentStatLevel: number): number {
	// Special case: Level 0 studying costs 100,000 character EXP
	if (currentStatLevel === 0) {
		return STAT_STUDYING_COST_BASE;
	}

	return Math.floor(
		STAT_STUDYING_COST_BASE * Math.pow(currentStatLevel, STAT_STUDYING_COST_EXPONENT)
	);
}

/**
 * Calculates the maximum stat level allowed based on character level (5:1 ratio)
 * Each character level unlocks 5 potential stat levels
 *
 * @param characterLevel - The player's current character level
 * @returns Maximum stat level allowed
 *
 * @example
 * calculateMaxStatLevel(3) // 15 (Character Level 3 = 15 stat levels max)
 * calculateMaxStatLevel(4) // 20 (Character Level 4 = 20 stat levels max)
 * calculateMaxStatLevel(20) // 100 (Character Level 20 = 100 stat levels max)
 */
export function calculateMaxStatLevel(characterLevel: number): number {
	// Character levels 1-2 have no stat training available
	if (characterLevel < STAT_MIN_CHARACTER_LEVEL) {
		return 0;
	}
	// 5:1 ratio: Each character level unlocks 5 potential stat levels
	return characterLevel * STAT_LEVELS_PER_CHARACTER_LEVEL;
}

/** Flat stat EXP added to each study completion. */
export function calculateStatGainBonus(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'statGain');
}

export function calculateStudyingCritChance(upgrades: Upgrades): number {
	return Math.min(CRIT_CHANCE_CAP, sumEffect(upgrades, 'studyingCrit'));
}

export function calculateClickCritChance(upgrades: Upgrades): number {
	return Math.min(CRIT_CHANCE_CAP, sumEffect(upgrades, 'clickCrit'));
}

export function calculateClickCritDamage(upgrades: Upgrades): number {
	return Math.min(CRIT_DAMAGE_CAP, sumEffect(upgrades, 'clickCritDamage', BASE_CRIT_DAMAGE));
}

export function calculateRuminateCritChance(upgrades: Upgrades): number {
	return Math.min(CRIT_CHANCE_CAP, sumEffect(upgrades, 'researchCrit'));
}

export function calculateRuminateCritDamage(upgrades: Upgrades): number {
	return Math.min(CRIT_DAMAGE_CAP, sumEffect(upgrades, 'researchCritDamage', BASE_CRIT_DAMAGE));
}

export function calculateStudyingCritDamage(upgrades: Upgrades): number {
	return Math.min(CRIT_DAMAGE_CAP, sumEffect(upgrades, 'studyingCritDamage', BASE_CRIT_DAMAGE));
}

export function calculateClickMultiplierPercent(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'clickMultiplierPercent', 1);
}

export function calculateRuminateMultiplierPercent(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'researchMultiplierPercent', 1);
}

/** Multiplicative boosts (Second Wind) apply on top of the additive sum. */
export function calculateStatGainMultiplierPercent(upgrades: Upgrades): number {
	return sumEffect(upgrades, 'statGainPercent', 1) * calculateStatGainBoost(upgrades);
}

/**
 * The multiplicative stat EXP boosts alone (Second Wind): effectValue^level over
 * every 'statGainMultiplier' upgrade. They multiply stat EXP from every source
 * (0012 §27). Adventure's kills use this and not the additive studying %
 * upgrades, which don't apply to adventure (0006 §10, §12).
 *
 * @returns 1 when none are owned
 */
export function calculateStatGainBoost(upgrades: { [key: string]: Upgrade }): number {
	let multiplier = 1.0;
	for (const upgrade of Object.values(upgrades)) {
		if (upgrade.effectType === 'statGainMultiplier' && upgrade.currentLevel > 0) {
			multiplier *= Math.pow(upgrade.effectValue, upgrade.currentLevel);
		}
	}
	return multiplier;
}

/**
 * EXP multiplier from character level: LEVEL_POWER_MULTIPLIER^(level-1)
 *
 * @param level - Character level
 * @returns 1 at level 1 or below
 */
export function calculateLevelPowerMultiplier(level: number): number {
	return level > 1 ? Math.pow(LEVEL_POWER_MULTIPLIER, level - 1) : 1;
}

/**
 * Research (ruminate) reward before the crit roll. Shared by the completion
 * code and the display getter so the shown value is the paid value.
 *
 * @param flatBonus - Flat Research bonus from upgrades
 * @param percentMult - Research percentage multiplier from upgrades
 * @param level - Character level
 * @param disciplineMult - All-EXP (discipline) multiplier
 */
export function researchRewardBeforeCrit(
	flatBonus: number,
	percentMult: number,
	level: number,
	disciplineMult: number
): number {
	return (
		(RUMINATE_BASE_REWARD + flatBonus) *
		percentMult *
		calculateLevelPowerMultiplier(level) *
		disciplineMult
	);
}

/**
 * Stat EXP granted by one stat-training completion, before the crit roll.
 * Shared by the completion code and the display getter.
 *
 * @param flatBonus - Flat stat gain bonus from upgrades
 * @param percentMult - Stat gain percentage multiplier from upgrades
 */
export function statExpBeforeCrit(flatBonus: number, percentMult: number): number {
	return (STUDYING_REWARD + flatBonus) * percentMult;
}
