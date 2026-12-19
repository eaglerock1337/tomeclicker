import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	enemyKey,
	type AdventureDeps,
	type AdventureState,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import type { PhysicalStat } from '#lib/adventure/rewards.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { v24ToV25Adventure } from '#lib/managers/save-migrations.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { evaluateTrigger, type TriggerDependencies } from '#lib/managers/trigger-evaluator.ts';
import { parseTrigger, loadStoryEntries } from '#lib/data/story-loader.ts';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';

// The bestiary (design 0007 "A second story", draft ap-upgrades-and-bestiary §6)
const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';
const RAT = enemyKey('zone-1', 'enemy-1');
const BOSS = enemyKey('zone-1', 'boss');
const ROAMING = enemyKey('zone-1', 'roaming-boss');

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(
	options: { stats?: PhysicalStats; state?: Partial<AdventureState>; seed?: number } = {}
) {
	const paid = {
		statExp: { strength: 0, agility: 0, willpower: 0, endurance: 0 } as Record<
			PhysicalStat,
			number
		>,
		stops: [] as AdventureStopReason[]
	};
	const deps: AdventureDeps = {
		getStats: () => options.stats ?? uniform(60),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: (stat, n) => {
			paid.statExp[stat] += n;
		},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: (reason) => paid.stops.push(reason),
		shouldRepeat: () => false,
		rng: createSeededRng(options.seed ?? 7)
	};
	const manager = new AdventureManager(world, adventure, deps);
	manager.load({ ...emptyAdventureState(), ...options.state });
	return { manager, paid };
}

const total = (s: Record<PhysicalStat, number>) =>
	s.strength + s.agility + s.willpower + s.endurance;

/** A run in area 1 that kills something and then dies: the weakest stats that do it */
function deathRunWithKills() {
	for (let level = 1; level <= 30; level++) {
		const h = harness({ stats: uniform(level) });
		h.manager.start(A1);
		h.manager.advance(1e6);
		if (h.paid.stops[0] === 'death' && h.manager.getDefeats(RAT) > 0) return h;
	}
	throw new Error('no area 1 run both killed and died');
}

const entry = (manager: AdventureManager, key: string) =>
	manager.getBestiary().find((e) => e.key === key)!;

describe('bestiary records (0007)', () => {
	it('numbers zone by zone: five regulars, the zone boss, then the roaming boss', () => {
		const { manager } = harness();
		const list = manager.getBestiary();
		expect(list).toHaveLength(7 * world.zones.length);
		expect(list.slice(0, 7).map((e) => [e.number, e.id, e.rank])).toEqual([
			[1, 'enemy-1', 'regular'],
			[2, 'enemy-2', 'regular'],
			[3, 'enemy-3', 'regular'],
			[4, 'enemy-4', 'regular'],
			[5, 'enemy-5', 'regular'],
			[6, 'boss', 'boss'],
			[7, 'roaming-boss', 'roamingBoss']
		]);
		expect(list[7]).toMatchObject({ number: 8, zoneId: 'zone-2', id: 'enemy-1' });
	});

	it('counts each kill as it happens and unlocks on the safe return of a won run', () => {
		const { manager } = harness();
		manager.start(A1);
		const run = manager.getRunEndSeconds()!;
		// Past the first fight but before the end: counted, not unlocked
		manager.advance(run / 2);
		expect(manager.getDefeats(RAT) + manager.getDefeats(enemyKey('zone-1', 'enemy-2'))).toBe(
			manager.getRunStatus()!.fightsBeaten
		);
		expect(manager.getRunStatus()!.fightsBeaten).toBeGreaterThan(0);
		expect(manager.isBestiaryUnlocked()).toBe(false);
		manager.advance(run);
		expect(manager.isBestiaryUnlocked()).toBe(true);
		const rat = entry(manager, RAT);
		expect(rat).toMatchObject({ unlocked: true, read: false });
		expect(rat.tier).toBe(rat.thresholds.filter((n) => rat.defeats >= n).length);
		expect(rat.story).toBe(world.zones[0].enemies['enemy-1'].story);
		expect(rat.defeats).toBe(manager.getDefeats(RAT));
	});

	it('a death counts the kills but unlocks nothing; the next safe return does', () => {
		const dead = deathRunWithKills();
		expect(dead.manager.getDefeats(RAT)).toBeGreaterThan(0);
		expect(dead.manager.isBestiaryUnlocked()).toBe(false);
		// The bonus waits for the safe return; the story (kill-based, 0021 §4) does not
		expect(entry(dead.manager, RAT)).toMatchObject({
			unlocked: false,
			tier: 0,
			storyAvailable: true
		});

		// A stopped run is a safe return too, even with no kills of its own
		const after = harness({ state: dead.manager.serialize() });
		after.manager.start(A1);
		after.manager.advance(after.manager.getRunStatus()!.phaseSecondsLeft! + 0.01);
		after.manager.stop();
		after.manager.advance(1e6);
		expect(after.paid.stops).toEqual(['stopped']);
		expect(entry(after.manager, RAT).unlocked).toBe(true);
	});

	it('the roaming boss needs the zone boss’s record first', () => {
		const state = { defeats: { [ROAMING]: 1 } };
		const { manager } = harness({ state });
		manager.start(A1);
		manager.advance(1e6);
		expect(entry(manager, ROAMING).unlocked).toBe(false);

		const withBoss = harness({ state: { defeats: { [ROAMING]: 1, [BOSS]: 1 } } });
		withBoss.manager.start(A1);
		withBoss.manager.advance(1e6);
		expect(entry(withBoss.manager, BOSS).unlocked).toBe(true);
		expect(entry(withBoss.manager, ROAMING).unlocked).toBe(true);
	});

	it('saves read state, for the unread badge', () => {
		const { manager } = harness({
			state: {
				defeats: {
					[RAT]: 3,
					[enemyKey('zone-1', 'enemy-2')]: 1,
					[enemyKey('zone-1', 'enemy-3')]: 1,
					[enemyKey('zone-1', 'enemy-4')]: 1,
					[enemyKey('zone-1', 'enemy-5')]: 1,
					[BOSS]: 1
				},
				// #004 has a kill but no record yet (a lost run), so its story can't be marked read
				bestiary: Object.fromEntries(
					[
						RAT,
						enemyKey('zone-1', 'enemy-2'),
						enemyKey('zone-1', 'enemy-3'),
						enemyKey('zone-1', 'enemy-5'),
						BOSS
					].map((k) => [k, { read: false }])
				)
			}
		});
		// Every story is open; only the five with a saved record count for the badge
		expect(manager.getUnreadBestiaryCount()).toBe(5);
		manager.markBestiaryRead(RAT);
		manager.markBestiaryRead('zone-1/enemy-4'); // no record yet: nothing to mark
		expect(manager.getUnreadBestiaryCount()).toBe(4);
		expect(manager.serialize().bestiary[RAT]).toEqual({ read: true });
		expect(manager.serialize().bestiary[BOSS]).toEqual({ read: false });
		expect(manager.serialize().bestiary['zone-1/enemy-4']).toBeUndefined();
	});
});

