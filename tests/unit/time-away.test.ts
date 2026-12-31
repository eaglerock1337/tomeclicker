import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import AwayNotice from '#lib/components/AwayNotice.svelte';
import { Game } from '#lib/game.ts';
import { tick } from '#lib/game-tick.svelte.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { MAX_TICK_MS } from '#lib/managers/idle-action-manager.ts';
import { SAVE_STORAGE_KEY } from '#lib/managers/save-schema.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { adventureGame } from '../helpers/adventure-fixtures';

// Offline progress (design 0025). Sizes come from the config
const config = loadKnowledge();
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const { rate } = config.away;
const minutes = (level: number) => config.nodes.away.levels[level - 1].awayMinutes!;

function own(game: Game, level: number): Game {
	// Loaded, not bought: the node it needs would raise EXP too
	game.knowledge.load({ ...game.knowledge.serialize(), nodes: { away: level } });
	game.knowledge.ensureEarned(level);
	return game;
}

function researching(level: number): Game {
	const game = own(new GameBuilder().withLevel(5).build(), level);
	game.startIdleAction('studying', 'study-research');
	return game;
}

/** Saves, closes the game for `ms` and opens it again */
function reopen(game: Game, ms: number, paused = false): Game {
	game.saveToLocalStorage();
	vi.setSystemTime(Date.now() + ms);
	const next = new Game();
	next.setSavePaused(paused);
	expect(next.loadFromLocalStorage()).toBe(true);
	return next;
}

const cycles = (game: Game, ms: number) =>
	Math.floor(ms / game.getStudyingDuration('study-research'));

beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers();
	vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	localStorage.clear();
});

