import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureStopReason,
	type AdventureState
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import type { PhysicalStat } from '#lib/adventure/rewards.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { evaluateTrigger, type TriggerDependencies } from '#lib/managers/trigger-evaluator.ts';
import { parseTrigger, loadStoryEntries } from '#lib/data/story-loader.ts';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { grantAutoRetry } from '../helpers/adventure-fixtures';

// Stop-and-return (0006 §15), the death counter and the first-death trigger (save 2.4)
const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(stats: PhysicalStats, seed = 7) {
	const paid = {
		charExpIn: 0,
		statExp: 0,
		stops: [] as AdventureStopReason[],
		starts: 0
	};
	const make = () =>
		new AdventureManager(world, adventure, {
			getStats: () => stats,
			getCharacterExp: () => 1e12,
			spendCharacterExp: () => {
				paid.starts++;
			},
			addCharacterExp: (n) => {
				paid.charExpIn += n;
			},
			addStatExp: (_stat: PhysicalStat, n) => {
				paid.statExp += n;
			},
			getCharExpMultiplier: () => 1,
			getStatExpMultiplier: () => 1,
			onStopped: (reason) => paid.stops.push(reason),
			rng: createSeededRng(seed)
		});
	return { manager: make(), make, paid };
}

/** Advances in small steps until `until` holds (or the run ends). */
function playUntil(manager: AdventureManager, until: () => boolean, step = 0.25): void {
	for (let i = 0; i < 100_000 && manager.isRunning() && !until(); i++) manager.advance(step);
}

/** A strong player mid-fight with a few kills behind them */
function midFight(stats = uniform(20)) {
	const h = harness(stats);
	h.manager.start(A1);
	playUntil(h.manager, () => {
		const s = h.manager.getRunStatus()!;
		return s.phase === 'fight' && s.fightsBeaten >= 2;
	});
	expect(h.manager.getRunStatus()!.phase).toBe('fight');
	return h;
}

