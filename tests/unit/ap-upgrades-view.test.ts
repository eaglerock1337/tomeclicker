import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import ApUpgrades from '#lib/views/ap-upgrades.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { Config } from '#lib/config.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { hasAffordableAp, cellStatusNote, scalerOpenNote } from '#lib/utils/ap-display.ts';

afterEach(() => cleanup());

function gameWithAp(ap: number, apUpgrades: Record<string, number> = {}) {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ap, apUpgrades, apUnlocked: true });
	return game;
}

function mount(game = gameWithAp(100), tapToBuy = false) {
	const config = new Config();
	config.tapToBuy = tapToBuy;
	return { game, ...render(PageHarness, { props: { page: ApUpgrades, game, config } }) };
}

const cellButton = (c: Element, name: string) =>
	c.querySelector<HTMLButtonElement>(`button.cell[aria-label^="${name},"]`)!;

describe('AP upgrades view', () => {
	it('shows the balance and the whole 4x4 grid, 15 cells and the empty passive slot', () => {
		const { container, game } = mount();
		expect(container.querySelector('[data-testid="ap-balance"]')!.textContent).toBe('100');
		expect(container.querySelectorAll('.col-head')).toHaveLength(4);
		expect(container.querySelectorAll('button.cell')).toHaveLength(
			game.adventure.getApGrid().length
		);
		// 16 slots in all: the cells plus the one the design leaves empty
		expect(container.querySelectorAll('button.cell, .empty')).toHaveLength(16);
		expect(container.querySelectorAll('.empty')).toHaveLength(1);
		expect(container.querySelector('.empty')!.getAttribute('aria-hidden')).toBe('true');
	});

	it('marks each cell open, locked, affordable or maxed', () => {
		const { container } = mount(gameWithAp(1000, { 'auto-retry': 1 }));
		// packed lunch opened by auto-retry's first level
		const lunch = cellButton(container, 'packed lunch');
		expect(lunch.className).toMatch(/affordable|unaffordable/);
		expect(cellButton(container, 'haggling').classList.contains('locked')).toBe(true);
		expect(cellButton(container, 'elbow grease').classList.contains('affordable')).toBe(true);
	});

	it('shows the other side as excluded once one is taken', () => {
		const { container } = mount(
			gameWithAp(0, { 'elbow-grease': 1, 'steady-hand': 1, 'in-the-zone': 1 })
		);
		expect(cellButton(container, 'deep study').classList.contains('excluded')).toBe(true);
		expect(cellButton(container, 'long haul').classList.contains('excluded')).toBe(true);
		expect(cellButton(container, 'in the zone').classList.contains('excluded')).toBe(false);
		expect(container.querySelector('.note')!.textContent).toContain('you took the active side');
	});

	it('lists the scalers as rows with level and next cost, locked until opened', () => {
		const { container, game } = mount();
		const rows = container.querySelectorAll('button.scaler');
		expect(rows).toHaveLength(game.adventure.getApScalers().length);
		const first = rows[0];
		expect(first.textContent).toMatch(/lv 0/);
		expect(first.classList.contains('closed')).toBe(true);
		expect(first.textContent).toContain('locked');
	});

	it('buys through the details panel', async () => {
		const { container, game } = mount();
		await fireEvent.click(cellButton(container, 'auto-retry'));
		const panel = container.querySelector('.upgrade-details')!;
		expect(panel.querySelector('h2')!.textContent).toBe('auto-retry');
		const cost = game.adventure.getApUpgradeCost('auto-retry')!;
		const buy = panel.querySelector<HTMLButtonElement>('.purchase-btn')!;
		expect(buy.textContent!.trim()).toBe('purchase');
		await fireEvent.click(buy);
		expect(game.adventure.getApUpgradeLevel('auto-retry')).toBe(1);
		expect(game.adventure.getAp()).toBe(100 - cost);
		// The page re-renders: balance and the button follow
		expect(container.querySelector('[data-testid="ap-balance"]')!.textContent).toBe(
			String(100 - cost)
		);
		expect(container.querySelector('.upgrade-details')!.textContent).toContain('1/');
	});

	it('disables the button for a locked cell and explains why', async () => {
		const { container, game } = mount();
		await fireEvent.click(cellButton(container, 'haggling'));
		const panel = container.querySelector('.upgrade-details')!;
		expect(panel.querySelector<HTMLButtonElement>('.purchase-btn')!.disabled).toBe(true);
		expect(panel.textContent).toContain('locked: buy a level of the cell above it first.');
		expect(game.adventure.getApUpgradeLevel('haggling')).toBe(0);
	});

	it('tap to buy buys an affordable cell at once and only selects an unaffordable one', async () => {
		const { container, game } = mount(gameWithAp(100), true);
		await fireEvent.click(cellButton(container, 'auto-retry'));
		expect(game.adventure.getApUpgradeLevel('auto-retry')).toBe(1);
		await fireEvent.click(cellButton(container, 'haggling'));
		expect(game.adventure.getApUpgradeLevel('haggling')).toBe(0);
		expect(container.querySelector('.upgrade-details h2')!.textContent).toBe('haggling');
	});

	it('selecting the selected cell again deselects it', async () => {
		const { container } = mount();
		const b = cellButton(container, 'auto-retry');
		await fireEvent.click(b);
		expect(container.querySelector('.upgrade-details h2')).not.toBeNull();
		await fireEvent.click(b);
		expect(container.querySelector('.upgrade-details h2')).toBeNull();
	});
});

describe('AP display helpers', () => {
	it('flags an affordable cell or scaler for the nav cue', () => {
		const g = gameWithAp(100);
		expect(hasAffordableAp(g.adventure.getApGrid(), g.adventure.getApScalers())).toBe(true);
		const broke = gameWithAp(0);
		expect(hasAffordableAp(broke.adventure.getApGrid(), broke.adventure.getApScalers())).toBe(
			false
		);
	});

	it('words the locked and excluded notes', () => {
		expect(cellStatusNote('open')).toBeNull();
		expect(cellStatusNote('excluded')).toContain('other side');
		expect(scalerOpenNote('grid')).toBe('locked: complete the whole grid first.');
		expect(scalerOpenNote('supplies')).toBe('locked: complete the supplies column first.');
	});
});
