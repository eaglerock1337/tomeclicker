import { describe, expect, it } from 'vitest';
import { loadGear } from '#lib/config/gear.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { itemIcon } from '#lib/utils/gear-display.ts';

describe('item icons (0024 §3)', () => {
	it('gives every item in the game its own drawing', () => {
		const icons = [...loadGear().items, ...loadJewelry().items].map((item) => item.icon);
		expect(icons).not.toContain(undefined);
		expect(new Set(icons).size).toBe(icons.length);
	});

	it("falls back to the slot's glyph", () => {
		const [helm] = loadGear().items.filter((item) => item.slot === 'helm');
		expect(itemIcon({ ...helm, icon: undefined })).toBe('helm');
		expect(itemIcon(helm)).toBe(helm.icon);
	});
});