describe('stopping a run turns for home (0006 §15)', () => {
	it('mid-fight: recovers, then home with the stat EXP earned, no chest, AP or repeat', () => {
		const { manager, paid } = midFight();
		const before = manager.getRunStatus()!;
		const statExp = paid.statExp;
		expect(statExp).toBeGreaterThan(0);

		manager.stop();
		const back = manager.getRunStatus()!;
		expect(back.phase).toBe('recover');
		expect(back.returning).toBe(true);
		// The fight in progress stands still where it was
		expect(back.fightIndex).toBe(before.fightIndex);
		expect(back.fightsBeaten).toBe(before.fightsBeaten);
		expect(back.hits).toEqual(before.hits);
		expect(back.kills).toEqual(before.kills);
		expect(back.phaseSecondsTotal).toBeGreaterThan(0);
		expect(back.phaseSecondsLeft).toBe(back.phaseSecondsTotal);
		expect(manager.serialize().run!.stoppedAt).toBe(before.elapsedSeconds);

		// Halfway home: the bar has drained some, nothing more is fought or paid
		manager.advance(back.phaseSecondsTotal! / 2);
		const half = manager.getRunStatus()!;
		expect(half.returning).toBe(true);
		expect(half.phaseSecondsLeft).toBeCloseTo(back.phaseSecondsTotal! / 2, 9);
		expect(half.fightsBeaten).toBe(before.fightsBeaten);
		expect(paid.statExp).toBe(statExp);

		manager.advance(back.phaseSecondsTotal!);
		expect(manager.isRunning()).toBe(false);
		expect(paid.stops).toEqual(['stopped']);
		expect(paid.statExp).toBe(statExp);
		expect(paid.charExpIn).toBe(0);
		expect(manager.getAp()).toBe(0);
		expect(manager.getCompletions(A1)).toBe(0);
		expect(manager.getDeaths()).toBe(0);
		// No repeat: one entry paid, and no run in the save
		expect(paid.starts).toBe(1);
		expect(manager.serialize().run).toBeNull();
		expect(manager.getSelectedArea()).toBe(A1);
	});

	it('ends exactly one recover phase after the stop', () => {
		const { manager } = midFight();
		const at = manager.getRunStatus()!.elapsedSeconds;
		manager.stop();
		const recover = manager.getRunStatus()!.phaseSecondsTotal!;
		expect(manager.getRunEndSeconds()).toBeCloseTo(at + recover, 9);
		manager.advance(recover - 0.001);
		expect(manager.isRunning()).toBe(true);
		manager.advance(0.002);
		expect(manager.isRunning()).toBe(false);
	});

	it('gets a run that would have died home safe: no death counted', () => {
		// Stats 5 lose zone 1 a fight or two in; stop in the first fight
		const { manager, paid } = harness(uniform(5));
		manager.start(A1);
		playUntil(manager, () => manager.getRunStatus()!.phase === 'fight');
		manager.stop();
		manager.advance(3600);
		expect(paid.stops).toEqual(['stopped']);
		expect(manager.getDeaths()).toBe(0);
		expect(manager.getRunLog()).toEqual([]);
	});

	it('while preparing, does nothing: stop is for the fights only (operator, 2026-12-15)', () => {
		const { manager, paid } = harness(uniform(20));
		manager.start(A1);
		manager.advance(1);
		const status = manager.getRunStatus()!;
		expect(status.phase).toBe('prepare');
		const end = manager.getRunEndSeconds();
		manager.stop();
		expect(manager.isRunning()).toBe(true);
		expect(manager.getRunStatus()).toEqual(status);
		expect(manager.getRunEndSeconds()).toBe(end);
		expect(manager.serialize().run!.stoppedAt).toBeUndefined();
		expect(paid.stops).toEqual([]);
	});

	it('while recovering from a win, does nothing: the run pays and repeats', () => {
		const { manager, paid } = harness(uniform(60));
		manager.start(A1);
		playUntil(manager, () => manager.getRunStatus()!.phase === 'recover');
		const status = manager.getRunStatus()!;
		expect(status.returning).toBe(false);
		const end = manager.getRunEndSeconds();
		manager.stop();
		expect(manager.getRunStatus()).toEqual(status);
		expect(manager.getRunEndSeconds()).toBe(end);
		expect(manager.serialize().run!.stoppedAt).toBeUndefined();
		manager.advance(end! - status.elapsedSeconds + 0.001);
		expect(manager.getCompletions(A1)).toBe(1);
		expect(paid.charExpIn).toBeGreaterThan(0);
		expect(manager.isRunning()).toBe(true);
	});

	it('a second stop on the way home changes nothing', () => {
		const { manager } = midFight();
		manager.stop();
		manager.advance(2);
		const status = manager.getRunStatus()!;
		const end = manager.getRunEndSeconds();
		manager.stop();
		expect(manager.getRunStatus()).toEqual(status);
		expect(manager.getRunEndSeconds()).toBe(end);
	});

	it('a reload on the way home resumes the trip from the saved stop', () => {
		const { manager, make, paid } = midFight();
		manager.stop();
		manager.advance(3);
		const saved = manager.serialize();
		expect(saved.run!.stoppedAt).toBeDefined();

		const again = make();
		again.load(structuredClone(saved));
		expect(again.getRunStatus()).toEqual(manager.getRunStatus());
		expect(again.getRunEndSeconds()).toBe(manager.getRunEndSeconds());
		expect(again.serialize()).toEqual(saved);

		const statExp = paid.statExp;
		again.advance(3600);
		expect(again.isRunning()).toBe(false);
		expect(paid.stops).toEqual(['stopped']);
		// The replay paid nothing the stop had dropped, nor the kills already paid
		expect(paid.statExp).toBe(statExp);
		expect(again.getAp()).toBe(0);
	});

	it('an unstopped run writes no stoppedAt, so a 2.3 run round-trips unchanged', () => {
		const { manager } = midFight();
		expect('stoppedAt' in manager.serialize().run!).toBe(false);
	});

	it('a saved stop after the fatal fight (the timeline changed) is a death, not a stop', () => {
		const { manager, make, paid } = harness(uniform(5));
		manager.start(A1);
		const end = manager.getRunEndSeconds()!;
		const saved = manager.serialize();
		// The fatal fight ends one defeat recovery before the run does
		playUntil(manager, () => manager.getRunStatus()!.defeated);
		const recovery = manager.getRunStatus()!.phaseSecondsTotal!;
		const fatalEnd = end - recovery;
		saved.run = { ...saved.run!, elapsedSeconds: fatalEnd - 0.5, stoppedAt: end + 1 };
		const again = make();
		again.load(saved);
		expect(again.getRunStatus()!.returning).toBe(false);
		again.advance(1);
		expect(again.isRecovering()).toBe(true);
		expect(again.getDeaths()).toBe(1);
		again.advance(recovery);
		expect(paid.stops).toEqual(['death']);
		expect(again.getDeaths()).toBe(1);
	});
});

