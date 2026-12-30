import { readFileSync } from 'node:fs';
import { fireEvent, render } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { masteryCost } from '#lib/adventure/gear.ts';
import { rollLoot, rollRunLoot } from '#lib/adventure/loot.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear, type GearItem } from '#lib/config/gear.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { loadZones } from '#lib/config/zones.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState,
	type RunStatus
} from '#lib/managers/adventure-manager.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import Arsenal from '#lib/views/arsenal.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

// Drops, refining and item mastery (0024 §1)
const gear = loadGear();
const world = loadZones();
const A1 = 'zone-1/area-1';
const HAND = 'zone-1/enemy-1/hand';
const ARMOR = 'zone-1/enemy-1/armor';

function harness(level: number, state: Partial<AdventureState> = {}, seed = 7) {
	const stats: PhysicalStats = {
		strength: level,
		agility: level,
		willpower: level,
		endurance: level
	};
	const paid = { statExp: 0 };
	const make = () =>
		new AdventureManager(world, loadAdventure(), {
			getStats: () => stats,
			getCharacterExp: () => 1e12,
			spendCharacterExp: () => {},
			addCharacterExp: () => {},
			addStatExp: (_stat, n) => {
				paid.statExp += n;
			},
			getCharExpMultiplier: () => 1,
			// Mastery EXP must not follow this
			getStatExpMultiplier: () => 10,
			onStopped: () => {},
			shouldRepeat: () => false,
			rng: createSeededRng(seed)
		});
	const manager = make();
	manager.load({ ...emptyAdventureState(), ...state });
	return { manager, make, paid };
}

function finish(manager: AdventureManager): void {
	for (let i = 0; i < 100_000 && manager.isRunning(); i++) manager.advance(1);
	expect(manager.isRunning()).toBe(false);
}

/** Gear copies found; jewelry has its own rolls (jewelry.test.ts) */
const copies = (manager: AdventureManager) =>
	manager.getOwnedGear().reduce((sum, item) => sum + item.drops, 0);

describe('loot rolls', () => {
	const pool = gear.items.filter((item) => item.enemyId === 'enemy-1');
	const rules = (chancePerKill: number, chestItems = 1) => ({
		drops: { chancePerKill, chestItems }
	});

	it('drops per kill, adds the chest only on a win and skips enemies with no items', () => {
		expect(rollLoot(1, [pool, [], pool], false, rules(1))).toHaveLength(2);
		expect(rollLoot(1, [pool, [], pool], true, rules(1))).toHaveLength(3);
		expect(rollLoot(1, [pool], true, rules(0))).toHaveLength(1);
		expect(rollLoot(1, [[], []], true, rules(1))).toEqual([]);
	});

	it('gives the same loot for the same seed, at the configured rate', () => {
		const kills = Array.from({ length: 20_000 }, () => pool);
		const loot = rollLoot(3, kills, false, gear);
		expect(loot).toEqual(rollLoot(3, kills, false, gear));
		expect(loot.length / kills.length).toBeCloseTo(gear.drops.chancePerKill, 2);
		expect(new Set(loot).size).toBe(pool.length);
	});
});

