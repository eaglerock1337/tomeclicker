import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	AdventureManager,
	UNMET_ENEMY_NAME,
	emptyAdventureState,
	type AdventureDeps,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import type { PhysicalStat } from '#lib/adventure/rewards.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { SAVE_VERSION } from '#lib/managers/save-schema.ts';
import { grantAutoRetry, play } from '../helpers/adventure-fixtures';

// These tests cover how zones open, so they lift zones.yaml's openZones lock
// (zone 2 is shut until gear ships, operator 2026-12-17); adventure-zone-lock
// tests the lock itself
vi.mock('#lib/config/zones.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/config/zones.ts')>();
	return {
		...actual,
		loadZones: () => {
			const world = actual.loadZones();
			return { ...world, rules: { ...world.rules, openZones: undefined } };
		}
	};
});

const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';

const uniform = (level: number): PhysicalStats => ({
	strength: level,
	agility: level,
	willpower: level,
	endurance: level
});

/** A fake game around the manager: records what it pays and spends. */
function harness(
	stats: PhysicalStats,
	options: { exp?: number; charMult?: number; statMult?: number } = {}
) {
	const paid = {
		exp: options.exp ?? 1e12,
		charExpIn: 0,
		spent: 0,
		statExp: { strength: 0, agility: 0, willpower: 0, endurance: 0 } as Record<
			PhysicalStat,
			number
		>,
		stops: [] as AdventureStopReason[]
	};
	const deps: AdventureDeps = {
		getStats: () => stats,
		getCharacterExp: () => paid.exp,
		spendCharacterExp: (n) => {
			paid.exp -= n;
			paid.spent += n;
		},
		addCharacterExp: (n) => {
			paid.exp += n;
			paid.charExpIn += n;
		},
		addStatExp: (stat, n) => {
			paid.statExp[stat] += n;
		},
		getCharExpMultiplier: () => options.charMult ?? 1,
		getStatExpMultiplier: () => options.statMult ?? 1,
		onStopped: (reason) => paid.stops.push(reason),
		rng: createSeededRng(7)
	};
	return { manager: new AdventureManager(world, adventure, deps), paid };
}

const totalStatExp = (s: Record<PhysicalStat, number>) =>
	s.strength + s.agility + s.willpower + s.endurance;

describe('AdventureManager: unlocks (0006 §8a)', () => {
	it('opens area 1 of zone 1, then each area after 10 wins of the one before', () => {
		const { manager } = harness(uniform(5));
		expect(manager.isUnlocked(A1)).toBe(true);
		expect(manager.isUnlocked('zone-1/area-2')).toBe(false);
		expect(manager.isUnlocked('zone-9/area-1')).toBe(false);

		const state = emptyAdventureState();
		state.areaCompletions[A1] = 9;
		manager.load(state);
		expect(manager.isUnlocked('zone-1/area-2')).toBe(false);
		state.areaCompletions[A1] = world.rules.areaUnlockCompletions;
		manager.load(state);
		expect(manager.isUnlocked('zone-1/area-2')).toBe(true);
		expect(manager.isUnlocked('zone-1/area-3')).toBe(false);
	});

	it('opens the next zone after one won area-5 run: the zone boss', () => {
		const { manager } = harness(uniform(5));
		const state = emptyAdventureState();
		state.areaCompletions['zone-1/area-5'] = 1;
		manager.load(state);
		expect(manager.isUnlocked('zone-2/area-1')).toBe(true);
		expect(manager.isUnlocked('zone-2/area-2')).toBe(false);
	});
});

