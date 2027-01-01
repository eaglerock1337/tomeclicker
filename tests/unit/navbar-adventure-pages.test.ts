import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { tick } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import ApPageHarness from '../components/ApPageHarness.svelte';
import Retreat from '#lib/views/retreat.svelte';
import { LEVEL_CAP, RETREAT_REVEAL_RUNS, RETREAT_REVEAL_KILLS } from '#lib/constants/game.ts';
import { Config } from '#lib/config.ts';
import Navbar from '#lib/navbar.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

// The nav measures its buttons with an IntersectionObserver, which happy-dom lacks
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

afterEach(() => cleanup());

const oneEach = { strength: 1, agility: 1, willpower: 1, endurance: 1 };

function mount(adventure: Partial<ReturnType<typeof emptyAdventureState>> = {}) {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ...adventure });
	const r = render(PageHarness, { props: { page: Navbar, game } });
	return { game, ...r };
}

const ap = (c: Element) => c.querySelector<HTMLButtonElement>('button[aria-label="AP upgrades"]');
const bestiary = (c: Element) =>
	c.querySelector<HTMLButtonElement>('button[aria-label="bestiary"]');

describe('navbar: button names', () => {
	it('gives every page button a name, since the icons have none', () => {
		const { container } = mount();
		const buttons = [...container.querySelectorAll<HTMLButtonElement>('.track button')];
		expect(buttons.length).toBeGreaterThan(5);
		for (const button of buttons)
			expect(button.getAttribute('aria-label') || button.textContent!.trim()).toMatch(/[a-z?]{3}/i);
	});
});

