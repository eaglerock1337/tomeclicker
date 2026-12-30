import { loadZones } from '#lib/config/zones.ts';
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
function page(zone: 1 | 2, wins: number, marathonsWon: string[] = []) {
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
	return render(AdventureHarness, { props: { game } }).container;
}
const pageText = (...args: Parameters<typeof page>) => page(...args).textContent!;

describe('the last area’s hint', () => {
	const ASK = 'beat the boss here once';
	const need = loadZones().rules.areaUnlockCompletions;

	it('counts the wins a zone with a marathon needs, from none, even if an earlier run beat the boss', () => {
		// Zone 1's next zone opens on 10 wins and its marathon (0027)
		for (const won of [[], ['zone-1']]) {
			const text = pageText(1, 0, won);
			expect(text).toContain(`(0 / ${need})`);
			expect(text).not.toContain(ASK);
			cleanup();
		}
		const open = pageText(1, need, ['zone-1']);
		expect(open).not.toContain(`(${need} / ${need})`);
		expect(page(1, need, ['zone-1']).querySelector('.out-of-content')).toBeNull();
	});

	it('ends with the notice and its form after the last zone’s marathon', () => {
		const before = page(2, 1, ['zone-1']);
		expect(before.textContent).toContain(`(1 / ${need})`);
		expect(before.textContent).not.toContain(ASK);
		expect(before.querySelector('.out-of-content')).toBeNull();
		cleanup();
		const waiting = page(2, need, ['zone-1']);
		expect(waiting.querySelector('.area-card.marathon')).not.toBeNull();
		expect(waiting.querySelector('.out-of-content')).toBeNull();
		cleanup();
		// A later journey: the marathon stays won, the boss has to fall again
		expect(page(2, 0, ['zone-1', 'zone-2']).querySelector('.out-of-content')).toBeNull();
		cleanup();
		const after = page(2, 1, ['zone-1', 'zone-2']);
		expect(after.textContent).not.toContain(ASK);
		const link = after.querySelector<HTMLAnchorElement>('.out-of-content a')!;
		expect(new URL(link.href).searchParams.get('entry.1266868861')).toBe('zone 3');
	});
});
