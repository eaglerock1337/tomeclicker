// The marathon's screen (0027 §1-§3), one state at a time. Names and numbers come from the
// zone data; no test pins the wording
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import ItemDetails from '#lib/components/ItemDetails.svelte';
import { Config } from '#lib/config.ts';
import { loadZones } from '#lib/config/zones.ts';
import { emptyAdventureState, type AdventureState } from '#lib/managers/adventure-manager.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

const world = loadZones();
const need = world.rules.areaUnlockCompletions;
const marathon = world.zones[0].marathon!;
const MARATHON = 'zone-1/marathon';
const A1 = 'zone-1/area-1';
const A5 = 'zone-1/area-5';

beforeEach(() =>
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: false,
		media: query,
		addEventListener() {},
		removeEventListener() {}
	}))
);
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

/** Zone 1's first four areas done, and `wins` in Penn Station */
function gameAt(wins: number, state: Partial<AdventureState> = {}) {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 80, agility: 80, willpower: 80, endurance: 80 });
	game.adventureModeUnlocked = true;
	game.checkStoryUnlocks();
	game.dismissStoryModal('act2-interlude');
	const areaCompletions = Object.fromEntries([1, 2, 3, 4].map((a) => [`zone-1/area-${a}`, need]));
	game.adventure.load({
		...emptyAdventureState(),
		areaCompletions: { ...areaCompletions, [A5]: wins },
		...state
	});
	return game;
}

function page(game: ReturnType<typeof gameAt>, config = new Config()) {
	const { container } = render(AdventureHarness, { props: { game, config } });
	const text = (el: Element | null | undefined) =>
		(el?.textContent ?? '').replace(/\s+/g, ' ').trim();
	const cards = [...container.querySelectorAll('.area-card')];
	const card = (name: string) => cards.find((c) => text(c.querySelector('h3')).startsWith(name));
	return {
		container,
		text,
		goal: text(container.querySelector('.goal-line')),
		marathonCard: container.querySelector('.area-card.marathon'),
		held: container.querySelectorAll('.area-card.held').length,
		penn: card('penn station')!
	};
}

