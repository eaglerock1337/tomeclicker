/**
 * Formatting utilities for displaying game values
 */

/**
 * How large numbers are written (ROADMAP §4). A display preference: it lives in
 * the config, not the save, and the root page pushes it here on load and change.
 * - suffix: short suffixes, 1.2K, 3.4M (and comma-separated exact counts)
 * - suffix-long: as suffix, but spells the suffix out (33.751 billion) unless
 *   the caller says `narrow`
 * - scientific: 1.2e6, any exponent
 * - engineering: 1.2e6, 12.3e3; exponents in steps of 3, like the suffixes
 */
export type NumberNotation = 'suffix' | 'suffix-long' | 'scientific' | 'engineering';

export const NUMBER_NOTATIONS: readonly NumberNotation[] = [
	'suffix',
	'suffix-long',
	'scientific',
	'engineering'
];

export function isNumberNotation(value: unknown): value is NumberNotation {
	return typeof value === 'string' && (NUMBER_NOTATIONS as readonly string[]).includes(value);
}

// Module state rather than a parameter on every call: the formatter is used
// across many views, and they all want the same answer.
let notation: NumberNotation = 'suffix';

export function setNumberNotation(value: NumberNotation): void {
	notation = value;
}

export function getNumberNotation(): NumberNotation {
	return notation;
}

function isSuffixFamily(value: NumberNotation): boolean {
	return value === 'suffix' || value === 'suffix-long';
}

/**
 * Exact counts stay comma-separated below this in every notation: up to 6
 * digits read fine, and the exact value is what the player is tracking. In
 * the exponential notations it caps `exactBelow`. Display only, not balance.
 */
const EXACT_DIGITS_LIMIT = 1_000_000;

/** Digits after the point in condensed numbers: enough to see progress tick (operator, 2026-12-15). */
export const CONDENSED_DECIMALS = 3;

/** Digits after the point in compact pills (`compact: true`). */
export const COMPACT_DECIMALS = 1;

/**
 * Exact counts stay exact (comma-separated) in the header until they get close
 * to not fitting it on a phone, then condense. Measured at 390px beside "max
 * level: 5": "EXP: 999,999,999" fits (4px to spare), "EXP: 1,000,000,000" would collide.
 */
export const HEADER_CONDENSE_FROM = 1e9;

/** Keep the optional middle slot compact once AP reaches a million. */
export const HEADER_AP_CONDENSE_FROM = 1e6;

const SHORT_SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const LONG_SUFFIXES = [
	'',
	'thousand',
	'million',
	'billion',
	'trillion',
	'quadrillion',
	'quintillion',
	'sextillion',
	'septillion',
	'octillion',
	'nonillion',
	'decillion'
];

/**
 * Mantissa and exponent, with the exponent a multiple of `step` (1 for
 * scientific, 3 for engineering). Re-normalizes when rounding carries the
 * mantissa over, so 9.9996e6 at three decimals is "1.000e7", not "10.000e6".
 */
function formatExponential(value: number, decimals: number, step: 1 | 3, roundUp = false): string {
	const sign = value < 0 ? '-' : '';
	const abs = Math.abs(value);
	let exponent = Math.floor(Math.log10(abs) / step) * step;
	// log10 can land a hair under an exact power of ten
	if (abs / 10 ** exponent >= 10 ** step) exponent += step;
	let text = fixed(abs / 10 ** exponent, decimals, roundUp);
	if (Number(text) >= 10 ** step) {
		exponent += step;
		text = fixed(abs / 10 ** exponent, decimals, roundUp);
	}
	return `${sign}${text}e${exponent}`;
}

/**
 * toFixed, or rounded up (ceil) for costs: a cost shown rounded down could
 * read as affordable when it isn't. The epsilon absorbs float noise, so an
 * exact 1.2 (stored as 1.2000000000000002) doesn't ceil to 1.3.
 */
