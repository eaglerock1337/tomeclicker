import { mount, unmount } from 'svelte';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Config } from '#lib/config.ts';
import { Game } from '#lib/game.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { earlyCredit } from '#lib/managers/save-migrations.ts';
import { SAVE_STORAGE_KEY, liveKey } from '#lib/managers/save-schema.ts';
import { afterRetreat } from '#lib/utils/knowledge-display.ts';
import FreshStartNotice from '#lib/components/FreshStartNotice.svelte';
import Page from '../../src/routes/+page.svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { FakeLockHub } from '../helpers/fake-locks';
import { GameBuilder } from '../helpers/gameFactory';
import { MemoryStorage } from '../helpers/memory-storage';

// The fresh start (0028): a save from before 3.0 opens a notice, and only its credit crosses over
const V2 = liveKey(2);
const read = (name: string) => readFileSync(`tests/fixtures/saves/${name}.json`, 'utf8');
const BEATEN = read('save-v29-zone1-bosses-beaten');
const [firstRetreat, secondRetreat] = loadKnowledge().awards.perRetreat;

const old = (adventure: Record<string, unknown> = {}, state: Record<string, unknown> = {}) =>
	JSON.stringify({ saveVersion: '2.15', gameState: { exp: 1, adventure, ...state } });

