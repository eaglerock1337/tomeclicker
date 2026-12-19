import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Header from '#lib/header.svelte';
import { createTestGame } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import type { StatusLine } from '#lib/config.ts';

afterEach(() => cleanup());

function lineShown(statusLine: StatusLine | undefined, menu: string): boolean {
	const game = createTestGame();
	game.menu = menu as typeof game.menu;
	game.runningActionSummary = () => ({
		kind: 'study',
		label: 'reading',
		detail: '',
		progress: 0.5
	});
	const { container } = render(Header, { props: { game, statusLine } });
	return container.querySelector('.running') !== null;
}

describe('Header status line setting', () => {
	it('defaults to hiding the line on the adventure page only', () => {
		expect(lineShown(undefined, 'upgrades')).toBe(true);
		expect(lineShown(undefined, 'adventure')).toBe(false);
	});

	it('everywhere shows it on adventure too', () => {
		expect(lineShown('everywhere', 'adventure')).toBe(true);
		expect(lineShown('everywhere', 'upgrades')).toBe(true);
	});

	it('off hides it on every page', () => {
		expect(lineShown('off', 'upgrades')).toBe(false);
		expect(lineShown('off', 'adventure')).toBe(false);
	});
});

describe('Header AP (0021 §3)', () => {
	const apText = (game: ReturnType<typeof createTestGame>) => {
		const { container } = render(Header, { props: { game } });
		return container.querySelector('[data-testid="header-ap"]')?.textContent?.trim() ?? null;
	};

	it('is hidden before AP unlocks', () => {
		expect(apText(createTestGame())).toBeNull();
	});

	it('shows the available AP once it unlocks', () => {
		const game = createTestGame();
		game.adventure.load({ ...emptyAdventureState(), ap: 1_234, apUnlocked: true });
		expect(apText(game)).toBe('AP: 1,234');
	});

	it('keeps digits up to the header threshold and condenses from it', () => {
		const at = (ap: number) => {
			const game = createTestGame();
			game.adventure.load({ ...emptyAdventureState(), ap, apUnlocked: true });
			return apText(game);
		};
		expect(at(999_999)).toBe('AP: 999,999');
		expect(at(1_000_000)).toBe('AP: 1.000 M');
	});

	it('condenses a big balance with the shared formatter', () => {
		const game = createTestGame();
		game.adventure.load({ ...emptyAdventureState(), ap: 123_456_789, apUnlocked: true });
		expect(apText(game)).toBe('AP: 123.457 M');
	});
});

describe('Header fight line', () => {
	it('labels the enemy on phones as enemy', () => {
		const game = createTestGame();
		game.menu = 'library' as typeof game.menu;
		game.runningActionSummary = () => ({
			kind: 'adventure',
			label: 'Somewhere',
			detail: 'fight 1 of 3',
			shortDetail: '1/3',
			progress: 0.5,
			hp: { current: 10, max: 10 },
			enemy: { name: 'Rat', current: 3, max: 4 }
		});
		const { container } = render(Header, { props: { game } });
		expect(container.querySelector('.narrow-only.enemy, .enemy .narrow-only')?.textContent).toBe(
			'enemy'
		);
	});
});
