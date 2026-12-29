import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { tick } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import Knowledge from '#lib/views/knowledge.svelte';
import Navbar from '#lib/navbar.svelte';
import View from '#lib/view.svelte';
import { Config } from '#lib/config.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { countBuyable, KNOWLEDGE_NODES } from '#lib/utils/knowledge-display.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

const config = loadKnowledge();
const [first] = KNOWLEDGE_NODES;
const fullCost = first.costs.reduce((a, b) => a + b, 0);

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

function gameWithKp(kp: number) {
	const game = new GameBuilder().withLevel(5).build();
	game.knowledge.ensureEarned(kp);
	return game;
}

function mount(game = gameWithKp(1)) {
	const c = render(PageHarness, { props: { page: Knowledge, game } }).container;
	return { game, c };
}

const nodeEl = (c: Element, id = first.id) =>
	c.querySelector<HTMLButtonElement>(`[data-node="${id}"]`)!;
const pips = (c: Element, id = first.id) => nodeEl(c, id).querySelectorAll('.pips .on').length;
const buyButton = (c: Element) => c.querySelector<HTMLButtonElement>('.details .buy')!;
const takeOut = (c: Element) => c.querySelector<HTMLButtonElement>('.details .take-out')!;
const unspent = (c: Element) => c.querySelector('.big')!.textContent;
const respecButtons = (c: Element) => [...c.querySelectorAll<HTMLButtonElement>('.box button')];
const branch = KNOWLEDGE_NODES.find((n) => !n.main && n.needs === first.id)!;
const leaf = KNOWLEDGE_NODES.find((n) => n.needs === branch.id)!;
const press = async (button: HTMLElement) => {
	await fireEvent.click(button);
	await tick();
};

