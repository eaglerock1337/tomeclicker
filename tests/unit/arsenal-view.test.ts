import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { masteryCost } from '#lib/adventure/gear.ts';
import { jewelryScale } from '#lib/adventure/jewelry.ts';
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
	mainParts,
	refineScale,
	SLOT_BONUS_NAME,
	bonusTypeLabel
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

describe('item descriptions', () => {
	it('stresses the words between asterisks, and shows no asterisk', async () => {
		const item = gear.items.find((i) => i.flavor?.includes('*'))!;
		const key = `${item.zone}/${item.id}`;
		const page = mount({ items: { [key]: copy() } });
		await fireEvent.click(page.getAllByRole('button', { name: new RegExp(item.name) })[0]);
		const flavor = page.container.querySelector('.flavor')!;
		expect(flavor.querySelector('em')!.textContent).toBe(item.flavor!.split('*')[1]);
		expect(flavor.textContent!.trim()).toBe(item.flavor!.replaceAll('*', ''));
	});
});

describe('arsenal grid', () => {
	it('has a "?" for everything unfound, and nothing about a zone that is not open', () => {
		const page = mount({ items: { [HAND]: copy(), [HELM]: copy() } });
		const zones = loadZones().zones;
		const first = within(page.getByRole('region', { name: 'zone 1' }));
		expect(first.getByText('2 / 15 found')).toBeTruthy();
		expect(first.getAllByRole('img', { name: 'not found yet' })).toHaveLength(13);
		expect(page.queryByRole('region', { name: 'zone 2' })).toBeNull();
		expect(page.queryByText(/\?\?\?/)).toBeNull();
		const text = page.container.innerHTML;
		expect(text).not.toContain(zones[1].name);
		expect(text).not.toContain(nameOf(EITHER));
	});

	it('adds the next zone once it opens', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({ ...emptyAdventureState(), items: { [HAND]: copy() } });
		vi.spyOn(game.adventure, 'isZoneOpen').mockReturnValue(true);
		const page = render(PageHarness, { props: { game, page: Arsenal } });
		const second = within(page.getByRole('region', { name: 'zone 2' }));
		expect(second.getByText(`zone 2 · ${loadZones().zones[1].name}`)).toBeTruthy();
		expect(second.getAllByRole('img', { name: 'not found yet' })).toHaveLength(15);
	});

	it('names the slot on each grid tile, but not inside the paper doll’s tiles', () => {
		const page = mount({ items: { [EITHER]: copy() }, loadout: { 'main-hand': EITHER } });
		const tile = within(page.getByRole('region', { name: 'zone 1' })).getByRole('button');
		expect(tile.querySelector('.slot')!.textContent).toBe(bonusTypeLabel('either-hand'));
		expect(tile.getAttribute('aria-label')).toContain(bonusTypeLabel('either-hand'));
		const worn = within(page.getByRole('region', { name: 'loadout' })).getByRole('button', {
			name: /^main hand: /
		});
		expect(worn.querySelector('.slot')).toBeNull();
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
		expect(page.game.adventure.getArsenalCues()).toEqual({ unseen: 1, levelUps: 1, newSlots: 0 });

		await fireEvent.click(helm());
		expect(helm().classList.contains('unseen')).toBe(false);
		expect(page.game.adventure.getArsenalCues()).toEqual({ unseen: 0, levelUps: 1, newSlots: 0 });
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
	it('captions the two hands, worn or empty', () => {
		const page = mount({ items: { [EITHER]: copy() }, loadout: { 'main-hand': EITHER } });
		const captions = [...page.container.querySelectorAll('.caption')].map((el) => el.textContent);
		expect(captions.sort()).toEqual(['main hand', 'offhand']);
	});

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

	it('lists every charm found in its own section, active without equipping', async () => {
		const page = mount({ items: { [CHARM]: { ...copy(8), unseen: true } } });
		const charms = within(page.getByRole('region', { name: 'charms' }));
		await fireEvent.click(charms.getByRole('button', { name: /level 8/ }));
		expect(page.game.adventure.getArsenalCues().unseen).toBe(0);
		expect(details(page).queryByRole('button', { name: /equip/ })).toBeNull();
		expect(loadout(page).queryByRole('button')).toBeNull();
	});

	it('swaps the charm tiles for every bonus at once', async () => {
		const page = mount({ items: { [CHARM]: copy(8) } });
		const charms = within(page.getByRole('region', { name: 'charms' }));
		const charm = () => charms.getByRole('button', { name: /level 8/ });
		expect(charm().textContent).not.toContain('%');
		await fireEvent.click(charms.getByRole('button', { name: /bonuses/ }));
		expect(charm().textContent).toMatch(/\+[\d.]+%/);
	});

	it('shows a found charm as active in the item grid, on its own panel', () => {
		const page = mount({ items: { [CHARM]: copy(8), [HAND]: copy() } });
		const zone = within(page.getByRole('region', { name: 'zone 1' }));
		const tile = zone.getByRole('button', { name: /always active/ });
		expect(tile.classList.contains('worn')).toBe(true);
		expect(tile.querySelector('.mark')).toBeNull();
		expect(tile.parentElement!.querySelector('.charm-panel')).not.toBeNull();
		expect(page.container.querySelectorAll('.zone .worn')).toHaveLength(1);
	});

	it('has no charms section before the first charm', () => {
		const page = mount({ items: { [AMULET]: copy() } });
		expect(page.queryByRole('region', { name: 'charms' })).toBeNull();
	});

	it('opens the page on its own', () => {
		expect(mount({ items: { [AMULET]: copy() } }).game.showGear()).toBe(true);
	});
});

describe('sets across zones', () => {
	const armor = (zone: string) =>
		gear.items.filter((i) => i.zone === zone && i.id.endsWith('/armor'));
	const wear = (items: typeof gear.items) =>
		mount({
			items: Object.fromEntries(items.map((i) => [`${i.zone}/${i.id}`, copy(100)])),
			loadout: Object.fromEntries(items.map((i) => [i.slot, `${i.zone}/${i.id}`]))
		});
	const totals = (page: ReturnType<typeof mount>) =>
		page.getByRole('region', { name: 'combat totals' }).textContent;

	it('counts one zone’s armor toward the set bonus, never a mix', () => {
		const full = wear(armor('zone-2'));
		expect(totals(full)).toContain('armor set 5/5');
		expect(totals(full)).toContain(bonusText(gear.zones['zone-2'].armorSetPercentPerStat, true));
		cleanup();
		const helm = armor('zone-1').filter((i) => i.slot === 'helm');
		const mixed = wear([...helm, ...armor('zone-2').filter((i) => i.slot !== 'helm')]);
		expect(totals(mixed)).toContain('armor set 4/5');
	});

	it('shows a pizza slice with what the other slices add', async () => {
		const slices = loadJewelry().items.filter((i) => i.set === 'pizza');
		const shown = async (ids: string[]) => {
			const page = mount({ items: Object.fromEntries(ids.map((id) => [id, copy(8)])) });
			const charms = within(page.getByRole('region', { name: 'charms' }));
			await fireEvent.click(charms.getByRole('button', { name: /bonuses/ }));
			const [first] = charms.getAllByRole('button', { name: /level 8/ });
			const text = first.textContent;
			cleanup();
			return text;
		};
		expect(slices.length).toBeGreaterThan(1);
		expect(await shown([slices[0].id])).not.toContain('speed');
		expect(await shown(slices.map((i) => i.id))).toContain('speed');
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
		const { flavor } = gear.items.find((i) => `${i.zone}/${i.id}` === HELM)!;
		expect(details(page).getByText(flavor!)).toBeTruthy();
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
		await fireEvent.click(details(page).getByRole('button', { name: 'equip in offhand' }));
		expect(page.game.adventure.getOwnedGear()[0].equippedSlot).toBe('off-hand');
		await fireEvent.click(details(page).getByRole('button', { name: 'unequip offhand' }));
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
			// Expertise is not about training, and its percentages can equal a special's by chance
			panel.querySelectorAll('.power').forEach((power) => power.remove());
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
		// The item's own value, to compare with the one shown before the slot bonus
		expect(
			details(page).getByText(`→ ${bonusText(next.base.attack! * refineScale(4))}`)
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
	// The second zone's heavy weapon, HAND's type
	const HEAVY_2 = 'zone-2/enemy-5/hand';
	const helm2 = gear.items.find((i) => i.zone === 'zone-2' && i.slot === 'helm')!;
	const HELM_2 = `${helm2.zone}/${helm2.id}`;
	const AMULET = 'zone-1/amulet';
	const jewelry = loadJewelry();
	const base = (key: string) => gear.items.find((i) => `${i.zone}/${i.id}` === key)!.base.attack!;
	const percent = (total: number, rules: Parameters<typeof slotBonus>[1] = gear) =>
		`+${formatPercent(slotBonus(total, rules), 3)}`;
	const details = (page: ReturnType<typeof mount>) =>
		page.getByRole('region', { name: 'item details' });
	const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ').trim();
	const loadout = (page: ReturnType<typeof mount>) => page.getByRole('region', { name: 'loadout' });
	const card = (page: ReturnType<typeof mount>) =>
		page.getByRole('region', { name: SLOT_BONUS_NAME });
	const toggle = (page: ReturnType<typeof mount>) =>
		within(card(page)).getByRole('button', { name: SLOT_BONUS_NAME });
	const rows = (page: ReturnType<typeof mount>) =>
		[...card(page).querySelectorAll('tbody tr')].map((row) =>
			[...row.children].map((cell) => cell.textContent!.trim())
		);
	const number = (shown: string) => Number(shown.match(/\+([\d.]+)/)![1]);
	/** Each main stat as the panel splits it: the item's own value, and what the slot bonus adds */
	const parts = (page: ReturnType<typeof mount>) =>
		[...details(page).querySelectorAll<HTMLElement>('.main')].map((line) => ({
			own: number(text(line.querySelector('strong')!)),
			power: number(text(line.querySelector<HTMLElement>('.power')!))
		}));
	const sum = ({ own, power }: { own: number; power: number }) => (own + power).toFixed(3);

	it('leaves the paper doll without a word of it', () => {
		const page = mount({
			items: { [HAND]: copy(30), [AMULET]: copy(250) },
			loadout: { 'main-hand': HAND, amulet: AMULET }
		});
		expect(loadout(page).innerHTML).not.toContain(SLOT_BONUS_NAME);
		expect(loadout(page).textContent).not.toContain('%');
	});

	it('has a card that starts closed, with a row for each type with an item to spare', async () => {
		const page = mount({
			// Only what isn't worn counts, and each hand type keeps to itself
			items: {
				[HAND]: copy(50),
				[HEAVY_2]: copy(30),
				[MAIN]: copy(7),
				[EITHER]: copy(4),
				[HELM]: copy(3),
				[AMULET]: copy(250)
			},
			loadout: { 'main-hand': HAND }
		});
		expect(toggle(page).getAttribute('aria-expanded')).toBe('false');
		expect(within(card(page)).queryByRole('table')).toBeNull();

		await fireEvent.click(toggle(page));
		expect(toggle(page).getAttribute('aria-expanded')).toBe('true');
		expect(within(card(page)).getByRole('table')).toBeTruthy();
		const row = (slot: string, total: number, rules: typeof gear | typeof jewelry = gear) => [
			slot,
			String(total),
			percent(total, rules),
			percent(total + 1, rules)
		];
		// Nothing for slots with nothing found, so none still to come is named
		expect(rows(page)).toEqual([
			row(bonusTypeLabel('main-hand-heavy'), 30),
			row(bonusTypeLabel('main-hand-light'), 7),
			row(bonusTypeLabel('either-hand'), 4),
			row('helm', 3),
			row('amulet', 250, jewelry)
		]);
		expect(card(page).textContent).not.toContain(percent(gear.maxLevel));

		await fireEvent.click(toggle(page));
		expect(toggle(page).getAttribute('aria-expanded')).toBe('false');
	});

	it('has no card before anything is found', () => {
		expect(mount({}).queryByRole('region', { name: SLOT_BONUS_NAME })).toBeNull();
	});

	it('has no card, and no part in an item’s stats, in the first zone', () => {
		const page = mount({
			items: {
				[HAND]: copy(30),
				[MAIN]: copy(7),
				'zone-1/ring': copy(3),
				'zone-1/rare-ring': copy(2)
			},
			loadout: { 'main-hand': HAND, ring: 'zone-1/ring' }
		});
		expect(page.queryByRole('region', { name: SLOT_BONUS_NAME })).toBeNull();
		expect(details(page).querySelector('.power')).toBeNull();
	});

	it('splits a worn item’s main stats so the two add up to combat’s number', async () => {
		const page = mount({
			items: { [HAND]: copy(3, 5), [HEAVY_2]: copy(40) },
			loadout: { 'main-hand': HAND }
		});
		const own = base(HAND) * refineScale(3);
		const value = own * (1 + slotBonus(40, gear));
		const [attack] = parts(page);
		expect(attack.own).toBe(Number(own.toFixed(3)));
		expect(sum(attack)).toBe(value.toFixed(3));
		const power = details(page).querySelector('.power')!;
		expect(power.textContent).toContain(SLOT_BONUS_NAME);
		// Two held copies: the preview is the item's own value, like the one it replaces
		expect(text(details(page))).toContain(`→ ${bonusText(base(HAND) * refineScale(5))}`);
		expect(page.game.adventure.getGearBonuses().flat.attack).toBeCloseTo(value);
		const totals = () => text(page.getByRole('region', { name: 'combat totals' }));
		expect(totals()).toContain(`gear ${bonusText(value)}`);
		expect(totals()).toContain(formatCombatStat(page.game.adventure.getPlayerCombatant().attack));

		// Levelling the worn item raises its own value, not the type's total
		await fireEvent.click(details(page).querySelector('.refine')!);
		await fireEvent.click(toggle(page));
		expect(rows(page)[0].slice(0, 3)).toEqual([
			bonusTypeLabel('main-hand-heavy'),
			'40',
			percent(40)
		]);
		expect(sum(parts(page)[0])).toBe(
			(base(HAND) * refineScale(5) * (1 + slotBonus(40, gear))).toFixed(3)
		);
	});

	it('never shows parts that round to a different sum', () => {
		for (const isPercent of [false, true]) {
			const places = isPercent ? 5 : 3;
			const read = (shown: string) => (shown ? number(shown) : 0);
			for (let i = 1; i < 2000; i++) {
				const own = i * (isPercent ? 0.0000137 : 0.0137);
				const total = own * 1.21357;
				const { value, power } = mainParts(own, total, isPercent);
				expect((read(value) + read(power)).toFixed(3)).toBe(
					(Number(total.toFixed(places)) * (isPercent ? 100 : 1)).toFixed(3)
				);
			}
		}
	});

	// The main stat lines, previews included, as the panel prints them
	const mainStats = (page: ReturnType<typeof mount>) =>
		[...details(page).querySelectorAll<HTMLElement>('.main')].map((line) => text(line));

	it.each([
		['a hand item', HAND, 'equip', HEAVY_2],
		['an either-hand weapon', EITHER, 'equip in main hand', 'zone-2/enemy-3/hand'],
		['an either-hand weapon, off hand,', EITHER, 'equip in offhand', 'zone-2/enemy-3/hand'],
		['armor', HELM, 'equip', HELM_2],
		['jewelry', AMULET, 'equip', 'zone-2/amulet']
	] as const)('shows %s unworn as it reads once equipped', async (_, key, button, spare) => {
		// The panel opens on the first zone's item. Copies held, so gear has a preview
		const page = mount({ items: { [key]: copy(3, 5), [spare]: copy(40) } });
		const before = mainStats(page);
		// Jewelry's level is its drops, and its stats are percentages
		const own =
			key === AMULET
				? Object.values(jewelry.items.find((i) => i.id === key)!.base).map(
						(value) => value * jewelryScale(5, jewelry).main * 100
					)
				: Object.values(gear.items.find((i) => `${i.zone}/${i.id}` === key)!.base).map(
						(value) => value * refineScale(3)
					);
		const by = 1 + slotBonus(40, key === AMULET ? jewelry : gear);
		expect(parts(page).map(sum).sort()).toEqual(own.map((v) => (v * by).toFixed(3)).sort());

		await fireEvent.click(within(details(page)).getByRole('button', { name: button }));
		expect(before.length).toBeGreaterThan(0);
		expect(mainStats(page)).toEqual(before);
	});

	it('leaves combat alone for items that aren’t worn', () => {
		const page = mount({ items: { [HAND]: copy(30) } });
		expect(page.game.adventure.getGearBonuses().flat.attack).toBe(0);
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

describe('arsenal after a retreat (0024 §2)', () => {
	const locked = (held = 0) => ({ ...copy(1, 1 + held), locked: true });
	const tile = (page: ReturnType<typeof mount>, key: string) =>
		within(page.getByRole('region', { name: 'zone 1' })).getByRole('button', {
			name: new RegExp(`^${nameOf(key)}, `)
		});
	const details = (page: ReturnType<typeof mount>) =>
		within(page.getByRole('region', { name: 'item details' }));

	it('reads a locked item as locked and offers no way to wear it', async () => {
		const page = mount({ items: { [HELM]: locked(), [HAND]: copy() } });
		expect(tile(page, HELM).getAttribute('aria-label')).toContain('locked');
		expect(tile(page, HELM).classList.contains('locked')).toBe(true);
		expect(tile(page, HAND).getAttribute('aria-label')).not.toContain('locked');
		await fireEvent.click(tile(page, HELM));
		expect(details(page).queryByRole('button', { name: /^equip/ })).toBeNull();
		expect(page.container.querySelector('.actions .locked')!.textContent?.trim()).toBeTruthy();
		await fireEvent.click(tile(page, HAND));
		expect(details(page).getByRole('button', { name: /^equip/ })).toBeTruthy();
		expect(page.container.querySelector('.actions .locked')).toBeNull();
	});

	it('opens on something wearable, not the first locked item', () => {
		const page = mount({ items: { [HELM]: locked(), [EITHER]: copy() } });
		expect(details(page).getByRole('heading', { name: nameOf(EITHER) })).toBeTruthy();
	});

	it('still spends held copies on a locked item', async () => {
		const page = mount({ items: { [HELM]: locked(2) } });
		await fireEvent.click(details(page).getByRole('button', { name: /^level up/ }));
		const [item] = page.game.adventure.getOwnedGear();
		expect([item.level, item.held, item.locked]).toEqual([3, 0, true]);
	});
});

describe('the second ring slot', () => {
	const RING = 'zone-1/ring';

	it('shows on the doll only once it opens, blue until tapped', async () => {
		const shut = mount({ items: { [RING]: copy() } });
		expect(shut.queryByLabelText(/ring 2/)).toBeNull();
		cleanup();

		const page = mount({ items: { [RING]: copy() }, defeats: { 'zone-2/boss': 1 } });
		expect(page.game.adventure.getArsenalCues().newSlots).toBe(1);
		await fireEvent.click(page.getByRole('button', { name: 'ring 2: new, empty' }));
		expect(page.getByRole('img', { name: 'ring 2: empty' })).toBeTruthy();
		expect(page.game.adventure.getArsenalCues().newSlots).toBe(0);
	});

	it('lets the player pick which slot a ring goes in', async () => {
		const page = mount({ items: { [RING]: copy() }, defeats: { 'zone-2/boss': 1 } });
		await fireEvent.click(page.getByRole('button', { name: 'equip in ring 2' }));
		expect(page.game.adventure.serialize().loadout).toEqual({ 'ring-2': RING });
	});
});
