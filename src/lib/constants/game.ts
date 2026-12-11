/**
 * Game balance and progression constants
 *
 * These constants define the core mechanics, timing, and balance of TomeClicker.
 * Centralizing these values makes game balance tuning easier and documents intent.
 */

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
export const HEADER_UNLOCK_THRESHOLD = 10;

/**
 * Lifetime EXP required to unlock the navigation menu and upgrades page
 * Major progression gate that opens up the game's meta-progression
 */
export const MENU_UNLOCK_THRESHOLD = 50;

/**
 * Lifetime EXP required to access the upgrades page
 * Currently same as menu unlock (they appear together)
 */
export const UPGRADES_UNLOCK_THRESHOLD = 50;

// ============================================================================
// LEVEL SYSTEM
// ============================================================================

/**
 * Base EXP cost for the first level up (Level 1 → Level 2)
 * Scaling formula: BASE_LEVEL_COST * LEVEL_COST_MULTIPLIER^(currentLevel-1)
 */
export const BASE_LEVEL_COST = 1000;

/**
 * Exponential multiplier for level up costs
 * Results in: 1k, 1M, 1B, 1T... (1000x per level)
 */
export const LEVEL_COST_MULTIPLIER = 1000;

// ============================================================================
// STAT STUDYING SYSTEM
// ============================================================================

/**
 * Base EXP cost for the first stat level (Strength/Dex/Int/Wis 1 → 2)
 * Scaling formula: STAT_BASE_COST * STAT_COST_MULTIPLIER^(currentLevel-1)
 */
export const STAT_BASE_COST = 100;

/**
 * Exponential multiplier for stat studying costs
 * Results in: 100, 150, 225, 337... (1.5x per level)
 */
export const STAT_COST_MULTIPLIER = 1.5;

/**
 * Base EXP cost to start a stat studying session
 * Paid upfront before studying begins
 */
export const STUDYING_BASE_COST = 10;

/**
 * EXP reward for completing a stat studying session
 * Modified by crit chance for +50% bonus
 */
export const STUDYING_REWARD = 25;

/**
 * EXP multiplier applied per character level above 1 (click, idle and
 * Research reward). One value so the displayed rate matches what is paid.
 */
export const LEVEL_POWER_MULTIPLIER = 10;

/**
 * Base EXP gained per ruminate cycle completion
 * Modified by ruminate upgrade bonuses
 */
export const RUMINATE_BASE_REWARD = 10;

/**
 * Stat level every physical stat needs for the adventure unlock. The Library
 * marks a stat "goal reached" here; training keeps going past it.
 */
export const ADVENTURE_STAT_REQUIREMENT = 5;

// ============================================================================
// COMBAT & CRITICAL HITS
// ============================================================================

/**
 * Base critical hit damage bonus as a decimal multiplier
 * 0.5 = +50% damage (1.5x total when crit lands)
 * Modified by critical damage upgrades
 */
export const BASE_CRIT_DAMAGE = 0.5;

/**
 * Critical hit damage multiplier for studying rewards
 * Used when determining EXP bonus from crit hits during studying
 */
export const STUDYING_CRIT_MULTIPLIER = 1.5;

// ============================================================================
// GAME TIMING
// ============================================================================

/**
 * Game loop tick rate in milliseconds
 * Controls how frequently the game updates (1000ms = 1 second)
 */
export const GAME_TICK_RATE = 1000;

/**
 * Base duration for stat studying actions in milliseconds
 * Studying actions include: Strength, Dex, Int, Wis studying
 * Modified by studying speed upgrades and global idle speed
 */
export const STUDYING_BASE_DURATION = 15000;

/**
 * Base duration for ruminate action in milliseconds
 * Ruminate is the free idle action available early game
 * Modified by ruminate speed and global idle speed upgrades
 */
export const RUMINATE_BASE_DURATION = 15000;

/**
 * Base duration for "Meditate on Your Future" action in milliseconds
 * One-time meditation that unlocks adventure mode
 */
export const MEDITATION_FUTURE_DURATION = 60000;

/**
 * Base duration for "Disassociate" meditation in milliseconds
 * Increases offline progress time per level
 */
export const MEDITATION_DISASSOCIATE_DURATION = 30000;

/**
 * EXP cost to start "Meditate on Your Future" meditation
 */
export const MEDITATION_FUTURE_COST = 50;

/**
 * EXP cost to start "Disassociate" meditation
 */
export const MEDITATION_DISASSOCIATE_COST = 100;

// ============================================================================
// UPGRADE ECONOMICS & LEVEL CAPS
// ============================================================================
// NOTE: All upgrade costs, multipliers, and max levels are now defined in
// src/lib/config/upgrades.yaml for easier game balance tuning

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