function fixed(x: number, decimals: number, roundUp: boolean): string {
	if (!roundUp) return x.toFixed(decimals);
	const scale = 10 ** decimals;
	return (Math.ceil(x * scale - 1e-9) / scale).toFixed(decimals);
}

/** Whole values below this are plain comma-separated digits in every notation (0021 §4). */
export const ALWAYS_EXACT_BELOW = 10_000;

export interface FormatOptions {
	/**
	 * Whole numbers below this print exact, comma-separated; from it up they
	 * condense to 3 fixed decimals. Default and floor: ALWAYS_EXACT_BELOW
	 * (10,000). `Infinity` keeps exact counts exact. The exponential notations
	 * cap it at a million, where exact counts stop fitting.
	 */
	exactBelow?: number;
	/** Narrow screens: never spell suffixes out (suffix-long reads like suffix). */
	narrow?: boolean;
	/**
	 * Small pills and badges: condensed values keep 1 decimal ("1.2 T", "1.2e12")
	 * instead of 3, so they fit. The header and detail panels stay at full
	 * precision, and the pill carries the full value in a title (operator, 2026-12-21).
	 */
	compact?: boolean;
	/** Round condensed values up, not down: for costs, so a pill never understates the price. */
	roundUp?: boolean;
}

/** Cost pills on cards and cells: narrow, 1 decimal, rounded up. */
export const COST_PILL: FormatOptions = { narrow: true, compact: true, roundUp: true };

/** For counts the player tracks exactly (stat EXP progress, costs): comma-separated at any size in suffix notation. */
export const EXACT_COUNT: FormatOptions = { exactBelow: Infinity };

/**
 * The one formatter for live numbers (0020 §6), in the chosen notation. Always
 * the same shape for a given magnitude, with a fixed 3 decimals once condensed
 * ("33.751 B", or "33.751 billion" in suffix-long unless `narrow`), so digits
 * don't jitter as the value ticks. Values are floored, never rounded up to a
 * whole. Past decillion, suffix notation falls back to e-notation.
 */
export function formatValue(value: number, options: FormatOptions = {}): string {
	// Infinity reaches here as "nothing left to buy" (header.svelte); NaN is a bug upstream
	if (!Number.isFinite(value)) return Number.isNaN(value) ? '0' : value > 0 ? '∞' : '-∞';
	const {
		exactBelow = ALWAYS_EXACT_BELOW,
		narrow = false,
		compact = false,
		roundUp = false
	} = options;
	const decimals = compact ? COMPACT_DECIMALS : CONDENSED_DECIMALS;
	const suffixFamily = isSuffixFamily(notation);
	const limit = suffixFamily ? exactBelow : Math.min(exactBelow, EXACT_DIGITS_LIMIT);
	const abs = Math.abs(value);
	if (abs < limit || abs < ALWAYS_EXACT_BELOW) {
		return (roundUp ? Math.ceil(value) : Math.floor(value)).toLocaleString();
	}

	const sign = value < 0 ? '-' : '';
	if (!suffixFamily) {
		return formatExponential(value, decimals, notation === 'scientific' ? 1 : 3, roundUp);
	}

	let tier = Math.floor(Math.log10(abs) / 3);
	// log10 can land a hair under an exact power of ten
	if (abs / 1000 ** (tier + 1) >= 1) tier += 1;
	let text = fixed(abs / 1000 ** tier, decimals, roundUp);
	// 999.9996 B rounds to 1000.000: carry to 1.000 T
	if (Number(text) >= 1000) {
		tier += 1;
		text = fixed(abs / 1000 ** tier, decimals, roundUp);
	}

	if (tier >= SHORT_SUFFIXES.length) return `${sign}${text}e${tier * 3}`;
	const long = notation === 'suffix-long' && !narrow;
	return `${sign}${text} ${(long ? LONG_SUFFIXES : SHORT_SUFFIXES)[tier]}`;
}

