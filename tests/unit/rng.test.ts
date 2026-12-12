import { describe, it, expect } from 'vitest';
import { createSeededRng, mathRandomRng } from '#lib/utils/rng.ts';
import { Game } from '#lib/game.ts';

describe('Rng (0014)', () => {
	it('replays the same sequence for the same seed', () => {
		const a = createSeededRng(42);
		const b = createSeededRng(42);
		const seqA = Array.from({ length: 50 }, () => a.next('crit'));
		const seqB = Array.from({ length: 50 }, () => b.next('crit'));
		expect(seqA).toEqual(seqB);
	});

	it('gives different sequences for different seeds', () => {
		const a = createSeededRng(1);
		const b = createSeededRng(2);
		expect(a.next('crit')).not.toBe(b.next('crit'));
	});

	it('stays in [0, 1)', () => {
		const rng = createSeededRng(7);
		for (let i = 0; i < 10_000; i++) {
			const x = rng.next('crit');
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThan(1);
		}
	});

	it("keeps streams independent: one stream's draws don't shift another's", () => {
		const plain = createSeededRng(99);
		const interleaved = createSeededRng(99);
		const other = 'combat' as unknown as 'crit'; // a future stream name
		const expected = Array.from({ length: 10 }, () => plain.next('crit'));
		const actual = Array.from({ length: 10 }, () => {
			interleaved.next(other);
			return interleaved.next('crit');
		});
		expect(actual).toEqual(expected);
	});

	it('defaults to Math.random in the browser', () => {
		expect(new Game().rng).toBe(mathRandomRng);
	});
});

describe('Game.click (0014)', () => {
	function critGame(seed: number): Game {
		const game = new Game();
		game.rng = createSeededRng(seed);
		game.critChance = 0.5;
		return game;
	}

	it('replays the same crit sequence for a seed', () => {
		const a = critGame(123);
		const b = critGame(123);
		const critsA = Array.from({ length: 40 }, () => a.click().isCrit);
		const critsB = Array.from({ length: 40 }, () => b.click().isCrit);
		expect(critsA).toEqual(critsB);
		expect(critsA).toContain(true);
		expect(critsA).toContain(false);
		expect(a.exp).toBe(b.exp);
	});

	it('adds the click value, multiplied on a crit', () => {
		const game = new Game();
		game.rng = { next: () => 0 }; // always crits when critChance > 0
		game.critChance = 0.1;
		const base = game.getClickValue();
		const before = game.exp;
		const { value, isCrit } = game.click();
		expect(isCrit).toBe(true);
		expect(value).toBe(base * (1 + game.critDamage));
		expect(game.exp - before).toBe(value);
	});

	it('never crits at 0% crit chance', () => {
		const game = new Game();
		game.rng = { next: () => 0 };
		game.critChance = 0;
		expect(game.click()).toEqual({ value: game.getClickValue(), isCrit: false });
	});

	it('routes idle-action crits through the same Rng', () => {
		const game = new Game();
		let calls = 0;
		game.rng = {
			next: () => {
				calls++;
				return 0.99;
			}
		};
		// The idle manager reads game.rng lazily, so swapping it after construction works.
		(
			game as unknown as { idleActionManager: { rollCrit: () => number } }
		).idleActionManager.rollCrit();
		expect(calls).toBe(1);
	});
});