describe('deaths (save 2.4)', () => {
	it('counts every defeat, keeps the count in the save, and ends after its recovery (0021 §2)', () => {
		const { manager, make } = harness(uniform(5));
		for (let n = 1; n <= 2; n++) {
			manager.start(A1);
			const end = manager.getRunEndSeconds()!;
			manager.advance(end);
			expect(manager.isRunning()).toBe(false);
			expect(manager.getDeaths()).toBe(n);
		}
		// A death loses the run's character EXP and AP
		expect(manager.getAp()).toBe(0);
		expect(manager.getCompletions(A1)).toBe(0);
		const again = make();
		again.load(manager.serialize());
		expect(again.getDeaths()).toBe(2);
	});

	it('starts at 0', () => {
		expect(emptyAdventureState().deaths).toBe(0);
		expect(harness(uniform(5)).manager.getDeaths()).toBe(0);
	});
});

describe('items and loadout (save 2.4, persisted only)', () => {
	it('round-trip untouched, unknown per-item fields included', () => {
		const { manager } = harness(uniform(5));
		const state: AdventureState = {
			...emptyAdventureState(),
			items: { 'zone-1/enemy-2/armor': { drops: 1, level: 1, itemExp: 0, newer: true } },
			loadout: { helm: 'zone-1/enemy-2/armor' }
		};
		manager.load(state);
		expect(manager.serialize()).toEqual(state);
	});
});

describe('the adventureDeath trigger', () => {
	const deps = (deaths?: number): TriggerDependencies => ({
		getCurrentExp: () => 0,
		getLifetimeExp: () => 0,
		getCurrentLevel: () => 1,
		getStats: () => new GameBuilder().build().stats,
		getUpgrades: () => ({}),
		getPlayerName: () => 'A Stranger',
		areAllStatsUnlocked: () => false,
		isAdventureModeUnlocked: () => true,
		isAdventureUnlockAttempted: () => true,
		...(deaths === undefined ? {} : { getAdventureDeaths: () => deaths })
	});

	it('is met once the deaths reach the count', () => {
		const first = { type: 'adventureDeath', count: 1 } as const;
		expect(evaluateTrigger(first, deps(0))).toBe(false);
		expect(evaluateTrigger(first, deps(1))).toBe(true);
		expect(evaluateTrigger(first, deps(3))).toBe(true);
		expect(evaluateTrigger({ type: 'adventureDeath', count: 2 }, deps(1))).toBe(false);
		// No death count wired: never met
		expect(evaluateTrigger(first, deps())).toBe(false);
	});

	it('parses from YAML, the first death unless a count is given', () => {
		expect(parseTrigger({ type: 'adventureDeath' })).toEqual({ type: 'adventureDeath', count: 1 });
		expect(parseTrigger({ type: 'adventureDeath', count: 3 })).toEqual({
			type: 'adventureDeath',
			count: 3
		});
	});

	it('ch2-first-death opens chapter 2 (after the act II interlude), on the first death', () => {
		const entries = loadStoryEntries();
		const chapter2 = entries
			.filter((e) => e.chapter === 2)
			.sort((a, b) => a.order - b.order)
			.map((e) => e.id);
		// Early in the chapter: a loss is expected early (operator, 2026-12-15)
		// The act II interlude replaced ch2-adventure-unlock (0019) and is a page of
		// its own before chapter 2, so the first death now leads the chapter
		expect(chapter2[0]).toBe('ch2-first-death');
		const death = entries.find((e) => e.id === 'ch2-first-death')!;
		expect(death.chapter).toBe(2);
		expect(death.trigger).toEqual({ type: 'adventureDeath', count: 1 });
	});
});

