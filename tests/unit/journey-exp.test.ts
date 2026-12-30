import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { MemoryStorage } from '../helpers/memory-storage';
import { GameBuilder } from '../helpers/gameFactory';

// Journey EXP (0012 §28, save 2.1): EXP earned since the last retreat

function saveWith(gameState: Record<string, unknown> = {}) {
	const save = JSON.parse(new GameBuilder().withExp(500).withLevel(2).build().exportSave());
	save.gameState = { ...save.gameState, lifetimeExp: 9000, exp: 500, ...gameState };
	return save;
}

describe('journey EXP', () => {
	let storage: MemoryStorage;
	beforeEach(() => {
		storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
	});
	afterEach(() => vi.unstubAllGlobals());

	it('starts at 0 in a new game', () => {
		expect(new Game().journeyExp).toBe(0);
	});

	it('counts every EXP gain alongside lifetime EXP', () => {
		const game = new Game();
		game.addExp(40);
		game.addExp(2.5);
		expect(game.journeyExp).toBe(42.5);
		expect(game.lifetimeExp).toBe(42.5);
	});

	it('is not reduced by spending EXP', () => {
		const game = new Game();
		game.addExp(100);
		game.exp -= 60;
		expect(game.journeyExp).toBe(100);
	});

	it('round-trips a saved value as it is', () => {
		const game = new GameBuilder().withExp(300).build();
		game.lifetimeExp = 1000;
		game.journeyExp = 250;
		const loaded = new Game();
		expect(loaded.importSave(game.exportSave()).success).toBe(true);
		expect(loaded.journeyExp).toBe(250);
	});

	it('clamps a value above lifetimeExp down to it', () => {
		const game = new Game();
		expect(game.importSave(JSON.stringify(saveWith({ journeyExp: 99999 }))).success).toBe(true);
		expect(game.journeyExp).toBe(9000);
	});

	it('clamps a negative value up to 0', () => {
		const game = new Game();
		expect(game.importSave(JSON.stringify(saveWith({ journeyExp: -5 }))).success).toBe(true);
		expect(game.journeyExp).toBe(0);
	});

	it('rejects a mistyped value', () => {
		const game = new Game();
		expect(game.importSave(JSON.stringify(saveWith({ journeyExp: 'lots' }))).success).toBe(false);
	});

	it('is zeroed by a hard reset', () => {
		const game = new Game();
		game.addExp(500);
		game.hardReset(false);
		expect(game.journeyExp).toBe(0);
	});
});
