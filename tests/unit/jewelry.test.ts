import { fireEvent, render, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { ROAMING_BOSS_ID } from '#lib/adventure/areas.ts';
import { jewelryTotals, withSet } from '#lib/adventure/jewelry.ts';
import { slotBonus } from '#lib/adventure/slot-bonus.ts';
import { dropsFrom, rollRunLoot } from '#lib/adventure/loot.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import {
	isJewelry,
	loadJewelry,
	loadJewelryFromData,
	type JewelryConfig,
	type JewelryItem
} from '#lib/config/jewelry.ts';
import jewelryYaml from '#lib/config/jewelry.yaml';
import { loadZones } from '#lib/config/zones.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState
} from '#lib/managers/adventure-manager.ts';
import { GameStateSchema } from '#lib/managers/save-schema.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import Bestiary from '#lib/views/bestiary.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

// Jewelry and charms (0024 §5, item kit §4)
const gear = loadGear();
const jewelry = loadJewelry();
const BOSS = 'zone-1/boss';
const AMULET = 'zone-1/amulet';
const RING = 'zone-1/ring';
const RARE = 'zone-1/rare-ring';
// The coffee has both economy specials (0024 §6)
const DROP_CHARM = 'zone-1/charm-1';
const MASTERY_CHARM = DROP_CHARM;
const SLICE_CHARM = 'zone-1/charm-2';
const HAND = 'zone-1/enemy-1/hand';
const A1 = 'zone-1/area-1';
const piece = (id: string) => jewelry.items.find((item) => item.id === id)!;
const owned = (...entries: [string, number][]) =>
	Object.fromEntries(entries.map(([id, n]) => [id, { drops: n, level: n, itemExp: 0 }]));
const throughSave = (state: AdventureState): AdventureState =>
	GameStateSchema.parse({ adventure: JSON.parse(JSON.stringify(state)) }).adventure;

function harness(state: Partial<AdventureState> = {}, level = 60) {
	const paid = { statExp: 0 };
	const manager = new AdventureManager(loadZones(), loadAdventure(), {
		getStats: () => ({ strength: level, agility: level, willpower: level, endurance: level }),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: (_stat, n) => {
			paid.statExp += n;
		},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => {},
		shouldRepeat: () => false,
		rng: createSeededRng(7)
	});
	manager.load({ ...emptyAdventureState(), ...state });
	return { manager, paid };
}
const finish = (manager: AdventureManager) => {
	for (let i = 0; i < 100_000 && manager.isRunning(); i++) manager.advance(1);
};

describe('jewelry.yaml', () => {
	it.each(['zone-1', 'zone-2'])('gives %s an amulet, two rings and two charms, named', (zone) => {
		const slots = jewelry.items.filter((i) => i.zone === zone).map((i) => i.slot);
		expect(slots.sort()).toEqual(['amulet', 'charm', 'charm', 'ring', 'ring']);
		expect(piece(AMULET).name).toBe(loadZones().zones[0].boss.jewelry.name);
	});

	it('rejects bad pieces, naming them', () => {
		const load = (edit: (raw: { items: Record<string, unknown>[] }) => void) => () => {
			const raw = structuredClone(jewelryYaml) as { items: Record<string, unknown>[] };
			edit(raw);
			return loadJewelryFromData(raw);
		};
		expect(load((raw) => raw.items.push(raw.items[0]))).toThrow(/duplicate jewelry id zone-1/);
		expect(load((raw) => (raw.items[0].id = 'zone-77/amulet'))).toThrow(/unknown zone zone-77/);
		expect(load((raw) => delete raw.items[3].name)).toThrow(/charm-1 needs a name/);
		expect(load((raw) => (raw.items[3].firstKill = true))).toThrow(/first-kill/);
		expect(load((raw) => (raw.items[0].slot = 'hat'))).toThrow(/items\.0\.slot/);
	});
});

