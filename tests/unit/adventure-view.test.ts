import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

afterEach(() => cleanup());

function readyGame() {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	return game;
}

describe('Adventure view', () => {
	it('lists both zones with their areas, only the first open', () => {
		const game = readyGame();
		const { container, getAllByText } = render(AdventureHarness, { props: { game } });
		expect(container.querySelectorAll('.zone')).toHaveLength(2);
		expect(container.querySelectorAll('.area')).toHaveLength(10);
		expect(container.querySelectorAll('.area.locked')).toHaveLength(9);
		expect(container.querySelectorAll('.tag')).toHaveLength(2);
		expect(getAllByText(/win 10 runs of/).length).toBeGreaterThan(0);
		const buttons = container.querySelectorAll<HTMLButtonElement>('.start-button');
		expect(buttons[0].disabled).toBe(false);
		expect(buttons[1].disabled).toBe(true);
	});

	it('starts a run from the button and stops it, naming the lost entry cost', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.start-button')!);
		expect(game.adventure.isRunning()).toBe(true);
		const run = container.querySelector('.run');
		expect(run?.textContent).toContain('fight 1 of 12');
		expect(run?.textContent).toContain('abandons the entry cost');
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.stop-button')!);
		expect(game.adventure.isRunning()).toBe(false);
		expect(container.querySelector('.run')).toBeNull();
	});

	it('says why runs stopped', () => {
		const game = readyGame();
		game.adventureStop = 'death';
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.stop-note.death')?.textContent).toContain('death');
	});
});