describe('AdventureManager: area list (view API)', () => {
	it('groups the areas by zone with the zone name', () => {
		const { manager } = harness(uniform(5));
		const zones = manager.getZones();
		expect(zones.map((z) => z.id)).toEqual(world.zones.map((z) => z.id));
		expect(zones[0].name).toBe(world.zones[0].name);
		expect(zones[0].areas).toHaveLength(5);
		expect(zones[1].areas.every((a) => a.zoneIndex === 1)).toBe(true);
	});

	it('says what opens an area: wins of the previous area, or the previous zone boss', () => {
		const { manager } = harness(uniform(5));
		expect(manager.getUnlockRequirement(A1)).toBeNull();
		expect(manager.getUnlockRequirement('nowhere')).toBeNull();
		expect(manager.getUnlockRequirement('zone-1/area-2')).toEqual({
			previous: manager.getArea(A1),
			wins: world.rules.areaUnlockCompletions
		});
		expect(manager.getUnlockRequirement('zone-2/area-1')).toEqual({
			previous: manager.getArea('zone-1/area-5'),
			wins: 1
		});
	});
});

describe('AdventureManager: runs (0006 §8a, §8b, §10)', () => {
	it('charges the level-scaled entry cost, and refuses locked or unaffordable areas', () => {
		const { manager, paid } = harness(uniform(5), { exp: 1e9, charMult: 10 });
		expect(manager.getEntryCost(A1)).toBe(world.zones[0].areas[0].entryCharExp * 10);
		expect(manager.start('zone-1/area-2')).toBe(false);
		expect(manager.start('nowhere')).toBe(false);
		expect(manager.start(A1)).toBe(true);
		expect(paid.spent).toBe(manager.getEntryCost(A1));
		expect(manager.getSelectedArea()).toBe(A1);

		const poor = harness(uniform(5), { exp: 1 });
		expect(poor.manager.start(A1)).toBe(false);
		expect(poor.manager.isRunning()).toBe(false);
	});

	it('pays a won run in full: kills as they happen, character EXP and AP at the end, then repeats', () => {
		const { manager, paid } = harness(uniform(60), { charMult: 100, statMult: 2 });
		manager.start(A1);
		const status = manager.getRunStatus()!;
		expect(status.phase).toBe('prepare');
		expect(status.fightsBeaten).toBe(0);
		expect(status.fights).toBe(adventure.run.fights);

		manager.advance(manager.getRunEndSeconds()!);
		expect(manager.getCompletions(A1)).toBe(1);
		expect(paid.stops).toEqual([]);
		expect(paid.charExpIn).toBeGreaterThan(0);
		expect(manager.getAp()).toBeGreaterThan(0);
		// Each kill's stat EXP is its base × the multiplier; 12 kills of at least enemy-1
		expect(totalStatExp(paid.statExp)).toBeGreaterThanOrEqual(12 * 400 * 2);
		// The next run started at once, charged again, one victory dearer (0018)
		expect(manager.isRunning()).toBe(true);
		expect(manager.getRunStatus()!.elapsedSeconds).toBe(0);
		const base = world.zones[0].areas[0].entryCharExp * 100;
		const { perVictory } = world.rules.entryScaling;
		expect(paid.spent).toBeCloseTo(base + base * (1 + perVictory), 6);
	});

	it('pays character EXP × the multiplier, and AP, in zone 1’s fixed ratio', () => {
		const { manager, paid } = harness(uniform(60), { charMult: 3 });
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()!);
		// zones.yaml: every zone-1 kill pays 15,000 × ρ character EXP and 1 × ρ AP
		expect(paid.charExpIn / 3 / 15000).toBeCloseTo(manager.getAp(), 6);
	});

	it('pays stat EXP fight by fight as the run plays out', () => {
		const { manager, paid } = harness(uniform(60));
		manager.start(A1);
		const total = manager.getRunEndSeconds()!;
		manager.advance(total / 2);
		const status = manager.getRunStatus()!;
		expect(status.fightsBeaten).toBeGreaterThan(0);
		expect(status.fightsBeaten).toBeLessThan(12);
		expect(paid.charExpIn).toBe(0);
		expect(manager.getAp()).toBe(0);
		const half = totalStatExp(paid.statExp);
		expect(half).toBeGreaterThan(0);
		manager.advance(total / 2);
		expect(totalStatExp(paid.statExp)).toBeGreaterThan(half);
	});

	it('a death keeps the kills’ stat EXP, loses the rest and stops (0006 §8a)', () => {
		// Stats 5 beat one or two zone-1 enemies, not a run (0006 §8a, draft §3)
		const { manager, paid } = harness(uniform(5));
		manager.start(A1);
		manager.advance(3600);
		expect(paid.stops).toEqual(['death']);
		expect(manager.isRunning()).toBe(false);
		expect(manager.getCompletions(A1)).toBe(0);
		expect(paid.charExpIn).toBe(0);
		expect(manager.getAp()).toBe(0);
		expect(manager.serialize().run).toBeNull();
		// The area stays picked for the next try
		expect(manager.getSelectedArea()).toBe(A1);
	});

	it('keeps the fatal run’s log after a death, until the next start or stop', () => {
		const { manager } = harness(uniform(5));
		manager.start(A1);
		manager.advance(3600);
		const log = manager.getRunLog();
		expect(log.length).toBeGreaterThan(0);
		expect(log.slice(0, -1).every((f) => f.winner === 'player')).toBe(true);
		expect(log[log.length - 1].winner).not.toBe('player');
		manager.stop();
		expect(manager.getRunLog()).toEqual([]);
	});

	it('stops when the next entry can’t be afforded', () => {
		const { manager, paid } = harness(uniform(60));
		manager.start(A1);
		const total = manager.getRunEndSeconds()!;
		manager.advance(total - 0.001);
		// Spend everything just before the run pays out: the payout can't cover a repeat
		paid.exp = -1e18;
		manager.advance(1);
		expect(manager.getCompletions(A1)).toBe(1);
		expect(paid.stops).toEqual(['unaffordable']);
		expect(manager.isRunning()).toBe(false);
	});

	it('carries leftover time into the next run', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const first = manager.getRunEndSeconds()!;
		manager.advance(first + 5);
		expect(manager.getRunStatus()!.elapsedSeconds).toBeCloseTo(5, 9);
	});

	it('stop() while preparing does nothing: stop is for the fights only (operator, 2026-12-15)', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const before = manager.getRunStatus()!;
		expect(before.phase).toBe('prepare');
		manager.stop();
		expect(manager.isRunning()).toBe(true);
		expect(manager.getRunStatus()).toEqual(before);
		expect(manager.serialize().run!.stoppedAt).toBeUndefined();
	});
});