describe('jewelry drops', () => {
	const sure = (chancePerKill: number, edit: Partial<JewelryConfig> = {}): JewelryConfig => ({
		...jewelry,
		items: jewelry.items.map((item) => ({ ...item, chancePerKill })),
		...edit
	});
	const noGear = { drops: { chancePerKill: 0, chestItems: 0 } };
	const kill = (id: string) => ({
		id,
		gear: gear.items.filter((item) => item.zone === 'zone-1' && item.enemyId === id)
	});
	const ids = (loot: ReturnType<typeof rollRunLoot>) => loot.map((i) => i.id).sort();

	it('come from their own source only', () => {
		const from = (id: string) =>
			ids(rollRunLoot(1, [kill(id)], false, 0, 'zone-1', noGear, sure(1)));
		expect(from('enemy-1')).toEqual([DROP_CHARM, SLICE_CHARM]);
		expect(from('boss')).toEqual([AMULET, DROP_CHARM, SLICE_CHARM, RARE]);
		expect(from(ROAMING_BOSS_ID)).toEqual([DROP_CHARM, SLICE_CHARM, RARE, RING]);
		const zone2 = rollRunLoot(1, [kill('boss')], false, 0, 'zone-2', noGear, sure(1));
		expect(new Set(zone2.map((item) => item.zone))).toEqual(new Set(['zone-2']));
		expect(dropsFrom('zone-boss', ROAMING_BOSS_ID)).toBe(false);
	});

	it('puts a boss’s own piece in the chest, never the rare ring or a charm', () => {
		const chest = { drops: { chancePerKill: 1, chestItems: 40 } };
		const loot = rollRunLoot(
			1,
			[kill('boss'), kill(ROAMING_BOSS_ID)],
			true,
			0,
			'zone-1',
			chest,
			sure(0)
		);
		expect(new Set(ids(loot))).toEqual(new Set([AMULET, RING]));
	});

	it('raises gear drops with the drop chance special, up to the cap, and nothing else', () => {
		const kills = Array.from({ length: 20_000 }, () => kill('enemy-1'));
		const rate = (bonus: number) => {
			const loot = rollRunLoot(5, kills, false, bonus, 'zone-1', gear, jewelry);
			const charms = loot.filter(isJewelry).length;
			return { gear: (loot.length - charms) / kills.length, charms };
		};
		expect(rate(1).gear).toBeCloseTo(gear.drops.chancePerKill * 2, 2);
		expect(rate(1000).gear).toBeCloseTo(jewelry.caps.dropChancePerKill, 2);
		expect(rate(1000).charms).toBe(rate(0).charms);
	});

	it('count up as levels, to the cap', () => {
		const { manager } = harness({ items: owned([AMULET, 1]), defeats: { [BOSS]: 1 } });
		expect(manager.claimBestiaryGear(BOSS)).toMatchObject({ key: AMULET, drops: 2, level: 2 });
		const full = harness({ items: owned([AMULET, jewelry.maxLevel]), defeats: { [BOSS]: 1 } });
		expect(full.manager.claimBestiaryGear(BOSS)).toMatchObject({
			drops: jewelry.maxLevel + 1,
			level: jewelry.maxLevel
		});
	});

	it('gives the ring for the roaming boss’s first kill', () => {
		const { manager } = harness({ defeats: { [`zone-1/${ROAMING_BOSS_ID}`]: 1 } });
		expect(manager.getAvailableGearPickups()).toHaveLength(1);
		expect(manager.claimBestiaryGear(`zone-1/${ROAMING_BOSS_ID}`)!.key).toBe(RING);
		expect(manager.getAvailableGearPickupCount()).toBe(0);
	});
});