describe('loot from runs', () => {
	it('brings the chest home on a win and names it in the journey log', () => {
		const { manager } = harness(60);
		manager.start(A1);
		finish(manager);
		const [past] = manager.getPastRuns();
		expect(past.result).toBe('won');
		expect(past.loot!.length).toBeGreaterThanOrEqual(gear.drops.chestItems);
		expect(copies(manager)).toBe(past.loot!.length);
	});

	it('loses everything on a defeat', () => {
		const { manager } = harness(1);
		manager.start(A1);
		finish(manager);
		expect(manager.getPastRuns()[0]).not.toHaveProperty('loot');
		expect(copies(manager)).toBe(0);
	});

	it('keeps drops but not the chest on a voluntary return', () => {
		let found = 0;
		for (let seed = 0; seed < 60; seed++) {
			const { manager } = harness(60, {}, seed);
			manager.start(A1);
			while (manager.getRunStatus()!.fightsBeaten < 6) manager.advance(1);
			const run = manager.serialize().run!;
			const beaten = manager.getRunLog().map(({ enemy }) => enemy.id);
			manager.stop();
			finish(manager);
			const pools = beaten.map((id) => gear.items.filter((item) => item.enemyId === id));
			expect(copies(manager)).toBe(rollLoot(run.seed, pools, false, gear).length);
			found += copies(manager);
		}
		expect(found).toBeGreaterThan(0);
	});

	it('pays the same loot and mastery once when the run is reloaded midway', () => {
		const { manager, make } = harness(60, {
			items: { [HAND]: { drops: 1, level: 1, itemExp: 0 } },
			loadout: { 'main-hand': HAND }
		});
		manager.start(A1);
		while (manager.getRunStatus()!.fightsBeaten < 5) manager.advance(1);
		const reloaded = make();
		reloaded.load(structuredClone(manager.serialize()));
		finish(manager);
		finish(reloaded);
		expect(reloaded.serialize().items).toEqual(manager.serialize().items);
		expect(copies(manager)).toBeGreaterThan(1);
		// The kills paid before the reload aren't paid again (nor is this 0 = 0)
		expect(manager.serialize().items[HAND].itemExp).toBeGreaterThan(0);
	});
});

describe('items per enemy on the run in progress', () => {
	const zone = world.zones[0];
	const bossArea = `${zone.id}/${zone.areas.at(-1)!.id}`;
	const unlocked = {
		areaCompletions: Object.fromEntries(zone.areas.map((a) => [`${zone.id}/${a.id}`, 99])),
		// A waiting marathon holds the other areas (0027)
		marathonsWon: [zone.id]
	};
	const sum = (n: readonly number[]) => n.reduce((total, x) => total + x, 0);

	it.each([
		['a won run, chest included', A1, null],
		['a stop partway, without the chest', A1, 6],
		['a won boss run, jewelry and all', bossArea, null]
	])('match what is taken home: %s', (_name, area, stopAfter) => {
		let found = 0;
		let charms = 0;
		for (let seed = 0; seed < 40; seed++) {
			const { manager } = harness(500, unlocked, seed);
			expect(manager.start(area)).toBe(true);
			let kills: RunStatus['kills'] = [];
			let stopped = false;
			for (let i = 0; i < 100_000 && manager.isRunning(); i++) {
				const status = manager.getRunStatus()!;
				// A count already shown only ever grows (the chest), never shrinks
				for (const kill of kills) {
					const now = status.kills.find((k) => k.key === kill.key)!;
					expect(now.items).toBeGreaterThanOrEqual(kill.items);
				}
				kills = status.kills;
				if (!stopped && stopAfter !== null && status.fightsBeaten >= stopAfter) {
					manager.stop();
					stopped = true;
				}
				manager.advance(0.5);
			}
			expect(manager.getPastRuns()[0].result).toBe(stopped ? 'stopped' : 'won');
			const jewelry = sum(manager.getOwnedJewelry().map((piece) => piece.drops));
			expect(sum(kills.map((k) => k.items))).toBe(copies(manager) + jewelry);
			// Every gear item names its enemy, so those must sit on its row
			const rest = new Map(kills.map((k) => [k.id, k.items]));
			for (const { item, drops } of manager.getOwnedGear()) {
				const { enemyId } = item as GearItem;
				expect(rest.get(enemyId)).toBeGreaterThanOrEqual(drops);
				rest.set(enemyId, rest.get(enemyId)! - drops);
			}
			expect(sum([...rest.values()])).toBe(jewelry);
			found += copies(manager);
			charms += jewelry;
		}
		expect(found).toBeGreaterThan(0);
		expect(charms).toBeGreaterThan(0);
	});

	it('leaves the chest out until the last fight is over', () => {
		const { manager } = harness(60);
		manager.start(A1);
		const { seed } = manager.serialize().run!;
		const shown = () => sum(manager.getRunStatus()!.kills.map((k) => k.items));
		const rolled = (chest: boolean) =>
			rollRunLoot(
				seed,
				manager.getRunLog().map(({ enemy: { id } }) => ({
					id,
					gear: gear.items.filter((item) => item.enemyId === id)
				})),
				chest,
				0,
				zone.id,
				gear,
				loadJewelry()
			).length;
		while (manager.getRunStatus()!.phase !== 'recover') {
			expect(shown()).toBe(rolled(false));
			manager.advance(0.5);
		}
		expect(shown()).toBe(rolled(true));
		expect(rolled(true)).toBeGreaterThan(rolled(false));
	});
});

