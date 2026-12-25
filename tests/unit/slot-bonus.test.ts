import { describe, expect, it } from 'vitest';
import { buildPlayerCombatant, gearBonuses, type EquippedGear } from '#lib/adventure/gear.ts';
import { jewelryTotals } from '#lib/adventure/jewelry.ts';
import { slotBonus, slotTotals } from '#lib/adventure/slot-bonus.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { loadZones } from '#lib/config/zones.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState
} from '#lib/managers/adventure-manager.ts';
import { GameStateSchema } from '#lib/managers/save-schema.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// The slot bonus (0024 §4)
const gear = loadGear();
const jewelry = loadJewelry();
const adventure = loadAdventure();
const A1 = 'zone-1/area-1';
const HAND = 'zone-1/enemy-1/hand';
const SHIELD = 'zone-1/enemy-2/hand';
const EITHER = 'zone-1/enemy-3/hand';
const OTHER_MAIN = 'zone-1/enemy-5/hand';
const HELM = 'zone-1/enemy-1/armor';
const RING = 'zone-1/ring';
const RARE = 'zone-1/rare-ring';
const AMULET = 'zone-1/amulet';
const item = (key: string) => gear.items.find((i) => `${i.zone}/${i.id}` === key)!;
const found = (...entries: [string, number, number?][]) =>
	Object.fromEntries(
		entries.map(([key, level, drops = level]) => [key, { level, drops, itemExp: 0 }])
	);

function managerOf(state: Partial<AdventureState> = {}, level = 20) {
	const manager = new AdventureManager(loadZones(), adventure, {
		getStats: () => ({ strength: level, agility: level, willpower: level, endurance: level }),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => {},
		shouldRepeat: () => false,
		rng: createSeededRng(7)
	});
	manager.load({ ...emptyAdventureState(), ...state });
	return manager;
}

describe('slot totals', () => {
	it('adds every item that fits: either-hand in both hands, repeated slots in one', () => {
		expect(
			slotTotals([
				{ slot: 'main-hand', level: 4 },
				{ slot: 'either-hand', level: 10 },
				{ slot: 'off-hand', level: 1 },
				{ slot: 'helm', level: 7 },
				{ slot: 'helm', level: 2 },
				{ slot: 'ring', level: 30 },
				{ slot: 'ring', level: 5 }
			])
		).toEqual({ 'main-hand': 14, 'off-hand': 11, helm: 9, ring: 35 });
	});

	it('follows the draft’s curve: the square root of the total over one item’s top level', () => {
		const armor = { slotBonusShare: 0.25, maxLevel: 100 };
		const trinket = { slotBonusShare: 0.25, maxLevel: 1000 };
		for (const [total, rules, percent] of [
			[0, armor, 0],
			[1, armor, 2.5],
			[1, trinket, 0.8],
			[100, armor, 25],
			[200, armor, 35],
			[300, armor, 43],
			[600, armor, 61],
			[1000, trinket, 25],
			[2000, trinket, 35]
		] as const) {
			expect(slotBonus(total, rules) * 100).toBeCloseTo(percent, 0);
		}
	});

	it('counts what is found, at the level it has been raised to', () => {
		const manager = managerOf({
			// The either-hand weapon holds copies not yet used, which don't count
			items: {
				...found([HAND, 30], [EITHER, 5, 40], [SHIELD, 2], [RING, 12], [RARE, 3]),
				...found([AMULET, jewelry.maxLevel, jewelry.maxLevel + 50])
			}
		});
		const total = (slot: Parameters<typeof manager.getSlotBonus>[0]) =>
			manager.getSlotBonus(slot).total;
		expect([total('main-hand'), total('off-hand'), total('helm')]).toEqual([35, 7, 0]);
		expect([total('ring'), total('amulet')]).toEqual([15, jewelry.maxLevel]);
		expect(manager.getSlotBonus('ring').bonus).toBe(slotBonus(15, jewelry));
		expect(manager.getSlotBonus('main-hand', 2).bonus).toBe(slotBonus(37, gear));
		expect(manager.refineGear(EITHER)).toBe(true);
		expect(total('main-hand')).toBe(70);
	});
});

