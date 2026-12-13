import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { SAVE_STORAGE_KEY } from '#lib/managers/save-schema.ts';
import { MemoryStorage } from '../helpers/memory-storage';
import { GameBuilder } from '../helpers/gameFactory';

// Settings shows "Last saved": the loaded save's own time, then each write

describe('lastSavedAt', () => {
	let storage: MemoryStorage;
	beforeEach(() => {
		storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
	});
	afterEach(() => vi.unstubAllGlobals());

	it('is null in a new game', () => {
		expect(new Game().lastSavedAt).toBeNull();
	});

	it('takes the stored save timestamp on load', () => {
		const save = JSON.parse(new GameBuilder().withExp(10).build().exportSave());
		save.timestamp = 1_700_000_000_000;
		storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
		const game = new Game();
		expect(game.loadFromLocalStorage()).toBe(true);
		expect(game.lastSavedAt).toBe(1_700_000_000_000);
	});

	it('moves to now on each successful write, not on a paused one', () => {
		const game = new Game();
		game.setSavePaused(true);
		game.autoSave();
		expect(game.lastSavedAt).toBeNull();
		game.setSavePaused(false);
		const before = Date.now();
		game.autoSave();
		expect(game.lastSavedAt).toBeGreaterThanOrEqual(before);
	});
});