let storage: MemoryStorage;
beforeEach(() => {
	storage = new MemoryStorage();
	vi.stubGlobal('localStorage', storage.asLocalStorage());
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function loadOld(raw = BEATEN): Game {
	storage.setItem(V2, raw);
	storage.writes = [];
	const game = new Game();
	expect(game.loadFromLocalStorage()).toBe(false);
	return game;
}

/** Takes the game to its retreat gate and through it */
function retreat(game: Game) {
	game.level = game.getLevelCap();
	const n = game.getRunStatCap();
	game.setStats({ ...game.stats, strength: n, agility: n, willpower: n, endurance: n });
	const gate = game.getRetreatGate();
	game.journeyExp = gate.exp;
	game.adventure.load({ ...game.adventure.serialize(), journeyAp: gate.ap });
	expect(game.retreat()).toBe(true);
}

describe('the credit an old save earns', () => {
	const wins = (areaCompletions: Record<string, number>, more = {}) => ({
		areaCompletions,
		...more
	});
	it.each([
		['nothing', 0, old()],
		['a lost run', 0, old({ deaths: 1, metEnemies: ['zone-1/enemy-1'] })],
		['a won run', 1, old(wins({ 'zone-1/area-1': 1 }))],
		['nine wins before Penn Station', 1, old(wins({ 'zone-1/area-4': 9 }))],
		['Penn Station open', 2, old(wins({ 'zone-1/area-4': 10 }))],
		['open with shortcuts', 2, old(wins({ 'zone-1/area-4': 6 }, { apUpgrades: { shortcuts: 2 } }))],
		['a run at Penn Station', 2, old({ run: { area: 'zone-1/area-5' } })],
		['a megarat met', 2, old({ metEnemies: ['zone-1/boss'] })],
		['a megarat beaten', 3, old({ defeats: { 'zone-1/boss': 1 } })],
		['a win there, from before kills were counted', 3, old(wins({ 'zone-1/area-5': 1 }))],
		['a retreat', 3, old({}, { retreatCount: 1 })],
		['damaged parts', 0, old({ areaCompletions: 'x', defeats: [], metEnemies: 7, run: 3 })],
		['no game state', 0, '{"saveVersion":"2.15"}'],
		['not JSON', 0, '{"saveVersion": "2.15", oops']
	])('%s: %i KP', (_name, credit, raw) => {
		expect(earlyCredit(raw)).toBe(credit);
	});
});

describe('an old save in storage', () => {
	it('loads nothing, saves nothing and asks', () => {
		const game = loadOld();
		expect(game.freshStart).toEqual({ credit: 3, raw: BEATEN, imported: false });
		expect(game.level).toBe(1);
		expect(game.saveProblem).toBeNull();
		game.autoSave();
		game.saveToLocalStorage();
		expect(storage.writes).toEqual([]);
		expect(game.lastSaveError).toBeNull();
		// There is no game to go back to
		game.keepCurrentGame();
		expect(game.freshStart).not.toBeNull();
		// Closing the tab only brings it back
		expect(loadOld().freshStart).not.toBeNull();
	});

	it('starts over as a new game that owes the credit, and leaves the old save alone', () => {
		const game = loadOld();
		game.startOver();
		expect(game.freshStart).toBeNull();
		expect(storage.writes).toEqual([SAVE_STORAGE_KEY]);
		expect(storage.getItem(V2)).toBe(BEATEN);
		expect(game.getOldSave()).toBe(BEATEN);

		const again = new Game();
		expect(again.loadFromLocalStorage()).toBe(true);
		expect(again.freshStart).toBeNull();
		expect(again.earlyCredit).toBe(3);
		expect(again.knowledge.getEarned()).toBe(0);
		expect([again.name, again.level, again.lifetimeExp]).toEqual(['A Stranger', 1, 0]);
		expect(again.getSaveInfo().firstVersion.exact).toBe(true);
	});

	it('asks even when the old save is damaged, so it can’t lock the new game', () => {
		const game = loadOld('{"saveVersion": "2.9", oops');
		expect(game.freshStart?.credit).toBe(0);
		game.startOver();
		expect(new Game().loadFromLocalStorage()).toBe(true);
	});

	it('prefers the 2.x save over a 1.x one', () => {
		storage.setItem(liveKey(1), read('save-level-3'));
		expect(loadOld().freshStart?.raw).toBe(BEATEN);
	});

	it('takes a 1.x save when that is all there is', () => {
		storage.setItem(liveKey(1), read('save-level-3'));
		const game = new Game();
		game.loadFromLocalStorage();
		expect(game.freshStart).toMatchObject({ credit: 0, raw: read('save-level-3') });
	});

	it('is not answered from a tab that may not write', () => {
		const game = loadOld();
		game.setSavePaused(true);
		game.startOver();
		expect(game.freshStart).not.toBeNull();
		expect(storage.writes).toEqual([]);
	});

	it('is gone after a hard reset, with its credit', () => {
		const game = loadOld();
		game.startOver();
		game.hardReset(false);
		expect(game.earlyCredit).toBe(0);
		expect(game.getOldSave()).toBeNull();
		const again = new Game();
		again.loadFromLocalStorage();
		expect(again.freshStart).toBeNull();
	});
});

describe('the credit', () => {
	it('is paid at the first retreat, as its page promised, once', () => {
		const game = loadOld();
		game.startOver();
		const promised = afterRetreat(game.knowledge, 0, game.earlyCredit);
		retreat(game);
		expect(game.knowledge.getEarned()).toBe(firstRetreat + 3);
		expect(promised.earned).toBe(firstRetreat + 3);

		const again = new Game();
		again.loadFromLocalStorage();
		expect(again.earlyCredit).toBe(0);
		retreat(again);
		expect(again.knowledge.getEarned()).toBe(firstRetreat + 3 + secondRetreat);
	});

	it('is nothing for a new player', () => {
		const game = new GameBuilder().build();
		retreat(game);
		expect(game.knowledge.getEarned()).toBe(firstRetreat);
	});
});

describe('importing an old save', () => {
	const playing = () => {
		const game = new GameBuilder().withLevel(3).withExp(500).build();
		game.saveToLocalStorage();
		return game;
	};

	it('asks, and going back leaves the running game as it was', () => {
		const game = playing();
		const before = storage.getItem(SAVE_STORAGE_KEY);
		expect(game.importSave(BEATEN)).toMatchObject({ success: false, freshStart: true });
		expect(game.freshStart?.imported).toBe(true);
		game.autoSave();
		expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(before);

		game.keepCurrentGame();
		expect(game.freshStart).toBeNull();
		expect([game.level, game.exp, game.earlyCredit]).toEqual([3, 500, 0]);
		storage.writes = [];
		game.autoSave();
		expect(storage.writes).toEqual([SAVE_STORAGE_KEY]);
	});

	it('replaces everything when accepted, so credits can’t add up', () => {
		const game = playing();
		for (let i = 0; i < 2; i++) {
			game.importSave(BEATEN);
			game.startOver();
		}
		expect([game.level, game.exp, game.earlyCredit]).toEqual([1, 0, 3]);
		retreat(game);
		game.importSave(BEATEN);
		game.startOver();
		expect([game.knowledge.getEarned(), game.earlyCredit, game.retreatCount]).toEqual([0, 3, 0]);
	});
});

describe('the notice', () => {
	const props = (credit: number, imported = false) => ({
		old: { credit, raw: BEATEN, imported },
		onstart: vi.fn(),
		oncancel: vi.fn()
	});
	const lines = (container: HTMLElement) => container.querySelectorAll('.body p').length;

	it('thanks only a player whose save earned something', () => {
		expect(lines(render(FreshStartNotice, props(0)).container)).toBe(1);
		cleanup();
		const { container } = render(FreshStartNotice, props(2));
		expect(lines(container)).toBe(2);
		// It says how much
		expect(container.querySelector('.body p:last-child')!.textContent).toContain('2 KP');
	});

	it('exports the old save untouched, and starts over', async () => {
		const p = props(1);
		const blobs: Blob[] = [];
		vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
			blobs.push(blob as Blob);
			return 'blob:x';
		});
		const { getByRole, queryByRole } = render(FreshStartNotice, p);
		await fireEvent.click(getByRole('button', { name: 'export old save' }));
		expect(await blobs[0].text()).toBe(BEATEN);
		expect(p.onstart).not.toHaveBeenCalled();
		expect(queryByRole('button', { name: 'cancel' })).toBeNull();
		await fireEvent.click(getByRole('button', { name: 'start over' }));
		expect(p.onstart).toHaveBeenCalledOnce();
	});

	it.each([
		[true, 1],
		[false, 0]
	])('Escape with imported %s goes back %i times', async (imported, times) => {
		const p = props(1, imported);
		const { container } = render(FreshStartNotice, p);
		const cancel = new Event('cancel', { cancelable: true });
		container.querySelector('dialog')!.dispatchEvent(cancel);
		expect(cancel.defaultPrevented).toBe(true);
		expect(p.oncancel).toHaveBeenCalledTimes(times);
	});
});

