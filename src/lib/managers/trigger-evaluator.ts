/**
 * Trigger evaluation
 *
 * One evaluator for every unlock trigger (story entries, Notes topics), so a new trigger
 * type is added in one place. Pure: it reads game state through the injected deps.
 */

import type { Stats } from '#lib/game.ts';

/**
 * Comprehensive trigger condition types supporting all story progression patterns
 * Designed for extensibility - add new types without breaking existing code
 */
export type TriggerCondition =
	// Threshold-based (simple comparisons)
	| { type: 'exp'; threshold: number }
	| { type: 'lifetimeExp'; threshold: number }
	| { type: 'level'; threshold: number; operator?: 'gte' | 'eq' }

	// Upgrade-based
	| { type: 'upgradeOwned'; upgradeId: string }
	| { type: 'upgradeLevel'; upgradeId: string; level: number }

	// Stat-based
	| { type: 'statLevel'; stat: keyof Stats; level: number }
	| { type: 'allStatsLevel'; level: number } // All stats >= level
	| { type: 'anyStatLevel'; level: number } // Any stat >= level
	| { type: 'totalStats'; total: number } // Sum of all stats

	// UI/Feature unlocks
	| { type: 'adventureUnlocked' }
	| { type: 'adventureUnlockAttempted' } // Player clicked unlock button (stats met)
	| { type: 'questingUnlocked' }
	| { type: 'tomesUnlocked' }
	| { type: 'nameSet' } // Player has set their name

	// Story sequencing
	| { type: 'storyUnlocked'; entryId: string } // Another story entry has been unlocked

	// Adventure system
	| { type: 'adventureDeath'; count: number } // nth run ended in a death (1 = the first)
	| { type: 'retreatRevealed' } // The Retreat teaser goals are met and its name shows (0021 §1)
	| { type: 'bestiaryOpen' } // The Bestiary has opened: the first safe return with a record (0021 §1)
	| { type: 'apUnlocked' } // The AP page has opened: the first win that pays AP (0021 §1)
	| { type: 'arsenalOpen' } // The arsenal has opened: the first item found (0004)
	| { type: 'adventureCompleted'; count: number } // Completed nth adventure
	| { type: 'chestOpened'; count: number } // Opened nth chest
	| { type: 'itemDuplicate'; count: number } // Found nth duplicate
	| { type: 'itemFoundAgain' } // An item from before the last retreat dropped again (0026)
	| { type: 'gearMaxed' } // All gear slots maxed

	// Prestige/Retreat system (future)
	| { type: 'maxLevelReached'; level: number } // Hit max level for first time
	| { type: 'retreatAvailable' } // Can perform retreat
	| { type: 'retreatCompleted'; count: number } // Completed nth retreat
	| { type: 'previousMaxReached' } // Reached previous max level again

	// Quest system (future)
	| { type: 'questCompleted'; count: number; questLevel?: number }

	// Tome system (future)
	| { type: 'tomeChapter'; tomeId: string; chapter: number }
	| { type: 'tomeCompleted'; tomeId: string }

	// Composite conditions (for complex triggers)
	| { type: 'all'; conditions: TriggerCondition[] } // AND logic
	| { type: 'any'; conditions: TriggerCondition[] } // OR logic

	// Manual/testing
	| { type: 'manual'; eventId?: string }; // Only unlock via explicit call

/**
 * Game state the triggers read (story entries and Notes; dependency injection)
 */
export interface TriggerDependencies {
	// Current game state accessors
	getCurrentExp: () => number;
	getLifetimeExp: () => number;
	getCurrentLevel: () => number;
	getStats: () => Stats;
	// Triggers only read an upgrade's level
	getUpgrades: () => { [key: string]: { currentLevel: number } };
	getPlayerName: () => string;

	// Feature unlock checks
	areAllStatsUnlocked: () => boolean;
	isAdventureModeUnlocked: () => boolean;
	isAdventureUnlockAttempted: () => boolean;

	// Optional - gracefully degrade if not provided
	/** Runs that ended in a death, ever (2.4) */
	getAdventureDeaths?: () => number;
	/** The AP page or the Bestiary is open (2.5) */
	isBestiaryOpen?: () => boolean;
	isRetreatRevealed?: () => boolean;
	isApUnlocked?: () => boolean;
	isArsenalOpen?: () => boolean;
	getAdventureCount?: () => number;
	getChestCount?: () => number;
	getDuplicateCount?: () => number;
	isItemFoundAgain?: () => boolean;
	isGearMaxed?: () => boolean;

	getRetreatCount?: () => number;
	canRetreat?: () => boolean;
	getPreviousMaxLevel?: () => number;

	getQuestCount?: () => number;
	isQuestingUnlocked?: () => boolean;

	getTomeProgress?: (tomeId: string) => number;
	isTomeCompleted?: (tomeId: string) => boolean;
	areTomesUnlocked?: () => boolean;
}

