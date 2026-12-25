import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect } from 'vitest';

// Guards the cue palette (design doc 0003): every cue colour must be legible as an
// icon/border (WCAG 1.4.11, 3:1) on both --bg and --alt-bg (navbar icons sit on --alt-bg).
// Cues are also used as text, so they must reach 4.5:1 on --bg too.

const css = readFileSync(resolve(__dirname, '../../src/lib/styles/themes.css'), 'utf8');

const CUES = ['green', 'red', 'blue', 'yellow', 'accent'] as const;
// Per-stat identity colours (Stats page). Not cues, but held to the same contrast rules and kept
// visually apart from the cue colours so they are never mistaken for a cue.
const STATS = ['stat-str', 'stat-agi', 'stat-wil', 'stat-end'] as const;
const MIN_STAT_CUE_DELTA_E = 15;
const MIN_STAT_STAT_DELTA_E = 20;

// These two mid-tone light themes have a --bg whose own --text only reaches 3.48:1 (prussian)
// or is too mid-grey for 4.5:1 cues to stay distinguishable (midnight); 3.5:1 is the floor there.
const TEXT_FLOOR_OVERRIDES: Record<string, number> = {
	'prussian-blue-light': 3.5,
	'midnight-black-light': 3.5
};

function parseThemes(source: string): Record<string, Record<string, string>> {
	const themes: Record<string, Record<string, string>> = {};
	for (const block of source.matchAll(/\.([a-z-]+)\s*\{([^}]*)\}/g)) {
		const vars: Record<string, string> = {};
		for (const decl of block[2].matchAll(
			/--([a-z-]+):\s*(#[0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?\s*;/g
		)) {
			vars[decl[1]] = decl[2];
		}
		themes[block[1]] = vars;
	}
	return themes;
}

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// CIE76 colour difference. --red leans orange and --yellow is amber, so they sit close in hue;
// dE >= 20 is well past "just noticeable" (~2.3) and reads as two different colours at a glance,
// which is what the cue vocabulary needs (red = error, yellow = needs attention).
const MIN_RED_YELLOW_DELTA_E = 20;

function lab(hex: string): [number, number, number] {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
	const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
	const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
	return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function deltaE(a: string, b: string): number {
	const [p, q] = [lab(a), lab(b)];
	return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

function contrast(a: string, b: string): number {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = parseThemes(css);

describe('theme cue and stat colour contrast', () => {
	it('finds all 12 theme modes', () => {
		expect(Object.keys(themes)).toHaveLength(12);
	});

	for (const [name, vars] of Object.entries(themes)) {
		describe(name, () => {
			for (const cue of [...CUES, ...STATS]) {
				it(`--${cue} is >= 3:1 on --bg and --alt-bg`, () => {
					expect(vars[cue], `--${cue} missing`).toBeDefined();
					expect(contrast(vars[cue], vars['bg'])).toBeGreaterThanOrEqual(3);
					expect(contrast(vars[cue], vars['alt-bg'])).toBeGreaterThanOrEqual(3);
				});

				it(`--${cue} is readable as text on --bg`, () => {
					const floor = TEXT_FLOOR_OVERRIDES[name] ?? 4.5;
					expect(contrast(vars[cue], vars['bg'])).toBeGreaterThanOrEqual(floor);
				});
			}

			it('--on-blue is readable on a --blue fill (AA)', () => {
				const floor = 4.5;
				expect(contrast(vars['on-blue'], vars['blue'])).toBeGreaterThanOrEqual(floor);
			});

			it('--red is clearly distinct from --yellow', () => {
				expect(deltaE(vars['red'], vars['yellow'])).toBeGreaterThanOrEqual(MIN_RED_YELLOW_DELTA_E);
			});

			it('keeps the very unlikely marker legible and distinct from risky', () => {
				const low = vars['win-chance-low'];
				expect(low).toBeDefined();
				expect(contrast(low, vars['alt-bg'])).toBeGreaterThanOrEqual(3);
				expect(deltaE(low, vars['red'])).toBeGreaterThanOrEqual(MIN_RED_YELLOW_DELTA_E);
			});

			it('stat colours are distinct from every cue colour', () => {
				for (const stat of STATS) {
					for (const cue of CUES) {
						expect(deltaE(vars[stat], vars[cue]), `--${stat} vs --${cue}`).toBeGreaterThanOrEqual(
							MIN_STAT_CUE_DELTA_E
						);
					}
				}
			});

			it('stat colours are distinct from each other', () => {
				for (let i = 0; i < STATS.length; i++) {
					for (let j = i + 1; j < STATS.length; j++) {
						expect(
							deltaE(vars[STATS[i]], vars[STATS[j]]),
							`--${STATS[i]} vs --${STATS[j]}`
						).toBeGreaterThanOrEqual(MIN_STAT_STAT_DELTA_E);
					}
				}
			});

			it('--blue is distinct from --text', () => {
				expect(vars['blue'].toLowerCase()).not.toBe(vars['text'].toLowerCase());
			});
		});
	}
});