describe('time away', () => {
	it('pays nothing without the KP upgrade', () => {
		const game = researching(0);
		const after = reopen(game, DAY);
		expect(after.exp).toBe(game.exp);
		expect(after.awayReport).toBeNull();
	});

	it.each([1, 2, 3, 4])('level %i pays research up to its minutes, at the away rate', (level) => {
		const game = researching(level);
		const after = reopen(game, DAY);
		const paid = cycles(game, minutes(level) * MINUTE * rate) * game.getRuminateReward();
		expect(paid).toBeGreaterThan(0);
		expect(after.exp - game.exp).toBeCloseTo(paid, 5);
		expect(after.awayReport).toMatchObject({ awayMs: DAY, paidMs: minutes(level) * MINUTE });
		expect(after.awayReport!.exp).toBeCloseTo(paid, 5);
	});

	it('grows by the same step each level', () => {
		const steps = config.nodes.away.levels.map((l, i) => l.awayMinutes! / (i + 1));
		expect(new Set(steps).size).toBe(1);
	});

	it('pays a short absence for its own length, with no news under a minute', () => {
		const game = researching(4);
		const after = reopen(game, 10 * MINUTE);
		expect(after.exp - game.exp).toBeCloseTo(
			cycles(game, 10 * MINUTE * rate) * game.getRuminateReward(),
			5
		);
		expect(reopen(after, 30_000).awayReport).toBeNull();
	});

	it('pays once: opening it again straight away adds nothing', () => {
		const after = reopen(researching(4), DAY);
		expect(reopen(after, 0).exp).toBe(after.exp);
	});

	it('ignores a clock that moved back', () => {
		const game = researching(4);
		const after = reopen(game, -DAY);
		expect(after.exp).toBe(game.exp);
		expect(after.awayReport).toBeNull();
	});

	it('does not pay on an import, or in a tab that only shows the save', () => {
		const game = researching(4);
		const raw = game.exportSave();
		expect(reopen(game, DAY, true).exp).toBe(game.exp);
		const imported = new Game();
		expect(imported.importSave(raw).success).toBe(true);
		imported.updateIdleActions();
		expect(imported.exp).toBe(game.exp);
	});

	it('charges for stat training and hands over to research when EXP runs out', () => {
		const game = own(new GameBuilder().withLevel(5).withStats({ strength: 1 }).build(), 4);
		const cost = game.getStatStudyingCost('strength');
		game.upgrades['back-to-the-books'].currentLevel = 1;
		game.exp = game.lifetimeExp = cost * 2.5; // the first session and one restart
		expect(game.startIdleAction('studying', 'study-athletics')).toBe(true);
		const after = reopen(game, DAY);
		expect(after.exp).toBeGreaterThanOrEqual(0);
		expect(after.awayReport!.statExp).toBeCloseTo(2 * game.getStatExpGainPerStudying(), 5);
		expect(after.awayReport!.exp).toBeGreaterThan(0);
		expect(after.studyingActions['study-research'].isActive).toBe(true);
	});

	it('keeps a run paused and pays research instead', () => {
		const game = own(adventureGame(29, 100), 4);
		game.adventure.load({ ...emptyAdventureState() });
		expect(game.startAdventure('zone-1/area-1')).toBe(true);
		const { run, ap } = game.adventure.serialize();
		const after = reopen(game, DAY);
		expect(after.adventure.serialize()).toMatchObject({ run, ap });
		expect(after.awayReport!.exp).toBeGreaterThan(0);
		expect(after.studyingActions['study-research'].isActive).toBe(false);
	});

	it('does not send auto-farm out while it pays', () => {
		const saved = researching(4);
		saved.adventureModeUnlocked = true;
		saved.saveToLocalStorage();
		vi.setSystemTime(Date.now() + DAY);
		const game = new Game();
		const farm = { ...game.adventure.getAutoFarm(), level: 2, entries: 0 };
		vi.spyOn(game.adventure, 'getAutoFarm').mockReturnValue(farm);
		vi.spyOn(game.adventure, 'canStart').mockReturnValue(true);
		const start = vi.spyOn(game.adventure, 'start').mockReturnValue(true);
		game.farmArea = 'zone-1/area-1';

		expect(game.loadFromLocalStorage()).toBe(true);
		expect(game.awayReport!.exp).toBeGreaterThan(0);
		expect(start).not.toHaveBeenCalled();

		// Back in play, the next research cycle sends it out
		vi.setSystemTime(Date.now() + game.getStudyingDuration('study-research'));
		game.updateIdleActions();
		expect(start).toHaveBeenCalled();
	});

	it('pays a page the phone froze, past what one tick plays', () => {
		const game = researching(1);
		game.updateIdleActions();
		const before = game.exp;
		vi.setSystemTime(Date.now() + DAY);
		game.updateIdleActions();
		expect(game.awayReport).toMatchObject({ awayMs: DAY - MAX_TICK_MS });
		const full = cycles(game, MAX_TICK_MS + minutes(1) * MINUTE * rate);
		expect(game.exp - before).toBeCloseTo(full * game.getRuminateReward(), 5);
	});

	it('loads and pays a save from before the upgrade existed', () => {
		const save = JSON.parse(researching(0).exportSave());
		save.gameState.knowledge = { earned: 1, nodes: { levels: 1 }, planned: null };
		localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
		vi.setSystemTime(Date.now() + DAY);
		const game = new Game();
		expect(game.loadFromLocalStorage()).toBe(true);
		expect(game.exp).toBe(save.gameState.exp);
		expect(game.knowledge.getLevel('away')).toBe(0);
	});
});

describe('the away notice', () => {
	it('fills the bar by how much of the allowance was used', () => {
		const game = reopen(researching(1), (minutes(1) / 3) * MINUTE);
		const { getByRole, getByText } = render(AwayNotice, { props: { game } });
		expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('33');
		expect(getByText(`${minutes(1) / 3}m/${minutes(1)}m`)).toBeTruthy();
	});

	it('says what was paid and goes when okayed', async () => {
		const game = reopen(researching(1), DAY);
		const { queryByRole, getByRole } = render(AwayNotice, { props: { game } });
		expect(getByRole('status').textContent).toMatch(/\+.* EXP/);
		expect(getByRole('status').textContent).toContain('away 24h');
		expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
		await fireEvent.click(getByRole('button'));
		flushSync();
		expect(queryByRole('button')).toBeNull();
		expect(game.awayReport).toBeNull();
	});

	it('stays away when there is nothing to say', () => {
		const { queryByRole } = render(AwayNotice, { props: { game: researching(1) } });
		tick.bump();
		flushSync();
		expect(queryByRole('button')).toBeNull();
	});
});
