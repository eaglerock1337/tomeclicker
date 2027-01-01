// Design 0029 §1, §2 and §7: each goal's start and end, and a config saved without the flags
import { describe, it, expect, afterEach, beforeAll, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { tick as settle, flushSync } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import Navbar from '#lib/navbar.svelte';
import About from '#lib/views/about.svelte';
import VersionNotice from '#lib/components/VersionNotice.svelte';
import { Config } from '#lib/config.ts';
import { whereAmI } from '#lib/data/where-am-i.ts';
import type { AdventureGoal } from '#lib/game.ts';
import { tick } from '#lib/game-tick.svelte.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { MemoryStorage } from '../helpers/memory-storage.ts';

beforeAll(() => {
	globalThis.IntersectionObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
		takeRecords() {
			return [];
		}
	} as never;
});
beforeEach(() => {
	Object.defineProperty(globalThis, 'localStorage', {
		value: new MemoryStorage(),
		configurable: true
	});
});
afterEach(() => cleanup());

/** A config as a build before 0029 stored it */
function oldConfig() {
	localStorage.setItem(
		'tomeclicker_config',
		JSON.stringify({ hints: { holdTipShows: 1, holdLearned: false, adventureSeen: true } })
	);
	const config = new Config();
	expect(config.loadFromLocalStorage()).toBe(true);
	return config;
}

const newPlayer = (exp: number) => new GameBuilder().withLevel(1).withExp(exp).build();

describe('upgrades goal', () => {
	it('starts when the first upgrade is affordable and ends when one is bought', () => {
		expect(newPlayer(99).showUpgradesGoal()).toBe(false);
		const game = newPlayer(100);
		expect(game.showUpgradesGoal()).toBe(true);
		expect(game.purchaseUpgrade('click-power')).toBe(true);
		game.exp = 1e9;
		expect(game.showUpgradesGoal()).toBe(false);
	});

	it('glows green until the first visit, then blue', async () => {
		const config = oldConfig();
		const game = newPlayer(100);
		const { container } = render(PageHarness, { props: { page: Navbar, game, config } });
		const goal = () => container.querySelector('button[aria-label="upgrades"].goal');
		expect(goal()!.classList.contains('seen')).toBe(false);
		await fireEvent.click(goal()!);
		await settle();
		expect(goal()).toBeNull();
		await fireEvent.click(container.querySelector('.track button')!);
		await settle();
		expect(goal()!.classList.contains('seen')).toBe(true);
		expect(config.hints.upgradesGoalSeen).toBe(true);
	});
});

describe('library goal', () => {
	const library = (c: Element) =>
		[...c.querySelectorAll('.track button')].find((b) => b.textContent!.includes('library'))!;

	it('glows from level 2 until the library is opened, and stays gone', async () => {
		const config = oldConfig();
		const game = new GameBuilder().withLevel(2).withLifetimeExp(1000).build();
		const { container } = render(PageHarness, { props: { page: Navbar, game, config } });
		expect(library(container).classList.contains('goal')).toBe(true);
		await fireEvent.click(library(container));
		await settle();
		await fireEvent.click(container.querySelector('.track button')!);
		await settle();
		expect(library(container).classList.contains('goal')).toBe(false);
		const reloaded = new Config();
		reloaded.loadFromLocalStorage();
		expect(reloaded.hints.librarySeen).toBe(true);
	});

	it('is not offered before level 2', () => {
		expect(newPlayer(0).showLibraryGoal()).toBe(false);
	});

	it.each([3, 4, 12])('leaves one goal at level %i with an older config', (level) => {
		const game = new GameBuilder().withLevel(level).withLifetimeExp(1e6).build();
		const { container } = render(PageHarness, {
			props: { page: Navbar, game, config: oldConfig() }
		});
		expect(library(container).classList.contains('goal')).toBe(false);
		expect(container.querySelectorAll('.track button.goal').length).toBeLessThanOrEqual(1);
	});
});

describe('early version banner', () => {
	it('shows from level 2 until the about page is opened', async () => {
		const config = oldConfig();
		const game = new GameBuilder().withLevel(1).build();
		const { container } = render(VersionNotice, { props: { game, config, onopen: () => {} } });
		const refresh = async () => {
			tick.bump();
			flushSync();
			await settle();
		};
		const banner = () => container.querySelector('button');
		expect(banner()).toBeNull();
		game.level = 2;
		await refresh();
		expect(banner()).not.toBeNull();
		game.menu = 'about';
		await refresh();
		expect(banner()).toBeNull();
		game.menu = 'practice';
		await refresh();
		expect(banner()).toBeNull();
		const reloaded = new Config();
		reloaded.loadFromLocalStorage();
		expect(reloaded.hints.aboutSeen).toBe(true);
	});

	it.each([true, false])('the about page starts at its note only from the banner: %s', (from) => {
		const scrolled: Element[] = [];
		Element.prototype.scrollIntoView = function () {
			scrolled.push(this);
		};
		const props = { game: new GameBuilder().build(), config: new Config(), showEarlyNote: from };
		const note = render(About, { props }).container.querySelector('.early')!;
		expect(scrolled).toEqual(from ? [note] : []);
		expect(note.classList.contains('pulse')).toBe(from);
	});
});

