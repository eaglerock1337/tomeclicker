import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Game } from '#lib/game.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { GameBuilder } from '../helpers/gameFactory';

// Browsers can slow a hidden tab to one tick a minute; idle play still pays in full there

const MINUTE = 60_000;
const CAP_MS = loadAdventure().time.maxTickSeconds * 1000;

function researching(): Game {
	const game = new GameBuilder().withLevel(3).build();
	game.startIdleAction('studying', 'study-research');
	return game;
}

/** Research cycles paid over `ms`, ticking every `step` ms */
function cyclesPaid(game: Game, ms: number, step: number): number {
	const before = game.exp;
	for (let t = 0; t < ms; t += step) {
		vi.advanceTimersByTime(step);
		game.updateIdleActions();
	}
	return Math.round((game.exp - before) / game.getRuminateReward());
}

describe('idle actions on slow and odd clocks', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
	});
	afterEach(() => vi.useRealTimers());

	it.each([100, 1000, MINUTE])('pays the same Research with a tick every %i ms', (step) => {
		const game = researching();
		const full = Math.floor((10 * MINUTE) / game.getStudyingDuration('study-research'));
		const paid = cyclesPaid(game, 10 * MINUTE, step);
		// A cycle ending exactly on the last tick can round into the next one
		expect(paid).toBeGreaterThanOrEqual(full - 1);
		expect(paid).toBeLessThanOrEqual(full);
	});

	it('caps one long gap, so a sleeping machine is not offline progress', () => {
		const game = researching();
		const duration = game.getStudyingDuration('study-research');
		const day = 24 * 60 * MINUTE;
		expect(cyclesPaid(game, day, day)).toBe(Math.floor(CAP_MS / duration));
	});

	it('keeps going after the clock moves back', () => {
		const game = researching();
		vi.setSystemTime(Date.now() - 60 * MINUTE);
		game.updateIdleActions();
		expect(game.studyingActions['study-research'].progress).toBe(0);
		expect(cyclesPaid(game, MINUTE, 100)).toBeGreaterThan(0);
	});

	it('pays for every study restart and never spends EXP it does not have', () => {
		const game = new GameBuilder().withLevel(3).withStats({ strength: 1 }).build();
		const cost = game.getStatStudyingCost('strength');
		game.upgrades['back-to-the-books'].currentLevel = 1;
		game.exp = game.lifetimeExp = cost * 2.5; // the first session and one restart
		game.startIdleAction('studying', 'study-athletics');
		const duration = game.getStudyingDuration('study-athletics');

		// Two sessions, then half a Research cycle from the time left over
		vi.advanceTimersByTime(duration * 2 + game.getStudyingDuration('study-research') / 2);
		game.updateIdleActions();

		expect(game.exp).toBeCloseTo(cost / 2, 5);
		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.trainingPause?.reason).toBe('unaffordable');
		expect(game.studyingActions['study-research'].progress).toBeCloseTo(0.5, 5);
	});

	it('pays nothing for the time a save spent closed, then carries on', () => {
		const saved = researching();
		vi.advanceTimersByTime(3000);
		saved.updateIdleActions();
		const text = saved.exportSave();
		const progress = saved.studyingActions['study-research'].progress;

		vi.advanceTimersByTime(60 * MINUTE);
		const game = new Game();
		expect(game.importSave(text).success).toBe(true);
		game.updateIdleActions();
		expect(game.exp).toBe(saved.exp);
		expect(game.studyingActions['study-research'].progress).toBeCloseTo(progress, 10);

		vi.advanceTimersByTime(1000);
		game.updateIdleActions();
		expect(game.studyingActions['study-research'].progress).toBeGreaterThan(progress);
	});

	it('frees a save stuck on negative progress', () => {
		const saved = JSON.parse(researching().exportSave());
		saved.gameState.studyingActions['study-research'].progress = -240;
		const game = new Game();
		expect(game.importSave(JSON.stringify(saved)).success).toBe(true);
		expect(game.studyingActions['study-research'].progress).toBe(0);
	});
});
