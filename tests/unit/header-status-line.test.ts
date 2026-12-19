import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Header from '#lib/header.svelte';
import { createTestGame } from '../helpers/gameFactory.ts';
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
