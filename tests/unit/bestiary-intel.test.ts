import { enemyKey } from '#lib/adventure/areas.ts';
import { describe, it, expect } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureDeps
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { damage, damageBounds, damageRange } from '#lib/adventure/combat.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// Bestiary discovery, intel and story order (0021 §4), all derived from the defeat map
const adventure = loadAdventure();
const world = structuredClone(loadZones());
// The order tests need every story written, whichever ones the operator still owes
for (const zone of world.zones)
	for (const enemy of [...Object.values(zone.enemies), zone.boss, zone.roamingBoss])
		if (enemy.story.startsWith('TODO(operator)')) enemy.story = `written: ${enemy.name}`;

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

/** Zone 1's catalog numbers: #001-#005 regulars, #006 boss, #007 roaming; zone 2 starts at #008 */
const Z1 = (n: number) => enemyKey('zone-1', `enemy-${n}`);
const KEY: Record<number, string> = {
	1: Z1(1),
	2: Z1(2),
	3: Z1(3),
	4: Z1(4),
	5: Z1(5),
	6: enemyKey('zone-1', 'boss'),
	7: enemyKey('zone-1', 'roaming-boss'),
	8: enemyKey('zone-2', 'enemy-1')
};

function harness(defeats: Record<string, number>, stats = { current: uniform(10) }, zones = world) {
	const deps: AdventureDeps = {
		getStats: () => stats.current,
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => {},
		shouldRepeat: () => false,
		rng: createSeededRng(3)
	};
	const manager = new AdventureManager(zones, adventure, deps);
	manager.load({ ...emptyAdventureState(), defeats });
	return { manager, stats };
}

const at = (m: AdventureManager, n: number) => m.getBestiary().find((e) => e.number === n)!;
const kills = (...numbers: number[]) =>
	Object.fromEntries(numbers.map((n) => [KEY[n], 1])) as Record<string, number>;

describe('intel thresholds (config)', () => {
	it('loads 1, 10 and 100', () => {
		expect(adventure.bestiaryIntel).toEqual({ discover: 1, stats: 10, sheet: 100 });
	});

	it('rejects thresholds that do not rise', () => {
		expect(() =>
			loadAdventureFromData({
				...adventure,
				bestiaryIntel: { discover: 10, stats: 10, sheet: 100 }
			})
		).toThrow(/invalid adventure configuration/);
	});
});

describe('discovery and intel by lifetime kills', () => {
	it('hides an enemy with no kills: no name, not in the listed entries', () => {
		const { manager } = harness({ [KEY[1]]: 0 });
		expect(at(manager, 1)).toMatchObject({ discovered: false, intel: 0, name: '', stats: null });
		expect(manager.getDiscoveredBestiary()).toEqual([]);
	});

	it('reveals number and name at 1 kill, with no stats yet', () => {
		const { manager } = harness({ [KEY[1]]: 1 });
		const e = at(manager, 1);
		expect(e).toMatchObject({ discovered: true, intel: 1, stats: null, sheet: null });
		expect(e.name).toBe(world.zones[0].enemies['enemy-1'].name);
		expect(manager.getDiscoveredBestiary().map((x) => x.number)).toEqual([1]);
	});

	it('adds resolved combat stats at 10 kills, not at 9', () => {
		expect(at(harness({ [KEY[1]]: 9 }).manager, 1).stats).toBeNull();
		const e = at(harness({ [KEY[1]]: 10 }).manager, 1);
		const src = world.zones[0].enemies['enemy-1'];
		expect(e.intel).toBe(2);
		expect(e.stats).toMatchObject({
			maxHp: src.maxHp,
			attack: src.attack,
			defense: src.defense,
			speed: src.speed
		});
		expect(e.sheet).toBeNull();
	});

	it('adds the reward sheet at 100 kills, not at 99, keeping the stats', () => {
		const before = at(harness({ [KEY[1]]: 99 }).manager, 1);
		expect(before.intel).toBe(2);
		expect(before.sheet).toBeNull();
		const e = at(harness({ [KEY[1]]: 100 }).manager, 1);
		expect(e.intel).toBe(3);
		expect(e.stats).not.toBeNull();
		expect(e.sheet).toEqual(world.zones[0].enemies['enemy-1'].rewards);
	});

	it('uses the same thresholds for a boss, independent of its bonus tiers', () => {
		const { manager } = harness({ ...kills(1, 2, 3, 4, 5), [KEY[6]]: 10 });
		expect(at(manager, 6).intel).toBe(2);
		expect(at(manager, 6).thresholds).not.toContain(10);
	});

	it('counts kills from a lost run: derived from the defeat map, no record needed', () => {
		const { manager } = harness({ [KEY[1]]: 10 });
		expect(manager.serialize().bestiary).toEqual({});
		expect(at(manager, 1)).toMatchObject({ unlocked: false, intel: 2 });
	});

	it('refreshes the damage range when the player changes', () => {
		const { manager, stats } = harness({ [KEY[1]]: 10 });
		const first = at(manager, 1).stats!;
		const src = world.zones[0].enemies['enemy-1'];
		// The resolver's own numbers, in both directions: the lowest and highest hit
		const weak = manager.getPlayerCombatant();
		const dealt = damageRange(weak, { ...src, speed: src.speed }, adventure.combat);
		expect(first.damageDealt.low).toBeCloseTo(dealt.min);
		expect(first.damageDealt.high).toBeCloseTo(dealt.max);
		expect(first.damageDealt.low).toBeLessThan(first.damageDealt.high);
		stats.current = uniform(1000);
		const after = at(manager, 1).stats!;
		expect(after.damageDealt.low).toBeGreaterThan(first.damageDealt.low);
		expect(after.damageDealt.high).toBeGreaterThan(first.damageDealt.high);
		const strong = 1000 * adventure.combat.stats.defensePerWillpower;
		// The sewer rat drops a light weapon, so it hits with its kind's damage multiplier and range (0023)
		const rat = src.attack * adventure.combat.weaponKinds.light.damage;
		const taken = damageBounds(
			damage(rat, strong, adventure.combat),
			adventure.combat.weaponKinds.light.range
		);
		expect(after.damageTaken.low).toBeCloseTo(taken.min);
		expect(after.damageTaken.high).toBeCloseTo(taken.max);
		expect(after.damageTaken.high).toBeLessThanOrEqual(first.damageTaken.high);
	});
});

