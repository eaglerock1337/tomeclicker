/**
 * Formatting utilities for displaying game values
 */

/**
 * How large numbers are written (ROADMAP §4). A display preference: it lives in
 * the config, not the save, and the root page pushes it here on load and change.
 * - suffix: 1.2K, 3.4M (and comma-separated exact counts)
 * - scientific: 1.2e6, any exponent
 * - engineering: 1.2e6, 12.3e3; exponents in steps of 3, like the suffixes
 */
export type NumberNotation = 'suffix' | 'scientific' | 'engineering';

export const NUMBER_NOTATIONS: readonly NumberNotation[] = ['suffix', 'scientific', 'engineering'];

export function isNumberNotation(value: unknown): value is NumberNotation {
	return typeof value === 'string' && (NUMBER_NOTATIONS as readonly string[]).includes(value);
}

/**
 * Suffix notation's wording: short (33.751 B) or long (33.751 billion). Only
 * suffix notation has suffixes, so it changes nothing in the other two. Same
 * kind of display preference as the notation: config, not save.
 */
export type SuffixStyle = 'short' | 'long';

export const SUFFIX_STYLES: readonly SuffixStyle[] = ['short', 'long'];

export function isSuffixStyle(value: unknown): value is SuffixStyle {
	return typeof value === 'string' && (SUFFIX_STYLES as readonly string[]).includes(value);
}

// Module state rather than a parameter on every call: the formatters are used
// across many views, and they all want the same answer.
let notation: NumberNotation = 'suffix';

export function setNumberNotation(value: NumberNotation): void {
	notation = value;
}

export function getNumberNotation(): NumberNotation {
	return notation;
}

let suffixStyle: SuffixStyle = 'short';

export function setSuffixStyle(value: SuffixStyle): void {
	suffixStyle = value;
}

export function getSuffixStyle(): SuffixStyle {
	return suffixStyle;
}

/**
 * Exact counts (formatNumber) stay comma-separated below this in every
 * notation: up to 6 digits read fine, and the exact value is what the player
 * is tracking. Display only, not balance.
 */
const EXACT_DIGITS_LIMIT = 1_000_000;

/**
 * Mantissa and exponent, with the exponent a multiple of `step` (1 for
 * scientific, 3 for engineering). Re-normalizes when rounding carries the
 * mantissa over, so 9.96e6 at one decimal is "1.0e7", not "10.0e6".
 */
function formatExponential(value: number, decimals: number, step: 1 | 3): string {
	const sign = value < 0 ? '-' : '';
	const abs = Math.abs(value);
	let exponent = Math.floor(Math.log10(abs) / step) * step;
	// log10 can land a hair under an exact power of ten
	if (abs / 10 ** exponent >= 10 ** step) exponent += step;
	let text = (abs / 10 ** exponent).toFixed(decimals);
	if (Number(text) >= 10 ** step) {
		exponent += step;
		text = (abs / 10 ** exponent).toFixed(decimals);
	}
	return `${sign}${text}e${exponent}`;
}

/**
 * Formats an exact count: thousand separators, or the chosen exponential
 * notation from a million up
 * @param value - Number to format
 * @returns Formatted string (e.g., "1,234,567", or "1.23e6" in scientific)
 */
export function formatNumber(value: number): string {
	const floored = Math.floor(value);
	if (notation !== 'suffix' && Math.abs(floored) >= EXACT_DIGITS_LIMIT) {
		return formatExponential(floored, 2, notation === 'scientific' ? 1 : 3);
	}
	return floored.toLocaleString();
}

/**
 * Formats large numbers short, in the chosen notation
 * @param value - Number to format
 * @param decimals - Number of decimal places (default: 1)
 * @returns Formatted string (e.g., "1.2K", "3.4M"; "3.4e6" in scientific)
 */
export function formatCompact(value: number, decimals: number = 1): string {
	if (value < 1000) return Math.floor(value).toString();

	if (notation !== 'suffix') {
		return formatExponential(value, decimals, notation === 'scientific' ? 1 : 3);
	}

	const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
	let tier = Math.floor(Math.log10(Math.abs(value)) / 3);

	if (tier === 0) return Math.floor(value).toString();

	let text = (value / Math.pow(10, tier * 3)).toFixed(decimals);
	// Rounding can carry into the next tier: 999,960 is "1.0M", not "1000.0K"
	if (Number(text) >= 1000) {
		tier += 1;
		text = (value / Math.pow(10, tier * 3)).toFixed(decimals);
	}

	return text + (suffixes[tier] || 'e' + tier * 3);
}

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

/** Digits after the point in condensed numbers: enough to see progress tick (operator, 2026-12-15). */
export const CONDENSED_DECIMALS = 3;

/**
 * Condenses a number to a fixed 3 decimals in the chosen notation: "33.751 B",
 * or "33.751 billion" when the suffix style is long and `forceShort` is off
 * (callers pass it where the long form is too wide). Under 1000 it is the
 * plain integer. Past decillion, suffix notation falls back to e-notation.
 */
export function formatCondensed(value: number, forceShort: boolean = false): string {
	if (value < 1000) return Math.floor(value).toString();
	if (notation !== 'suffix') {
		return formatExponential(value, CONDENSED_DECIMALS, notation === 'scientific' ? 1 : 3);
	}

	let tier = Math.floor(Math.log10(value) / 3);
	// log10 can land a hair under an exact power of ten
	if (value / 1000 ** (tier + 1) >= 1) tier += 1;
	let text = (value / 1000 ** tier).toFixed(CONDENSED_DECIMALS);
	// 999.9996 B rounds to 1000.000: carry to 1.000 T
	if (Number(text) >= 1000) {
		tier += 1;
		text = (value / 1000 ** tier).toFixed(CONDENSED_DECIMALS);
	}

	if (tier >= SHORT_SUFFIXES.length) return `${text}e${tier * 3}`;
	const long = suffixStyle === 'long' && !forceShort;
	return `${text} ${(long ? LONG_SUFFIXES : SHORT_SUFFIXES)[tier]}`;
}

/**
 * Exact counts stay exact (comma-separated) until they get close to not fitting
 * the header on a phone, then condense. Measured at 390px beside "max level: 5":
 * "EXP: 999,999,999" fits (4px to spare), "EXP: 1,000,000,000" would collide.
 */
export const HEADER_CONDENSE_FROM = 1e9;

/**
 * A header number: exact while it fits, condensed to 3 decimals once it is
 * large. Exponential notations condense from a million, as formatNumber does.
 */
export function formatHeaderNumber(value: number, forceShort: boolean = false): string {
	const floored = Math.floor(value);
	const from = notation === 'suffix' ? HEADER_CONDENSE_FROM : EXACT_DIGITS_LIMIT;
	return floored >= from ? formatCondensed(floored, forceShort) : formatNumber(floored);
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
 * stat EXP always carries its stat (operator, 2026-12-13).
 */
export function statExpLabel(stat: string): string {
	return `${stat.slice(0, 3).toUpperCase()} EXP`;
}