describe('bestiary tiers and the bonus (draft §6)', () => {
	const unlocked = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, { read: true }]));

	it('reaches tiers at 1/10/100 for regulars, 1/5/25 for the zone boss, 1/3/10 roaming', () => {
		const defeats = { [RAT]: 10, [BOSS]: 25, [ROAMING]: 3 };
		const { manager } = harness({
			state: { defeats, bestiary: unlocked([RAT, BOSS, ROAMING]) }
		});
		expect(entry(manager, RAT)).toMatchObject({ tier: 2, nextThreshold: 100 });
		expect(entry(manager, BOSS)).toMatchObject({ tier: 3, nextThreshold: null });
		expect(entry(manager, ROAMING)).toMatchObject({ tier: 2, nextThreshold: 10 });
		// +0.5% + 0.5% for the rat, the full +2% for the boss, +1% for the roaming boss
		expect(entry(manager, RAT).bonus).toBeCloseTo(0.01, 12);
		expect(entry(manager, BOSS).bonus).toBeCloseTo(0.02, 12);
		expect(manager.getBestiaryMultiplier()).toBeCloseTo(1.04, 12);
	});

	it('pays nothing for a record that hasn’t unlocked yet', () => {
		const { manager } = harness({ state: { defeats: { [RAT]: 500 } } });
		expect(entry(manager, RAT).tier).toBe(0);
		expect(manager.getBestiaryMultiplier()).toBe(1);
	});

	it('a zone with every record complete multiplies the whole by 1.10', () => {
		const zone1 = manager1Keys();
		const defeats = Object.fromEntries(zone1.map((k) => [k, 1000]));
		const { manager } = harness({ state: { defeats, bestiary: unlocked(zone1) } });
		// Seven complete records at +2% each, then ×1.10 for the zone
		expect(manager.getBestiaryMultiplier()).toBeCloseTo(1.14 * 1.1, 12);
	});

	it('multiplies adventure stat EXP and AP', () => {
		const plain = harness();
		const bonus = harness({
			state: { defeats: { [BOSS]: 25 }, bestiary: unlocked([BOSS]) }
		});
		// The run pays at the bonus it starts with: its own records unlock after the AP
		expect(bonus.manager.getBestiaryMultiplier()).toBeCloseTo(1.02, 12);
		for (const { manager } of [plain, bonus]) {
			manager.start(A1);
			manager.advance(1e6);
		}
		expect(total(bonus.paid.statExp)).toBeCloseTo(total(plain.paid.statExp) * 1.02, 3);
		expect(bonus.manager.getAp()).toBeCloseTo(plain.manager.getAp() * 1.02, 9);
	});
});

