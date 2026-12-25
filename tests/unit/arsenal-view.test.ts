import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { masteryCost } from '#lib/adventure/gear.ts';
import { slotBonus } from '#lib/adventure/slot-bonus.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { loadGear } from '#lib/config/gear.ts';
import { loadZones } from '#lib/config/zones.ts';
import { emptyAdventureState, type AdventureState } from '#lib/managers/adventure-manager.ts';
import Navbar from '#lib/navbar.svelte';
import Arsenal from '#lib/views/arsenal.svelte';
import { formatPercent, formatValue } from '#lib/utils/format.ts';
import {
	bonusText,
	formatCombatStat,
	jewelryLines,
	refineScale,
	SLOT_BONUS_NAME
} from '#lib/utils/gear-display.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import PageHarness from '../components/PageHarness.svelte';

// The arsenal page (0024 §3)
const gear = loadGear();
const HAND = 'zone-1/enemy-1/hand';
const HELM = 'zone-1/enemy-1/armor';
const EITHER = 'zone-1/enemy-3/hand';
const nameOf = (key: string) => gear.items.find((i) => `${i.zone}/${i.id}` === key)!.name;
const copy = (level = 1, drops = level, itemExp = 0) => ({ level, drops, itemExp });

function mount(state: Partial<AdventureState>, wide = true) {
	vi.stubGlobal('matchMedia', () => ({ matches: wide }));
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ...state });
	return { game, ...render(PageHarness, { props: { game, page: Arsenal } }) };
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('arsenal grid', () => {
	it('has a row per zone, with a "?" for everything unfound and no name leaked', () => {
		const page = mount({ items: { [HAND]: copy(), [HELM]: copy() } });
		const zones = loadZones().zones;
		const [first, second] = zones.map((_, i) =>
			within(page.getByRole('region', { name: `zone ${i + 1}` }))
		);
		expect(first.getByText('2 / 15 found')).toBeTruthy();
		expect(first.getAllByRole('img', { name: 'not found yet' })).toHaveLength(13);
		expect(second.getByText('zone 2 · ???')).toBeTruthy();
		expect(second.getAllByRole('img', { name: 'not found yet' })).toHaveLength(15);
		expect(second.queryAllByRole('button')).toHaveLength(0);
		const text = page.container.innerHTML;
		expect(text).not.toContain(zones[1].name);
		expect(text).not.toContain(nameOf(EITHER));
	});

	it('marks equipped, refinable and maxed items', () => {
		const page = mount({
			items: { [HAND]: copy(3, 5), [HELM]: copy(gear.maxLevel) },
			loadout: { 'main-hand': HAND }
		});
		const zone = within(page.getByRole('region', { name: 'zone 1' }));
		const hand = zone.getByRole('button', { name: new RegExp(`^${nameOf(HAND)}`) });
		expect(hand.getAttribute('aria-label')).toContain('equipped, 2 ready to level up');
		expect(within(hand).getByText('+2')).toBeTruthy();
		const helm = zone.getByRole('button', { name: new RegExp(`^${nameOf(HELM)}`) });
		expect(helm.classList.contains('maxed')).toBe(true);
	});
});

describe('new items', () => {
	it('stay marked until tapped, and level ups wait behind them on the page', async () => {
		const page = mount({
			items: { [HAND]: copy(), [HELM]: { ...copy(1, 3), unseen: true } },
			loadout: { 'main-hand': HAND }
		});
		const zone = within(page.getByRole('region', { name: 'zone 1' }));
		const helm = () => zone.getByRole('button', { name: new RegExp(`^${nameOf(HELM)}`) });
		expect(helm().classList.contains('unseen')).toBe(true);
		expect(within(helm()).getByText('new')).toBeTruthy();
		expect(page.game.adventure.getArsenalCues()).toEqual({ unseen: 1, levelUps: 1 });

		await fireEvent.click(helm());
		expect(helm().classList.contains('unseen')).toBe(false);
		expect(page.game.adventure.getArsenalCues()).toEqual({ unseen: 0, levelUps: 1 });
		// Seen items save exactly as they did before the mark existed
		expect(page.game.adventure.serialize().items[HELM]).toEqual(copy(1, 3));
	});

	it('are acknowledged by equipping them too', () => {
		const { game } = mount({ items: { [HELM]: { ...copy(), unseen: true } } });
		expect(game.equipGear(HELM)).toBe(true);
		expect(game.adventure.getArsenalCues().unseen).toBe(0);
	});
});

