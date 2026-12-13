import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { Game } from '#lib/game.ts';
import { fromGame, tick } from '#lib/game-tick.svelte.ts';

// Runs fn inside an effect root so $derived/$effect have an owner.
function inRoot<T>(fn: () => T): T {
	let result!: T;
	const stop = $effect.root(() => {
		result = fn();
	});
	stop();
	return result;
}

describe('game-tick bridge', () => {
	it('bump() increments current', () => {
		const before = tick.current;
		tick.bump();
		expect(tick.current).toBe(before + 1);
	});

	it('re-runs an effect that reads through the tick, once per bump batch', () => {
		const game = new Game();
		const seen: number[] = [];
		const stop = $effect.root(() => {
			$effect(() => {
				seen.push(fromGame(game, (g) => g.exp));
			});
		});
		flushSync();
		expect(seen).toHaveLength(1);

		game.exp = 5; // mutation alone is invisible: Game is plain
		flushSync();
		expect(seen).toHaveLength(1);

		tick.bump();
		tick.bump();
		flushSync();
		expect(seen).toEqual([0, 5]);
		stop();
	});

	it('survives swapping the Game instance', () => {
		let game = new Game();
		game.exp = 1;
		const seen: number[] = [];
		const stop = $effect.root(() => {
			$effect(() => {
				seen.push(fromGame(game, (g) => g.exp));
			});
		});
		flushSync();

		game = new Game(); // what the tab-lock does on activation
		game.exp = 9;
		tick.bump();
		flushSync();
		expect(seen).toEqual([1, 9]);
		stop();
	});

	it('derived primitives stop propagation when unchanged', () => {
		const game = new Game();
		let runs = 0;
		const stop = $effect.root(() => {
			const level = $derived(fromGame(game, (g) => g.level));
			$effect(() => {
				void level;
				runs += 1;
			});
		});
		flushSync();
		tick.bump();
		flushSync();
		expect(runs).toBe(1);
		stop();
	});

	it('reads outside an effect return the current value', () => {
		const game = new Game();
		expect(inRoot(() => fromGame(game, (g) => g.exp))).toBe(game.exp);
	});
});
