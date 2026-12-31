import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Library from '#lib/views/library.svelte';
import Stats from '#lib/views/stats.svelte';
import { Config } from '#lib/config.ts';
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
		const { container } = render(Library, { props: { game, config: new Config() } });
		expect(container.querySelector('.away-hint')!.textContent).toBe(
			"you're out adventuring. the library waits until you're home."
		);
		const cards = [...container.querySelectorAll<HTMLButtonElement>('.action-card')];
		expect(cards.length).toBeGreaterThan(0);
		expect(cards.every((card) => card.disabled)).toBe(true);
	});

	it('shows no hint and lets research start at home', () => {
		const game = readyGame();
		game.upgrades['back-to-the-books'].currentLevel = 1;
		const { container } = render(Library, { props: { game, config: new Config() } });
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
		const { container } = render(Library, { props: { game, config: new Config() } });
		const bars = [...container.querySelectorAll('.stat-exp-text')].map((e) => e.textContent!);
		expect(bars.some((t) => t.includes('STR EXP'))).toBe(true);
		for (const t of bars) {
			expect(t).not.toMatch(/AGI|WIL|END/);
		}
		expect(bars.some((t) => t.includes('??? EXP'))).toBe(true);
	});
});

describe('the first training goal in the Library (0003)', () => {
	const boxed = (c: Element) => c.querySelectorAll('.action-card[data-cue-box="green"]').length;

	it('boxes each untrained stat, and marks a trained one as done for now', () => {
		const game = new GameBuilder().withLevel(3).withExp(1e9).withStats({ strength: 1 }).build();
		const { container } = render(Library, { props: { game, config: new Config() } });
		expect(boxed(container)).toBe(3);
		expect(container.querySelectorAll('.goal-badge')).toHaveLength(1);
	});

	it('boxes none while a stat is being studied, nor past the "?" page', () => {
		const game = new GameBuilder().withLevel(3).withExp(1e9).build();
		game.startIdleAction('studying', 'study-athletics');
		expect(boxed(render(Library, { props: { game, config: new Config() } }).container)).toBe(0);
		cleanup();
		const retreated = new GameBuilder().withLevel(3).withExp(1e9).build();
		retreated.retreatCount = 1;
		expect(
			boxed(render(Library, { props: { game: retreated, config: new Config() } }).container)
		).toBe(0);
	});
});