describe('refining', () => {
	const item = (drops: number, level = 1, itemExp = 0) => ({
		items: { [HAND]: { drops, level, itemExp } }
	});

	it('spends every held duplicate at once', () => {
		const { manager } = harness(5, item(4));
		expect(manager.getOwnedGear()[0]).toMatchObject({ level: 1, held: 3 });
		expect(manager.refineGear(HAND)).toBe(true);
		expect(manager.getOwnedGear()[0]).toMatchObject({ level: 4, held: 0 });
		expect(manager.refineGear(HAND)).toBe(false);
		expect(manager.refineGear('zone-1/enemy-9/hand')).toBe(false);
	});

	it('stops at the maximum, and a copy past it pays mastery EXP', () => {
		const enemy = 'zone-1/enemy-1';
		const full = { drops: 100, level: 98, itemExp: 0 };
		const pool = gear.items.filter((item) => item.enemyId === 'enemy-1');
		const { manager } = harness(5, {
			defeats: { [enemy]: 1 },
			items: Object.fromEntries(pool.map((item) => [`zone-1/${item.id}`, { ...full }]))
		});
		const { key } = manager.claimBestiaryGear(enemy)!;
		const { surplusCopyShare, tierExp } = gear.mastery;
		expect(manager.serialize().items[key].itemExp).toBe(surplusCopyShare * tierExp);
		expect(manager.refineGear(key)).toBe(true);
		expect(manager.getOwnedGear().find((owned) => owned.key === key)).toMatchObject({
			level: 100,
			held: 0
		});
	});

	it('never reports negative duplicates for an item above its copy count', () => {
		const { manager } = harness(5, item(3, 7));
		expect(manager.getOwnedGear()[0]).toMatchObject({ level: 7, held: 0 });
	});

	it('raises banked mastery to the new cap', () => {
		const { manager } = harness(5, item(5, 1, gear.mastery.tierExp * 20));
		expect(manager.getOwnedGear()[0].mastery).toBe(1);
		manager.refineGear(HAND);
		expect(manager.getOwnedGear()[0].mastery).toBe(5);
	});

	it('refines from the arsenal and saves', async () => {
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({ ...emptyAdventureState(), ...item(3) });
		const save = vi.spyOn(game, 'saveToLocalStorage');
		const page = render(PageHarness, { props: { game, page: Arsenal } });
		await fireEvent.click(page.getByRole('button', { name: 'level up +2' }));
		expect(game.adventure.getOwnedGear()[0]).toMatchObject({ level: 3, held: 0 });
		expect(save).toHaveBeenCalled();
		// It stays in place with nothing left to refine, so the panel doesn't jump (0024 §3)
		const refine = page.getByRole('button', { name: 'no copies to use' }) as HTMLButtonElement;
		expect(refine.disabled).toBe(true);
	});
});

describe('item mastery', () => {
	it('pays every equipped item the full base stat EXP and unequipped items nothing', () => {
		const fresh = () => ({ drops: 1, level: 1, itemExp: 0 });
		const boots = 'zone-1/enemy-5/armor';
		const { manager, paid } = harness(60, {
			items: { [HAND]: fresh(), [ARMOR]: { ...fresh(), level: 11, drops: 11 }, [boots]: fresh() },
			loadout: { 'main-hand': HAND, helm: ARMOR }
		});
		const slot = gear.items.find((g) => g.id === 'enemy-1/armor')!.slot;
		expect(slot).toBe('helm');
		manager.start(A1);
		while (manager.getRunStatus()!.fightsBeaten < 3) manager.advance(1);
		const { items } = manager.serialize();
		// The harness multiplies stat EXP by 10; mastery takes the base amount
		expect(items[HAND].itemExp).toBeCloseTo(paid.statExp / 10, 6);
		expect(items[ARMOR].itemExp).toBeCloseTo(
			(paid.statExp / 10) * (1 + 10 * gear.mastery.expPerRefine),
			6
		);
		expect(items[boots].itemExp).toBe(0);
	});

	it('keeps mastery EXP earned before a defeat', () => {
		const { manager } = harness(5, {
			items: { [HAND]: { drops: 1, level: 1, itemExp: 0 } },
			loadout: { 'main-hand': HAND }
		});
		manager.start(A1);
		finish(manager);
		expect(manager.getPastRuns()[0].result).toBe('died');
		expect(manager.getSessionTotals().kills).toBeGreaterThan(0);
		expect(manager.serialize().items[HAND].itemExp).toBeGreaterThan(0);
	});
});

