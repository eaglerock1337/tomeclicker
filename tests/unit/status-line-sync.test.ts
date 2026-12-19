import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import StatusLineSyncHarness from '../components/StatusLineSyncHarness.svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { Config } from '#lib/config.ts';

afterEach(() => cleanup());

function revealedGame() {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	game.checkStoryUnlocks();
	game.dismissStoryModal('act2-interlude');
	return game;
}

const NAMES = [
	'show status line',
	'hide on the page it is running on',
	'show when nothing is running'
];

describe('status line switches in two places (0021 §3)', () => {
	it('shows the switches on the Adventure page', () => {
		const { getAllByRole } = render(AdventureHarness, { props: { game: revealedGame() } });
		for (const name of NAMES) expect(getAllByRole('switch', { name })).toHaveLength(1);
	});

	it('does not show them while Adventure is locked', () => {
		const { queryByRole } = render(AdventureHarness, {
			props: { game: new GameBuilder().build() }
		});
		expect(queryByRole('switch', { name: NAMES[0] })).toBeNull();
	});

	it('changing one place updates the other, both ways', async () => {
		const config = new Config();
		const { getAllByRole } = render(StatusLineSyncHarness, {
			props: { game: revealedGame(), config }
		});
		const pair = (name: string) => getAllByRole('switch', { name });
		// Adventure renders first, Settings second
		for (let i = 0; i < NAMES.length; i++) {
			const [onAdventure, onSettings] = pair(NAMES[i]);
			const before = onAdventure.getAttribute('aria-checked');
			expect(onSettings.getAttribute('aria-checked')).toBe(before);

			await fireEvent.click(onAdventure);
			expect(onAdventure.getAttribute('aria-checked')).not.toBe(before);
			expect(onSettings.getAttribute('aria-checked')).toBe(
				onAdventure.getAttribute('aria-checked')
			);

			await fireEvent.click(onSettings);
			expect(onSettings.getAttribute('aria-checked')).toBe(before);
			expect(onAdventure.getAttribute('aria-checked')).toBe(before);
		}
		expect(config.statusLineSwitches).toEqual({
			show: true,
			hideOnActivePage: true,
			showIdle: false
		});
	});

	it('reaches the config object the root persists', async () => {
		const config = new Config();
		const { getAllByRole } = render(StatusLineSyncHarness, {
			props: { game: revealedGame(), config }
		});
		await fireEvent.click(getAllByRole('switch', { name: NAMES[2] })[0]);
		expect(config.statusLineSwitches.showIdle).toBe(true);
	});
});