describe('marathon screen', () => {
	it('before the 10th win: no card, the wins still needed, the goal already named', () => {
		const p = page(gameAt(need - 3));
		expect(p.marathonCard).toBeNull();
		expect(p.held).toBe(0);
		expect(p.text(p.penn)).toContain(`(${need - 3} / ${need})`);
		expect(p.goal).toContain(marathon.name);
	});

	it('waiting: lists the marathon, holds areas 1 to 4 and leaves Penn Station startable', () => {
		const p = page(gameAt(need));
		expect(p.text(p.marathonCard)).toContain(marathon.name);
		expect(p.text(p.marathonCard)).toContain(`${marathon.fights} fights`);
		expect(p.text(p.marathonCard)).not.toContain('metrocard');
		expect(p.text(p.marathonCard)).not.toContain('pigeon');
		expect(p.marathonCard!.querySelector<HTMLButtonElement>('button')!.disabled).toBe(false);
		expect(p.held).toBe(4);
		expect(p.penn.querySelector<HTMLButtonElement>('button')!.disabled).toBe(false);
		expect(p.text(p.penn)).toContain(marathon.name);
		expect(p.goal).toContain(marathon.name);
	});

	it('names the metrocard once it has been found', () => {
		const game = gameAt(need, {
			items: { 'zone-1/amulet': { drops: 1, level: 0, itemExp: 0 } }
		});
		expect(page(game).text(page(game).marathonCard)).toContain('metrocard');
	});

	it('running: the card says so and the fight pane counts its own fights', () => {
		const game = gameAt(need);
		expect(game.startAdventure(MARATHON)).toBe(true);
		// Out of the walk there: the fight count shows from the first fight
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const p = page(game);
		expect(p.marathonCard!.querySelector('.tag.now')).not.toBeNull();
		expect(p.container.querySelector('.run h2')!.textContent).toBe(marathon.name);
		expect(p.text(p.container.querySelector('.run'))).toContain(`of ${marathon.fights}`);
	});

	it('won: the card goes, the areas come back, the win is announced', () => {
		const game = gameAt(need);
		game.setStats({ ...game.stats, strength: 500, agility: 500, willpower: 500, endurance: 500 });
		game.autoRetry = true;
		expect(game.startAdventure(MARATHON)).toBe(true);
		for (let i = 0; i < 100_000 && game.adventure.isRunning(); i++) game.adventure.advance(5);
		expect(game.adventureStop).toBe('finished');
		const p = page(game);
		expect(p.marathonCard).toBeNull();
		expect(p.held).toBe(0);
		expect(p.text(p.container.querySelector('.stop-note'))).toContain(marathon.name);
		expect(p.text(p.container.querySelector('.past-list'))).toContain(marathon.name);
		expect(p.goal).not.toContain(marathon.name);
		expect(game.adventure.isZoneOpen('zone-2')).toBe(true);
	});

	it('a journey that kept zone 2 open: listed, nothing held, the goal stays in zone 2', () => {
		const p = page(gameAt(need, { keptZones: ['zone-2'] }));
		expect(p.marathonCard).not.toBeNull();
		expect(p.held).toBe(0);
		expect(p.goal).not.toContain(marathon.name);
		expect(p.goal).toContain('goal:');
	});

	it('after a retreat: gone if won, back with the wins if not', () => {
		const won = gameAt(need, { marathonsWon: ['zone-1'] });
		won.retreatCount = 1;
		expect(page(won).marathonCard).toBeNull();
		expect(page(won).held).toBe(0);
		cleanup();
		const unwon = gameAt(need);
		unwon.retreatCount = 1;
		expect(page(unwon).marathonCard).not.toBeNull();
		expect(page(unwon).goal).toContain(marathon.name);
	});

	it('auto-farm on a held area says why it waits and marks it in the picker', () => {
		const game = gameAt(need, { apUpgrades: { 'auto-farm': 2 } });
		expect(game.adventure.getAutoFarm().level).toBe(2);
		const config = new Config();
		config.farmArea = A1;
		const p = page(game, config);
		const option = (key: string) =>
			p.container.querySelector<HTMLOptionElement>(`[value="${key}"]`);
		expect(p.text(p.container.querySelector('.farm-held'))).toContain(marathon.name);
		expect(option(A1)!.disabled).toBe(true);
		expect(option(A5)!.disabled).toBe(false);
	});
});

describe('the metrocard’s healing', () => {
	it('shows its chance in the item’s details', () => {
		const game = gameAt(need, {
			items: { 'zone-1/amulet': { drops: 5, level: 0, itemExp: 0 } }
		});
		const owned = game.adventure.getOwnedJewelry().find((o) => o.item.id === 'zone-1/amulet')!;
		const noop = () => {};
		const { container } = render(ItemDetails, {
			props: {
				owned,
				slotBonus: 0,
				zoneName: 'new york',
				docked: false,
				onclose: noop,
				onrefine: noop,
				onequip: noop,
				onunequip: noop
			}
		});
		expect(container.querySelector('.regen')!.textContent).toMatch(/\d% .*\d%/);
	});

	it('shows healed HP in the combat log', () => {
		const game = gameAt(need);
		game.adventure.start(A5);
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const real = game.adventure.getRunStatus()!;
		const hit = { round: 2, actor: 'enemy' as const, damage: 3, targetHp: 10, healed: 5 };
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({
			...real,
			hits: [{ ...hit, healedHp: 13 }]
		});
		const rows = page(game).container.querySelectorAll('.hits li .healed');
		expect(rows).toHaveLength(1);
		expect(rows[0].textContent).toContain('5');
		vi.restoreAllMocks();
	});
});
