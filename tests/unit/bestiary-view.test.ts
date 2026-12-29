import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import Bestiary from '#lib/views/bestiary.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { loadZones } from '#lib/config/zones.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import {
	entryNumber,
	formatBonusMultiplier,
	formatEntryBonus,
	rankLabel,
	tierProgress
} from '#lib/utils/bestiary-display.ts';

// Phone width unless a test says otherwise: the story pane is a wide-screen layout
const stubWidth = (wide: boolean) =>
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: wide && query.includes('min-width'),
		media: query,
		addEventListener() {},
		removeEventListener() {}
	}));

beforeEach(() => stubWidth(false));

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

const world = loadZones();
const RAT = 'zone-1/enemy-1';
const PIGEON = 'zone-1/enemy-2';
const BOSS = 'zone-1/boss';

/** Rat and pigeon have records (unread), the boss is read but blocked, the rest unmet */
function bestiaryGame() {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({
		...emptyAdventureState(),
		metEnemies: [RAT, PIGEON, BOSS],
		defeats: { [RAT]: 12, [PIGEON]: 2, [BOSS]: 1 },
		bestiary: { [RAT]: { read: false }, [PIGEON]: { read: false }, [BOSS]: { read: true } }
	});
	return game;
}

const names = (c: Element) =>
	[...c.querySelectorAll('select option')].map((o) => o.textContent!.trim());