describe('what the slot bonus raises', () => {
	const plain = (key: string, slot: EquippedGear['slot']): EquippedGear => ({
		item: item(key),
		level: 40,
		mastery: 40,
		slot
	});
	const raised = (entry: EquippedGear): EquippedGear => ({ ...entry, slotBonus: 0.5 });
	const stats = { strength: 20, agility: 20, willpower: 20, endurance: 20 };
	const build = (loadout: EquippedGear[]) => buildPlayerCombatant(stats, loadout, gear, adventure);

	it('raises each worn item’s main stats, not its special or the set bonus', () => {
		for (const piece of gear.items) {
			const worn = plain(
				`${piece.zone}/${piece.id}`,
				piece.slot === 'either-hand' ? 'main-hand' : piece.slot
			);
			const before = gearBonuses([worn], gear);
			const after = gearBonuses([raised(worn)], gear);
			expect(after.percent).toEqual(before.percent);
			const special = piece.special.flat ?? {};
			for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
				const own = before.flat[stat] - ((special[stat] ?? 0) * 40) / gear.maxLevel;
				expect(after.flat[stat] - before.flat[stat]).toBeCloseTo(own * 0.5, 9);
			}
		}
		const armor = gear.items
			.filter((i) => i.id.endsWith('/armor'))
			.map((i) => plain(`${i.zone}/${i.id}`, undefined));
		expect(gearBonuses(armor.map(raised), gear).percent).toEqual(gearBonuses(armor, gear).percent);
	});

	it('raises a shield’s defense and an off-hand weapon’s follow-up', () => {
		const shield = plain(SHIELD, 'off-hand');
		expect(build([raised(shield)]).defense).toBeGreaterThan(build([shield]).defense);

		const weapon = plain(EITHER, 'off-hand');
		const followUp = (entry: EquippedGear) => {
			const { offhand } = build([entry]);
			return offhand?.type === 'weapon' ? offhand.followUpAttack : NaN;
		};
		const own =
			item(EITHER).base.attack! *
			(1 + ((gear.statScaleAtMax - 1) * 39) / (gear.maxLevel - 1)) *
			gear.offhandShare;
		const percent = gearBonuses([weapon], gear).percent.attack;
		const kind = adventure.combat.weaponKinds[adventure.combat.defaultKind].damage;
		expect(followUp(raised(weapon)) - followUp(weapon)).toBeCloseTo(
			own * 0.5 * (1 + percent) * kind
		);
		// Its attack still stays off the main hits (0023)
		expect(build([raised(weapon)]).attack).toBe(build([weapon]).attack);
	});

	it('raises jewelry’s main stats, not its specials or economy', () => {
		for (const piece of jewelry.items) {
			const worn = { item: piece, level: 100 };
			const before = jewelryTotals([worn], jewelry);
			const after = jewelryTotals([{ ...worn, slotBonus: 0.5 }], jewelry);
			const main = 1 + ((jewelry.statScaleAtMax - 1) * 99) / (jewelry.maxLevel - 1);
			expect(after.economy).toEqual(before.economy);
			for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
				const own = (piece.base.all ?? 0) + (piece.base[stat] ?? 0);
				expect(after.bonuses.percent[stat] - before.bonuses.percent[stat]).toBeCloseTo(
					own * main * 0.5,
					9
				);
			}
		}
	});

	it('gives an empty slot nothing', () => {
		const stored = found([HELM, 50], [HAND, 50], [RING, 50]);
		expect(managerOf({ items: stored }).getPlayerCombatant()).toEqual(
			managerOf().getPlayerCombatant()
		);
	});
});

describe('slot bonus in runs', () => {
	const items = found([HAND, 1], [OTHER_MAIN, 1, 100]);
	const state = { items, loadout: { 'main-hand': HAND } };

	it('fights with what the estimate and the totals use', () => {
		const manager = managerOf(state);
		const player = manager.getPlayerCombatant();
		const { flat } = manager.getGearBonuses();
		expect(flat.attack).toBeCloseTo(item(HAND).base.attack! * (1 + slotBonus(2, gear)));
		expect(manager.start(A1)).toBe(true);
		expect(manager.serialize().run!.player).toEqual(player);
	});

	it('notices a level gained on an unworn item in the win chance', () => {
		const chance = (level: number, drops: number) => {
			const stored = { ...state, items: found([HAND, 1], [OTHER_MAIN, level, drops]) };
			return (stats: number) => managerOf(stored, stats).getWinChance(A1);
		};
		// Stats where the bonus is enough to move the estimate
		const stats = [...Array(60).keys()].find((s) => chance(1, 100)(s) !== chance(100, 100)(s));
		expect(stats).toBeDefined();
		const manager = managerOf(state, stats);
		expect(manager.getWinChance(A1)).toBe(chance(1, 100)(stats!));
		expect(manager.refineGear(OTHER_MAIN)).toBe(true);
		expect(manager.getWinChance(A1)).toBe(chance(100, 100)(stats!));
	});

	it('replays a run as it started after a reload, whatever was levelled meanwhile', () => {
		const manager = managerOf(structuredClone(state));
		expect(manager.start(A1)).toBe(true);
		const started = structuredClone(manager.serialize().run!.player);
		manager.advance(1);
		expect(manager.refineGear(OTHER_MAIN)).toBe(true);
		expect(manager.getPlayerCombatant().attack).toBeGreaterThan(started.attack);

		const saved = GameStateSchema.parse({
			adventure: JSON.parse(JSON.stringify(manager.serialize()))
		}).adventure;
		const reloaded = managerOf(saved);
		expect(reloaded.serialize().run!.player).toEqual(started);
		for (let i = 0; i < 100_000 && manager.isRunning(); i++) {
			expect(reloaded.getRunStatus()).toEqual(manager.getRunStatus());
			manager.advance(1);
			reloaded.advance(1);
		}
		expect(reloaded.isRunning()).toBe(false);
		expect(reloaded.serialize()).toEqual(manager.serialize());
	});
});