describe('paper doll', () => {
	it('shows the nine open slots, and nothing about slots still to come', () => {
		const page = mount({ items: { [HAND]: copy() }, loadout: { 'main-hand': HAND } });
		const loadout = within(page.getByRole('region', { name: 'loadout' }));
		expect(loadout.getByRole('button', { name: /^main hand: / })).toBeTruthy();
		expect(loadout.getAllByRole('img', { name: /: empty$/ })).toHaveLength(8);
		expect(loadout.getByRole('img', { name: 'amulet: empty' })).toBeTruthy();
		expect(loadout.getByRole('img', { name: 'ring: empty' })).toBeTruthy();
		expect(page.container.innerHTML).not.toMatch(/charm|training/);
	});
});

describe('jewelry (0024 §5)', () => {
	const AMULET = 'zone-1/amulet';
	const CHARM = 'zone-1/charm-1';
	const loadout = (page: ReturnType<typeof mount>) =>
		within(page.getByRole('region', { name: 'loadout' }));
	const details = (page: ReturnType<typeof mount>) =>
		within(page.getByRole('region', { name: 'item details' }));

	it('is equipped from its details, with a level and no training or cap', async () => {
		const page = mount({ items: { [AMULET]: copy(250) } });
		const tile = within(page.getByRole('region', { name: 'zone 1' })).getByRole('button');
		expect(tile.getAttribute('aria-label')).toMatch(/, level 250$/);
		const text = page.getByRole('region', { name: 'item details' }).textContent!;
		expect(text).toContain('level 250');
		expect(text).toContain('levels up each time it drops.');
		expect(text).not.toMatch(/max|1,?000|EXP/);
		// No refining
		expect(details(page).getAllByRole('button')).toHaveLength(1);

		page.game.setStats({ ...page.game.stats, strength: 5 });
		const before = page.game.adventure.getPlayerCombatant().attack;
		await fireEvent.click(details(page).getByRole('button', { name: 'equip' }));
		expect(page.game.adventure.getPlayerCombatant().attack).toBeGreaterThan(before);
		expect(loadout(page).getByRole('button', { name: /^amulet: / })).toBeTruthy();
		await fireEvent.click(details(page).getByRole('button', { name: 'unequip amulet' }));
		expect(loadout(page).getByRole('img', { name: 'amulet: empty' })).toBeTruthy();
	});

	it('marks the charm slot new until it is tapped', async () => {
		const page = mount({ items: { [CHARM]: copy() } });
		const fresh = loadout(page).getByRole('button', { name: 'charm: empty, new' });
		expect(fresh.classList.contains('cue-ring')).toBe(true);
		await fireEvent.click(fresh);
		expect(loadout(page).getByRole('img', { name: 'charm: empty' })).toBeTruthy();
		expect(page.game.adventure.serialize().seenSlots).toEqual(['charm']);
	});

	it('takes the new mark off once a charm is worn', async () => {
		const page = mount({ items: { [CHARM]: copy() } });
		await fireEvent.click(details(page).getByRole('button', { name: 'equip' }));
		expect(loadout(page).getByRole('button', { name: /^charm: / })).toBeTruthy();
		await fireEvent.click(details(page).getByRole('button', { name: 'unequip charm' }));
		expect(loadout(page).queryByRole('button')).toBeNull();
	});

	it('opens the page on its own', () => {
		expect(mount({ items: { [AMULET]: copy() } }).game.showGear()).toBe(true);
	});
});