function manager1Keys(): string[] {
	return harness()
		.manager.getBestiary()
		.filter((e) => e.zoneId === 'zone-1')
		.map((e) => e.key);
}

describe('the AP and bestiary journal entry', () => {
	afterEach(() => vi.useRealTimers());

	it('has bestiaryOpen and apUnlocked triggers', () => {
		expect(parseTrigger({ type: 'bestiaryOpen' })).toEqual({ type: 'bestiaryOpen' });
		expect(parseTrigger({ type: 'apUnlocked' })).toEqual({ type: 'apUnlocked' });
		const deps = (open: boolean) =>
			({ isBestiaryOpen: () => open, isApUnlocked: () => open }) as unknown as TriggerDependencies;
		for (const type of ['bestiaryOpen', 'apUnlocked'] as const) {
			expect(evaluateTrigger({ type }, deps(true))).toBe(true);
			expect(evaluateTrigger({ type }, deps(false))).toBe(false);
			expect(evaluateTrigger({ type }, {} as TriggerDependencies)).toBe(false);
		}
		const entries = loadStoryEntries();
		const chest = entries.find((e) => e.id === 'ch2-journal-ap-bestiary')!;
		expect(chest.chapter).toBe(2);
		expect(chest.text.trim()).not.toBe('');
		expect(chest.trigger).toEqual({ type: 'apUnlocked' });
		const intro = entries.find((e) => e.id === 'ch2-journal-bestiary')!;
		expect(intro.chapter).toBe(2);
		expect(intro.text.trim()).not.toBe('');
		expect(intro.trigger).toEqual({ type: 'bestiaryOpen' });
		// File order is unlock order within a check: the introduction comes first
		expect(entries.indexOf(intro)).toBeLessThan(entries.indexOf(chest));
	});

	it('fires when the first won run opens both pages', () => {
		vi.useFakeTimers();
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(60) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(5);
		const unlocked = () => game.getStoryEntry('ch2-journal-ap-bestiary')!.unlocked;
		game.startAdventure(A1);
		game.updateIdleActions();
		for (let i = 0; i < 10_000 && game.adventure.isRunning(); i++) {
			vi.advanceTimersByTime(1000);
			game.updateIdleActions();
			if (game.adventure.isRunning()) expect(unlocked()).toBe(false);
		}
		expect(game.showApUpgrades()).toBe(true);
		expect(game.showBestiary()).toBe(true);
		expect(unlocked()).toBe(true);
	});

	it('Game marks a record read', () => {
		const game = new Game();
		game.adventure.load({
			...game.adventure.serialize(),
			defeats: { [RAT]: 1 },
			bestiary: { [RAT]: { read: false } }
		});
		expect(game.showBestiary()).toBe(true);
		game.markBestiaryRead(RAT);
		expect(game.adventure.getUnreadBestiaryCount()).toBe(0);
	});
});

describe('v24ToV25Adventure (save 2.5)', () => {
	it('seeds defeats and unread records from met enemies, and journey AP from unspent AP', () => {
		expect(
			v24ToV25Adventure({ ap: 12.5, metEnemies: ['zone-1/enemy-1', 3, 'zone-1/boss'] })
		).toEqual({
			ap: 12.5,
			metEnemies: ['zone-1/enemy-1', 3, 'zone-1/boss'],
			defeats: { 'zone-1/enemy-1': 1, 'zone-1/boss': 1 },
			bestiary: { 'zone-1/enemy-1': { read: false }, 'zone-1/boss': { read: false } },
			journeyAp: 12.5,
			apUnlocked: true
		});
		expect(v24ToV25Adventure({})).toEqual({
			defeats: {},
			bestiary: {},
			journeyAp: 0,
			apUnlocked: false
		});
	});

	it('records a roaming boss only when its zone boss is met too', () => {
		const out = v24ToV25Adventure({
			metEnemies: ['zone-1/roaming-boss', 'zone-2/boss', 'zone-2/roaming-boss']
		});
		expect(out.bestiary).toEqual({
			'zone-2/boss': { read: false },
			'zone-2/roaming-boss': { read: false }
		});
		// Its defeat still counts, so the record unlocks once the zone boss's does.
		expect(out.defeats).toEqual({
			'zone-1/roaming-boss': 1,
			'zone-2/boss': 1,
			'zone-2/roaming-boss': 1
		});
	});

	it('leaves fields the save already has', () => {
		const has = {
			ap: 5,
			metEnemies: ['a'],
			defeats: {},
			bestiary: {},
			journeyAp: 1,
			apUnlocked: false
		};
		expect(v24ToV25Adventure(has)).toEqual(has);
	});
});
