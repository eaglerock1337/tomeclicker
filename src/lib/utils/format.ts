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

// Module state rather than a parameter on every call: the formatters are used
// across many views, and they all want the same answer.
let notation: NumberNotation = 'suffix';

export function setNumberNotation(value: NumberNotation): void {
	notation = value;
}

export function getNumberNotation(): NumberNotation {
	return notation;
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