export type RateUnit = 's' | 'min' | 'hr';

/** A rate is never a bare number: always "/s", "/min" or "/hr" (0020 §6). */
export function formatRate(value: number, unit: RateUnit, options: FormatOptions = {}): string {
	return `${formatValue(value, options)}/${unit}`;
}

/**
 * HP and damage: like formatValue, but one decimal under 10, where a fractional
 * value (a floor-damage hit of 0.4) would otherwise floor to "0".
 */
export function formatFine(value: number, options: FormatOptions = {}): string {
	return value < 10 && value > -10 && !Number.isInteger(value)
		? (Math.floor(value * 10) / 10).toFixed(1)
		: formatValue(value, options);
}

/**
 * A damage range as "low–high" (en dash), rounded outward at formatFine's
 * precision (the low end down, the high end up) so the readout doesn't claim a
 * narrower spread than the roll has. From 1000 up formatFine rounds suffixed
 * values to nearest, so there it is approximate. One number when the range is empty.
 */
export function formatFineRange(low: number, high: number, options: FormatOptions = {}): string {
	if (low === high) return formatFine(low, options);
	// The epsilon keeps 3.1 * 10 = 31.000000000000004 from rounding up a step
	const down = low < 10 ? Math.floor(low * 10 + 1e-9) / 10 : Math.floor(low + 1e-9);
	const up = high < 10 ? Math.ceil(high * 10 - 1e-9) / 10 : Math.ceil(high - 1e-9);
	const a = formatFine(down, options);
	const b = formatFine(up, options);
	return a === b ? a : `${a}–${b}`;
}

/**
 * Formats a percentage value
 * @param value - Decimal value (e.g., 0.5 for 50%)
 * @param decimals - Number of decimal places (default: 0)
 * @returns Formatted string (e.g., "50%")
 */
export function formatPercent(value: number, decimals: number = 0): string {
	return (value * 100).toFixed(decimals) + '%';
}

/**
 * Formats a time duration in seconds to human-readable format
 * @param seconds - Duration in seconds
 * @returns Formatted string (e.g., "1h 23m 45s")
 */
export function formatDuration(seconds: number): string {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const secs = seconds % 60;

	const parts: string[] = [];
	if (hours > 0) parts.push(`${hours}h`);
	if (minutes > 0) parts.push(`${minutes}m`);

	// Show tenths of seconds only when total duration is under 30 seconds
	if (secs > 0 || parts.length === 0) {
		if (seconds < 30) {
			parts.push(`${secs.toFixed(1)}s`);
		} else {
			parts.push(`${Math.floor(secs)}s`);
		}
	}

	return parts.join(' ');
}

/**
 * Formats a multiplier value (e.g., 2.5x)
 * @param value - Multiplier value
 * @param decimals - Number of decimal places (default: 1)
 * @returns Formatted string (e.g., "2.5x")
 */
export function formatMultiplier(value: number, decimals: number = 1): string {
	return value.toFixed(decimals) + 'x';
}

/**
 * Formats an upgrade effect for display
 * @param effectValue - The effect value
 * @param effectType - Type of effect
 * @returns Formatted effect string
 */
export function formatUpgradeEffect(
	effectValue: number,
	effectType: 'clickMultiplier' | 'levelUp'
): string {
	if (effectType === 'clickMultiplier') {
		return `+${formatPercent(effectValue)} EXP per click`;
	}
	return `effect: ${effectValue}`;
}

/**
 * Names a stat's EXP, e.g. "STR EXP". Bare "EXP" always means character EXP;
 * stat EXP always carries its stat (operator, 2026-12-13). A locked stat shows `???`.
 */
export function statExpLabel(stat: string, locked = false): string {
	// A locked stat stays a mystery until it's trained to level 1, so its abbreviation hides too
	return `${locked ? '???' : stat.slice(0, 3).toUpperCase()} EXP`;
}