describe('knowledge page', () => {
	it('shows every node by name', () => {
		const { c } = mount();
		expect(c.querySelectorAll('.node')).toHaveLength(Object.keys(config.nodes).length);
		for (const node of KNOWLEDGE_NODES) expect(c.textContent).toContain(node.name);
	});

	it('buys a level at the node cost, then offers nothing it cannot afford', async () => {
		const { game, c } = mount(gameWithKp(first.costs[0]));
		const save = vi.spyOn(game, 'autoSave');
		expect(nodeEl(c).getAttribute('data-cue-box')).toBe('green');
		await press(buyButton(c));
		expect(game.knowledge.getLevel(first.id)).toBe(1);
		expect(save).toHaveBeenCalled();
		expect(pips(c)).toBe(1);
		expect(unspent(c)).toBe('0 KP');
		expect(c.querySelector('[data-cue-box]')).toBeNull();
		expect(buyButton(c).disabled).toBe(true);
		expect(document.activeElement).toBe(nodeEl(c));
	});

	it('shows what a tapped node does and needs, and opens it once that is owned', async () => {
		const { game, c } = mount(gameWithKp(5));
		expect(nodeEl(c, branch.id).classList.contains('locked')).toBe(true);
		await press(nodeEl(c, branch.id));
		expect(c.querySelector('.details h2')!.textContent).toBe(branch.name);
		expect(buyButton(c).textContent).toContain(first.name);
		expect(buyButton(c).disabled).toBe(true);

		await press(nodeEl(c));
		await press(buyButton(c));
		expect(nodeEl(c, branch.id).classList.contains('locked')).toBe(false);
		expect(nodeEl(c, leaf.id).classList.contains('locked')).toBe(true);
		await press(nodeEl(c, branch.id));
		await press(buyButton(c));
		expect(game.knowledge.getLevel(branch.id)).toBe(1);
	});

	it('says how much KP is missing', async () => {
		const goal = KNOWLEDGE_NODES.findLast((n) => n.main)!;
		const game = gameWithKp(first.costs[0]);
		game.knowledge.buy(first.id);
		const { c } = mount(game);
		await press(nodeEl(c, goal.id));
		expect(buyButton(c).textContent).toContain(`${goal.costs[0]} KP short`);
	});

	it('marks a maxed node and offers no next level', async () => {
		const game = gameWithKp(fullCost + 5);
		while (game.knowledge.buy(first.id));
		const { c } = mount(game);
		await press(nodeEl(c));
		expect(nodeEl(c).classList.contains('maxed')).toBe(true);
		expect(buyButton(c).disabled).toBe(true);
		expect(c.querySelector('.details em')).toBeNull();
		expect(nodeEl(c).getAttribute('aria-label')).toContain(
			`level ${first.costs.length} of ${first.costs.length}`
		);
	});

	it('plans a respec without touching the nodes, and saves it for the retreat', async () => {
		const game = gameWithKp(first.costs[0] + branch.costs[0]);
		game.knowledge.buy(first.id);
		game.knowledge.buy(branch.id);
		const { c } = mount(game);
		expect(takeOut(c)).toBeNull();
		await press(respecButtons(c)[0]);
		// Starts from what is owned; a node something else needs can't go first
		expect(unspent(c)).toBe('0 KP');
		await press(nodeEl(c));
		expect(takeOut(c).disabled).toBe(true);
		expect(takeOut(c).textContent).toContain(branch.name);
		await press(nodeEl(c, branch.id));
		await press(takeOut(c));
		expect(pips(c, branch.id)).toBe(0);
		expect(unspent(c)).toBe(`${branch.costs[0]} KP`);
		expect(game.knowledge.getLevel(branch.id)).toBe(1);
		expect(game.knowledge.getPlanned()).toBeNull();
		await press(respecButtons(c)[1]);
		expect(game.knowledge.getPlanned()).toMatchObject({ [first.id]: 1, [branch.id]: 0 });
		// Back to what is owned now; the plan waits
		expect(pips(c, branch.id)).toBe(1);
		expect(document.activeElement).toBe(respecButtons(c)[1]);
	});

	it('keeps a saved plan when a change is cancelled, and drops it only when asked', async () => {
		const game = gameWithKp(1);
		const plan = { [first.id]: 1 };
		game.knowledge.plan(plan);
		const { c } = mount(game);
		await press(respecButtons(c)[1]); // change
		await press(respecButtons(c)[0]); // cancel
		expect(game.knowledge.getPlanned()).toEqual(plan);
		await press(respecButtons(c)[0]); // drop
		expect(game.knowledge.getPlanned()).toBeNull();
		expect(respecButtons(c)).toHaveLength(1);
		expect(document.activeElement).toBe(respecButtons(c)[0]);
	});

	it('joins the nav after AP upgrades with the first KP, counting what can be bought', () => {
		const nav = (game: ReturnType<typeof gameWithKp>) =>
			render(PageHarness, { props: { page: Navbar, game } }).container;
		const tab = (c: Element) => c.querySelector('.lucide-lightbulb')?.closest('button') ?? null;
		expect(tab(nav(gameWithKp(0)))).toBeNull();
		cleanup();

		const game = gameWithKp(1);
		expect(game.showKnowledge()).toBe(true);
		const c = nav(game);
		const id = tab(c)!.getAttribute('aria-describedby')!;
		expect(c.querySelector(`#${id}`)!.textContent).toContain(`${countBuyable(game.knowledge)}`);
		cleanup();

		game.knowledge.buy(first.id);
		expect(tab(nav(game))!.getAttribute('aria-describedby')).toBeNull();
	});

	it('shows the KP to spend beside the page name, on its own page only', () => {
		const game = gameWithKp(2);
		const balance = () => {
			cleanup();
			const c = render(PageHarness, { props: { page: Navbar, game } }).container;
			return c.querySelector('[data-testid="balance"]')?.textContent;
		};
		expect(balance()).toBeUndefined();
		game.menu = 'knowledge';
		expect(balance()).toBe('2 KP');
	});

	it('is routed to by the menu id, only once there is KP', () => {
		const show = (kp: number) => {
			const game = gameWithKp(kp);
			game.menu = 'knowledge';
			return render(View, { props: { game, config: new Config() } }).container;
		};
		expect(show(1).querySelector('.knowledge')).not.toBeNull();
		cleanup();
		expect(show(0).querySelector('.knowledge')).toBeNull();
	});
});