describe('wearing jewelry', () => {
	it('raises combat stats by a share of the stat, with gear', () => {
		const bare = harness().manager.getPlayerCombatant();
		const { manager } = harness({ items: owned([AMULET, 1]) });
		expect(manager.equipGear(AMULET)).toBe(true);
		const { base, special } = piece(AMULET);
		// The slot bonus raises the main stat only (0024 §4), here from the amulet's one copy
		const share =
			base.all! * (1 + slotBonus(1, jewelry)) + special.all! / Math.sqrt(jewelry.maxLevel);
		const now = manager.getPlayerCombatant();
		for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
			expect(now[stat]).toBeCloseTo(bare[stat] * (1 + share));
			expect(manager.getGearBonuses().percent[stat]).toBeCloseTo(share);
		}
		expect(manager.unequipGear('amulet')).toBe(true);
		expect(manager.getPlayerCombatant()).toEqual(bare);
		expect(manager.unequipGear('amulet')).toBe(false);
	});

	it('swaps rings in one slot and refuses a wrong slot or an unfound piece', () => {
		const { manager } = harness({ items: owned([RING, 1], [RARE, 1]) });
		expect(manager.equipGear(RING)).toBe(true);
		expect(manager.equipGear(RARE)).toBe(true);
		expect(manager.getOwnedJewelry().map((o) => o.equippedSlot)).toEqual([null, 'ring']);
		expect(manager.equipGear(RING, 'amulet')).toBe(false);
		expect(manager.equipGear(AMULET)).toBe(false);
		// Nothing to refine
		expect(manager.refineGear(RING)).toBe(false);
	});

	it('trains worn gear faster once a charm with the mastery special is found', () => {
		const run = (charm: number) => {
			const { manager } = harness({
				items: owned([HAND, 1], [MASTERY_CHARM, charm]),
				loadout: { 'main-hand': HAND }
			});
			manager.start(A1);
			finish(manager);
			return manager.serialize().items;
		};
		const { special } = piece(MASTERY_CHARM);
		const plain = run(0);
		const charmed = run(jewelry.maxLevel);
		expect(charmed[HAND].itemExp).toBeCloseTo(plain[HAND].itemExp * (1 + special.masteryExp!));
		expect(charmed[MASTERY_CHARM].itemExp).toBe(0);
	});

	it('caps the economy specials on their sum', () => {
		const item: JewelryItem = {
			...piece(MASTERY_CHARM),
			special: { masteryExp: 1000, statExp: 1000 }
		};
		const { economy } = jewelryTotals([{ item, level: jewelry.maxLevel }], jewelry);
		expect(economy).toMatchObject({
			masteryExp: jewelry.caps.masteryExp,
			statExp: jewelry.caps.statExp
		});
	});

	it('fixes the drop chance special when a run starts', () => {
		const { manager } = harness({ items: owned([DROP_CHARM, jewelry.maxLevel]) });
		manager.start(A1);
		const { dropBonus } = manager.serialize().run!;
		expect(dropBonus).toBeCloseTo(piece(DROP_CHARM).special.dropChance!);
		expect(throughSave(manager.serialize()).run!.dropBonus).toBe(dropBonus);

		const none = harness().manager;
		none.start(A1);
		expect(none.serialize().run).not.toHaveProperty('dropBonus');
	});
});