describe('Game: stop-and-return and the first death', () => {
	afterEach(() => vi.useRealTimers());

	function ready(stat: number): Game {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(stat) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(1);
		return game;
	}

	/** Plays the game's tick in one-second steps until `until` holds */
	function tickUntil(game: Game, until: () => boolean): void {
		game.updateIdleActions();
		for (let i = 0; i < 10_000 && !until(); i++) {
			vi.advanceTimersByTime(1000);
			game.updateIdleActions();
		}
	}

	it('home after a stop: idle slot left empty, no auto-repeat, the reason for the view', () => {
		vi.useFakeTimers();
		const game = ready(20);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'fight');
		const ap = game.adventure.getAp();
		game.stopAdventure();
		expect(game.adventure.getRunStatus()!.returning).toBe(true);
		expect(game.adventureNavState()).toBe('running');
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('stopped');
		expect(game.adventure.isRunning()).toBe(false);
		expect(game.adventure.getAp()).toBe(ap);
		expect(Object.values(game.studyingActions).some((a) => a.isActive)).toBe(false);
		expect(game.adventureNavState()).toBeNull();
	});

	it('a reload on the way home resumes the trip, through the save', () => {
		vi.useFakeTimers();
		const game = ready(20);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'fight');
		game.stopAdventure();
		tickUntil(game, () => (game.adventure.getRunStatus()?.phaseSecondsLeft ?? 0) < 10);
		const save = game.exportSave();
		expect(JSON.parse(save).gameState.adventure.run.stoppedAt).toBeGreaterThan(0);

		const again = new Game();
		expect(again.importSave(save).success).toBe(true);
		expect(again.adventure.getRunStatus()).toEqual(game.adventure.getRunStatus());
		tickUntil(again, () => !again.adventure.isRunning());
		expect(again.adventureStop).toBe('stopped');
	});

	it('a Library action waits until the player is home, in every phase (operator, 2026-12-15)', () => {
		vi.useFakeTimers();
		const game = ready(20);
		game.startAdventure(A1);
		const refused = () => {
			const status = game.adventure.getRunStatus();
			expect(game.isAdventuring()).toBe(true);
			expect(game.startIdleAction('studying', 'study-research')).toBe(false);
			expect(game.startIdleAction('studying', 'study-athletics')).toBe(false);
			expect(Object.values(game.studyingActions).some((a) => a.isActive)).toBe(false);
			expect(game.adventure.getRunStatus()).toEqual(status);
		};
		expect(game.adventure.getRunStatus()!.phase).toBe('prepare');
		refused();
		tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'fight');
		refused();
		game.stopAdventure();
		expect(game.adventure.getRunStatus()!.returning).toBe(true);
		refused();
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.isAdventuring()).toBe(false);
		expect(game.startIdleAction('studying', 'study-research')).toBe(true);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
	});

	it('an unaffordable entry still hands the idle slot back to Research', () => {
		vi.useFakeTimers();
		const game = ready(60);
		grantAutoRetry(game); // the repeat is what turns out unaffordable
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'recover');
		// Spend everything before the win pays out: the payout can't cover a repeat
		game.exp = -1e18;
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('unaffordable');
		expect(game.studyingActions['study-research'].isActive).toBe(true);
	});

	it('the first death unlocks ch2-first-death, and the count survives a reload', () => {
		vi.useFakeTimers();
		const game = ready(5);
		game.checkStoryUnlocks();
		expect(game.getStoryEntry('ch2-first-death')!.unlocked).toBe(false);
		game.startAdventure(A1);
		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('death');
		expect(game.adventure.getDeaths()).toBe(1);
		game.checkStoryUnlocks();
		expect(game.getStoryEntry('ch2-first-death')!.unlocked).toBe(true);

		const again = new Game();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(again.adventure.getDeaths()).toBe(1);
	});
});

describe('Game: seen upgrades (save 2.4, persisted only)', () => {
	it('a new game has none, and a saved list round-trips as is', () => {
		const game = new Game();
		expect(game.seenUpgrades).toEqual([]);
		game.seenUpgrades = ['click-power', 'future-upgrade'];
		const again = new Game();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(again.seenUpgrades).toEqual(['click-power', 'future-upgrade']);
	});

	it('a save without the list seeds it with every upgrade open at its level', () => {
		const game = new GameBuilder().withLevel(5).withExp(100).build();
		const save = JSON.parse(game.exportSave());
		save.saveVersion = '2.3';
		delete save.gameState.seenUpgrades;
		const again = new Game();
		expect(again.importSave(JSON.stringify(save)).success).toBe(true);
		const open = Object.values(again.upgrades)
			.filter((u) => (u.minLevel ?? 0) <= 5)
			.map((u) => u.id);
		expect(open.length).toBeGreaterThan(0);
		expect(again.seenUpgrades.slice().sort()).toEqual(open.sort());
		const locked = Object.values(again.upgrades).filter((u) => (u.minLevel ?? 0) > 5);
		for (const u of locked) expect(again.seenUpgrades).not.toContain(u.id);
	});
});
