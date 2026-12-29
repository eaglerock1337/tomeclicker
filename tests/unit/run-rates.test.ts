import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import PageHarness from '../components/PageHarness.svelte';
import FightPane from '#lib/components/FightPane.svelte';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import type { Game } from '#lib/game.ts';
import { adventureGame, grantAutoRetry, play } from '../helpers/adventure-fixtures';

// The fight pane's average pace (0006 §19)
const A1 = 'zone-1/area-1';
const HOUR = 3600;

function strong(): Game {
	const game = adventureGame(29, 100);
	game.adventure.load(emptyAdventureState());
	grantAutoRetry(game);
	return game;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe('run rates', () => {
	it('match what an hour of running the area pays', () => {
		const game = strong();
		const rates = game.adventure.getRunRates(A1)!;
		expect(game.startAdventure(A1)).toBe(true);
		for (let t = 0; t < HOUR; t += 30) {
			// Entries are paid from an ample purse, so the runs never stop
			game.exp = 1e12;
			play(game, 30);
		}
		const { kills } = game.adventure.getRetreatProgress();
		expect(rates.killsPerMinute / (kills / 60)).toBeGreaterThan(0.95);
		expect(rates.killsPerMinute / (kills / 60)).toBeLessThan(1.05);
		// AP pays at the end of a run and the bestiary raises it on the way
		expect(game.adventure.getJourneyAp() / rates.apPerHour).toBeGreaterThan(0.95);
		expect(game.adventure.getJourneyAp() / rates.apPerHour).toBeLessThan(1.15);
	});

	it('pays no AP where every run is lost, and reads null for an unknown area', () => {
		const game = adventureGame(1, 1);
		game.adventure.load(emptyAdventureState());
		expect(game.adventure.getWinChance(A1)).toBe(0);
		const rates = game.adventure.getRunRates(A1)!;
		expect(rates.apPerHour).toBe(0);
		for (const value of Object.values(rates)) expect(Number.isFinite(value)).toBe(true);
		expect(game.adventure.getRunRates('zone-9/area-1')).toBeNull();
	});

	it('follow the AP multiplier at once', () => {
		const game = strong();
		const before = game.adventure.getRunRates(A1)!.apPerHour;
		const now = game.adventure.getApMultiplier();
		vi.spyOn(game.adventure, 'getApMultiplier').mockReturnValue(now * 2);
		expect(game.adventure.getRunRates(A1)!.apPerHour).toBeCloseTo(before * 2, 6);
	});

	it('show in the fight pane during a run, with their units', () => {
		const game = strong();
		const idle = render(PageHarness, { props: { page: FightPane, game } });
		expect(idle.queryByLabelText('average pace here')).toBeNull();
		idle.unmount();
		game.startAdventure(A1);
		const { getByLabelText } = render(PageHarness, { props: { page: FightPane, game } });
		const text = getByLabelText('average pace here').textContent!;
		for (const unit of ['/s', '/min', '/hr']) expect(text).toContain(unit);
	});
});