describe('item details', () => {
	const details = (page: ReturnType<typeof mount>) =>
		within(page.getByRole('region', { name: 'item details' }));

	it('opens on something worn, follows the tapped item and refines it', async () => {
		const page = mount({
			items: { [HAND]: copy(1, 4), [HELM]: copy() },
			loadout: { helm: HELM }
		});
		expect(details(page).getByRole('heading', { name: nameOf(HELM) })).toBeTruthy();
		await fireEvent.click(page.getByRole('button', { name: new RegExp(`^${nameOf(HAND)}`) }));
		expect(details(page).getByRole('heading', { name: nameOf(HAND) })).toBeTruthy();

		await fireEvent.click(details(page).getByRole('button', { name: 'level up +3' }));
		expect(page.game.adventure.getOwnedGear().find((i) => i.key === HAND)!.level).toBe(4);
		const refine = details(page).getByRole('button', {
			name: 'no copies to use'
		}) as HTMLButtonElement;
		expect(refine.disabled).toBe(true);
	});

	it('stays on the item it opened with when that item comes off', async () => {
		const page = mount({
			items: { [HAND]: copy(), [HELM]: copy() },
			loadout: { 'main-hand': HAND, helm: HELM }
		});
		await fireEvent.click(details(page).getByRole('button', { name: 'unequip main hand' }));
		expect(details(page).getByRole('heading', { name: nameOf(HAND) })).toBeTruthy();
		expect(details(page).getByRole('button', { name: 'equip' })).toBeTruthy();
	});

	it('lets a worn either-hand item change hands or come off', async () => {
		const page = mount({ items: { [EITHER]: copy() }, loadout: { 'main-hand': EITHER } });
		await fireEvent.click(details(page).getByRole('button', { name: 'equip in off hand' }));
		expect(page.game.adventure.getOwnedGear()[0].equippedSlot).toBe('off-hand');
		await fireEvent.click(details(page).getByRole('button', { name: 'unequip off hand' }));
		expect(page.game.adventure.getOwnedGear()[0].equippedSlot).toBeNull();
	});

	it('shows EXP toward what the item can reach now, and never past it', () => {
		// To 1, to 2 and to 3
		const [half, second, third] = [0, 1, 2].map((m) => masteryCost(m, gear));
		const first = half + second;
		const goal = first + third;
		const text = (item: ReturnType<typeof copy>) => {
			const page = mount({ items: { [HAND]: item } });
			const panel = page.getByRole('region', { name: 'item details' });
			// The slot bonus block is not about training, and its percentages can equal a
			// special's by chance
			panel.querySelector('.expertise')!.remove();
			const all = panel.textContent!;
			cleanup();
			return all.replace(/\s+/g, ' ');
		};
		const value = (n: number) => formatValue(n, { narrow: true });
		const full = gear.items.find((i) => `${i.zone}/${i.id}` === HAND)!.special.percent!.speed!;

		const partway = text(copy(3, 3, first + 1000));
		expect(partway).toContain(`${value(first + 1000)} / ${value(goal)} EXP`);
		expect(partway).toContain(`speed ${bonusText((full * 2) / gear.maxLevel, true)}`);
		expect(partway).toContain(`max ${formatPercent((full * 3) / gear.maxLevel, 3)}`);
		// The level cap and the eventual maximum stay a surprise
		expect(partway).not.toMatch(new RegExp(`(?<![\\d.])${gear.maxLevel}(?![\\d.])`));
		expect(partway).not.toContain(bonusText(full, true));

		// A new item opens at 0 EXP and pays nothing yet
		expect(text(copy(1))).toContain(`0 / ${value(half)} EXP`);
		expect(text(copy(1, 1, half))).toContain('full. level up to raise it.');
		const maxed = text(copy(gear.maxLevel, gear.maxLevel, 1e12));
		expect(maxed).toContain('fully trained.');
		expect(maxed).toContain('max level');

		// The bank holds whole levels past the cap as well as the part level
		const page = mount({ items: { [HAND]: copy(1, 1, first + third + 7) } });
		expect(page.game.adventure.getOwnedGear()[0].masteryInto).toBeCloseTo(second + third + 7);
	});

	it('shows three decimals, so a single level or a new special is visible', () => {
		const attack = (level: number) => bonusText(refineScale(level));
		expect([attack(1), attack(2), attack(3)]).toEqual(['+1', '+1.010', '+1.020']);
		expect(bonusText(0.00025, true)).toBe('+0.025%');
	});

	it('previews what the held copies would give', () => {
		const page = mount({ items: { [HAND]: copy(1, 4) } });
		const next = gear.items.find((i) => `${i.zone}/${i.id}` === HAND)!;
		expect(
			details(page).getByText(
				`→ ${bonusText(next.base.attack! * refineScale(4) * (1 + slotBonus(4, gear)))}`
			)
		).toBeTruthy();
		expect(
			details(page).getByText(
				`→ ${formatPercent((next.special.percent!.speed! * 4) / gear.maxLevel, 3)}`
			)
		).toBeTruthy();
	});

	it('only explains the max level mark once an item has reached it', () => {
		expect(mount({ items: { [HAND]: copy() } }).queryByText('max level')).toBeNull();
		cleanup();
		const page = mount({ items: { [HAND]: copy(gear.maxLevel) } });
		expect(page.getAllByText('max level').length).toBeGreaterThan(0);
	});

	it('stays closed on a phone until an item is tapped, and closes again', async () => {
		const page = mount({ items: { [HAND]: copy() } }, false);
		expect(page.queryByRole('region', { name: 'item details' })).toBeNull();
		const tile = page.getByRole('button', { name: new RegExp(`^${nameOf(HAND)}`) });
		await fireEvent.click(tile);
		await fireEvent.click(details(page).getByRole('button', { name: 'close' }));
		expect(page.queryByRole('region', { name: 'item details' })).toBeNull();
		await fireEvent.click(tile);
		expect(details(page).getByRole('heading', { name: nameOf(HAND) })).toBeTruthy();
		await fireEvent.click(tile);
		expect(page.queryByRole('region', { name: 'item details' })).toBeNull();

		// From the keyboard: focus moves into the panel, and Escape gives it back
		tile.focus();
		await fireEvent.click(tile);
		expect(document.activeElement).toBe(page.getByRole('region', { name: 'item details' }));
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(page.queryByRole('region', { name: 'item details' })).toBeNull();
		expect(document.activeElement).toBe(tile);
	});
});

