import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import Bestiary from '#lib/views/bestiary.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import {
	entryNumber,
	formatBonusMultiplier,
	formatEntryBonus,
	rankLabel,
	tierProgress
} from '#lib/utils/bestiary-display.ts';

afterEach(() => cleanup());

const RAT = 'zone-1/enemy-1';
const PIGEON = 'zone-1/enemy-2';
const BOSS = 'zone-1/boss';

/** Rat and boss unlocked (unread), the second enemy met but not yet brought home, the rest unmet */
function bestiaryGame() {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({
		...emptyAdventureState(),
		metEnemies: [RAT, PIGEON, BOSS],
		defeats: { [RAT]: 12, [PIGEON]: 2, [BOSS]: 1 },
		bestiary: { [RAT]: { read: false }, [BOSS]: { read: true } }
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

	it('says the story waits for a safe return when the entry is met but not unlocked', async () => {
		const game = bestiaryGame();
		const { container, getByLabelText } = render(PageHarness, { props: { page: Bestiary, game } });
		await fireEvent.click(getByLabelText('next entry'));
		expect(container.querySelector('.story-btn')).toBeNull();
		expect(container.querySelector('.locked-story')!.textContent).toContain('safe');
	});

	it('reads the story in the details panel, as written, and marks it read', async () => {
		const game = bestiaryGame();
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		expect(game.adventure.getUnreadBestiaryCount()).toBe(1);
		expect(container.querySelector('.unread')).not.toBeNull();
		await fireEvent.click(container.querySelector('.story-btn')!);
		const panel = container.querySelector('.upgrade-details')!;
		// Whatever the operator wrote for the record, not a copy of his wording
		const record = game.adventure.getBestiary().find((r) => r.number === 1)!;
		expect(panel.querySelector('.story')!.textContent!.trim()).toBe(record.story!.trim());
		expect(game.adventure.getUnreadBestiaryCount()).toBe(0);
		expect(container.querySelector('.unread')).toBeNull();
		// Again closes it
		await fireEvent.click(container.querySelector('.story-btn')!);
		expect(container.querySelector('.upgrade-details .story')).toBeNull();
	});

	it('stays on the entry it opened on after reading it, with other entries unread', async () => {
		const game = bestiaryGame();
		const state = game.adventure.serialize();
		state.bestiary[BOSS] = { read: false };
		game.adventure.load(state);
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		expect(container.querySelector('.number')!.textContent).toBe('#001');
		await fireEvent.click(container.querySelector('.story-btn')!);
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
