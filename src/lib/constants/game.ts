/**
 * Game balance and progression constants
 *
 * These constants define the core mechanics, timing, and balance of TomeClicker.
 * Centralizing these values makes game balance tuning easier and documents intent.
 */

import { loadBalance } from '#lib/config/config-loader.ts';

// Balance numbers come from src/lib/config/balance.yaml (design 0002/0014).
// Names stay exported from here so call sites don't change. Engine and UI
// constants (tick rate, hold interval, hold tip) are plain code below.
const balance = loadBalance();

/**
 * Interval between auto-clicks while Practice is held (200ms = 5 clicks/s).
 * A fixed cap so holding can't outscale idle income; see design/decisions/0003.
 */
export const HOLD_CLICK_INTERVAL_MS = 200;

// ============================================================================
// PROGRESSION UNLOCKS
// ============================================================================

/**
 * Lifetime EXP required to unlock the game header (level/exp display)
 * First UI element to appear after the player makes initial clicks
 */
export const HEADER_UNLOCK_THRESHOLD = balance.unlocks.header;

/**
 * Lifetime EXP required to unlock the navigation menu and upgrades page
 * Major progression gate that opens up the game's meta-progression
 */
export const MENU_UNLOCK_THRESHOLD = balance.unlocks.menu;

/**
 * Lifetime EXP required to access the upgrades page
 * Currently same as menu unlock (they appear together)
 */
export const UPGRADES_UNLOCK_THRESHOLD = balance.unlocks.upgrades;

// ============================================================================
// LEVEL SYSTEM
// ============================================================================

/**
 * Base EXP cost for the first level up (Level 1 → Level 2)
 * Scaling formula: BASE_LEVEL_COST * LEVEL_COST_MULTIPLIER^(currentLevel-1)
 */
export const BASE_LEVEL_COST = balance.levels.baseCost;

/**
 * Exponential multiplier for level up costs
 * Results in: 1k, 1M, 1B, 1T... (1000x per level)
 */
export const LEVEL_COST_MULTIPLIER = balance.levels.costMultiplier;

/**
 * The first run's hard level cap (design 0002: L5, shown as "Max level").
 * The sim's act-1 phase reads it too, so there is one number.
 */
export const LEVEL_CAP = balance.levels.cap;

/** Max level a retreat adds for the next run (0012 §26) */
export const RETREAT_CAP_GAIN = balance.levels.retreatCapGain;
export const RETREAT_REVEAL_RUNS = balance.levels.retreatRevealRuns;
export const RETREAT_REVEAL_KILLS = balance.levels.retreatRevealKills;

// ============================================================================
// STAT STUDYING SYSTEM
// ============================================================================

/**
 * Base EXP cost for the first stat level (Strength/Dex/Int/Wis 1 → 2)
 * Scaling formula: STAT_BASE_COST * STAT_COST_MULTIPLIER^(currentLevel-1)
 */
export const STAT_BASE_COST = balance.stats.baseCost;

/**
 * Exponential multiplier for stat studying costs
 * Results in: 100, 150, 225, 337... (1.5x per level)
 */
export const STAT_COST_MULTIPLIER = balance.stats.costMultiplier;

/**
 * Base EXP cost to start a stat studying session
 * Paid upfront before studying begins
 */
export const STUDYING_BASE_COST = balance.actions.studying.baseCost;

/**
 * EXP reward for completing a stat studying session
 * Modified by crit chance for +50% bonus
 */
export const STUDYING_REWARD = balance.actions.studying.reward;

/**
 * EXP multiplier applied per character level above 1 (click, idle and
 * Research reward). One value so the displayed rate matches what is paid.
 */
export const LEVEL_POWER_MULTIPLIER = balance.levels.powerMultiplier;

/**
 * Base EXP gained per ruminate cycle completion
 * Modified by ruminate upgrade bonuses
 */
export const RUMINATE_BASE_REWARD = balance.actions.ruminate.baseReward;

/**
 * Stat level every physical stat needs for the adventure unlock. The Library
 * marks a stat "goal reached" here; training keeps going past it.
 */
export const ADVENTURE_STAT_REQUIREMENT = balance.stats.adventureRequirement;

// ============================================================================
// COMBAT & CRITICAL HITS
// ============================================================================

/**
 * Base critical hit damage bonus as a decimal multiplier
 * 0.5 = +50% damage (1.5x total when crit lands)
 * Modified by critical damage upgrades
 */
export const BASE_CRIT_DAMAGE = balance.crit.baseDamage;

// ============================================================================
// GAME TIMING
// ============================================================================

/**
 * Game loop tick rate in milliseconds
 * Controls how frequently the game updates (1000ms = 1 second)
 */
export const GAME_TICK_RATE = 1000;