describe('navbar: AP upgrades and bestiary', () => {
	it('hides both until their systems unlock', () => {
		const { container } = mount();
		expect(ap(container)).toBeNull();
		expect(bestiary(container)).toBeNull();
	});

	it('shows the AP page right after upgrades, and the bestiary right after adventure', () => {
		const { container } = mount({
			apUnlocked: true,
			bestiary: { 'zone-1/enemy-1': { read: true } },
			defeats: { 'zone-1/enemy-1': 1 }
		});
		const labels = [...container.querySelectorAll('.track > button')].map(
			(b) => b.getAttribute('aria-label') ?? ''
		);
		expect(ap(container)).not.toBeNull();
		expect(bestiary(container)).not.toBeNull();
		const buttons = [...container.querySelectorAll('.track > button')];
		const at = (b: Element | null) => buttons.indexOf(b as Element);
		const journal = buttons.findIndex((b) => b.querySelector('svg.lucide-book'));
		// Practice, then the AP page (after Upgrades), ..., the bestiary (after Adventure), then Journal
		expect(at(ap(container))).toBeGreaterThan(0);
		expect(at(ap(container))).toBeLessThan(at(bestiary(container)));
		expect(at(bestiary(container))).toBeLessThan(journal);
		expect(labels).toContain('AP upgrades');
	});

	it('does not ring a page that was already open on load', () => {
		const { container } = mount({ apUnlocked: true });
		expect(ap(container)!.classList.contains('pulse')).toBe(false);
		expect(ap(container)!.classList.contains('new-page')).toBe(false);
	});

	it('rings a page that opens mid-session until it is visited', async () => {
		const { container, game } = mount();
		game.adventure.load({ ...emptyAdventureState(), apUnlocked: true });
		await fireEvent.click(container.querySelector('.track button')!); // practice: re-renders
		await tick();
		const button = ap(container)!;
		expect(button.classList.contains('pulse')).toBe(true);
		expect(button.classList.contains('new-page')).toBe(true);
		await fireEvent.click(button);
		await tick();
		expect(ap(container)!.classList.contains('new-page')).toBe(false);
	});

	it('marks the adventure goal as seen from its first visit on', async () => {
		const config = new Config();
		const game = new GameBuilder().withLevel(4).withStats(oneEach).build();
		const { container } = render(PageHarness, { props: { page: Navbar, game, config } });
		const goal = () => container.querySelector<HTMLButtonElement>('button.goal');
		expect(goal()!.classList.contains('seen')).toBe(false);
		await fireEvent.click(goal()!);
		await tick();
		expect(goal()).toBeNull(); // no glow while on the page
		expect(config.hints.adventureSeen).toBe(true);
		await fireEvent.click(container.querySelector('.track button')!);
		await tick();
		expect(goal()!.classList.contains('seen')).toBe(true);
	});

	it('glows green again when adventure can be unlocked, but not while it waits on a step', async () => {
		const config = new Config();
		config.hints = { ...config.hints, adventureSeen: true };
		const done = { strength: 5, agility: 5, willpower: 5, endurance: 5 };
		const game = new GameBuilder().withLevel(4).withStats(done).build();
		const { container } = render(PageHarness, { props: { page: Navbar, game, config } });
		const goal = () => container.querySelector<HTMLButtonElement>('button.goal');
		const rerender = async () => {
			await fireEvent.click(container.querySelector('.track button')!);
			await tick();
		};
		expect(goal()!.classList.contains('seen')).toBe(false);

		game.adventureUnlockAttempted = true;
		await rerender();
		expect(goal()).toBeNull();
		game.nameChanged = true;
		await rerender();
		expect(goal()).toBeNull(); // the theme is still to choose

		game.themeSeen = true;
		await rerender();
		expect(goal()!.textContent).toContain('adventure');
		expect(goal()!.classList.contains('seen')).toBe(false);
		expect(goal()!.classList.contains('pulse')).toBe(true);

		game.adventureModeUnlocked = true;
		await rerender();
		expect(goal()).toBeNull();
	});

	it('shows an unnamed "?" from level 3, and glows green again at the reveal', async () => {
		const config = new Config();
		const game = new GameBuilder().withLevel(3).withStats(oneEach).build();
		const { container } = render(PageHarness, { props: { page: Navbar, game, config } });
		const goal = () => container.querySelector<HTMLButtonElement>('button.goal')!;
		const practice = container.querySelector('.track button')!;
		expect(goal().textContent).toContain('???');
		expect(goal().classList.contains('seen')).toBe(false);
		await fireEvent.click(goal());
		await tick();
		expect(container.querySelector('.page-name')!.textContent).toContain('???');
		expect(container.innerHTML).not.toContain('adventure');
		await fireEvent.click(practice);
		await tick();
		expect(goal().classList.contains('seen')).toBe(true);
		expect(config.hints.adventureSeen).toBeUndefined();

		game.level = 4;
		await fireEvent.click(practice); // re-renders
		await tick();
		expect(goal().textContent).toContain('adventure');
		expect(goal().classList.contains('seen')).toBe(false);
		expect(goal().classList.contains('pulse')).toBe(true);
	});

	it('turns the AP icon green when something is affordable', () => {
		const rich = mount({ apUnlocked: true, ap: 1000 });
		expect(ap(rich.container)!.querySelector('p.green')).not.toBeNull();
		cleanup();
		const poor = mount({ apUnlocked: true, ap: 0 });
		expect(ap(poor.container)!.querySelector('p.green')).toBeNull();
	});

	it('shows the AP balance beside the page name, on the AP page only', async () => {
		const { container } = mount({ apUnlocked: true, ap: 100 });
		const balance = () => container.querySelector('[data-testid="balance"]');
		expect(balance()).toBeNull();
		await fireEvent.click(ap(container)!);
		expect(balance()!.textContent).toBe('100 AP');
		// The arrow closes the line, after the count, and the whole line opens the page list
		expect(container.querySelector('.name-button')!.lastElementChild!.tagName).toBe('svg');
		expect(container.querySelector('.name-button')!.contains(balance())).toBe(true);
		expect(container.querySelector('.page-name')!.textContent).toContain('AP upgrades');
		await fireEvent.click(container.querySelector('.track button')!); // practice
		expect(balance()).toBeNull();
	});

	it('updates the AP balance in the bar after a buy on the page', async () => {
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({ ...emptyAdventureState(), ap: 100, apUnlocked: true });
		game.menu = 'ap-upgrades';
		const { container } = render(ApPageHarness, { props: { game } });
		const balance = () => container.querySelector('[data-testid="balance"]')!.textContent;
		expect(balance()).toBe('100 AP');
		const cost = game.adventure.getApUpgradeCost('light-pack')!;
		await fireEvent.click(container.querySelector('button.cell[aria-label^="light pack,"]')!);
		expect(cost).toBeGreaterThan(0);
		expect(balance()).toBe(`${100 - cost} AP`);
	});

	it('badges the bestiary with the unread count once no gear is waiting', () => {
		const { container } = mount({
			gearPickupClaims: { 'zone-1/enemy-1': true, 'zone-1/enemy-2': true },
			defeats: { 'zone-1/enemy-1': 2, 'zone-1/enemy-2': 1 },
			bestiary: { 'zone-1/enemy-1': { read: false }, 'zone-1/enemy-2': { read: false } }
		});
		const badge = bestiary(container)!.querySelector('.notification-badge')!;
		expect(badge.textContent).toContain('2 unread');
		expect(badge.classList.contains('green')).toBe(false);
	});

	it('shows waiting gear in green instead of the unread count', () => {
		const { container } = mount({
			gearPickupClaims: { 'zone-1/enemy-1': true },
			defeats: { 'zone-1/enemy-1': 2, 'zone-1/enemy-2': 1 },
			bestiary: { 'zone-1/enemy-1': { read: false }, 'zone-1/enemy-2': { read: false } }
		});
		const badges = bestiary(container)!.querySelectorAll('.notification-badge');
		expect(badges).toHaveLength(1);
		expect(badges[0].textContent).toContain('1 gear');
		expect(badges[0].classList.contains('green')).toBe(true);
	});

	it('badges the arsenal green for new items, else blue for ones to level up', () => {
		const badgeOf = (unseen?: boolean) => {
			const { container } = mount({
				items: {
					'zone-1/enemy-1/hand': { drops: 3, level: 1, itemExp: 0 },
					'zone-1/enemy-2/hand': { drops: 2, level: 1, itemExp: 0, unseen }
				}
			});
			return container.querySelector('button[aria-label="arsenal"] .notification-badge')!;
		};
		expect(badgeOf(true).textContent).toContain('1 new');
		expect(badgeOf(true).classList.contains('green')).toBe(true);
		cleanup();
		expect(badgeOf().textContent).toContain('2 ready');
		expect(badgeOf().classList.contains('green')).toBe(false);
	});

	it('counts the affordable upgrades on both upgrade icons', () => {
		const { container, game } = mount({ apUnlocked: true, ap: 1000 });
		const count = (button: Element) =>
			Number.parseInt(button.querySelector('.notification-badge')?.textContent ?? '0');
		expect(count(ap(container)!)).toBeGreaterThan(1);
		cleanup();

		game.exp = game.lifetimeExp = game.journeyExp = 1e12;
		const again = render(PageHarness, { props: { page: Navbar, game } });
		const upgrades = again.container.querySelector('svg.lucide-trending-up')!.closest('button')!;
		expect(game.getAvailableUpgradeCount()).toBeGreaterThan(1);
		expect(count(upgrades)).toBe(game.getAvailableUpgradeCount());
	});

	it('shows no badge once everything is read and picked up', () => {
		const { container } = mount({
			gearPickupClaims: { 'zone-1/enemy-1': true },
			defeats: { 'zone-1/enemy-1': 2 },
			bestiary: { 'zone-1/enemy-1': { read: true } }
		});
		expect(bestiary(container)!.querySelector('.notification-badge')).toBeNull();
	});
});