describe('charms (0024 §6)', () => {
	const charms = owned([DROP_CHARM, 8], [SLICE_CHARM, 9]);

	it('all count at once, with nothing worn and no slot bonus', () => {
		const { manager } = harness({ items: charms });
		const { bonuses } = jewelryTotals(
			[
				{ item: piece(DROP_CHARM), level: 8 },
				{ item: piece(SLICE_CHARM), level: 9 }
			],
			jewelry
		);
		expect(manager.getGearBonuses().percent).toEqual(bonuses.percent);
		expect(manager.getSlotBonus('charm')).toEqual({ total: 0, bonus: 0 });
	});

	it('widen each other in the pizza set, each slice at its own level', () => {
		const NJ_SLICE = 'zone-2/charm-2';
		const [ny, nj] = [piece(SLICE_CHARM), piece(NJ_SLICE)];
		const at = (...worn: [JewelryItem, number][]) =>
			jewelryTotals(
				worn.map(([item, level]) => ({ item, level })),
				jewelry
			).bonuses.percent;
		const both = at([ny, 100], [nj, 4]);
		const share = (level: number) => (level / jewelry.maxLevel) ** jewelry.specialExponent;
		// The other slice's stat, at this slice's level
		expect(both.speed).toBeCloseTo(
			at([ny, 100]).speed + at([nj, 4]).speed + nj.special.speed! * share(100)
		);
		expect(both.attack).toBeCloseTo(
			at([ny, 100]).attack + at([nj, 4]).attack + ny.special.attack! * share(4)
		);
		// "All stats" isn't a stat a slice favors, so it doesn't spread
		expect(both.maxHp).toBeCloseTo(at([ny, 100]).maxHp + at([nj, 4]).maxHp);
		// Each slice of four boosts four stats: 16 boosts in all (0024 §6)
		const slices = (['attack', 'speed', 'defense', 'maxHp'] as const).map((stat, i) => ({
			...ny,
			id: `zone-${i + 1}/slice`,
			special: { [stat]: 0.2 }
		}));
		for (const slice of slices) {
			expect(Object.values(withSet(slice, slices).special)).toEqual([0.2, 0.2, 0.2, 0.2]);
		}

		// The game counts it too, and a charm outside the set changes nothing
		const { manager } = harness({ items: owned([SLICE_CHARM, 100], [NJ_SLICE, 4]) });
		expect(manager.getGearBonuses().percent).toEqual(both);
		expect(withSet(ny, [ny, piece(DROP_CHARM)])).toBe(ny);
	});

	it('can’t be equipped', () => {
		const { manager } = harness({ items: charms });
		expect(manager.equipGear(DROP_CHARM)).toBe(false);
		expect(manager.serialize().loadout).toEqual({});
	});

	it('count once in a save that wears one in the old slot, which is kept for older builds', () => {
		const old = { items: charms, loadout: { charm: DROP_CHARM }, seenSlots: ['charm'] };
		const worn = harness(throughSave(harness(old).manager.serialize())).manager;
		expect(worn.getGearBonuses()).toEqual(harness({ items: charms }).manager.getGearBonuses());
		expect(worn.getOwnedJewelry().map((o) => o.equippedSlot)).toEqual([null, null]);
		expect(worn.serialize()).toMatchObject({ loadout: old.loadout, seenSlots: old.seenSlots });
	});
});

describe('the second ring slot (item kit §4.2)', () => {
	const items = owned([RING, 3], [RARE, 2]);
	const OPENER = `${jewelry.slotAfterBoss['ring-2']}/boss`;
	const open = { items, defeats: { [OPENER]: 1 } };

	it('is shut until its boss falls, and says nothing before', () => {
		const { manager } = harness({ items, defeats: { [BOSS]: 9 } });
		expect(manager.isSlotOpen('ring-2')).toBe(false);
		expect(manager.getNewSlots()).toEqual([]);
		expect(manager.getOwnedJewelry()[0].slots).toEqual(['ring']);
		expect(manager.equipGear(RING, 'ring-2')).toBe(false);
	});

	it('takes a second ring, and both count', () => {
		const { manager } = harness(open);
		expect(manager.getNewSlots()).toEqual(['ring-2']);
		expect(manager.equipGear(RING)).toBe(true);
		const one = manager.getGearBonuses().percent;
		// With no slot named, the next ring fills the empty one
		expect(manager.equipGear(RARE)).toBe(true);
		expect(manager.serialize().loadout).toEqual({ ring: RING, 'ring-2': RARE });
		const both = manager.getGearBonuses().percent;
		expect(both.attack).toBeGreaterThan(one.attack);
		expect(both.defense).toBeGreaterThan(one.defense);
		// Wearing something in the slot is looking at it
		expect(manager.getNewSlots()).toEqual([]);
		expect(manager.unequipGear('ring-2')).toBe(true);
		expect(manager.getGearBonuses().percent).toEqual(one);
	});

	it('never wears one ring twice, and takes only rings', () => {
		const { manager } = harness({ ...open, items: { ...items, ...owned([AMULET, 1]) } });
		manager.equipGear(RING);
		expect(manager.equipGear(RING, 'ring-2')).toBe(true);
		expect(manager.serialize().loadout).toEqual({ 'ring-2': RING });
		expect(manager.equipGear(AMULET, 'ring-2')).toBe(false);
		const twice = harness({ ...open, loadout: { ring: RING, 'ring-2': RING } }).manager;
		expect(twice.getGearBonuses()).toEqual(manager.getGearBonuses());
	});

	it('survives a save, and stays open through a retreat, which takes the rings off', () => {
		const { manager } = harness(open);
		manager.equipGear(RING);
		manager.equipGear(RARE);
		const loaded = harness(throughSave(manager.serialize())).manager;
		expect(loaded.getOwnedJewelry().map((o) => o.equippedSlot)).toEqual(['ring', 'ring-2']);
		expect(loaded.getNewSlots()).toEqual([]);
		loaded.resetJourney();
		expect(loaded.isSlotOpen('ring-2')).toBe(true);
		expect(loaded.serialize().loadout).toEqual({});
	});

	it('rejects a slot that waits for a zone nobody can reach', () => {
		const data = { ...structuredClone(jewelryYaml as object), slotAfterBoss: { ring: 'zone-99' } };
		expect(() => loadJewelryFromData(data)).toThrow(/unknown zone zone-99/);
	});
});