/**
 * The most one tick adds to play time, in ms. The page ticks every 100 ms, so
 * a tick this late means the timer was throttled (backgrounded tab) or the
 * machine slept, and that gap isn't active play. Not a balance number.
 */
export const PLAY_TIME_TICK_CAP_MS = 500;

/**
 * Base duration for stat studying actions in milliseconds
 * Studying actions include: Strength, Dex, Int, Wis studying
 * Modified by studying speed upgrades and global idle speed
 */
export const STUDYING_BASE_DURATION = balance.actions.studying.baseDuration;

/**
 * Base duration for ruminate action in milliseconds
 * Ruminate is the free idle action available early game
 * Modified by ruminate speed and global idle speed upgrades
 */
export const RUMINATE_BASE_DURATION = balance.actions.ruminate.baseDuration;

/**
 * Base duration for "Disassociate" meditation in milliseconds
 * Increases offline progress time per level
 */
export const MEDITATION_DISASSOCIATE_DURATION = balance.actions.meditationDisassociate.duration;

/**
 * EXP cost to start "Disassociate" meditation
 */
export const MEDITATION_DISASSOCIATE_COST = balance.actions.meditationDisassociate.cost;

// ============================================================================
// UPGRADE ECONOMICS & LEVEL CAPS
// ============================================================================
// NOTE: All upgrade costs, multipliers, max levels and the Discipline-type
// all-EXP factors are defined in src/lib/config/upgrades.yaml

// ============================================================================
// PRESS-AND-HOLD TIP (design/decisions/0003-ui-cue-vocabulary.md)
// ============================================================================

/** Taps on Practice before the "hold for steady practice" tip appears */
export const HOLD_TIP_TAP_THRESHOLD = 25;

/** Tapping faster than this many taps per second counts toward the sustained-rate trigger */
export const HOLD_TIP_MIN_TAPS_PER_SECOND = 2;

/** How long (ms) the player must keep tapping faster than the rate above to trigger the tip */
export const HOLD_TIP_RATE_DURATION_MS = 10000;

/** A single hold at least this long (ms) retires the tip for good */
export const HOLD_LEARNED_MIN_MS = 1000;

/** The tip is "ignored" if it stays visible this long (ms) without a qualifying hold */
export const HOLD_TIP_IGNORE_MS = 30000;

/** Maximum times the tip is ever shown (first trigger, then once after the next level-up) */
export const HOLD_TIP_MAX_SHOWS = 2;

// ============================================================================
// ACT INTERLUDE CUTSCENES (0019)
// ============================================================================
// Reading pace, not balance: tune by feel. A tap shows the next line at once.

/** Each interlude line stays alone at least this long (ms) before the next fades in */
export const INTERLUDE_LINE_MIN_MS = 2500;

/** Longer lines wait longer: this many ms per character, when that beats the floor */
export const INTERLUDE_LINE_MS_PER_CHAR = 45;

/** After the last line, the dismiss button waits this long (ms), so a tap can't skip it */
export const INTERLUDE_BUTTON_DELAY_MS = 1000;

// Crit and stat-curve numbers that calculations.ts used to hardcode
export const CRIT_CHANCE_CAP = balance.crit.chanceCap;
export const CRIT_DAMAGE_CAP = balance.crit.damageCap;
export const STAT_EXP_BASE = balance.stats.expBase;
export const STAT_EXP_GROWTH = balance.stats.expGrowth;

/** Stat EXP costs are rounded to the nearest multiple of this. */
export const STAT_EXP_ROUNDING = balance.stats.expRounding;

/** Floor for a Research cycle, in ms, however many speed upgrades are bought. */
export const RUMINATE_MIN_DURATION = balance.actions.ruminate.minDuration;

/** Character level that opens each system (Game.show* gates). */
export const TRAINING_UNLOCK_LEVEL = balance.unlocks.trainingLevel;
export const STATS_UNLOCK_LEVEL = balance.unlocks.statsLevel;
export const STAT_TRAINING_UNLOCK_LEVEL = balance.unlocks.statTrainingLevel;
export const ADVENTURE_GOAL_LEVEL = balance.unlocks.adventureGoalLevel;

/** Every physical stat at this level opens Meditation (dev builds only). */

/** From this character level, the next level's upgrades show greyed on the Upgrades page. */
export const UPGRADE_PREVIEW_LEVEL = balance.unlocks.upgradePreviewLevel;
export const STAT_STUDYING_COST_BASE = balance.stats.studyingCostBase;
export const STAT_STUDYING_COST_EXPONENT = balance.stats.studyingCostExponent;
export const STAT_LEVELS_PER_CHARACTER_LEVEL = balance.stats.levelsPerCharacterLevel;
export const STAT_MIN_CHARACTER_LEVEL = balance.stats.minCharacterLevel;
