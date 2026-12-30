import { loadZones } from '#lib/config/zones.ts';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import EndNotice from '#lib/components/EndNotice.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('the end notice’s link', () => {
	const props = { version: '0.100.0', progress: 'level 12, NJ transit' };

	it('opens the form with the version and progress filled in', () => {
		const form = {
			url: 'https://forms.example/viewform',
			versionField: 'entry.1',
			progressField: 'entry.2'
		};
		const link = render(EndNotice, { props: { ...props, form } }).container.querySelector('a')!;
		const url = new URL(link.href);
		expect(url.origin + url.pathname).toBe(form.url);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			usp: 'pp_url',
			'entry.1': props.version,
			'entry.2': props.progress
		});
	});

	it('is left out while there is no form', () => {
		const { container } = render(EndNotice, { props: { ...props, form: null } });
		expect(container.querySelector('a')).toBeNull();
		expect(container.querySelectorAll('p')).toHaveLength(1);
	});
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
	});

	it('ends with a notice after the last zone’s boss, and only there', () => {
		const notice = () => document.querySelector('.end-notice');
		expect(pageText(2, 0, ['zone-1'])).toContain(ASK);
		expect(notice()).toBeNull();
		cleanup();
		pageText(1, need, ['zone-1']);
		expect(notice()).toBeNull();
		cleanup();
		expect(pageText(2, 1, ['zone-1'])).not.toContain(ASK);
		expect(notice()!.textContent!.trim()).not.toBe('');
	});
});
