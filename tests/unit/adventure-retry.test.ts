import { describe, it, expect, vi, afterEach } from 'vitest';
import { AdventureManager, type AdventureStopReason } from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { loadAdventure, loadApUpgrades } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { grantAutoRetry } from '../helpers/adventure-fixtures';

// Auto-retry (0006 §17): a won run repeats only while the preference is on
const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(shouldRepeat?: () => boolean) {
	const log = { starts: 0, charExpIn: 0, stops: [] as AdventureStopReason[] };
	const manager = new AdventureManager(world, adventure, {
		getStats: () => uniform(60),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {
			log.starts++;
		},
		addCharacterExp: (n) => {
			log.charExpIn += n;
		},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: (reason) => log.stops.push(reason),
		shouldRepeat,
		rng: createSeededRng(7)
	});
	return { manager, log };
}

describe('AdventureManager: auto-retry', () => {
	it('repeats when the dep is absent', () => {
		const { manager, log } = harness();
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()! + 1);
		expect(manager.isRunning()).toBe(true);
		expect(log.starts).toBe(2);
		expect(log.stops).toEqual([]);
	});

	it('repeats while the dep says so', () => {
		const { manager, log } = harness(() => true);
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()! + 1);
		expect(manager.isRunning()).toBe(true);
		expect(log.starts).toBe(2);
	});

	it('stops as finished after paying out when the dep says no', () => {
		const { manager, log } = harness(() => false);
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()!);
		expect(manager.isRunning()).toBe(false);
		expect(log.stops).toEqual(['finished']);
		expect(log.starts).toBe(1);
		expect(log.charExpIn).toBeGreaterThan(0);
		expect(manager.getAp()).toBeGreaterThan(0);
		expect(manager.getCompletions(A1)).toBe(1);
		expect(manager.getRunStatus()).toBeNull();
	});

	it('a long advance stops cleanly after the one run', () => {
		const { manager, log } = harness(() => false);
		manager.start(A1);
		manager.advance(1e7);
		expect(manager.isRunning()).toBe(false);
		expect(log.stops).toEqual(['finished']);
		expect(log.starts).toBe(1);
		expect(manager.getCompletions(A1)).toBe(1);
	});

	it('reads the dep at each win, so flipping it mid-session takes effect', () => {
		let repeat = true;
		const { manager, log } = harness(() => repeat);
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()! + 1);
		expect(manager.isRunning()).toBe(true);
		repeat = false;
		manager.advance(1e7);
		expect(manager.isRunning()).toBe(false);
		expect(log.stops).toEqual(['finished']);
		expect(log.starts).toBe(2);
	});
});

describe('Game: auto-retry', () => {
	afterEach(() => vi.useRealTimers());

	function ready(): Game {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(60) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(1);
		return game;
	}

	function tickUntil(game: Game, until: () => boolean): void {
		game.updateIdleActions();
		for (let i = 0; i < 10_000 && !until(); i++) {
			vi.advanceTimersByTime(1000);
			game.updateIdleActions();
		}
	}

	it('is off by default and not part of the save', () => {
		const game = ready();
		expect(game.autoRetry).toBe(false);
		game.autoRetry = true;
		expect(JSON.stringify(game.exportSave())).not.toContain('autoRetry');
	});

	it('finished leaves the slot empty: no Research, the orange cue shows', () => {
		vi.useFakeTimers();
		const game = ready();
		game.startAdventure(A1);
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('finished');
		expect(game.adventure.getCompletions(A1)).toBe(1);
		expect(Object.values(game.studyingActions).some((a) => a.isActive)).toBe(false);
		expect(game.idleSlotEmpty()).toBe(true);
	});

	it('the preference does nothing until auto-retry is bought (0018 A1)', () => {
		vi.useFakeTimers();
		const game = ready();
		game.autoRetry = true;
		expect(game.adventure.hasAutoRetry()).toBe(false);
		game.startAdventure(A1);
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('finished');
		expect(game.adventure.getCompletions(A1)).toBe(1);
	});

	it('buying auto-retry lets the preference repeat runs', () => {
		vi.useFakeTimers();
		const game = ready();
		game.autoRetry = true;
		game.startAdventure(A1);
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventure.getAp()).toBeGreaterThan(0);
		// It sits low in supplies (0018 round 4): the cells above it come first
		const cost = loadApUpgrades().cells['auto-retry'].costs[0];
		const ap = game.adventure.getAp() + cost;
		const above = { 'light-pack': 1, 'packed-lunch': 1 };
		game.adventure.load({ ...game.adventure.serialize(), ap, apUpgrades: above });
		expect(game.buyApUpgrade('auto-retry')).toBe(true);
		expect(game.adventure.getAp()).toBeCloseTo(ap - cost, 9);
		expect(game.adventure.hasAutoRetry()).toBe(true);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getCompletions(A1) >= 3);
		expect(game.adventure.isRunning()).toBe(true);
		expect(game.adventureStop).toBeNull();
	});

	it('repeats with auto-retry on', () => {
		vi.useFakeTimers();
		const game = ready();
		grantAutoRetry(game);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getCompletions(A1) >= 2);
		expect(game.adventure.getCompletions(A1)).toBeGreaterThanOrEqual(2);
		expect(game.adventure.isRunning()).toBe(true);
		expect(game.adventureStop).toBeNull();
	});
});