describe('Bestiary view', () => {
	it('lists only met entries in the dropdown, unmet ones hidden entirely', () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		const options = names(container);
		expect(options).toHaveLength(3);
		expect(options[0]).toMatch(/^#001 /);
		expect(options[1]).toMatch(/^#002 /);
		expect(options[2]).toMatch(/^#006 /);
		// #003 to #005 are unmet: no row, and the numbering skips
		expect(container.textContent).not.toContain('#003');
	});

	it('shows the running bonus at the top', () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		const text = container.querySelector('[data-testid="bestiary-bonus"]')!.textContent!;
		expect(text).toContain(formatBonusMultiplier(game.adventure.getBestiaryMultiplier()));
		expect(text).toContain('to stat EXP and AP');
	});

	it('opens on the first unread entry with number, name, zone, rank, defeats, tier and bonus', () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		const rat = game.adventure.getBestiary().find((e) => e.key === RAT)!;
		const card = container.querySelector('.card')!;
		expect(card.querySelector('.number')!.textContent).toBe('#001');
		expect(card.querySelector('h2')!.textContent).toBe(rat.name);
		expect(card.querySelector('.meta')!.textContent).toContain(rat.zoneName);
		expect(card.querySelector('.meta')!.textContent).toContain('regular');
		expect(card.querySelector('.defeats')!.textContent).toContain('12');
		expect(card.querySelector('.tier')!.textContent).toContain(`tier ${rat.tier}/`);
		expect(card.querySelector('.entry-bonus')!.textContent).toContain(formatEntryBonus(rat.bonus));
	});

	it('jumps to an entry from the dropdown and steps with the arrows', async () => {
		const game = bestiaryGame();
		const { container, getByLabelText } = render(PageHarness, { props: { page: Bestiary, game } });
		const select = getByLabelText('jump to an entry') as HTMLSelectElement;
		await fireEvent.change(select, { target: { value: BOSS } });
		expect(container.querySelector('.number')!.textContent).toBe('#006');
		expect((getByLabelText('next entry') as HTMLButtonElement).disabled).toBe(true);
		await fireEvent.click(getByLabelText('previous entry'));
		expect(container.querySelector('.number')!.textContent).toBe('#002');
		await fireEvent.click(getByLabelText('previous entry'));
		expect((getByLabelText('previous entry') as HTMLButtonElement).disabled).toBe(true);
	});

	it('leads to waiting gear with a badge on the arrow toward it, green before unread', async () => {
		const game = bestiaryGame();
		const state = game.adventure.serialize();
		state.gearPickupClaims = { [RAT]: true, [PIGEON]: true };
		game.adventure.load(state);
		const { container, getByLabelText } = render(PageHarness, { props: { page: Bestiary, game } });
		const badge = (label: string) => getByLabelText(label).querySelector('.notification-badge');
		// On #001: the boss's gear is ahead, and hides #002's unread story
		expect(badge('previous entry')).toBeNull();
		expect(badge('next entry')!.textContent).toContain('1 gear');
		expect(badge('next entry')!.classList.contains('green')).toBe(true);
		await fireEvent.click(getByLabelText('next entry'));
		await fireEvent.click(getByLabelText('next entry'));
		expect(container.querySelector('.number')!.textContent).toBe('#006');
		expect(badge('next entry')).toBeNull();
		expect(badge('previous entry')!.textContent).toContain('2 unread');
		expect(badge('previous entry')!.classList.contains('green')).toBe(false);
	});

	it.each([false, true])('says a story is not written yet, wide: %s', (wide) => {
		stubWidth(wide);
		const game = bestiaryGame();
		const entries = game.adventure
			.getBestiary()
			.map((e) => ({ ...e, story: null, storyAvailable: false, storyBlockedBy: null }));
		vi.spyOn(game.adventure, 'getBestiary').mockReturnValue(entries);
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		expect(container.querySelector('.no-story')).not.toBeNull();
		expect(container.querySelector('.story-btn, .story, .unread')).toBeNull();
	});

	it('shows a blocked story only as a disabled button, without naming the missing enemy', async () => {
		const game = bestiaryGame();
		const { container, getByLabelText } = render(PageHarness, { props: { page: Bestiary, game } });
		await fireEvent.click(getByLabelText('next entry'));
		await fireEvent.click(getByLabelText('next entry')); // the boss: #003 to #005 have no kills
		expect(container.querySelector('.number')!.textContent).toBe('#006');
		const locked = container.querySelector<HTMLButtonElement>('.story-btn')!;
		expect(locked.disabled).toBe(true);
		expect(locked.textContent!.trim()).not.toBe('');
		// The first missing number is named, never its name
		expect(locked.title).toContain('#003');
		const missing = game.adventure.getBestiary().find((e) => e.number === 3)!;
		const real = world.zones[0].enemies['enemy-3'].name;
		expect(missing.name).toBe('');
		expect(container.textContent).not.toContain(real);
	});

	it('opens the sheet on a phone without marking anything read; only the button does', async () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		expect(game.adventure.getUnreadBestiaryCount()).toBe(2);
		expect(container.querySelector('.unread')).not.toBeNull();
		await fireEvent.click(container.querySelector('.story-btn')!);
		const panel = container.querySelector('.upgrade-details')!;
		// Whatever the operator wrote for the record, not a copy of his wording
		const record = game.adventure.getBestiary().find((r) => r.number === 1)!;
		expect(panel.querySelector('.story')!.textContent!.trim()).toBe(record.story!.trim());
		expect(game.adventure.getUnreadBestiaryCount()).toBe(2);
		await fireEvent.click(panel.querySelector('.purchase-btn')!);
		expect(game.adventure.getUnreadBestiaryCount()).toBe(1);
		expect(container.querySelector('.unread')).toBeNull();
		expect(container.querySelector('.upgrade-details .purchase-btn')).toBeNull();
		// Again closes it
		await fireEvent.click(container.querySelector('.story-btn')!);
		expect(container.querySelector('.upgrade-details .story')).toBeNull();
	});

	it('stays on the entry it opened on after marking it read, with other entries unread', async () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		expect(container.querySelector('.number')!.textContent).toBe('#001');
		await fireEvent.click(container.querySelector('.story-btn')!);
		await fireEvent.click(container.querySelector('.upgrade-details .purchase-btn')!);
		expect(container.querySelector('.number')!.textContent).toBe('#001');
		expect(container.querySelector('.upgrade-details h2')!.textContent).toBe(
			container.querySelector('.card h2')!.textContent
		);
	});

	it('closes the story when the card changes', async () => {
		const game = bestiaryGame();
		const { container, getByLabelText } = render(PageHarness, { props: { page: Bestiary, game } });
		await fireEvent.click(container.querySelector('.story-btn')!);
		await fireEvent.click(getByLabelText('next entry'));
		expect(container.querySelector('.upgrade-details .story')).toBeNull();
	});
});

