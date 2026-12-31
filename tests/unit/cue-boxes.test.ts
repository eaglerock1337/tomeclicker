import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import PageHarness from '../components/PageHarness.svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import { Config } from '#lib/config.ts';
import { emptyAdventureState, type AdventureState } from '#lib/managers/adventure-manager.ts';
import Arsenal from '#lib/views/arsenal.svelte';
import Bestiary from '#lib/views/bestiary.svelte';
import Journal from '#lib/views/journal.svelte';
import Notes from '#lib/views/notes.svelte';
import Upgrades from '#lib/views/upgrades.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

// A box is marked exactly while it holds something with a nav cue (0003)

beforeAll(() => {
	// Upgrades remembers collapsed categories; each test starts clean
	localStorage.clear();
});

afterEach(() => {
	cleanup();
	localStorage.clear();
	vi.unstubAllGlobals();
});

const cueOf = (el: Element | null) => {
	expect(el).not.toBeNull();
	return el!.getAttribute('data-cue-box');
};

const wide = () =>
	vi.stubGlobal('matchMedia', () => ({
		matches: true,
		addEventListener() {},
		removeEventListener() {}
	}));

function adventureGame(state: Partial<AdventureState>) {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ...state });
	return game;
}

describe('upgrades', () => {
	const categories = (exp: number) => {
		const game = new GameBuilder().withLevel(3).withExp(exp).build();
		const { container } = render(Upgrades, { props: { game, config: new Config() } });
		return { game, container, boxes: [...container.querySelectorAll('.category-section')] };
	};

	it('marks no category with nothing affordable', () => {
		const { container } = categories(0);
		expect(container.querySelector('[data-cue-box]')).toBeNull();
	});

	it('marks a category holding something affordable, open or closed', async () => {
		const { game, boxes } = categories(1e12);
		const counts = game.getAffordableCountByCategory();
		expect(counts.click).toBeGreaterThan(0);
		const marked = boxes.filter((b) => b.getAttribute('data-cue-box') === 'green');
		expect(marked.length).toBeGreaterThan(0);
		await fireEvent.click(marked[0].querySelector('.category-header')!);
		expect(cueOf(marked[0])).toBe('green');
	});
});

describe('bestiary', () => {
	const RAT = 'zone-1/enemy-1';
	const mount = (read: boolean, claimed: boolean) => {
		wide();
		const game = adventureGame({
			metEnemies: [RAT],
			defeats: { [RAT]: 12 },
			bestiary: { [RAT]: { read } },
			gearPickupClaims: { [RAT]: claimed }
		});
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		return {
			game,
			card: () => container.querySelector('.card'),
			panel: () => container.querySelector('.upgrade-details'),
			container
		};
	};

	it('marks nothing once the story is read and the gear taken', () => {
		const page = mount(true, true);
		expect(cueOf(page.card())).toBeNull();
		expect(cueOf(page.panel())).toBeNull();
	});

	it('marks an unread story blue until it is read', async () => {
		const page = mount(false, true);
		expect(cueOf(page.card())).toBe('blue');
		expect(cueOf(page.panel())).toBe('blue');
		const button = page.container.querySelector('.read-btn')!;
		await fireEvent.click(button);
		expect(cueOf(page.card())).toBeNull();
		expect(cueOf(page.panel())).toBeNull();
	});

	it('lets green win on the card when there is gear too', () => {
		const page = mount(false, false);
		expect(page.game.adventure.getAvailableGearPickupCount()).toBe(1);
		expect(cueOf(page.card())).toBe('green');
		expect(cueOf(page.panel())).toBe('blue');
	});
});

describe('arsenal', () => {
	const HAND = 'zone-1/enemy-1/hand';
	const mount = (drops: number, unseen = false) => {
		wide();
		const game = adventureGame({
			items: { [HAND]: { level: 1, drops, itemExp: 0, ...(unseen && { unseen }) } }
		});
		const { container } = render(PageHarness, { props: { page: Arsenal, game } });
		return {
			zone: () => container.querySelector('.zone'),
			panel: () => container.querySelector('.details'),
			tile: () => container.querySelector('.zone button.tile')!
		};
	};

	it('marks nothing with no copies and nothing new', () => {
		const page = mount(1);
		expect(cueOf(page.zone())).toBeNull();
		expect(cueOf(page.panel())).toBeNull();
		expect(page.tile().classList.contains('ready')).toBe(false);
	});

	it('marks a levellable item until its copies are used', async () => {
		const page = mount(3);
		expect(cueOf(page.zone())).toBe('green');
		expect(cueOf(page.panel())).toBe('green');
		expect(page.tile().classList.contains('ready')).toBe(true);
		await fireEvent.click(page.panel()!.querySelector('.refine')!);
		expect(cueOf(page.zone())).toBeNull();
		expect(cueOf(page.panel())).toBeNull();
	});

	it('marks the zone for a new item', () => {
		expect(cueOf(mount(1, true).zone())).toBe('green');
	});
});

