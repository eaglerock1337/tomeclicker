import { describe, expect, it } from 'vitest';
import { applyGear, fitGear, gearBonuses } from '#lib/adventure/gear.ts';
import { loadGear, loadGearFromData } from '#lib/config/gear.ts';
import rawGear from '#lib/config/gear.yaml';

const gear = loadGear();
const byId = (id: string) => gear.items.find((item) => item.id === id)!;
const mutableGearFile = () =>
	structuredClone(rawGear) as { items: Record<string, { hand: { special: unknown } }> };

describe('candidate gear configuration', () => {
	it('has two pieces for each regular enemy with names and distinct armor slots', () => {
		expect(gear.items).toHaveLength(10);
		for (const id of new Set(gear.items.map((item) => item.enemyId))) {
			expect(gear.items.filter((item) => item.enemyId === id)).toHaveLength(2);
		}
		const armor = gear.items.filter((item) => item.id.endsWith('/armor'));
		expect(new Set(armor.map((item) => item.slot)).size).toBe(5);
		expect(gear.items.every((item) => item.name.length > 0)).toBe(true);
	});

	it('rejects missing regular rewards and empty magical bonuses', () => {
		const missing = mutableGearFile();
		delete missing.items['enemy-1'];
		expect(() => loadGearFromData(missing)).toThrow('missing items for enemy-1');
		const noSpecial = mutableGearFile();
		noSpecial.items['enemy-1'].hand.special = {};
		expect(() => loadGearFromData(noSpecial)).toThrow('expected at least one magical bonus');
	});
});

describe('gear loadouts', () => {
	it('fits a flexible item after fixed weapons regardless of choice order', () => {
		const flexible = byId('enemy-3/hand');
		const main = byId('enemy-1/hand');
		const off = byId('enemy-2/hand');
		expect(fitGear([flexible, main])).toEqual({ 'main-hand': main, 'off-hand': flexible });
		expect(fitGear([flexible, off])).toEqual({ 'main-hand': flexible, 'off-hand': off });
		expect(fitGear([flexible, main, off])).toBeUndefined();
		expect(fitGear([main, byId('enemy-5/hand')])).toBeUndefined();
	});

	it('adds flats before applying the sum of the level-scaled gear percentages', () => {
		const loadout = [
			{ item: byId('enemy-1/hand'), level: 2 },
			{ item: byId('enemy-2/armor'), level: 3 }
		];
		const player = { maxHp: 25, attack: 5, defense: 5, speed: 5 };
		const equipped = applyGear(player, gearBonuses(loadout, gear));
		expect(equipped.attack).toBeCloseTo(5 + 1 * 1.1 + 0.6 * 1.2);
		expect(equipped.speed).toBeCloseTo(5 * (1 + 0.01 * 1.1 + 0.01 * 1.2));
		expect(equipped.maxHp).toBe(player.maxHp);
		expect(() => gearBonuses([{ ...loadout[0], level: 0 }], gear)).toThrow('invalid gear level');
		const flexible = byId('enemy-3/hand');
		expect(() =>
			gearBonuses(
				[
					{ item: flexible, level: 1 },
					{ item: { ...flexible }, level: 1 }
				],
				gear
			)
		).toThrow('duplicate pieces');
	});

	it('scales the armor set bonus using its lowest level and requires all five of the same set', () => {
		const armor = gear.items
			.filter((item) => item.id.endsWith('/armor'))
			.map((item, i) => ({ item, level: 3 + i }));
		const full = gearBonuses(armor, gear);
		const withoutSet = gearBonuses(armor, { ...gear, armorSetPercentPerStat: 0 });
		const withOtherTier = gearBonuses(
			[{ ...armor[0], item: { ...armor[0].item, zone: 'zone-2' } }, ...armor.slice(1)],
			gear
		);
		expect(withOtherTier).toEqual(withoutSet);
		expect(gearBonuses(armor.slice(1), gear).percent.attack).toBe(0);
		for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
			expect(full.percent[stat] - withoutSet.percent[stat]).toBeCloseTo(0.01 * 1.2);
		}
	});
});
