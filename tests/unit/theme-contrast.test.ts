import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect } from 'vitest';

// Guards the cue palette (design doc 0003): every cue colour must be legible as an
// icon/border (WCAG 1.4.11, 3:1) on both --bg and --alt-bg (navbar icons sit on --alt-bg).
// Cues are also used as text, so they must reach 4.5:1 on --bg too.

const css = readFileSync(resolve(__dirname, '../../src/lib/styles/themes.css'), 'utf8');

const CUES = ['green', 'red', 'blue', 'yellow', 'accent'] as const;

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

function contrast(a: string, b: string): number {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = parseThemes(css);

describe('theme cue contrast', () => {
	it('finds all 12 theme modes', () => {
		expect(Object.keys(themes)).toHaveLength(12);
	});

	for (const [name, vars] of Object.entries(themes)) {
		describe(name, () => {
			for (const cue of CUES) {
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

			it('--blue is distinct from --text', () => {
				expect(vars['blue'].toLowerCase()).not.toBe(vars['text'].toLowerCase());
			});
		});
	}
});
