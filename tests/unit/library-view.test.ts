import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Library from '#lib/views/library.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

afterEach(() => cleanup());

function readyGame() {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	return game;
}

describe('Library view while adventuring (operator, 2026-12-15)', () => {
	it('waits until the player is home: cards disabled, with a hint', () => {
		const game = readyGame();
		expect(game.startAdventure('zone-1/area-1')).toBe(true);
		const { container } = render(Library, { props: { game } });
		expect(container.querySelector('.away-hint')!.textContent).toBe(
			"you're out adventuring. the library waits until you're home."
		);
		const cards = [...container.querySelectorAll<HTMLButtonElement>('.action-card')];
		expect(cards.length).toBeGreaterThan(0);
		expect(cards.every((card) => card.disabled)).toBe(true);
	});

	it('shows no hint and lets research start at home', () => {
		const game = readyGame();
		const { container } = render(Library, { props: { game } });
		expect(container.querySelector('.away-hint')).toBeNull();
		expect(container.querySelector<HTMLButtonElement>('.action-card.research')!.disabled).toBe(
			false
		);
	});
});
