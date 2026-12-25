import { tick } from '#lib/game-tick.svelte.ts';
import { flushSync } from 'svelte';
import { expect, it, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, within } from '@testing-library/svelte';
import Bestiary from '#lib/views/bestiary.svelte';
import Arsenal from '#lib/views/arsenal.svelte';
import FirstKillNotice from '#lib/components/FirstKillNotice.svelte';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { masteryCost } from '#lib/adventure/gear.ts';
import { loadGear } from '#lib/config/gear.ts';
import { ITEM_BONUS_NAME } from '#lib/utils/gear-display.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import PageHarness from '../components/PageHarness.svelte';

const RAT = 'zone-1/enemy-1';
const EITHER_HAND = 'zone-1/enemy-3/hand';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it('can collect gear and equip it even when the matching Bestiary story is locked', async () => {
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	const game = new GameBuilder().withLevel(5).build();
	const enemy = 'zone-1/enemy-3';
	game.adventure.load({ ...emptyAdventureState(), defeats: { [enemy]: 1 } });
	const page = render(PageHarness, { props: { game, page: Bestiary } });

	const card = within(page.getByRole('article'));
	expect(
		(card.getByRole('button', { name: 'unlock previous enemies' }) as HTMLButtonElement).disabled
	).toBe(true);
	await fireEvent.click(card.getByRole('button', { name: 'pick up gear' }));

	const receipt = within(page.getByRole('region', { name: 'gear received' }));
	const [item] = game.adventure.getOwnedGear();
	expect(receipt.getByText(item.item.name)).toBeTruthy();
	expect(receipt.getByText('main')).toBeTruthy();
	expect(receipt.getByText(`${ITEM_BONUS_NAME} bonus`)).toBeTruthy();
	await fireEvent.click(receipt.getAllByRole('button', { name: /^equip/ })[0]);

	expect(game.adventure.getOwnedGear()[0].equippedSlot).toBeTruthy();
	expect(card.queryByRole('button', { name: 'pick up gear' })).toBeNull();
});

it('moves an either-hand item, updates the totals and removes it from the loadout', async () => {
	const game = new GameBuilder().withLevel(5).build();
	game.setStats({ ...game.stats, endurance: 5 });
	game.adventure.load({
		...emptyAdventureState(),
		// Trained to mastery 1, so its bonus shows in the totals too
		items: { [EITHER_HAND]: { level: 1, drops: 1, itemExp: masteryCost(0, loadGear()) } }
	});
	const baseAttack = game.adventure.getPlayerCombatant().attack;
	const page = render(PageHarness, { props: { game, page: Arsenal } });
	expect(page.queryByLabelText('fight stage')).toBeNull();
	expect(page.queryByLabelText('combat log')).toBeNull();

	await fireEvent.click(page.getByRole('button', { name: 'equip in main hand' }));
	expect(game.adventure.getPlayerCombatant().attack).toBeGreaterThan(baseAttack);
	expect(
		within(page.getByRole('region', { name: 'combat totals' })).getAllByText(/gear \+/)
	).toHaveLength(2);

	expect(
		within(page.getByRole('region', { name: 'combat totals' })).getByText('25.012')
	).toBeTruthy();

	await fireEvent.click(page.getByRole('button', { name: 'equip in off hand' }));
	expect(game.adventure.getOwnedGear()[0].equippedSlot).toBe('off-hand');
	expect(page.queryByRole('button', { name: 'unequip main hand' })).toBeNull();

	await fireEvent.click(page.getByRole('button', { name: 'unequip off hand' }));
	expect(game.adventure.getPlayerCombatant().attack).toBe(baseAttack);
	expect(
		within(page.getByRole('region', { name: 'combat totals' })).queryByText(/gear \+/)
	).toBeNull();
});

it('offers one Bestiary link for multiple pending pickups and opens the first eligible entry', async () => {
	const game = new GameBuilder().withLevel(5).build();
	const pigeon = 'zone-1/enemy-2';
	game.adventure.load({
		...emptyAdventureState(),
		defeats: { [RAT]: 1, [pigeon]: 1, 'zone-1/enemy-3': 1 },
		bestiary: { [RAT]: { read: false } },
		gearPickupClaims: { [RAT]: true }
	});
	const onopen = vi.fn();
	const notice = render(FirstKillNotice, { props: { game, onopen } });
	expect(notice.queryByRole('dialog')).toBeNull();
	expect(notice.getAllByRole('button')).toHaveLength(1);
	await fireEvent.click(
		notice.getByRole('button', { name: '2 gear pickups available in the bestiary' })
	);
	expect(onopen).toHaveBeenCalledWith(pigeon);
	notice.unmount();
	expect(game.adventure.getAvailableGearPickupCount()).toBe(2);

	const page = render(Bestiary, { props: { game, initialEntryKey: pigeon } });
	const entry = game.adventure.getDiscoveredBestiary().find(({ key }) => key === pigeon)!;
	expect(page.getByRole('article', { name: entry.name })).toBeTruthy();
	expect(document.activeElement).toBe(page.getByRole('button', { name: 'pick up gear' }));
});

it('keeps the notice up until the gear is claimed, hiding it only in the bestiary', async () => {
	vi.useFakeTimers();
	const game = new GameBuilder().withLevel(5).build();
	const notice = render(FirstKillNotice, { props: { game, onopen: vi.fn() } });
	const button = () => notice.queryByRole('button', { name: /gear available in the bestiary/ });
	const refresh = () => {
		tick.bump();
		flushSync();
	};
	expect(button()).toBeNull();
	game.adventure.load({ ...emptyAdventureState(), defeats: { [RAT]: 1 } });
	refresh();
	expect(button()).toBeTruthy();

	await vi.advanceTimersByTimeAsync(60_000);
	expect(button()).toBeTruthy();

	// Looked, but left without the gear
	game.menu = 'bestiary';
	refresh();
	expect(button()).toBeNull();
	game.menu = 'adventure';
	refresh();
	expect(button()).toBeTruthy();

	expect(game.claimBestiaryGear(RAT)).toBeTruthy();
	refresh();
	expect(button()).toBeNull();
});
