import { expect, it, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, within } from '@testing-library/svelte';
import Bestiary from '#lib/views/bestiary.svelte';
import Gear from '#lib/views/gear.svelte';
import FirstKillNotice from '#lib/components/FirstKillNotice.svelte';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import PageHarness from '../components/PageHarness.svelte';

const RAT = 'zone-1/enemy-1';
const EITHER_HAND = 'zone-1/enemy-3/hand';

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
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
	expect(receipt.getByText('base')).toBeTruthy();
	expect(receipt.getByText('magic')).toBeTruthy();
	await fireEvent.click(receipt.getAllByRole('button', { name: /^equip/ })[0]);

	expect(game.adventure.getOwnedGear()[0].equippedSlot).toBeTruthy();
	expect(card.queryByRole('button', { name: 'pick up gear' })).toBeNull();
});

it('moves an either-hand item, updates the totals and removes it from the loadout', async () => {
	const game = new GameBuilder().withLevel(5).build();
	game.setStats({ ...game.stats, endurance: 5 });
	game.adventure.load({
		...emptyAdventureState(),
		items: { [EITHER_HAND]: { level: 1, drops: 1, itemExp: 0 } }
	});
	const baseAttack = game.adventure.getPlayerCombatant().attack;
	const page = render(PageHarness, { props: { game, page: Gear } });
	expect(page.getByLabelText('fight stage')).toBeTruthy();

	await fireEvent.click(page.getByRole('button', { name: 'equip in main hand' }));
	expect(game.adventure.getPlayerCombatant().attack).toBeGreaterThan(baseAttack);
	expect(
		within(page.getByRole('region', { name: 'combat totals' })).getAllByText(/gear \+/)
	).toHaveLength(2);

	expect(
		within(page.getByRole('region', { name: 'combat totals' })).getByText('25.25')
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

it('announces available gear and story without locking the page and keeps an ignored pickup', async () => {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), defeats: { [RAT]: 1 } });
	const page = render(PageHarness, { props: { game, page: FirstKillNotice } });
	expect(page.queryByRole('dialog')).toBeNull();
	expect(page.getByRole('status').textContent).toContain('gear available');
	expect(page.getByRole('status').textContent).toContain('story available');

	await fireEvent.click(page.getByRole('button', { name: 'read its story' }));
	const entry = game.adventure.getDiscoveredBestiary()[0];
	expect(page.getByText(entry.story!.trim(), { exact: false })).toBeTruthy();
	await fireEvent.click(page.getByRole('button', { name: 'later' }));

	expect(page.queryByRole('status')).toBeNull();
	expect(game.adventure.getAvailableGearPickupCount()).toBe(1);
});