describe('AdventureManager: saves (format 2.4)', () => {
	it('resumes a run on reload exactly where it was (operator, 2026-12-14)', () => {
		// One manager plays straight through; the other is saved and reloaded midway
		const straight = harness(uniform(20));
		const reloaded = harness(uniform(20));
		straight.manager.start(A1);
		reloaded.manager.load(straight.manager.serialize());
		const total = straight.manager.getRunEndSeconds()!;

		straight.manager.advance(total * 0.4);
		reloaded.manager.advance(total * 0.4);
		const mid = reloaded.manager.serialize();
		expect(mid.run!.elapsedSeconds).toBeCloseTo(total * 0.4, 9);
		const resumed = harness(uniform(20));
		resumed.manager.load(mid);
		expect(resumed.manager.getRunStatus()).toEqual(reloaded.manager.getRunStatus());

		// To just past the end of the first run: the repeat that follows draws its
		// seed from each harness's own rng, so only the first run is comparable
		straight.manager.advance(total * 0.6 + 1e-6);
		resumed.manager.advance(total * 0.6 + 1e-6);
		expect(resumed.manager.getCompletions(A1)).toBe(1);
		// The resumed manager pays only what came after the save, the same as the straight run's second half
		const before = totalStatExp(reloaded.paid.statExp);
		expect(before + totalStatExp(resumed.paid.statExp)).toBeCloseTo(
			totalStatExp(straight.paid.statExp),
			6
		);
		expect(resumed.paid.charExpIn).toBeCloseTo(straight.paid.charExpIn, 6);
		expect(resumed.paid.stops).toEqual(straight.paid.stops);
	});

	it('replays with the saved player block, not the stats at load', () => {
		const strong = harness(uniform(60));
		strong.manager.start(A1);
		const saved = strong.manager.serialize();
		const weakNow = harness(uniform(1));
		weakNow.manager.load(saved);
		weakNow.manager.advance(saved.run ? 3600 : 0);
		expect(weakNow.manager.getCompletions(A1)).toBeGreaterThan(0);
	});

	it('round-trips completions, AP and a run in an area this build doesn’t know', () => {
		const { manager } = harness(uniform(5));
		const state = {
			areaCompletions: { [A1]: 3, 'zone-9/area-2': 4 },
			selectedArea: 'zone-9/area-2',
			run: {
				area: 'zone-9/area-2',
				seed: 1,
				elapsedSeconds: 12,
				player: { maxHp: 1, attack: 1, defense: 1, speed: 1 }
			},
			ap: 42,
			metEnemies: ['zone-1/enemy-1', 'zone-9/enemy-3'],
			deaths: 2,
			items: { 'zone-1/enemy-1/hand': { drops: 3, level: 7, itemExp: 12.5, future: 'x' } },
			loadout: { weapon: 'zone-1/enemy-1/hand', 'future-slot': 'zone-9/enemy-1/armor' },
			journeyAp: 50,
			apUnlocked: true,
			apUpgrades: { 'packed-lunch': 2, 'future-cell': 3 },
			defeats: { 'zone-1/enemy-1': 12, 'zone-9/enemy-3': 4 },
			bestiary: { 'zone-1/enemy-1': { read: true }, 'zone-9/enemy-3': { read: false, future: 1 } }
		};
		manager.load(state);
		expect(manager.isRunning()).toBe(false);
		expect(manager.serialize()).toEqual(state);
		manager.advance(100);
		expect(manager.serialize()).toEqual(state);
	});

	it('finishes a hand-edited finished run on load, a dead one as a death', () => {
		const strong = harness(uniform(60));
		strong.manager.start(A1);
		const saved = strong.manager.serialize();
		saved.run!.elapsedSeconds = 1e6;
		const loaded = harness(uniform(60));
		loaded.manager.load(saved);
		expect(loaded.manager.getCompletions(A1)).toBe(1);

		const weak = harness(uniform(5));
		weak.manager.start(A1);
		const dead = weak.manager.serialize();
		dead.run!.elapsedSeconds = 1e6;
		const again = harness(uniform(5));
		again.manager.load(dead);
		expect(again.manager.isRunning()).toBe(false);
		expect(again.manager.getCompletions(A1)).toBe(0);
		expect(again.paid.stops).toEqual(['death']);
	});
});