describe('retreat teaser', () => {
	it('keeps the name out of the DOM and accessibility tree until the reveal (0021 §1)', () => {
		const game = new GameBuilder().withLevel(LEVEL_CAP).build();
		expect(game.showRetreatStats()).toBe(false);
		const nav = render(PageHarness, { props: { page: Navbar, game } });
		const tab = nav.container.querySelector<HTMLButtonElement>('button.locked')!;
		expect(tab.getAttribute('aria-label')).toBe('???');
		expect(tab.title).toBe('');
		expect(tab.querySelector('svg')).not.toBeNull();
		const view = render(Retreat, { props: { game } });
		const html = view.container.innerHTML.toLowerCase();
		expect(html).not.toContain('retreat');
		const button = view.container.querySelector<HTMLButtonElement>('.action-button')!;
		expect(button.disabled).toBe(true);
		expect(button.textContent?.trim()).toBe('???');
		expect(view.container.querySelector('h1')?.textContent).toBe('???');
		// Completed goals still show
		expect(view.container.querySelectorAll('.requirement-item')).toHaveLength(3);
		expect(nav.container.innerHTML.toLowerCase()).not.toContain('retreat');
	});
	it('names the page and keeps the button disabled after the reveal', () => {
		const game = new GameBuilder().withLevel(LEVEL_CAP).build();
		game.adventure.load({
			...emptyAdventureState(),
			areaCompletions: { 'zone-1/area-1': RETREAT_REVEAL_RUNS },
			defeats: { 'zone-1/enemy-1': RETREAT_REVEAL_KILLS }
		});
		const nav = render(PageHarness, { props: { page: Navbar, game } });
		const tab = nav.container.querySelector<HTMLButtonElement>('button[aria-label="retreat"]')!;
		expect(tab.querySelector('svg')).not.toBeNull();
		const view = render(Retreat, { props: { game } });
		const button = view.container.querySelector<HTMLButtonElement>('.gains button')!;
		expect(button.disabled).toBe(true);
		expect(button.textContent?.trim()).toBe('retreat');
		expect(view.container.querySelector('h1')?.textContent).toBe('retreat');
	});
	it('hides the tab before level cap', () => {
		const game = new GameBuilder().withLevel(LEVEL_CAP - 1).build();
		const { container } = render(PageHarness, { props: { page: Navbar, game } });
		expect(container.querySelector('button.locked, button[aria-label="retreat"]')).toBeNull();
	});
	it('counts won journeys across areas and enemies across records', async () => {
		const { game, container } = mount({
			areaCompletions: { 'zone-1/area-1': 3, 'zone-1/area-2': 2 },
			defeats: { 'zone-1/enemy-1': 30, 'zone-1/enemy-2': 32 }
		});
		expect(game.adventure.getRetreatProgress()).toEqual({ wins: 5, kills: 62 });
		const tab = container.querySelector<HTMLButtonElement>('button.locked')!;
		expect(tab.classList.contains('locked')).toBe(true);
		await fireEvent.click(tab);
		expect(game.menu).toBe('retreat');
		const view = render(Retreat, { props: { game } });
		expect(view.container.querySelector('.intro')?.textContent?.trim()).toBeTruthy();
		expect(
			Array.from(view.container.querySelectorAll('.requirement-label'), (el) => el.textContent)
		).toEqual(['max level:', 'journeys completed:', 'enemies defeated:']);
		expect(view.container.querySelector('.requirement-item.wide.met')).not.toBeNull();
		expect(view.container.querySelectorAll('.requirement-item.met')).toHaveLength(2);
	});
	it('reveals the final stat checklist only after both goals', () => {
		const game = new GameBuilder().withLevel(LEVEL_CAP).build();
		function progress(wins: number, kills: number) {
			game.adventure.load({
				...emptyAdventureState(),
				areaCompletions: { 'zone-1/area-1': wins },
				defeats: { 'zone-1/enemy-1': kills }
			});
		}
		progress(RETREAT_REVEAL_RUNS - 1, RETREAT_REVEAL_KILLS);
		expect(game.showRetreatStats()).toBe(false);
		progress(RETREAT_REVEAL_RUNS, RETREAT_REVEAL_KILLS - 1);
		expect(game.showRetreatStats()).toBe(false);
		progress(RETREAT_REVEAL_RUNS, RETREAT_REVEAL_KILLS);
		const nav = render(PageHarness, { props: { page: Navbar, game } });
		expect(nav.container.querySelector('button[aria-label="retreat"]')).not.toBeNull();
		const { container } = render(Retreat, { props: { game } });
		expect(container.querySelector('.intro')?.textContent?.trim()).toBeTruthy();
		expect(container.querySelectorAll('.requirement-item')).toHaveLength(7);
		// The teaser goals are gone: only max level is met of level, stats, AP and EXP
		expect(container.querySelectorAll('.requirement-item.met')).toHaveLength(1);
		expect(container.querySelector('.rewards, .soon')).toBeNull();
	});
});