it('loads a 2.7 save from before 0024: every item is +1, untrained, with nothing to refine', () => {
	const game = new GameBuilder().build();
	const raw = readFileSync('playtest/gear/06-full-wardrobe.json', 'utf8');
	expect(game.importSave(raw).success).toBe(true);
	const owned = game.adventure.getOwnedGear();
	expect(owned).toHaveLength(10);
	for (const item of owned)
		expect(item).toMatchObject({ level: 1, held: 0, mastery: gear.mastery.startLevel });
	expect(Object.values(game.adventure.serialize().loadout)).toHaveLength(7);
});

describe('items found on a run (2.11)', () => {
	it('mark a first find as new, and leave one already seen alone', () => {
		const { manager } = harness(40, {}, 3);
		manager.start(A1);
		finish(manager);
		const found = [...manager.getOwnedGear(), ...manager.getOwnedJewelry()];
		expect(found.length).toBeGreaterThan(0);
		expect(found.every((item) => item.unseen)).toBe(true);
		expect(manager.getArsenalCues().unseen).toBe(found.length);

		for (const { key } of found) manager.markItemSeen(key);
		for (let i = 0; i < 20; i++) {
			manager.start(A1);
			finish(manager);
		}
		const seen = new Set(found.map((item) => item.key));
		const later = manager.getOwnedGear().filter((item) => seen.has(item.key));
		expect(later.some((item) => item.drops > 1)).toBe(true);
		expect(later.every((item) => !item.unseen)).toBe(true);
	});

	it('leaves a bestiary pickup unmarked: its receipt shows it', () => {
		const { manager } = harness(5, { defeats: { 'zone-1/enemy-1': 1 } });
		manager.claimBestiaryGear('zone-1/enemy-1');
		expect(manager.getOwnedGear().length).toBeGreaterThan(0);
		expect(manager.getArsenalCues().unseen).toBe(0);
	});

	it('survives a save, and a 2.10 save loads as seen with its banked EXP', () => {
		const banked = 5e6;
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({
			...emptyAdventureState(),
			items: { [HAND]: { drops: 3, level: 1, itemExp: banked, unseen: true } }
		});
		const again = new Game();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(again.adventure.getArsenalCues().unseen).toBe(1);

		const old = JSON.parse(game.exportSave());
		old.saveVersion = '2.10';
		delete old.gameState.adventure.items[HAND].unseen;
		const loaded = new Game();
		expect(loaded.importSave(JSON.stringify(old)).success).toBe(true);
		expect(loaded.adventure.getArsenalCues().unseen).toBe(0);
		expect(loaded.adventure.serialize().items[HAND]).toEqual({
			drops: 3,
			level: 1,
			itemExp: banked
		});
	});
});

describe('training at the cap', () => {
	it('stops until the item levels up, and then goes on', () => {
		const cap = masteryCost(gear.mastery.startLevel, gear);
		const { manager } = harness(40, {
			items: { [HAND]: { drops: 1, level: 1, itemExp: cap - 1 } },
			loadout: { 'main-hand': HAND }
		});
		const exp = () => manager.serialize().items[HAND].itemExp;
		const run = () => {
			manager.start(A1);
			finish(manager);
		};
		run();
		expect(exp()).toBe(cap);
		run();
		expect(exp()).toBe(cap);

		const state = manager.serialize();
		state.items[HAND].drops = Math.max(2, state.items[HAND].drops);
		manager.load(state);
		expect(manager.refineGear(HAND)).toBe(true);
		run();
		expect(exp()).toBeGreaterThan(cap);
	});
});
