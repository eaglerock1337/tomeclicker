import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

// With the real openZones lock: the last area's hint can't open zone 2 yet
function pageText(bossKills: number) {
	vi.stubGlobal('matchMedia', () => ({
		matches: false,
		addEventListener() {},
		removeEventListener() {}
	}));
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	game.checkStoryUnlocks();
	game.dismissStoryModal('act2-interlude');
	const areaCompletions = Object.fromEntries([1, 2, 3, 4, 5].map((a) => [`zone-1/area-${a}`, 100]));
	game.adventure.load({
		...emptyAdventureState(),
		areaCompletions,
		selectedArea: 'zone-1/area-5',
		defeats: { 'zone-1/boss': bossKills }
	});
	return render(AdventureHarness, { props: { game } }).container.textContent!;
}

describe('the last area’s hint', () => {
	it('asks for the boss only until it is beaten', () => {
		const ask = 'beat the boss here once';
		expect(pageText(0)).toContain(ask);
		cleanup();
		expect(pageText(1)).not.toContain(ask);
		expect(pageText(1)).toMatch(/defeated the boss/);
	});
});
