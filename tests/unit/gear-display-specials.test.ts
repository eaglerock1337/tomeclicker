import { describe, expect, it } from 'vitest';
import { loadGear } from '#lib/config/gear.ts';
import { specialValues } from '#lib/utils/gear-display.ts';

const [item] = loadGear().items;

describe('specialValues', () => {
	it('lists stats and chances, and leaves out what an item does not have', () => {
		const special = {
			flat: { attack: 2 },
			percent: { speed: 0.06 },
			followUpChance: 0.15,
			dodgeChance: 0.05
		};
		expect(specialValues({ ...item, special })).toMatchObject([
			{ stat: 'flat-attack', full: 2, isPercent: false },
			{ stat: 'percent-speed', full: 0.06, isPercent: true },
			{ stat: 'followUpChance', full: 0.15, isPercent: true },
			{ stat: 'dodgeChance', full: 0.05, isPercent: true }
		]);
	});

	it('shows every special in gear.yaml', () => {
		for (const gearItem of loadGear().items) expect(specialValues(gearItem)).not.toHaveLength(0);
	});
});