describe('slot bonus (0024 §4)', () => {
	const MAIN = 'zone-1/enemy-5/hand';
	const base = (key: string) => gear.items.find((i) => `${i.zone}/${i.id}` === key)!.base.attack!;
	const percent = (total: number, rules: Parameters<typeof slotBonus>[1] = gear) =>
		`+${formatPercent(slotBonus(total, rules), 3)}`;
	const details = (page: ReturnType<typeof mount>) =>
		page.getByRole('region', { name: 'item details' });
	const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ');
	const loadout = (page: ReturnType<typeof mount>) => page.getByRole('region', { name: 'loadout' });

	it('shows one line under each filled slot, and says what it is in the label', () => {
		const page = mount({
			// 30 worn, and 7 more that fit the main hand
			items: { [HAND]: copy(30), [MAIN]: copy(7) },
			loadout: { 'main-hand': HAND }
		});
		const doll = loadout(page);
		expect(text(doll)).toContain(`37 · ${percent(37)}`);
		expect(doll.querySelectorAll('.worth')).toHaveLength(1);
		const tile = within(doll).getByRole('button', { name: /^main hand: / });
		expect(tile.getAttribute('aria-label')).toContain(`${SLOT_BONUS_NAME} 37, ${percent(37)}`);
	});

	it('puts it in a worn item’s main stats and preview, as combat does', async () => {
		const page = mount({
			items: { [HAND]: copy(3, 5), [MAIN]: copy(7) },
			loadout: { 'main-hand': HAND }
		});
		const now = 1 + slotBonus(10, gear);
		const value = base(HAND) * refineScale(3) * now;
		const panel = text(details(page));
		expect(panel).toContain(`attack ${bonusText(value)}`);
		// Two held copies raise the item, and with it the slot's total
		expect(panel).toContain(
			`→ ${bonusText(base(HAND) * refineScale(5) * (1 + slotBonus(12, gear)))}`
		);
		expect(panel).toContain(`${SLOT_BONUS_NAME} 10`);
		expect(panel).toContain(percent(10));
		expect(panel).toContain(`next level: ${percent(11)}`);
		expect(panel).not.toContain(percent(gear.maxLevel));
		expect(page.game.adventure.getGearBonuses().flat.attack).toBeCloseTo(value);
		expect(text(page.getByRole('region', { name: 'combat totals' }))).toContain(
			`gear ${bonusText(value)}`
		);
		expect(text(page.getByRole('region', { name: 'combat totals' }))).toContain(
			formatCombatStat(page.game.adventure.getPlayerCombatant().attack)
		);

		// Levelling an item that isn't worn moves the worn one's numbers
		await fireEvent.click(details(page).querySelector('.refine')!);
		expect(text(loadout(page))).toContain(`12 · ${percent(12)}`);
	});

	// The main stat lines, previews included, as the panel prints them
	const mainStats = (page: ReturnType<typeof mount>) =>
		[...details(page).querySelectorAll<HTMLElement>('.main')].map((line) => text(line).trim());

	it.each([
		['a hand item', HAND, 'equip', 'main-hand'],
		['an either-hand weapon', EITHER, 'equip in main hand', 'main-hand'],
		['armor', HELM, 'equip', 'helm'],
		['jewelry', 'zone-1/amulet', 'equip', 'amulet']
	] as const)('shows %s unworn as it reads once equipped', async (_, key, button, slot) => {
		// Alone in the arsenal, so the panel opens on it. Copies held, so gear has a preview
		const page = mount({ items: { [key]: copy(3, 5) } });
		const before = mainStats(page);
		const { total } = page.game.adventure.getSlotBonus(slot);
		expect(text(details(page))).toContain(`${SLOT_BONUS_NAME} ${total}`);
		expect(text(details(page))).toContain(percent(total, slot === 'amulet' ? loadJewelry() : gear));

		await fireEvent.click(within(details(page)).getByRole('button', { name: button }));
		expect(before.length).toBeGreaterThan(0);
		expect(mainStats(page)).toEqual(before);
	});

	it('names the hand it assumes only for an either-hand weapon that isn’t worn', async () => {
		const page = mount({ items: { [EITHER]: copy() } });
		const block = () => text(details(page).querySelector<HTMLElement>('.expertise')!);
		expect(block()).toContain('main hand');
		await fireEvent.click(within(details(page)).getByRole('button', { name: /in off hand/ }));
		expect(block()).not.toMatch(/(main|off) hand/);
	});

	it('leaves the doll and combat alone for items that aren’t worn', () => {
		const page = mount({ items: { [HAND]: copy(30) } });
		expect(loadout(page).querySelector('.worth')).toBeNull();
		expect(page.game.adventure.getGearBonuses().flat.attack).toBe(0);
	});

	it('covers jewelry, on its own top level', () => {
		const jewelry = loadJewelry();
		const AMULET = 'zone-1/amulet';
		const page = mount({ items: { [AMULET]: copy(250) }, loadout: { amulet: AMULET } });
		expect(text(loadout(page))).toContain(`250 · ${percent(250, jewelry)}`);
		const item = jewelry.items.find((i) => i.id === AMULET)!;
		const [main] = jewelryLines(item, 250, slotBonus(250, jewelry)).main;
		expect(text(details(page))).toContain(`${main.label} ${main.value}`);
	});
});

it('sits left of the bestiary in the nav', () => {
	globalThis.IntersectionObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	} as never;
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({
		...emptyAdventureState(),
		items: { [HAND]: copy() },
		defeats: { 'zone-1/enemy-1': 1 },
		bestiary: { 'zone-1/enemy-1': { read: true } }
	});
	const { container } = render(PageHarness, { props: { game, page: Navbar } });
	const labels = [...container.querySelectorAll('.track > button')].map((b) =>
		b.getAttribute('aria-label')
	);
	expect(labels).toContain('arsenal');
	expect(labels.indexOf('bestiary')).toBe(labels.indexOf('arsenal') + 1);
});
