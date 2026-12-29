import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { tick } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import Retreat from '#lib/views/retreat.svelte';
import Navbar from '#lib/navbar.svelte';
import { LEVEL_CAP, RETREAT_CAP_GAIN } from '#lib/constants/game.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { lifetimeBonuses } from '#lib/utils/knowledge-display.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

const config = loadKnowledge();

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

/** A revealed retreat page; `met` fills every requirement */
function revealed(met: boolean) {
	const game = new GameBuilder().withLevel(LEVEL_CAP).build();
	game.showRetreat = () => true;
	game.showRetreatStats = () => true;
	if (met) {
		const stat = game.getRunStatCap();
		game.setStats({
			...game.stats,
			strength: stat,
			agility: stat,
			willpower: stat,
			endurance: stat
		});
		const gate = game.getRetreatGate();
		game.adventure.load({ ...emptyAdventureState(), journeyAp: gate.ap });
		game.journeyExp = gate.exp;
	}
	return game;
}

const mount = (game: ReturnType<typeof revealed>) =>
	render(PageHarness, { props: { page: Retreat, game } }).container;

const retreatButton = (c: Element) =>
	c.querySelector<HTMLButtonElement>('.gains > button, .confirm button.go')!;

/** label → [now, after] */
const gains = (c: Element) =>
	Object.fromEntries(
		[...c.querySelectorAll('.gains tbody tr')].map((row) => [
			row.querySelector('th')!.textContent,
			[...row.querySelectorAll('td')].map((td) => td.textContent)
		])
	);

describe('retreat page', () => {
	it('lists the real requirements once revealed, with the button off until all are met', () => {
		const c = mount(revealed(false));
		expect(c.querySelectorAll('.requirement-item')).toHaveLength(7);
		expect(c.querySelectorAll('.requirement-item.met')).toHaveLength(1);
		expect(c.textContent).not.toContain('journeys completed');
		expect(retreatButton(c).disabled).toBe(true);
		expect(c.querySelector('[data-cue-box]')).toBeNull();
	});

	it('shows now and after from the game and the knowledge config', () => {
		const game = revealed(true);
		const earned = 3;
		game.knowledge.ensureEarned(earned);
		const [id, node] = Object.entries(config.nodes)[0];
		expect(game.knowledge.buy(id)).toBe(true);
		const rows = gains(mount(game));
		const after = earned + config.awards.perRetreat[0];
		const now = lifetimeBonuses(earned);
		const next = lifetimeBonuses(after);
		expect(rows['max level']).toEqual([`${LEVEL_CAP}`, `${LEVEL_CAP + RETREAT_CAP_GAIN}`]);
		expect(rows['KP to spend']).toEqual([`${earned - node.costs[0]}`, `${after - node.costs[0]}`]);
		expect(rows['character EXP bonus']).toEqual([now.charExp, next.charExp]);
		expect(rows['AP bonus']).toEqual([now.ap, next.ap]);
	});

	it('counts a saved respec in the KP left after the retreat', () => {
		const game = revealed(true);
		game.knowledge.ensureEarned(2);
		expect(game.knowledge.buy(Object.keys(config.nodes)[0])).toBe(true);
		expect(game.knowledge.plan({})).toBe(true);
		const after = 2 + config.awards.perRetreat[0];
		expect(gains(mount(game))['KP to spend'][1]).toBe(`${after}`);
	});

	it('asks first, and keeping on leaves everything as it was', async () => {
		const game = revealed(true);
		const retreat = vi.spyOn(game, 'retreat');
		const c = mount(game);
		expect(c.querySelector('.gains')!.getAttribute('data-cue-box')).toBe('green');
		await fireEvent.click(retreatButton(c));
		await tick();
		const keep = c.querySelector<HTMLButtonElement>('.confirm button:not(.go)')!;
		expect(document.activeElement).toBe(keep);
		await fireEvent.click(keep);
		await tick();
		expect(c.querySelector('.confirm')).toBeNull();
		expect(document.activeElement).toBe(retreatButton(c));
		expect(retreat).not.toHaveBeenCalled();
	});

	it('retreats once on confirm and moves to the knowledge page', async () => {
		const game = revealed(true);
		const retreat = vi.spyOn(game, 'retreat');
		const c = mount(game);
		await fireEvent.click(retreatButton(c));
		await fireEvent.click(c.querySelector<HTMLButtonElement>('.confirm button.go')!);
		expect(retreat).toHaveBeenCalledTimes(1);
		expect(game.retreatCount).toBe(1);
		expect(game.menu).toBe('knowledge');
	});

	it('stays put if the game refuses', async () => {
		const game = revealed(true);
		vi.spyOn(game, 'retreat').mockReturnValue(false);
		const c = mount(game);
		await fireEvent.click(retreatButton(c));
		await fireEvent.click(c.querySelector<HTMLButtonElement>('.confirm button.go')!);
		await tick();
		expect(game.menu).not.toBe('knowledge');
		expect(c.querySelector('.confirm')).toBeNull();
	});

	it('cues the nav only when the retreat is earned', () => {
		const nav = (met: boolean) =>
			render(PageHarness, { props: { page: Navbar, game: revealed(met) } }).container;
		const tab = (c: Element) => c.querySelector('button[aria-label="retreat"]')!;
		expect(tab(nav(false)).querySelector('.ready-dot')).toBeNull();
		cleanup();
		const c = nav(true);
		expect(tab(c).querySelector('p')!.classList.contains('green')).toBe(true);
		const describedBy = tab(c).getAttribute('aria-describedby')!;
		expect(c.querySelector(`#${describedBy}`)!.textContent?.trim()).toBeTruthy();
	});
});
