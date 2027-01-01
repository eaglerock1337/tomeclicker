import { describe, expect, it } from 'vitest';
import {
	buildPlayerCombatant,
	gearBonuses,
	levelScale,
	type EquippedGear
} from '#lib/adventure/gear.ts';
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
const OFF_WEAPON = 'zone-1/enemy-4/hand';
// The second zone's heavy and either-hand weapons
const HEAVY_2 = 'zone-2/enemy-5/hand';
const OTHER_MAIN_2 = 'zone-2/enemy-1/hand';
const EITHER_2 = 'zone-2/enemy-3/hand';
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
	const deps = {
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
	};
	const manager = new AdventureManager(loadZones(), adventure, deps);
	manager.load({ ...emptyAdventureState(), ...state });
	return manager;
}

describe('slot totals', () => {
	it('keeps every weapon type and the shield apart, and adds repeated slots together', () => {
		const at = (key: string, level: number, worn = false) => ({ item: item(key), level, worn });
		const piece = (id: string, level: number) => ({
			item: jewelry.items.find((i) => i.id === id)!,
			level,
			worn: false
		});
		expect(
			slotTotals([
				at(HAND, 4),
				at(HEAVY_2, 9, true),
				at(OTHER_MAIN, 6),
				at(EITHER, 10),
				at(OFF_WEAPON, 3),
				at(SHIELD, 1),
				at(HELM, 7),
				at(HELM, 2),
				piece(RING, 30),
				piece(RARE, 5)
			])
		).toEqual({
			'main-hand-heavy': 4,
			'main-hand-light': 6,
			'either-hand': 10,
			'off-hand-weapon': 3,
			shield: 1,
			helm: 9,
			ring: 35
		});
	});

	it('adds the same for every level, past one item’s top level too', () => {
		for (const rules of [gear, jewelry]) {
			const perLevel = rules.slotBonusPerLevel;
			expect(perLevel).toBeGreaterThan(0);
			for (const total of [0, 1, 20, rules.maxLevel, 3 * rules.maxLevel]) {
				expect(slotBonus(total, rules)).toBeCloseTo(total * perLevel, 10);
			}
		}
	});

	it('counts nothing until a second zone’s items turn up, two rings included', () => {
		const items = found([HAND, 30], [RING, 12], [RARE, 3]);
		const total = (stored: typeof items) =>
			managerOf({ items: stored, loadout: { ring: RING } }).getSlotBonus('ring').total;
		expect(total(items)).toBe(0);
		expect(total({ ...items, ...found([HEAVY_2, 1]) })).toBe(3);
	});

	it('leaves out everything worn, both hands and both rings', () => {
		const items = found([EITHER, 30], [EITHER_2, 4], [RING, 12], [RARE, 3], ['zone-2/ring', 5]);
		const loadout = { 'main-hand': EITHER, 'off-hand': EITHER_2, ring: RING, 'ring-2': RARE };
		const manager = managerOf({ items, loadout, defeats: { 'zone-2/boss': 1 } });
		expect(manager.getSlotBonus('either-hand').total).toBe(0);
		expect(manager.getSlotBonus('ring').total).toBe(5);
		expect(manager.getItemSlotBonus(RING)).toBe(slotBonus(5, jewelry));
		// The ring it would replace counts, the one that stays on doesn't
		expect(manager.getItemSlotBonus('zone-2/ring')).toBe(slotBonus(12, jewelry));
		expect(manager.getItemSlotBonus('zone-1/charm-1')).toBe(0);
	});

	it('moves with the item worn: the old one starts to count, the new one stops', () => {
		const manager = managerOf({
			items: found([HAND, 30], [HEAVY_2, 4]),
			loadout: { 'main-hand': HAND }
		});
		const attack = (key: string, level: number, spare: number) =>
			item(key).base.attack! * levelScale(level, gear) * (1 + slotBonus(spare, gear));
		expect(manager.getGearBonuses().flat.attack).toBeCloseTo(attack(HAND, 30, 4));
		expect(manager.getItemSlotBonus(HEAVY_2)).toBe(slotBonus(30, gear));
		expect(manager.equipGear(HEAVY_2)).toBe(true);
		expect(manager.getGearBonuses().flat.attack).toBeCloseTo(attack(HEAVY_2, 4, 30));
	});

	it('counts what is found, at the level it has been raised to', () => {
		const manager = managerOf({
			// The either-hand weapon holds copies not yet used, which don't count
			items: {
				...found([HAND, 30], [EITHER, 5, 40], [SHIELD, 2], [RING, 12], [RARE, 3]),
				...found([OTHER_MAIN_2, 1]),
				...found([AMULET, jewelry.maxLevel, jewelry.maxLevel + 50])
			}
		});
		const total = (slot: Parameters<typeof manager.getSlotBonus>[0]) =>
			manager.getSlotBonus(slot).total;
		expect([total('main-hand-heavy'), total('either-hand'), total('shield')]).toEqual([30, 5, 2]);
		expect(total('helm')).toBe(0);
		expect([total('ring'), total('amulet')]).toEqual([15, jewelry.maxLevel]);
		expect(manager.getSlotBonus('ring').bonus).toBe(slotBonus(15, jewelry));
		expect(manager.getSlotBonus('main-hand-heavy', 2).bonus).toBe(slotBonus(32, gear));
		expect(manager.refineGear(EITHER)).toBe(true);
		expect(total('either-hand')).toBe(40);
		expect(total('main-hand-heavy')).toBe(30);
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
			.filter((i) => i.zone === 'zone-1' && i.id.endsWith('/armor'))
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
	const items = found([HAND, 1], [HEAVY_2, 1, 100]);
	const state = { items, loadout: { 'main-hand': HAND } };

	it('fights with what the estimate and the totals use', () => {
		const manager = managerOf(state);
		const player = manager.getPlayerCombatant();
		const { flat } = manager.getGearBonuses();
		expect(flat.attack).toBeCloseTo(item(HAND).base.attack! * (1 + slotBonus(1, gear)));
		expect(manager.start(A1)).toBe(true);
		expect(manager.serialize().run!.player).toEqual(player);
	});

	it('notices a level gained on an unworn item in the win chance', () => {
		const chance = (level: number, drops: number) => {
			const stored = { ...state, items: found([HAND, 1], [HEAVY_2, level, drops]) };
			return (stats: number) => managerOf(stored, stats).getWinChance(A1);
		};
		// Stats where the bonus is enough to move the estimate
		const stats = [...Array(60).keys()].find((s) => chance(1, 100)(s) !== chance(100, 100)(s));
		expect(stats).toBeDefined();
		const manager = managerOf(state, stats);
		expect(manager.getWinChance(A1)).toBe(chance(1, 100)(stats!));
		expect(manager.refineGear(HEAVY_2)).toBe(true);
		expect(manager.getWinChance(A1)).toBe(chance(100, 100)(stats!));
	});

	it('replays a run as it started after a reload, whatever was levelled meanwhile', () => {
		const manager = managerOf(structuredClone(state));
		expect(manager.start(A1)).toBe(true);
		const started = structuredClone(manager.serialize().run!.player);
		manager.advance(1);
		expect(manager.refineGear(HEAVY_2)).toBe(true);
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