describe('Bestiary story pane (wide screens)', () => {
	const mount = (game = bestiaryGame()) => {
		stubWidth(true);
		return { game, ...render(PageHarness, { props: { page: Bestiary, game } }) };
	};
	const pane = (c: Element) => c.querySelector('.upgrade-details')!;

	it('keeps a pane beside the card on desktop and none on a phone', () => {
		const wide = mount();
		expect(pane(wide.container).querySelector('.story')).not.toBeNull();
		expect(wide.container.querySelector('.story-btn')).toBeNull();
		cleanup();
		stubWidth(false);
		const phone = render(PageHarness, { props: { page: Bestiary, game: bestiaryGame() } });
		expect(phone.container.querySelector('.upgrade-details .story')).toBeNull();
		expect(phone.container.querySelector('.story-btn')).not.toBeNull();
	});

	it('defaults to the first unread story, else the first open one', () => {
		const first = mount();
		expect(pane(first.container).querySelector('h2')!.textContent).toBe(
			first.game.adventure.getBestiary()[0].name
		);
		cleanup();
		// #001 read, #002 unread: the default skips to #002
		const game = bestiaryGame();
		const state = game.adventure.serialize();
		state.bestiary[RAT] = { read: true };
		game.adventure.load(state);
		const second = mount(game);
		expect(second.container.querySelector('.number')!.textContent).toBe('#002');
		cleanup();
		// Everything read: the first open story
		state.bestiary[PIGEON] = { read: true };
		game.adventure.load(state);
		const third = mount(game);
		expect(third.container.querySelector('.number')!.textContent).toBe('#001');
	});

	it('follows the selection without clearing unread', async () => {
		const { game, container, getByLabelText } = mount();
		expect(game.adventure.getUnreadBestiaryCount()).toBe(2);
		await fireEvent.click(getByLabelText('next entry'));
		const pigeon = game.adventure.getBestiary().find((e) => e.key === PIGEON)!;
		expect(pane(container).querySelector('h2')!.textContent).toBe(pigeon.name);
		expect(pane(container).querySelector('.story')!.textContent!.trim()).toBe(pigeon.story!.trim());
		expect(game.adventure.getUnreadBestiaryCount()).toBe(2);
	});

	it('offers mark as read only for an unread, available story', async () => {
		const { game, container, getByLabelText } = mount();
		const button = () => pane(container).querySelector('.purchase-btn');
		expect(button()).not.toBeNull();
		await fireEvent.click(button()!);
		expect(game.adventure.getUnreadBestiaryCount()).toBe(1);
		expect(button()).toBeNull(); // read now
		// Blocked boss (#003 to #005 unkilled)
		await fireEvent.click(getByLabelText('next entry'));
		await fireEvent.click(getByLabelText('next entry'));
		expect(button()).toBeNull();
	});

	it('lets a story be marked read before the safe return unlocks its record', async () => {
		const game = bestiaryGame();
		const state = game.adventure.serialize();
		delete state.bestiary[RAT];
		delete state.bestiary[PIGEON];
		game.adventure.load(state);
		const { container } = mount(game);
		const p = pane(container);
		expect(p.querySelector('.story')).not.toBeNull();
		expect(game.adventure.getUnreadBestiaryCount()).toBe(2);
		await fireEvent.click(p.querySelector('.purchase-btn')!);
		expect(pane(container).querySelector('.purchase-btn')).toBeNull();
		expect(game.adventure.getUnreadBestiaryCount()).toBe(1);
	});

	it('never renders blocked prose: only a disabled button naming the first missing number', async () => {
		const open = new GameBuilder().withLevel(5).build();
		open.adventure.load({
			...emptyAdventureState(),
			defeats: {
				[RAT]: 1,
				[PIGEON]: 1,
				'zone-1/enemy-3': 1,
				'zone-1/enemy-4': 1,
				'zone-1/enemy-5': 1,
				[BOSS]: 1
			}
		});
		const bossProse = open.adventure.getBestiary().find((e) => e.key === BOSS)!.story!;
		expect(bossProse.length).toBeGreaterThan(0);
		const { container, getByLabelText } = mount();
		await fireEvent.click(getByLabelText('next entry'));
		await fireEvent.click(getByLabelText('next entry'));
		expect(container.querySelector('.number')!.textContent).toBe('#006');
		expect(container.textContent).not.toContain(bossProse.trim().slice(0, 40));
		expect(pane(container).querySelector('.story')).toBeNull();
		const locked = pane(container).querySelector<HTMLButtonElement>('.story-btn')!;
		expect(locked.disabled).toBe(true);
		expect(locked.title).toContain('#003');
	});
});