describe('adventure goal', () => {
	const zone = (n: number, wins = 100) =>
		Object.fromEntries([1, 2, 3, 4, 5].map((a) => [`zone-${n}/area-${a}`, wins]));
	const gameWith = (areaCompletions: Record<string, number>, marathonsWon: string[] = []) => {
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({ ...emptyAdventureState(), areaCompletions, marathonsWon });
		return game;
	};

	it('runs from the first win through each area and boss, then ends', () => {
		const zones = gameWith({}).adventure.getZones();
		const [first, second] = zones;
		expect(gameWith({}).getAdventureGoal()).toEqual({
			kind: 'first-run',
			area: first.areas[0].key
		});
		expect(gameWith({ 'zone-1/area-1': 1 }).getAdventureGoal()).toEqual({
			kind: 'open-area',
			area: first.areas[0].key,
			have: 1,
			need: gameWith({}).adventure.getUnlockCompletions()
		});
		const beforeBoss = { ...zone(1), 'zone-1/area-5': 0 };
		expect(gameWith(beforeBoss).getAdventureGoal()).toEqual({
			kind: 'boss',
			area: first.areas[4].key,
			met: false
		});
		// Lost to it once: met, so it may be named
		const met = gameWith({});
		met.adventure.load({
			...emptyAdventureState(),
			areaCompletions: beforeBoss,
			metEnemies: ['zone-1/boss']
		});
		expect(met.getAdventureGoal()).toEqual({
			kind: 'boss',
			area: first.areas[4].key,
			met: true
		});
		expect(gameWith(zone(1), ['zone-1']).getAdventureGoal()).toEqual({
			kind: 'open-area',
			area: second.areas[0].key,
			have: 0,
			need: gameWith({}).adventure.getUnlockCompletions()
		});
		const all = { ...zone(1), ...zone(2) };
		expect(gameWith(all, ['zone-1']).getAdventureGoal()).toEqual({
			kind: 'marathon',
			area: second.areas[4].key
		});
		// The boss fell once: its area's other wins come first
		expect(gameWith({ ...all, 'zone-2/area-5': 1 }, ['zone-1']).getAdventureGoal()).toEqual({
			kind: 'open-marathon',
			area: second.areas[4].key,
			have: 1,
			need: gameWith({}).adventure.getUnlockCompletions()
		});
		expect(gameWith(all, ['zone-1', 'zone-2']).getAdventureGoal()).toBeNull();
	});

	it('asks for the next zone while a won marathon leaves only the boss area’s wins', () => {
		const later = (wins: number) =>
			gameWith({ ...zone(1), 'zone-1/area-5': wins }, ['zone-1']).getAdventureGoal();
		expect(later(1)).toMatchObject({ kind: 'open-area', area: 'zone-1/area-5', have: 1 });
		expect(later(100)).toMatchObject({ kind: 'open-area', area: 'zone-2/area-1', have: 0 });
	});

	it('has words for every area, boss and way out, and names a boss only once met', () => {
		const say = (goal: AdventureGoal) => {
			const { title, text } = whereAmI(goal);
			const all = `${title} ${text}`;
			expect(all).not.toMatch(/undefined|[<>]/);
			return all;
		};
		for (const { areas } of gameWith({}).adventure.getZones()) {
			for (const { key: area, boss } of areas) {
				// Four lines over the wins: 0 to 1, 2 to 4, 5 to 7 and 8 to 9 (operator, 2027-01-01)
				const said = Array.from({ length: 10 }, (_, have) =>
					say({ kind: 'open-area', area, have, need: 10 })
				);
				const starts = said.flatMap((line, i) => (line === said[i - 1] ? [] : [i]));
				expect(starts).toEqual([0, 2, 5, 8]);
				expect(new Set(said).size).toBe(4);
				// Fewer wins to go on spread the same way
				expect(say({ kind: 'open-area', area, have: 3, need: 6 })).toBe(said[5]);
				if (!boss) continue;
				say({ kind: 'marathon', area });
				say({ kind: 'open-marathon', area, have: 1, need: 10 });
				const name = boss.name.toLowerCase();
				expect(say({ kind: 'boss', area, met: true }).toLowerCase()).toContain(name);
				expect(say({ kind: 'boss', area, met: false }).toLowerCase()).not.toContain(name);
			}
		}
	});

	it('does not ask for a first run again after a retreat', () => {
		const game = gameWith({});
		game.retreatCount = 1;
		expect(game.getAdventureGoal()?.kind).toBe('open-area');
		expect(game.showFirstWinHint('zone-1/area-1')).toBe(false);
	});

	it('shows the goal and, on the first area, that losing helps until the first win', () => {
		const page = (completions: Record<string, number>, won: string[] = []) => {
			const game = gameWith(completions, won);
			game.adventureModeUnlocked = true;
			game.checkStoryUnlocks();
			game.dismissStoryModal('act2-interlude');
			return render(AdventureHarness, { props: { game } }).container;
		};
		const before = page({});
		const areas = gameWith({}).adventure.getZones()[0].areas;
		const said = (el: Element | null) => el!.textContent!.toLowerCase();
		expect(said(before.querySelector('.goal'))).toContain(areas[0].name);
		expect(before.querySelector('.goal .track')).toBeNull();
		expect(before.querySelectorAll('.first-win-hint')).toHaveLength(1);
		cleanup();
		const after = page({ 'zone-1/area-1': 1 });
		expect(after.querySelectorAll('.first-win-hint')).toHaveLength(0);
		const goal = after.querySelector('.goal')!;
		expect(said(goal)).toContain(areas[0].name);
		// Where it leads stays a surprise (operator, 2027-01-01)
		expect(said(goal)).not.toContain(areas[1].name);
		// The wins are a bar here, and a number on the area's card (operator, 2027-01-01)
		expect(goal.querySelector('.track')).not.toBeNull();
		expect(goal.querySelector('.title')!.textContent).not.toMatch(/\d\/\d/);
		cleanup();
		expect(
			page({ ...zone(1), ...zone(2) }, ['zone-1', 'zone-2']).querySelector('.goal')
		).toBeNull();
	});
});