describe('story order', () => {
	it('blocks #004 killed before #001-#003 and points at #001 without the name', () => {
		const { manager } = harness(kills(4));
		const e = at(manager, 4);
		expect(e).toMatchObject({
			discovered: true,
			storyAvailable: false,
			storyBlockedBy: 1,
			story: null
		});
		expect(manager.getUnreadBestiaryCount()).toBe(0);
		// #001 is undiscovered: the API gives no name for it
		expect(at(manager, 1).name).toBe('');
	});

	it('never exposes blocked prose anywhere in the API', () => {
		const { manager } = harness(kills(4, 6));
		const json = JSON.stringify(manager.getBestiary());
		for (const n of [4, 6]) {
			const prose =
				Object.values(world.zones[0].enemies)[n - 1]?.story ?? world.zones[0].boss.story;
			expect(json).not.toContain(prose.slice(0, 40));
		}
	});

	it('opens #004 once #001-#003 fall, and several stories at once when a gap fills', () => {
		const { manager } = harness(kills(2, 3, 4));
		expect([2, 3, 4].map((n) => at(manager, n).storyAvailable)).toEqual([false, false, false]);
		expect([2, 3, 4].map((n) => at(manager, n).storyBlockedBy)).toEqual([1, 1, 1]);
		// Filling #001 opens all of them with no further kill
		const filled = harness(kills(1, 2, 3, 4));
		expect([1, 2, 3, 4].every((n) => at(filled.manager, n).storyAvailable)).toBe(true);
		// They count as unread at once, without waiting for a safe return
		expect(filled.manager.getUnreadBestiaryCount()).toBe(4);
	});

	it('points at the earliest missing number when several are missing', () => {
		const { manager } = harness(kills(1, 4, 6));
		expect(at(manager, 4).storyBlockedBy).toBe(2);
		expect(at(manager, 6).storyBlockedBy).toBe(2);
		expect(at(manager, 1).storyAvailable).toBe(true);
	});

	it('counts only available, unread stories; only an explicit mark clears one', () => {
		const state = {
			...emptyAdventureState(),
			defeats: kills(1, 2, 3, 4, 5),
			// #003 has no record yet (a kill on a lost run), but its story is open
			bestiary: {
				[KEY[1]]: { read: false },
				[KEY[2]]: { read: false },
				[KEY[4]]: { read: false }
			}
		};
		const { manager } = harness({});
		manager.load(state);
		expect(at(manager, 3).storyAvailable).toBe(true);
		expect(at(manager, 3).unlocked).toBe(false);
		// All five count, records or not
		expect(manager.getUnreadBestiaryCount()).toBe(5);
		// Reading the catalog changes nothing
		manager.getBestiary();
		manager.getDiscoveredBestiary();
		expect(manager.getUnreadBestiaryCount()).toBe(5);
		manager.markBestiaryRead(KEY[1]);
		expect(at(manager, 1).read).toBe(true);
		expect(manager.getUnreadBestiaryCount()).toBe(4);
		// No record yet: read, but still not unlocked
		manager.markBestiaryRead(KEY[3]);
		expect(at(manager, 3)).toMatchObject({ read: true, unlocked: false, bonus: 0 });
		expect(manager.getUnreadBestiaryCount()).toBe(3);
	});

	it('cannot mark a blocked story read, even with its record', () => {
		const { manager } = harness({});
		manager.load({
			...emptyAdventureState(),
			defeats: kills(1, 3),
			bestiary: { [KEY[1]]: { read: false }, [KEY[3]]: { read: false } }
		});
		expect(at(manager, 3).storyAvailable).toBe(false);
		manager.markBestiaryRead(KEY[3]);
		expect(at(manager, 3).read).toBe(false);
		expect(manager.getUnreadBestiaryCount()).toBe(1);
	});

	it('derives everything from an old save: a defeat map and records, nothing new', () => {
		const old = {
			...emptyAdventureState(),
			defeats: { ...kills(1, 2, 3, 6), [KEY[1]]: 12 },
			bestiary: { [KEY[1]]: { read: true }, [KEY[6]]: { read: false } }
		};
		const { manager } = harness({});
		manager.load(old);
		expect(at(manager, 1)).toMatchObject({ intel: 2, storyAvailable: true, read: true });
		// #006 has a record but #004 and #005 are unkilled: it locks, with no grandfathering
		expect(at(manager, 6)).toMatchObject({ storyAvailable: false, storyBlockedBy: 4 });
		expect(manager.serialize().bestiary).toEqual(old.bestiary);
	});

	it('holds #008 until #007, a main story in a zone with a marathon (0027)', () => {
		const main = kills(1, 2, 3, 4, 5, 6, 8);
		expect(at(harness(main).manager, 8)).toMatchObject({
			storyAvailable: false,
			storyBlockedBy: 7
		});
		expect(at(harness({ ...main, ...kills(7) }).manager, 8).storyAvailable).toBe(true);
	});

	it('keeps #008 open without #007 for a kill from before marathons (2.14)', () => {
		const defeats = kills(1, 2, 3, 4, 5, 6, 8);
		const { manager } = harness({});
		const keptStories = Object.keys(defeats);
		manager.load({
			...emptyAdventureState(),
			defeats: { ...defeats, 'zone-2/enemy-2': 1 },
			keptStories
		});
		expect(at(manager, 8)).toMatchObject({ storyAvailable: true, storyBlockedBy: null });
		// A kill made since waits for #007 like any other
		expect(at(manager, 9).storyBlockedBy).toBe(7);
	});

	it('needs #006 unlocked before #007, and counts an early #007 kill once it opens', () => {
		const early = harness(kills(1, 2, 7)).manager;
		expect(at(early, 7)).toMatchObject({
			discovered: true,
			storyAvailable: false,
			storyBlockedBy: 3
		});
		const open = harness(kills(1, 2, 3, 4, 5, 6, 7)).manager;
		expect(at(open, 7).storyAvailable).toBe(true);
		// #006 itself unkilled: #007 stays blocked, pointing at the main number
		const noBoss = harness(kills(1, 2, 3, 4, 5, 7)).manager;
		expect(at(noBoss, 7)).toMatchObject({ storyAvailable: false, storyBlockedBy: 6 });
	});
});

describe('a story the operator has not written yet', () => {
	/** #006 and #007 still hold their placeholders */
	const unwritten = structuredClone(world);
	unwritten.zones[0].boss.story = 'TODO(operator): #006, story.';
	unwritten.zones[0].roamingBoss.story = 'TODO(operator): #007, story.';
	const { manager } = harness(kills(1, 2, 3, 4, 5, 6, 7, 8), undefined, unwritten);

	it('hands out no text and blames no enemy', () => {
		for (const n of [6, 7]) {
			expect(at(manager, n)).toMatchObject({
				discovered: true,
				storyAvailable: false,
				story: null,
				storyBlockedBy: null
			});
		}
	});

	it('is never unread, and cannot be marked read', () => {
		// #001 to #005 and #008
		expect(manager.getUnreadBestiaryCount()).toBe(6);
		manager.markBestiaryRead(KEY[6]);
		expect(manager.serialize().readStories).toEqual([]);
	});

	it('does not hold up the stories after it', () => {
		expect(at(manager, 8).storyAvailable).toBe(true);
	});

	it('arrives unread once it is written', () => {
		const later = harness({}).manager;
		later.load(manager.serialize());
		expect(at(later, 6)).toMatchObject({ storyAvailable: true, read: false });
	});
});
