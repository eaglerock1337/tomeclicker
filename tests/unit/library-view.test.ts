import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Library from '#lib/views/library.svelte';
import Stats from '#lib/views/stats.svelte';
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

describe('locked stats stay hidden on the Library and Stats pages', () => {
	// Strength unlocked, the other three still at level 0
	function partlyUnlocked() {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, strength: 2, agility: 0, willpower: 0, endurance: 0 });
		return game;
	}

	it('the stats page names no locked stat in its EXP text', () => {
		const game = partlyUnlocked();
		const { container } = render(Stats, { props: { game } });
		const text = container.textContent!;
		for (const hidden of ['AGI', 'WIL', 'END', 'agility', 'willpower', 'endurance']) {
			expect(text).not.toContain(hidden);
		}
		expect(text).toContain('??? EXP');
		// the unlocked stat still shows
		expect(text).toContain('STR');
	});

	it('the library page shows ??? EXP on a locked stat card and the name on an unlocked one', () => {
		const game = partlyUnlocked();
		const { container } = render(Library, { props: { game } });
		const bars = [...container.querySelectorAll('.stat-exp-text')].map((e) => e.textContent!);
		expect(bars.some((t) => t.includes('STR EXP'))).toBe(true);
		for (const t of bars) {
			expect(t).not.toMatch(/AGI|WIL|END/);
		}
		expect(bars.some((t) => t.includes('??? EXP'))).toBe(true);
	});
});
