import { vi } from 'vitest';
import { Game } from '#lib/game.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { GameBuilder } from './gameFactory';
import { SNAPSHOT_NOW } from './save-snapshot';

// Adventure-era save fixtures (0005 Rollout step 4). They are produced by
// playing a seeded Game through its real API, so every number in them is one
// the game itself wrote. Regenerate only on purpose, with
// `GEN_FIXTURES=1 npx vitest run tests/unit/adventure-fixtures-gen.test.ts`:
// fixtures are frozen and never deleted (tests/fixtures/saves/README.md).

const MAX_TICK_MS = loadAdventure().time.maxTickSeconds * 1000;

/** A level-5 game at the adventure unlock, seeded, with stats strong enough to win zone 1 */
export function adventureGame(seed: number, statLevel = 60): Game {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({
		...game.stats,
		strength: statLevel,
		agility: statLevel,
		willpower: statLevel,
		endurance: statLevel
	});
	game.adventureModeUnlocked = true;
	game.adventureUnlockAttempted = true;
	game.rng = createSeededRng(seed);
	return game;
}

/** Plays `seconds` of game time through the tick, in steps the per-tick cap allows. Needs fake timers. */
export function play(game: Game, seconds: number): void {
	let left = seconds * 1000;
	game.updateIdleActions();
	while (left > 0) {
		const step = Math.min(left, MAX_TICK_MS);
		vi.advanceTimersByTime(step);
		game.updateIdleActions();
		left -= step;
	}
}

/** Plays until the area has `wins` completions (the run repeats on its own). */
export function playUntilWins(game: Game, area: string, wins: number): void {
	let guard = 0;
	while (game.adventure.getCompletions(area) < wins) {
		if (!game.adventure.isRunning())
			throw new Error(`run in ${area} stopped: ${game.adventureStop}`);
		if (++guard > 10_000) throw new Error(`no progress in ${area}`);
		play(game, 60);
	}
}

/**
 * Buys auto-retry for the journey (0018 cell A1, which the preference needs)
 * and turns the preference on. Call before starting a run: it reloads the
 * adventure state.
 */
export function grantAutoRetry(game: Game): void {
	const state = game.adventure.serialize();
	game.adventure.load({ ...state, apUpgrades: { ...state.apUpgrades, 'auto-retry': 1 } });
	game.autoRetry = true;
}

export function withFixedClock<T>(fn: () => T): T {
	vi.useFakeTimers();
	vi.setSystemTime(SNAPSHOT_NOW);
	try {
		return fn();
	} finally {
		vi.useRealTimers();
	}
}
