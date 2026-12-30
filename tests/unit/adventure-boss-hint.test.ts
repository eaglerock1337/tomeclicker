import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

/** The page with every area up to a zone's last one open, and that one won `wins` times */
function pageText(zone: 1 | 2, wins: number, marathonsWon: string[] = []) {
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
	const last = `zone-${zone}/area-5`;
	const areaCompletions: Record<string, number> = {};
	for (let z = 1; z <= zone; z++) {
		for (let a = 1; a <= 5; a++) areaCompletions[`zone-${z}/area-${a}`] = 100;
	}
	areaCompletions[last] = wins;
	game.adventure.load({
		...emptyAdventureState(),
		areaCompletions,
		selectedArea: last,
		marathonsWon,
		// Kills last for good, so a boss beaten before a retreat still has one
		defeats: { [`zone-${zone}/boss`]: 1 }
	});
	return render(AdventureHarness, { props: { game } }).container.textContent!;
}

describe('the last area’s hint', () => {
	const ASK = 'beat the boss here once';

	it('asks for the boss until it is beaten in this run, even if an earlier one did', () => {
		expect(pageText(1, 0)).toContain(ASK);
		cleanup();
		// Zone 1's next zone opens on 10 wins and its marathon (0027)
		const open = pageText(1, 10, ['zone-1']);
		expect(open).not.toContain(ASK);
		expect(open).not.toMatch(/defeated the boss/);
	});

	it('says the next zone isn’t ready after the last zone’s boss', () => {
		expect(pageText(2, 0, ['zone-1'])).toContain(ASK);
		cleanup();
		expect(pageText(2, 1, ['zone-1'])).toMatch(/defeated the boss/);
	});
});