describe('adventure unlock', () => {
	const mount = (stat: number, waiting = false) => {
		const game = new GameBuilder().withLevel(4).build();
		game.setStats({
			...game.stats,
			strength: stat,
			agility: stat,
			willpower: stat,
			endurance: stat
		});
		game.adventureUnlockAttempted = waiting;
		return render(AdventureHarness, { props: { game } }).container;
	};

	it('boxes the button only when it can be used', () => {
		const ready = mount(ADVENTURE_STAT_REQUIREMENT);
		expect(ready.querySelector('[data-cue-box="green"] .unlock-button')).not.toBeNull();
	});

	it('marks nothing while training or waiting on a name', () => {
		expect(mount(0).querySelector('[data-cue-box]')).toBeNull();
		cleanup();
		expect(mount(ADVENTURE_STAT_REQUIREMENT, true).querySelector('[data-cue-box]')).toBeNull();
	});
});

describe('settings', () => {
	const marked = (offered: boolean, named: boolean) => {
		const game = new GameBuilder().withLevel(4).build();
		game.nameChangeUnlocked = offered;
		game.nameChanged = named;
		const { container } = render(SettingsHarness, {
			props: { game, config: new Config(), onTheme: vi.fn() }
		});
		return container.querySelectorAll('[data-cue-box="green"]').length;
	};

	it('marks the gameplay card only while a name is on offer', () => {
		expect(marked(false, false)).toBe(0);
		cleanup();
		expect(marked(true, true)).toBe(0);
		cleanup();
		expect(marked(true, false)).toBe(1);
	});

	it('asks for the name and the theme together, and goes on from one to the other', async () => {
		const game = new GameBuilder().withLevel(4).build();
		game.nameChangeUnlocked = game.adventureUnlockAttempted = true;
		const scrolled: string[] = [];
		Element.prototype.scrollIntoView = function () {
			scrolled.push(this.className);
		};
		const { container } = render(SettingsHarness, {
			props: { game, config: new Config(), onTheme: vi.fn() }
		});
		expect(container.querySelectorAll('[data-cue-box="green"]')).toHaveLength(2);
		await fireEvent.input(container.querySelector('.name-input')!, { target: { value: 'Bob' } });
		const save = [...container.querySelectorAll('button')].find((b) =>
			/save name/.test(b.textContent!)
		);
		await fireEvent.click(save!);
		expect(scrolled.map((c) => c.split('-')[0])).toEqual(['name', 'theme']);
	});

	it('marks the theme list while adventure waits on it, until it is opened (0035)', async () => {
		const game = new GameBuilder().withLevel(4).build();
		game.nameChanged = true;
		const config = new Config();
		const box = () => {
			cleanup();
			return render(SettingsHarness, { props: { game, config, onTheme: vi.fn() } }).container;
		};
		expect(box().querySelector('[data-cue-box]')).toBeNull();
		game.adventureUnlockAttempted = true;
		const card = box().querySelector('[data-cue-box="green"]')!;
		await fireEvent.focus(card.querySelector('#theme-select')!);
		expect(card.getAttribute('data-cue-box')).toBeNull();
		expect([game.themeSeen, config.hints.themeSeen]).toEqual([true, true]);
		expect(config.theme).toBe(new Config().theme);
	});
});

describe('notes and journal', () => {
	it('marks unread Notes topics, and their act while it is closed', async () => {
		const game = new GameBuilder().withLevel(5).build();
		const { container } = render(PageHarness, { props: { page: Notes, game } });
		const act = [...container.querySelectorAll('.act')].at(-1)!;
		const topic = act.querySelector('.topic')!;
		expect(cueOf(topic)).toBe('blue');
		expect(cueOf(act)).toBeNull();
		await fireEvent.click(act.querySelector('.act-header')!);
		expect(cueOf(act)).toBe('blue');
		await fireEvent.click(act.querySelector('.act-header')!);
		await fireEvent.click(act.querySelector('.topic-header')!);
		expect(cueOf(act.querySelector('.topic'))).toBeNull();
	});

	it('marks a journal entry only while it is unread', async () => {
		const game = new GameBuilder().withLevel(5).build();
		game.checkStoryUnlocks();
		const { container } = render(PageHarness, { props: { page: Journal, game } });
		const entry = container.querySelector('.entry-card.new')!;
		expect(entry).not.toBeNull();
		await fireEvent.click(entry);
		expect(entry.classList.contains('new')).toBe(false);
	});
});