describe('AdventureManager: win chance and run log (view API)', () => {
	it('reads a win chance per area from the stats, 0 for an unknown area', () => {
		const strong = harness(uniform(60)).manager;
		const weak = harness(uniform(5)).manager;
		expect(strong.getWinChance(A1)).toBeGreaterThan(0.9);
		expect(weak.getWinChance(A1)).toBeLessThan(0.1);
		expect(strong.getWinChance('zone-9/area-1')).toBe(0);
	});

	it('follows the stats: a changed combat block recomputes, the same one repeats', () => {
		let stats = uniform(60);
		const manager = new AdventureManager(world, adventure, {
			getStats: () => stats,
			getCharacterExp: () => 1e12,
			spendCharacterExp: () => undefined,
			addCharacterExp: () => undefined,
			addStatExp: () => undefined,
			getCharExpMultiplier: () => 1,
			getStatExpMultiplier: () => 1,
			onStopped: () => undefined,
			rng: createSeededRng(1)
		});
		const strong = manager.getWinChance(A1);
		expect(manager.getWinChance(A1)).toBe(strong);
		stats = uniform(5);
		expect(manager.getWinChance(A1)).toBeLessThan(strong);
		stats = uniform(60);
		expect(manager.getWinChance(A1)).toBe(strong);
	});

	it('logs only finished fights of the run, with their rounds', () => {
		const { manager } = harness(uniform(60));
		expect(manager.getRunLog()).toEqual([]);
		manager.start(A1);
		expect(manager.getRunLog()).toEqual([]);
		manager.advance(manager.getRunEndSeconds()! / 2);
		const status = manager.getRunStatus()!;
		const log = manager.getRunLog();
		expect(log).toHaveLength(status.fightsBeaten);
		expect(log.length).toBeGreaterThan(0);
		expect(log[0].index).toBe(0);
		expect(log.every((f) => f.winner === 'player')).toBe(true);
		expect(log[0].log.length).toBeGreaterThan(0);
		expect(log[log.length - 1].hp).toBe(status.hp);
		// Stopping turns for home: the log stands still at the stop
		manager.stop();
		manager.advance(5);
		expect(manager.getRunLog()).toEqual(log);
		manager.abandon();
		expect(manager.getRunLog()).toEqual([]);
	});
});

