import { describe, expect, it } from 'vitest';
import {
	applyGear,
	armorSetBonus,
	fitGear,
	gearBonuses,
	levelScale,
	masteryCost,
	masteryFromExp,
	trainMastery,
	itemProgress,
	specialShare
} from '#lib/adventure/gear.ts';
import { gearRulesFor, loadGear, loadGearFromData } from '#lib/config/gear.ts';
import rawGear from '#lib/config/gear.yaml';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { loadZones } from '#lib/config/zones.ts';

const gear = loadGear();
const zone1 = gear.items.filter((item) => item.zone === 'zone-1');
const byId = (id: string) => gear.items.find((item) => item.id === id)!;
const mutableGearFile = () =>
	structuredClone(rawGear) as {
		items: Record<string, { hand: { special: unknown; from?: string }; armor: { from?: string } }>;
	};

describe('candidate gear configuration', () => {
	it('has two pieces for each regular enemy with names and distinct armor slots', () => {
		expect(new Set(gear.items.map((item) => item.zone))).toEqual(new Set(['zone-1', 'zone-2']));
		for (const zone of ['zone-1', 'zone-2']) {
			const items = gear.items.filter((item) => item.zone === zone);
			expect(items).toHaveLength(10);
			for (const id of new Set(items.map((item) => item.enemyId))) {
				expect(items.filter((item) => item.enemyId === id)).toHaveLength(2);
			}
			const armor = items.filter((item) => item.id.endsWith('/armor'));
			expect(new Set(armor.map((item) => item.slot)).size).toBe(5);
		}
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

	it('keeps an item’s save id when another enemy drops it (0024 §6)', () => {
		const umbrella = gear.items.find((item) => item.id === 'enemy-4/hand')!;
		expect(umbrella.enemyId).toBe('enemy-5');
		expect(umbrella.name).toBe(loadZones().zones[0].enemies['enemy-5'].items.hand.name);
		expect(umbrella).not.toHaveProperty('from');
		// What a save calls the breastplate is still a breastplate, and so on
		const slots = Object.fromEntries(zone1.map((item) => [item.id, item.slot]));
		expect(slots).toEqual({
			'enemy-1/hand': 'main-hand',
			'enemy-1/armor': 'helm',
			'enemy-2/hand': 'off-hand',
			'enemy-2/armor': 'gauntlets',
			'enemy-3/hand': 'either-hand',
			'enemy-3/armor': 'breastplate',
			'enemy-4/hand': 'off-hand',
			'enemy-4/armor': 'legs',
			'enemy-5/hand': 'main-hand',
			'enemy-5/armor': 'boots'
		});
	});

	it('gives every zone 1 item a description', () => {
		const jewelry = loadJewelry().items.filter((item) => item.zone === 'zone-1');
		for (const item of [...zone1, ...jewelry]) expect(item.flavor).toBeTruthy();
	});

	it('rejects an enemy that drops two of a kind, or that isn’t there', () => {
		const twice = mutableGearFile();
		twice.items['enemy-1'].armor.from = 'enemy-2';
		expect(() => loadGearFromData(twice)).toThrow('enemy-2 drops two armor items');
		const nobody = mutableGearFile();
		nobody.items['enemy-1'].hand.from = 'enemy-9';
		expect(() => loadGearFromData(nobody)).toThrow('unknown regular enemy enemy-9');
	});
});

describe('later zones', () => {
	it('train and pay a set bonus by their own numbers, and share every other rule', () => {
		const rules = gearRulesFor(gear, 'zone-2');
		expect(rules.mastery.tierExp).toBeGreaterThan(gear.mastery.tierExp);
		expect(masteryCost(5, rules) / masteryCost(5, gear)).toBeCloseTo(
			rules.mastery.tierExp / gear.mastery.tierExp
		);
		expect(rules.maxLevel).toBe(gear.maxLevel);
		expect(gearRulesFor(gear, 'zone-1')).toBe(gear);

		const set = gear.items
			.filter((item) => item.zone === 'zone-2' && item.id.endsWith('/armor'))
			.map((item) => ({ item, level: gear.maxLevel }));
		expect(armorSetBonus(set, gear)).toBeCloseTo(gear.zones['zone-2'].armorSetPercentPerStat);
	});

	it('keep the opening enemy off the heavy weapon, which would close the zone (item kit §2.3)', () => {
		const opener = gear.items.find((i) => i.zone === 'zone-2' && i.id === 'enemy-1/hand')!;
		expect(opener.kind).not.toBe('heavy');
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

	it('adds refine-scaled flats before the sum of the mastery-scaled percentages', () => {
		const loadout = [
			{ item: byId('enemy-1/hand'), level: 20, mastery: 20 },
			{ item: byId('enemy-2/armor'), level: 40, mastery: 10 }
		];
		const player = { maxHp: 25, attack: 5, defense: 5, speed: 5 };
		const equipped = applyGear(player, gearBonuses(loadout, gear));
		expect(equipped.attack).toBeCloseTo(5 + 1 * (1 + 19 / 99) + 0.6 * (1 + 39 / 99), 9);
		expect(equipped.speed).toBeCloseTo(5 * (1 + 0.05 * 0.2 + 0.05 * 0.1), 9);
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
		const armor = zone1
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
			expect(full.percent[stat] - withoutSet.percent[stat]).toBeCloseTo(0.05 * 0.03, 9);
		}
	});
});

describe('item level and mastery (0024 §1, §4)', () => {
	it('doubles main stats from +1 to +100', () => {
		expect(levelScale(1, gear)).toBe(1);
		expect(levelScale(100, gear)).toBe(2);
	});

	it('pays specials by mastery, capped by the refine', () => {
		expect(specialShare(20, 5, gear)).toBeCloseTo(0.05, 9);
		expect(specialShare(20, 80, gear)).toBeCloseTo(0.2, 9);
		expect(specialShare(100, 100, gear)).toBe(1);
	});

	it('prices mastery as the draft does: M(20) is 22.8 tiers of EXP, M(100) is 198', () => {
		const { tierExp } = gear.mastery;
		const total = (to: number) => {
			let sum = 0;
			sum += masteryCost(gear.mastery.startLevel, gear);
			for (let level = 1; level < to; level++) sum += masteryCost(level, gear);
			return sum / tierExp;
		};
		expect(total(20)).toBeCloseTo(22.8, 9);
		expect(total(100)).toBeCloseTo(198, 9);
	});

	it('starts a new item with no special, and pays from mastery 1', () => {
		const fresh = itemProgress({ drops: 1, level: 1, itemExp: 0 }, gear);
		expect(specialShare(fresh.level, fresh.mastery, gear)).toBe(0);
		const half = masteryCost(fresh.mastery, gear);
		const trained = itemProgress({ drops: 1, level: 1, itemExp: half + 5 }, gear);
		expect(trained).toMatchObject({ mastery: 1, masteryInto: 5 });
		// Reaching 2 costs what it did when items started at 1
		const { tierExp, costGrowth } = gear.mastery;
		expect(half + masteryCost(1, gear)).toBeCloseTo(tierExp * (1 + costGrowth), 6);
	});

	it('reads the level and the EXP into it, and stops at the maximum', () => {
		const { startLevel } = gear.mastery;
		expect(masteryFromExp(0, gear)).toEqual({ level: startLevel, into: 0 });
		const half = masteryCost(startLevel, gear);
		expect(masteryFromExp(half - 1, gear).level).toBe(startLevel);
		expect(masteryFromExp(half, gear)).toEqual({ level: 1, into: 0 });
		const first = half + masteryCost(1, gear);
		expect(masteryFromExp(first + 5, gear)).toEqual({ level: 2, into: 5 });
		expect(masteryFromExp(Number.MAX_VALUE, gear).level).toBe(gear.maxLevel);
	});
});

describe('training stops at the level (operator, 2026-12-25)', () => {
	const { startLevel } = gear.mastery;
	const toLevel1 = masteryCost(startLevel, gear);
	const toLevel2 = toLevel1 + masteryCost(1, gear);

	it('earns nothing past what the item level allows, and goes on after a level up', () => {
		expect(trainMastery(0, 10, 1, gear)).toBe(10);
		expect(trainMastery(0, 1e9, 1, gear)).toBe(toLevel1);
		expect(trainMastery(toLevel1, 500, 1, gear)).toBe(toLevel1);
		expect(trainMastery(toLevel1, 500, 2, gear)).toBe(toLevel1 + 500);
		expect(trainMastery(toLevel1, 1e9, 2, gear)).toBe(toLevel2);
		// A full item reads as exactly full: no EXP into the next mastery level
		const full = itemProgress({ drops: 1, level: 2, itemExp: toLevel2 }, gear);
		expect(full).toMatchObject({ mastery: 2, masteryInto: 0 });
	});

	it('fills to exactly the item level at every level', () => {
		// Summing costs and subtracting them round differently: a short sum would stick for good
		for (let level = 1; level <= gear.maxLevel; level++) {
			const itemExp = trainMastery(0, 1e15, level, gear);
			expect(itemProgress({ drops: 1, level, itemExp }, gear)).toMatchObject({
				mastery: level,
				masteryInto: 0
			});
		}
	});

	it('keeps EXP banked under the old rule', () => {
		expect(trainMastery(1e9, 500, 1, gear)).toBe(1e9);
	});
});