describe('navbar: areas you can afford (0003 rule 7)', () => {
	/** Every area open up to `zones`, with EXP for exactly `affordable` areas of the last one */
	function saving(zones: number, affordable: number) {
		const game = new GameBuilder().withLevel(5).build();
		game.adventureModeUnlocked = true;
		game.adventureRevealed = () => true;
		const manager = game.adventure;
		const areas = manager.getZones()[zones - 1].areas;
		manager.isUnlocked = (key) => manager.getArea(key)!.zoneIndex < zones && !/marathon/.test(key);
		const costs = areas.map((a) => manager.getEntryCost(a.key)).sort((a, b) => a - b);
		game.exp = affordable > 0 ? costs[affordable - 1] : 0;
		return { game, areas };
	}
	const show = (game: ReturnType<typeof saving>['game']) => {
		cleanup();
		const { container } = render(PageHarness, { props: { page: Navbar, game } });
		const button = container.querySelector('svg.lucide-compass')!.closest('button')!;
		return { button, badge: button.querySelector('.notification-badge') };
	};

	it('counts only the farthest open zone', () => {
		for (const zones of [1, 2])
			for (const n of [0, 1, 3]) expect(saving(zones, n).game.getAffordableAreaCount()).toBe(n);
	});

	it('shows the count in green, in place of the idle ring, and keeps the icon orange', () => {
		const { game } = saving(1, 2);
		game.idleSlotEmpty = () => true;
		const { button, badge } = show(game);
		expect(badge!.textContent).toContain('2');
		expect(badge!.classList.contains('green')).toBe(true);
		expect(button.querySelector('.idle-ring')).toBeNull();
		expect(button.querySelector('p')!.classList.contains('red')).toBe(true);
		expect(button.textContent).toContain('idle');

		game.exp = 0;
		const broke = show(game).button;
		expect(broke.querySelector('.notification-badge')).toBeNull();
		expect(broke.querySelector('.idle-ring')).not.toBeNull();
	});

	it('hides during a run, and before adventure is revealed', () => {
		const { game, areas } = saving(1, 3);
		expect(show(game).badge).not.toBeNull();
		game.adventureRevealed = () => false;
		expect(show(game).badge).toBeNull();
		game.adventureRevealed = () => true;
		game.exp *= 10;
		expect(game.startAdventure(areas[0].key)).toBe(true);
		const { button, badge } = show(game);
		expect(badge).toBeNull();
		expect(button.querySelector('.run-dot')).not.toBeNull();
	});
});