describe('arsenal rows', () => {
	it('lists five pieces a zone, unfound ones as nothing, and leaves out closed zones', () => {
		const { manager } = harness({ items: owned([RING, 3]) });
		const zones = manager.getArsenal();
		const [first] = zones;
		expect(first.jewelry.map((o) => o?.key ?? null)).toEqual([null, RING, null, null, null]);
		expect(zones).toHaveLength(1);
	});
});

describe('saves (2.9)', () => {
	it('loads a 2.8 save with no jewelry, and offers a beaten boss’s amulet', () => {
		const old = {
			saveVersion: '2.8',
			gameState: {
				exp: 10,
				lifetimeExp: 10,
				adventure: {
					defeats: { [BOSS]: 2 },
					items: { [HAND]: { drops: 4, level: 2, itemExp: 50 } },
					loadout: { 'main-hand': HAND }
				}
			}
		};
		const game = new GameBuilder().build();
		expect(game.importSave(JSON.stringify(old)).success).toBe(true);
		expect(game.adventure.getOwnedJewelry()).toEqual([]);
		expect(game.adventure.serialize().seenSlots).toEqual([]);
		expect(game.adventure.getOwnedGear()[0]).toMatchObject({ drops: 4, level: 2 });
		expect(game.claimBestiaryGear(BOSS)!.key).toBe(AMULET);
		expect(game.equipGear(AMULET)).toBe(true);

		const again = new GameBuilder().build();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(again.adventure.getOwnedJewelry()).toEqual(game.adventure.getOwnedJewelry());
		expect(again.adventure.getOwnedJewelry()[0].equippedSlot).toBe('amulet');
	});
});

it('shows and equips a boss’s piece from the bestiary', async () => {
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), defeats: { [BOSS]: 1 } });
	const page = render(PageHarness, { props: { game, page: Bestiary } });
	await fireEvent.click(page.getByRole('button', { name: 'pick up gear' }));
	const receipt = within(page.getByRole('region', { name: 'gear received' }));
	expect(receipt.getByText(/^\+2\.000% all stats$/)).toBeTruthy();
	await fireEvent.click(receipt.getByRole('button', { name: 'equip' }));
	expect(game.adventure.getOwnedJewelry()[0].equippedSlot).toBe('amulet');
	expect(receipt.getByRole('button', { name: 'equipped in amulet' })).toBeTruthy();
	vi.unstubAllGlobals();
});