describe('on the page', () => {
	it('shows over the game until answered, then plays the opening story', async () => {
		vi.useFakeTimers();
		storage.setItem(V2, BEATEN);
		vi.stubGlobal('navigator', { ...navigator, locks: new FakeLockHub().tab() });
		const page = mount(Page, { target: document.body });
		try {
			await vi.advanceTimersByTimeAsync(20_000);
			const dialog = () => document.querySelector('[aria-labelledby="fresh-start-title"]');
			expect(dialog()).not.toBeNull();
			expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();
			const [, start] = dialog()!.querySelectorAll('button');
			start.click();
			await vi.advanceTimersByTimeAsync(300);
			expect(dialog()).toBeNull();
			expect(JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!).gameState.earlyCredit).toBe(3);
		} finally {
			await unmount(page);
			vi.useRealTimers();
		}
	});
});

describe('settings', () => {
	it('offers the old save only while there is one', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		const button = { name: 'export old save' };
		const props = (game: Game) => ({ game, config: new Config(), onTheme: () => {} });
		const fresh = render(SettingsHarness, { props: props(new Game()) });
		expect(fresh.queryByRole('button', button)).toBeNull();
		cleanup();
		const game = loadOld();
		game.startOver();
		expect(
			render(SettingsHarness, { props: props(game) }).getByRole('button', button)
		).toBeTruthy();
	});
});