/**
 * Whether a trigger condition is met.
 * Uses optional chaining for future dependencies to gracefully degrade.
 *
 * @param isStoryUnlocked - answers `storyUnlocked` triggers; callers without a story
 *   (Notes) omit it and those triggers read as unmet
 */
export function evaluateTrigger(
	trigger: TriggerCondition,
	deps: TriggerDependencies,
	isStoryUnlocked: (entryId: string) => boolean = () => false
): boolean {
	switch (trigger.type) {
		// Simple thresholds
		case 'exp':
			return deps.getCurrentExp() >= trigger.threshold;
		case 'lifetimeExp':
			return deps.getLifetimeExp() >= trigger.threshold;
		case 'level': {
			const level = deps.getCurrentLevel();
			if (trigger.operator === 'eq') return level === trigger.threshold;
			return level >= trigger.threshold; // default: gte
		}

		// Upgrades
		case 'upgradeOwned': {
			const upgrade = deps.getUpgrades()[trigger.upgradeId];
			return upgrade && upgrade.currentLevel > 0;
		}
		case 'upgradeLevel': {
			const upgrade = deps.getUpgrades()[trigger.upgradeId];
			return upgrade && upgrade.currentLevel >= trigger.level;
		}

		// Stats
		case 'statLevel': {
			const stats = deps.getStats();
			return stats[trigger.stat] >= trigger.level;
		}
		case 'allStatsLevel': {
			const stats = deps.getStats();
			const physicalStats: (keyof Stats)[] = ['strength', 'agility', 'willpower', 'endurance'];
			return physicalStats.every((stat) => stats[stat] >= trigger.level);
		}
		case 'anyStatLevel': {
			const stats = deps.getStats();
			const physicalStats: (keyof Stats)[] = ['strength', 'agility', 'willpower', 'endurance'];
			return physicalStats.some((stat) => stats[stat] >= trigger.level);
		}
		case 'totalStats': {
			const stats = deps.getStats();
			const total = stats.strength + stats.agility + stats.willpower + stats.endurance;
			return total >= trigger.total;
		}

		// Feature unlocks
		case 'adventureUnlocked':
			return deps.isAdventureModeUnlocked();
		case 'adventureUnlockAttempted':
			return deps.isAdventureUnlockAttempted();
		case 'nameSet':
			return deps.getPlayerName() !== '' && deps.getPlayerName() !== 'A Stranger';

		// Story sequencing
		case 'storyUnlocked':
			return isStoryUnlocked(trigger.entryId);

		// Adventure system (graceful degradation)
		case 'adventureDeath':
			return (deps.getAdventureDeaths?.() ?? 0) >= trigger.count;
		case 'retreatRevealed':
			return deps.isRetreatRevealed?.() ?? false;
		case 'bestiaryOpen':
			return deps.isBestiaryOpen?.() ?? false;
		case 'apUnlocked':
			return deps.isApUnlocked?.() ?? false;
		case 'arsenalOpen':
			return deps.isArsenalOpen?.() ?? false;
		case 'adventureCompleted':
			return (deps.getAdventureCount?.() ?? 0) >= trigger.count;
		case 'chestOpened':
			return (deps.getChestCount?.() ?? 0) >= trigger.count;
		case 'itemDuplicate':
			return (deps.getDuplicateCount?.() ?? 0) >= trigger.count;
		case 'itemFoundAgain':
			return deps.isItemFoundAgain?.() ?? false;
		case 'gearMaxed':
			return deps.isGearMaxed?.() ?? false;

		// Future: Retreat/Prestige system
		case 'maxLevelReached':
			return deps.getCurrentLevel() >= trigger.level;
		case 'retreatAvailable':
			return deps.canRetreat?.() ?? false;
		case 'retreatCompleted':
			return (deps.getRetreatCount?.() ?? 0) >= trigger.count;
		case 'previousMaxReached': {
			const currentLevel = deps.getCurrentLevel();
			const previousMax = deps.getPreviousMaxLevel?.() ?? 0;
			return previousMax > 0 && currentLevel >= previousMax;
		}

		// Future: Quest system
		case 'questCompleted':
			return (deps.getQuestCount?.() ?? 0) >= trigger.count;
		case 'questingUnlocked':
			return deps.isQuestingUnlocked?.() ?? false;

		// Future: Tome system
		case 'tomeChapter':
			return (deps.getTomeProgress?.(trigger.tomeId) ?? 0) >= trigger.chapter;
		case 'tomeCompleted':
			return deps.isTomeCompleted?.(trigger.tomeId) ?? false;
		case 'tomesUnlocked':
			return deps.areTomesUnlocked?.() ?? false;

		// Composite conditions
		case 'all':
			return trigger.conditions.every((c) => evaluateTrigger(c, deps, isStoryUnlocked));
		case 'any':
			return trigger.conditions.some((c) => evaluateTrigger(c, deps, isStoryUnlocked));

		// Manual unlock
		case 'manual':
			return false; // Only via explicit unlockEntry() call

		default:
			return false;
	}
}