describe('Game: adventure in the idle slot (0006 §8a, §9a)', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	/** A game at the adventure unlock with plenty of EXP and strong stats */
	function ready(stat = 60): Game {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(stat) });
		game.adventureModeUnlocked = true;
		// Runs draw their seeds from the game's RNG: Math.random by default, so a
		// stats-5 death could come before any kill and pay no stat EXP (CI flake)
		game.rng = createSeededRng(1);
		return game;
	}

	it('needs adventure unlocked', () => {
		const game = ready();
		expect(game.canStartAdventure(A1)).toBe(true);
		game.adventureModeUnlocked = false;
		expect(game.canStartAdventure(A1)).toBe(false);
		expect(game.startAdventure(A1)).toBe(false);
	});

	it('takes the idle slot from the Library, which waits until the player is home', () => {
		const game = ready();
		game.startIdleAction('studying', 'study-research');
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.startAdventure(A1)).toBe(true);
		expect(Object.values(game.studyingActions).some((a) => a.isActive)).toBe(false);
		expect(game.isAdventuring()).toBe(true);

		expect(game.startIdleAction('studying', 'study-research')).toBe(false);
		expect(game.adventure.isRunning()).toBe(true);
		expect(game.studyingActions['study-research'].isActive).toBe(false);
	});

	it('charges the entry cost scaled by level and Discipline (0006 §8b, §12)', () => {
		const game = ready();
		const before = game.exp;
		game.startAdventure(A1);
		// Level 5: powerMultiplier^4; no Discipline owned
		expect(before - game.exp).toBeCloseTo(world.zones[0].areas[0].entryCharExp * 1e4, 3);
	});

	it('plays runs on game ticks, capped so a long gap is not offline progress', () => {
		vi.useFakeTimers();
		const game = ready();
		grantAutoRetry(game); // this test follows repeated runs
		game.startAdventure(A1);
		game.updateIdleActions();
		vi.advanceTimersByTime(10_000);
		game.updateIdleActions();
		expect(game.adventure.getRunStatus()!.elapsedSeconds).toBeCloseTo(10, 6);

		// A day away counts as one capped tick
		const before = game.adventure.getRunStatus()!.elapsedSeconds;
		const completions = game.adventure.getCompletions(A1);
		vi.advanceTimersByTime(86_400_000);
		game.updateIdleActions();
		const after = game.adventure.getRunStatus()!.elapsedSeconds;
		const total = game.adventure.getRunEndSeconds()!;
		const played =
			game.adventure.getCompletions(A1) > completions ? after + total - before : after - before;
		expect(played).toBeLessThanOrEqual(adventure.time.maxTickSeconds + total);
		// A day uncapped would be hundreds of runs; a run takes at least both phases at their fastest
		const { prepare, recover, phaseSpeed } = adventure.time;
		const fastest = (prepare.baseSeconds + recover.baseSeconds) * phaseSpeed.minShare;
		expect(game.adventure.getCompletions(A1) - completions).toBeLessThanOrEqual(
			Math.ceil(adventure.time.maxTickSeconds / fastest)
		);
	});

	it('just stops after a death: nothing takes the idle slot (0006 §8a)', () => {
		vi.useFakeTimers();
		const game = ready(5);
		game.startAdventure(A1);
		game.updateIdleActions();
		for (let i = 0; i < 20 && game.adventure.isRunning(); i++) {
			vi.advanceTimersByTime(60_000);
			game.updateIdleActions();
		}
		expect(game.adventure.isRunning()).toBe(false);
		expect(game.adventureStop).toBe('death');
		expect(Object.values(game.studyingActions).some((a) => a.isActive)).toBe(false);
		// The kills before the death kept their stat EXP
		const s = game.stats;
		expect(s.strengthExp + s.agilityExp + s.willpowerExp + s.enduranceExp).toBeGreaterThan(0);
	});

	it('flags the nav: running while a run goes, stalled after a death, clear on a new pick', () => {
		vi.useFakeTimers();
		const game = ready(5);
		expect(game.adventureNavState()).toBeNull();
		game.startAdventure(A1);
		expect(game.adventureNavState()).toBe('running');
		game.updateIdleActions();
		for (let i = 0; i < 20 && game.adventure.isRunning(); i++) {
			vi.advanceTimersByTime(60_000);
			game.updateIdleActions();
		}
		// The slot is empty now: the orange idle cue, not a nav state of its own
		expect(game.adventureNavState()).toBeNull();
		expect(game.idleSlotEmpty()).toBe(true);
		// A Library action takes the slot
		game.startIdleAction('studying', 'study-research');
		expect(game.adventureNavState()).toBeNull();
		expect(game.idleSlotEmpty()).toBe(false);
	});

	it('runningActionSummary: a run, then a studying action, then nothing as the slot empties', () => {
		vi.useFakeTimers();
		const game = ready(5);
		expect(game.runningActionSummary()).toBeNull();
		game.startAdventure(A1);
		const run = game.runningActionSummary();
		expect(run?.kind).toBe('adventure');
		expect(run?.label).toBeTruthy();
		expect(run?.progress).toBeGreaterThanOrEqual(0);
		expect(run?.progress).toBeLessThanOrEqual(1);
		expect(run?.hp?.max).toBeGreaterThan(0);
		expect(run?.won).toBe(0);
		game.updateIdleActions();
		for (let i = 0; i < 20 && game.adventure.isRunning(); i++) {
			vi.advanceTimersByTime(60_000);
			game.updateIdleActions();
		}
		// The slot is empty: the orange nav cue says so, the line collapses
		expect(game.runningActionSummary()).toBeNull();
		game.startIdleAction('studying', 'study-research');
		const study = game.runningActionSummary();
		expect(study?.kind).toBe('study');
		expect(study?.label).toBe(game.studyingActions['study-research'].name);
		expect(study?.detail).toBeNull();
	});

	/** Plays a won run in quarter-second steps, summarising the slot after each */
	function sampleRun(game: Game) {
		const samples: NonNullable<ReturnType<Game['runningActionSummary']>>[] = [];
		for (let i = 0; i < 20_000 && game.adventure.isRunning(); i++) {
			play(game, 0.25);
			const s = game.runningActionSummary();
			if (s) samples.push(s);
		}
		return samples;
	}

	it('runningActionSummary: fight phase reads fight n of m, fills within a fight and restarts at the next', () => {
		vi.useFakeTimers();
		const game = ready(60);
		game.startAdventure(A1);
		const samples = sampleRun(game);
		const fights = samples.filter((s) => /^fight \d+ of \d+$/.test(s.detail ?? ''));
		expect(fights.length).toBeGreaterThan(0);
		const total = game.adventure.getRunStatus()?.fights ?? Number(fights[0].detail!.split(' ')[3]);

		for (const s of fights) {
			const [, n, m] = s.detail!.match(/^fight (\d+) of (\d+)$/)!.map(Number);
			expect(n).toBeGreaterThanOrEqual(1);
			expect(n).toBeLessThanOrEqual(m);
			expect(m).toBe(total);
			// The phone form is the same step
			expect(s.shortDetail).toBe(`${n}/${m}`);
			// Inside its own slice of the bar, never outside 0..1
			expect(s.progress).toBeGreaterThanOrEqual((n - 1) / m - 1e-9);
			expect(s.progress).toBeLessThanOrEqual(n / m + 1e-9);
			expect(s.progress).toBeGreaterThanOrEqual(0);
			expect(s.progress).toBeLessThanOrEqual(1);
			expect(s.hp!.max).toBeGreaterThan(0);
			expect(s.enemy).not.toBeNull();
			// Won counts fights beaten before this one
			expect(s.won).toBeLessThanOrEqual(n);
		}

		// Within one fight progress never drops, and it rises as the enemy takes damage
		let rose = false;
		for (let i = 1; i < fights.length; i++) {
			if (fights[i].detail !== fights[i - 1].detail) continue;
			expect(fights[i].progress).toBeGreaterThanOrEqual(fights[i - 1].progress);
			expect(fights[i].enemy!.current).toBeLessThanOrEqual(fights[i - 1].enemy!.current);
			if (fights[i].progress > fights[i - 1].progress) rose = true;
		}
		expect(rose).toBe(true);

		// Per phase, not monotonic: the next fight restarts the bar below where the last ended
		const firstOfSecond = fights.find((s) => s.detail!.startsWith('fight 2 '));
		const lastOfFirst = fights.filter((s) => s.detail!.startsWith('fight 1 ')).at(-1)!;
		if (firstOfSecond)
			expect(firstOfSecond.progress).toBeLessThanOrEqual(lastOfFirst.progress + 1e-9 + 1 / total);
		// won rises with the kills, one per fight beaten
		expect(Math.max(...fights.map((s) => s.won!))).toBeGreaterThan(0);
		expect(fights.at(-1)!.won).toBe(total - 1);
	});

	it('runningActionSummary: enemy is the unmet placeholder until met, then its real name', () => {
		vi.useFakeTimers();
		const game = ready(60);
		game.startAdventure(A1);
		// Enemies count as met the moment their fight starts, so the unmet case
		// needs the lookup forced (no public way to reach a fight unmet)
		const met = vi.spyOn(game.adventure, 'isEnemyMet').mockReturnValue(false);
		let samples = sampleRun(game);
		const unmet = samples.filter((s) => s.enemy);
		expect(unmet.length).toBeGreaterThan(0);
		expect(unmet.every((s) => s.enemy!.name === UNMET_ENEMY_NAME)).toBe(true);

		met.mockRestore();
		game.startAdventure(A1);
		samples = sampleRun(game);
		const named = samples.filter((s) => s.enemy);
		expect(named.length).toBeGreaterThan(0);
		for (const s of named) {
			expect(s.enemy!.name).not.toBe(UNMET_ENEMY_NAME);
			expect(s.enemy!.name.length).toBeGreaterThan(0);
			expect(s.enemy!.max).toBeGreaterThan(0);
		}
	});

	it('runningActionSummary: heading out fills, heading home empties, all clamped to 0..1', () => {
		vi.useFakeTimers();
		const game = ready(60);
		game.startAdventure(A1);
		const samples = sampleRun(game);
		for (const s of samples) {
			expect(s.progress).toBeGreaterThanOrEqual(0);
			expect(s.progress).toBeLessThanOrEqual(1);
		}
		const out = samples.filter((s) => s.detail === 'heading out');
		expect(out.every((s) => s.shortDetail === undefined)).toBe(true);
		const home = samples.filter((s) => s.detail === 'heading home');
		expect(out.length).toBeGreaterThan(1);
		expect(home.length).toBeGreaterThan(0);
		expect(out.at(-1)!.progress).toBeGreaterThan(out[0].progress);
		expect(out.every((s) => s.enemy === null)).toBe(true);
		for (let i = 1; i < home.length; i++)
			expect(home[i].progress).toBeLessThanOrEqual(home[i - 1].progress);
		expect(home[0].progress).toBeGreaterThan(home.at(-1)!.progress);
		// The last fight is won on the way home
		expect(home[0].won).toBeGreaterThan(0);
	});

	it('runningActionSummary: stopping mid-fight turns for home as returning, bar emptying', () => {
		vi.useFakeTimers();
		const game = ready(60);
		game.startAdventure(A1);
		for (let i = 0; i < 20_000 && !game.runningActionSummary()?.detail?.startsWith('fight'); i++)
			play(game, 0.25);
		expect(game.runningActionSummary()?.detail).toMatch(/^fight /);
		game.adventure.stop();
		const samples: NonNullable<ReturnType<Game['runningActionSummary']>>[] = [];
		samples.push(game.runningActionSummary()!);
		for (let i = 0; i < 20_000 && game.adventure.isRunning(); i++) {
			play(game, 0.25);
			const s = game.runningActionSummary();
			if (s) samples.push(s);
		}
		expect(samples.every((s) => s.detail === 'returning')).toBe(true);
		for (const s of samples) {
			expect(s.progress).toBeGreaterThanOrEqual(0);
			expect(s.progress).toBeLessThanOrEqual(1);
		}
		expect(samples[0].progress).toBeGreaterThan(samples.at(-1)!.progress);
	});

	// enemyMaxHp 0 (the progress guard's divide-by-zero branch) is not reachable:
	// the status reports it only when enemy is null, which is the prepare phase,
	// and every configured enemy has HP above 0.

	it('idleSlotEmpty: true at a fresh Library unlock, false while studying or on a run', () => {
		vi.useFakeTimers();
		const fresh = new GameBuilder().withLevel(2).withExp(1e15).build();
		expect(fresh.showTraining()).toBe(true);
		expect(fresh.idleSlotEmpty()).toBe(true);
		fresh.startIdleAction('studying', 'study-research');
		expect(fresh.idleSlotEmpty()).toBe(false);

		const game = ready(5);
		expect(game.idleSlotEmpty()).toBe(true);
		game.startAdventure(A1);
		expect(game.idleSlotEmpty()).toBe(false);
	});

	it('idleSlotEmpty: false before the Library is shown', () => {
		const game = new GameBuilder().withLevel(1).build();
		expect(game.showTraining()).toBe(false);
		expect(game.idleSlotEmpty()).toBe(false);
	});

	it('saves a run in progress and resumes it after a reload', () => {
		vi.useFakeTimers();
		const game = ready();
		game.startAdventure(A1);
		game.updateIdleActions();
		vi.advanceTimersByTime(20_000);
		game.updateIdleActions();
		const status = game.adventure.getRunStatus()!;

		const again = new Game();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(again.adventure.isRunning()).toBe(true);
		expect(again.adventure.getRunStatus()).toEqual(status);
		expect(JSON.parse(again.exportSave()).gameState.adventure).toEqual(
			JSON.parse(game.exportSave()).gameState.adventure
		);
	});

	it('writes back adventure fields this build doesn’t know (0009)', () => {
		const save = JSON.parse(ready().exportSave());
		save.gameState.adventure.futureThing = { a: 1 };
		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		expect(JSON.parse(game.exportSave()).gameState.adventure.futureThing).toEqual({ a: 1 });
	});

	it('Hard Reset clears adventure progress', () => {
		const game = ready();
		game.startAdventure(A1);
		game.hardReset();
		expect(game.adventure.isRunning()).toBe(false);
		expect(JSON.parse(game.exportSave()).gameState.adventure).toEqual(emptyAdventureState());
	});

	it('loads a 2.1 save, which has no adventure section, with nothing started', () => {
		const save = JSON.parse(new GameBuilder().withExp(50).build().exportSave());
		save.saveVersion = '2.1';
		delete save.gameState.adventure;
		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		expect(game.adventure.isRunning()).toBe(false);
		expect(game.adventure.getAp()).toBe(0);
		const out = JSON.parse(game.exportSave());
		expect(out.saveVersion).toBe(SAVE_VERSION);
		expect(out.gameState.adventure).toEqual(emptyAdventureState());
	});
});