describe('Bestiary intel display', () => {
	const intelAt = loadAdventure().bestiaryIntel;
	const withKills = (n: number) => {
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({
			...emptyAdventureState(),
			defeats: { [RAT]: n },
			bestiary: { [RAT]: { read: true } }
		});
		return render(PageHarness, { props: { page: Bestiary, game } }).container;
	};
	const stat = (c: Element, name: string) => c.querySelector(`[data-stat="${name}"]`);

	it('shows only the name and number at intel 1, with a hint at the next threshold', () => {
		const c = withKills(intelAt.discover);
		expect(c.querySelector('.number')!.textContent).toBe('#001');
		expect(c.querySelector('[data-stat]')).toBeNull();
		expect(c.querySelector('.intel-hint')!.textContent).toContain(String(intelAt.stats));
	});

	it('adds the combat values and damage both ways at intel 2', () => {
		const c = withKills(intelAt.stats);
		for (const name of ['maxHp', 'attack', 'defense', 'speed', 'damageDealt', 'damageTaken'])
			expect(stat(c, name)).not.toBeNull();
		expect(stat(c, 'statExp')).toBeNull();
		expect(c.querySelector('.intel-hint')!.textContent).toContain(String(intelAt.sheet));
	});

	it('adds the reward sheet at intel 3 and drops the hint', () => {
		const c = withKills(intelAt.sheet);
		for (const name of ['maxHp', 'damageTaken', 'statExp', 'charExp', 'ap'])
			expect(stat(c, name)).not.toBeNull();
		expect(c.querySelector('.intel-hint')).toBeNull();
	});
});

describe('bestiary display helpers', () => {
	const entry = (over: object) =>
		({
			unlocked: true,
			tier: 1,
			thresholds: [1, 10, 100],
			nextThreshold: 10,
			defeats: 5.5,
			...over
		}) as never;

	it('pads numbers and trims the multiplier', () => {
		expect(entryNumber(3)).toBe('#003');
		expect(formatBonusMultiplier(1.025)).toBe('×1.025');
		expect(formatBonusMultiplier(1.1)).toBe('×1.1');
		expect(formatBonusMultiplier(1)).toBe('×1');
		expect(formatEntryBonus(0.005)).toBe('+0.5%');
		expect(rankLabel('roamingBoss')).toBe('roaming boss');
		expect(rankLabel('elite')).toBe('elite');
	});

	it('fills the bar between the last threshold and the next', () => {
		expect(tierProgress(entry({ defeats: 5.5 })).fill).toBeCloseTo(0.5);
		expect(tierProgress(entry({ tier: 0, defeats: 0, nextThreshold: 1 })).fill).toBe(0);
		expect(tierProgress(entry({ tier: 3, nextThreshold: null, defeats: 200 }))).toEqual({
			label: 'tier 3/3. every tier reached.',
			fill: 1
		});
		expect(tierProgress(entry({ unlocked: false })).fill).toBe(0);
	});
});
