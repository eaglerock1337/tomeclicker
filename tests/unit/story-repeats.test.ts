/**
 * The story after a retreat (0026): each story once a journey at its moment, the
 * retreat scene, the pace, the "story pop-ups" setting, the faded journal and old saves.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import StoryModal from '#lib/components/StoryModal.svelte';
import { Config } from '#lib/config.ts';
import { loadGear } from '#lib/config/gear.ts';
import {
	MENU_UNLOCK_THRESHOLD,
	STORY_BUTTON_DELAY_MS,
	STORY_REPEAT_BUTTON_DELAYS_MS,
	STORY_SETTING_RETREATS
} from '#lib/constants/game.ts';
import { loadStoryEntries } from '#lib/data/story-loader.ts';
import { Game } from '#lib/game.ts';
import { SAVE_VERSION } from '#lib/managers/save-schema.ts';
import type { StoryPopups } from '#lib/managers/story-manager.ts';
import Journal from '#lib/views/journal.svelte';
import Settings from '#lib/views/settings.svelte';
import { SNAPSHOT_NOW } from '../helpers/save-snapshot';

const PLAYED_SAVE = readFileSync('tests/fixtures/saves/save-v30-zone1-bosses-beaten.json', 'utf8');
const SCENE = 'retreat-scene';
/** What the journey's first menu brings: chapter 3 opens right after the awakening */
const START = ['ch1-awakening', 'ch3-intuition', 'ch3-waking-up'];

// Unmounting mid-fade cancels the animation, and happy-dom then rejects its promise
const animate = Element.prototype.animate;
beforeAll(() => {
	Element.prototype.animate = function (...args: Parameters<Element['animate']>) {
		const animation = animate.apply(this, args);
		animation.finished?.catch(() => {});
		return animation;
	};
});
afterAll(() => {
	Element.prototype.animate = animate;
});

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(SNAPSHOT_NOW);
	localStorage.clear();
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

/** A player who has seen everything this save's journey shows */
function played(): Game {
	const game = new Game();
	expect(game.importSave(PLAYED_SAVE).error).toBeUndefined();
	// Two entries this save lacks: a lost run and the name
	game.name = 'Keeper';
	game.nameChanged = true;
	game.adventureUnlockAttempted = true;
	const a = game.adventure.serialize();
	game.adventure.load({ ...a, deaths: Math.max(a.deaths, 1) });
	pops(game);
	return game;
}

/** The ids that pop up now, dismissed */
function pops(game: Game): string[] {
	const ids = game.checkStoryUnlocks().newlyUnlocked.map((e) => e.id);
	for (const id of ids) game.dismissStoryModal(id);
	return ids;
}

function retreat(game: Game, times = 1): Game {
	for (let i = 0; i < times; i++) {
		vi.spyOn(game, 'meetsRetreatGate').mockReturnValueOnce(true);
		expect(game.retreat()).toBe(true);
	}
	return game;
}

const saved = (game: Game) => JSON.parse(game.exportSave()).gameState;
const adventure = (game: Game, patch: object) =>
	game.adventure.load({ ...game.adventure.serialize(), ...patch });

describe('repeats after a retreat', () => {
	it('plays the scene, then waits for each moment', () => {
		const game = retreat(played());
		expect(pops(game)).toEqual([SCENE]);
		expect(pops(game)).toEqual([]);

		game.addExp(MENU_UNLOCK_THRESHOLD - 1);
		expect(pops(game)).toEqual([]);
		game.addExp(1);
		expect(pops(game)).toEqual(START);
		expect(pops(game)).toEqual([]);

		game.level = 2;
		expect(pops(game)).toEqual(['ch1-level2']);

		// The name is already set, so its entry follows at once
		game.adventureUnlockAttempted = true;
		expect(pops(game)).toEqual(['ch1-stats-unlocked', 'ch1-name-set']);

		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		expect(game.adventureRevealed()).toBe(false); // behind the interlude, as the first time
		expect(pops(game)).toEqual(['act2-interlude']);
		expect(game.adventureRevealed()).toBe(true);

		const { deaths, defeats } = game.adventure.serialize();
		adventure(game, { deaths: deaths + 1 });
		expect(pops(game)).toEqual(['ch2-first-death']);
		const [enemy] = Object.keys(defeats);
		adventure(game, { defeats: { ...defeats, [enemy]: defeats[enemy] + 1 } });
		expect(pops(game)).toEqual(['ch2-journal-bestiary']);
		adventure(game, { journeyAp: 1 });
		expect(pops(game)).toEqual(['ch2-journal-ap-bestiary']);
		expect(pops(game)).toEqual([]);
	});

	it('comes round again on the next journey', () => {
		const game = retreat(played());
		game.addExp(MENU_UNLOCK_THRESHOLD);
		pops(game);
		retreat(game);
		expect(pops(game)).toEqual([SCENE]);
		game.addExp(MENU_UNLOCK_THRESHOLD);
		expect(pops(game)).toEqual(START);
	});

	it('marks repeats, and leaves their read mark and first date alone', () => {
		const game = played();
		game.acknowledgeStoryEntry('ch1-awakening');
		const before = { ...game.getStoryEntry('ch1-awakening')! };
		retreat(game);
		vi.setSystemTime(SNAPSHOT_NOW + 1e6);
		game.addExp(MENU_UNLOCK_THRESHOLD);
		const queue = game.checkStoryUnlocks().newlyUnlocked;
		expect(Object.fromEntries(queue.map((e) => [e.id, e.repeat]))).toEqual({
			[SCENE]: false,
			'ch1-awakening': true,
			'ch3-intuition': false,
			'ch3-waking-up': false
		});
		expect(game.getStoryEntry('ch1-awakening')).toMatchObject({
			acknowledged: true,
			timestamp: before.timestamp
		});
	});

	it('hides the header and menu until their EXP is earned again', () => {
		const game = retreat(played());
		expect([game.showHeader(), game.showMenu(), game.showUpgrades()]).toEqual([
			false,
			false,
			false
		]);
		game.addExp(MENU_UNLOCK_THRESHOLD);
		expect([game.showHeader(), game.showMenu(), game.showUpgrades()]).toEqual([true, true, true]);
	});
});

describe('an item found again', () => {
	/** One item drops, as a run bringing it home does */
	const find = (game: Game, id: string) => {
		const { items } = game.adventure.serialize();
		const { locked: _, ...item } = items[id] ?? { level: 1, itemExp: 0, drops: 0 };
		adventure(game, { items: { ...items, [id]: { ...item, drops: item.drops + 1 } } });
	};
	const journey = () => {
		const game = retreat(played());
		game.addExp(MENU_UNLOCK_THRESHOLD);
		pops(game);
		const { items } = game.adventure.serialize();
		return { game, items, locked: Object.keys(items).filter((id) => items[id].locked) };
	};

	it('has its entry once a journey, and a new item has none', () => {
		const { game, items, locked } = journey();
		expect(locked.length).toBeGreaterThan(1);
		const fresh = loadGear()
			.items.map((item) => `${item.zone}/${item.id}`)
			.find((id) => !items[id])!;
		expect(fresh).toBeDefined();
		find(game, fresh);
		expect(pops(game)).toEqual([]);
		find(game, locked[0]);
		expect(pops(game)).toEqual(['ch3-item-again']);
		find(game, locked[1]);
		expect(pops(game)).toEqual([]);
		retreat(game);
		pops(game);
		find(game, locked[0]);
		expect(pops(game)).toEqual(['ch3-item-again']);
	});

	it('waits for the next retreat on a 3.1 save already on a journey', () => {
		const { game, locked } = journey();
		find(game, locked[0]);
		const old = JSON.parse(game.exportSave());
		old.saveVersion = '3.1';
		delete old.gameState.story.journey.lockedAtStart;
		const again = new Game();
		expect(again.importSave(JSON.stringify(old))).toEqual({ success: true });
		expect(JSON.parse(again.exportSave()).saveVersion).toBe(SAVE_VERSION);
		expect(pops(again)).toEqual([]);
		retreat(again);
		pops(again);
		find(again, locked[1]);
		expect(pops(again)).toEqual(['ch3-item-again']);
	});
});

describe('the save', () => {
	it('remembers what has happened this journey', () => {
		const game = retreat(played());
		game.addExp(MENU_UNLOCK_THRESHOLD);
		pops(game);
		const again = new Game();
		expect(again.importSave(game.exportSave()).error).toBeUndefined();
		expect(saved(again).story).toEqual(saved(game).story);
		expect(pops(again)).toEqual([]);
		adventure(again, { deaths: again.adventure.getDeaths() + 1 });
		expect(pops(again)).toEqual(['ch2-first-death']);
	});

	it('is written before the scene plays, so closing the tab replays it', () => {
		retreat(played());
		const game = new Game();
		game.loadFromLocalStorage();
		expect(game.retreatCount).toBe(1);
		expect(pops(game)).toEqual([SCENE]);
	});

	it('clears with a hard reset', () => {
		const game = retreat(played());
		game.hardReset();
		expect(saved(game).story.journey).toBeNull();
	});
});

describe('story pop-ups setting', () => {
	const run = (popups: StoryPopups, retreats = STORY_SETTING_RETREATS) => {
		const game = played();
		game.storyPopups = popups;
		retreat(game, retreats - 1);
		// A scene seen before, and an entry never seen
		pops(game);
		retreat(game);
		const scene = pops(game);
		game.addExp(MENU_UNLOCK_THRESHOLD);
		return { game, scene, start: pops(game) };
	};

	it('does nothing before the retreat that opens it', () => {
		const { game, scene } = run('none', STORY_SETTING_RETREATS - 1);
		expect(game.showStorySetting()).toBe(false);
		expect(scene).toEqual([SCENE]);
	});

	it('shows all, new only or none', () => {
		expect(run('all')).toMatchObject({
			scene: [SCENE],
			start: START
		});
		expect(run('new')).toMatchObject({ scene: [], start: START.slice(1) });
		const none = run('none');
		expect(none).toMatchObject({ scene: [], start: [] });
		// New ones wait unread in the journal
		expect(none.game.getStoryEntry('ch3-waking-up')).toMatchObject({
			unlocked: true,
			acknowledged: false
		});
	});

	it.each(['new', 'none'] as const)(
		'%s still opens adventure and brightens the journal',
		(popups) => {
			const { game } = run(popups);
			expect(game.isStoryFaded('act2-interlude')).toBe(true);
			game.adventureModeUnlocked = true;
			expect(pops(game)).not.toContain('act2-interlude');
			expect(game.adventureRevealed()).toBe(true);
			expect(game.isStoryFaded('act2-interlude')).toBe(false);
		}
	);

	it('shows in settings from that retreat, new only by default, and is kept in the config', async () => {
		const buttons = (game: Game, config: Config) =>
			[
				...render(Settings, { props: { game, config } }).container.querySelectorAll('button')
			].filter((b) => ['show all', 'new only', 'none'].includes(b.textContent!.trim()));
		expect(buttons(retreat(played(), STORY_SETTING_RETREATS - 1), new Config())).toEqual([]);
		cleanup();
		const config = new Config();
		const shown = buttons(retreat(played(), STORY_SETTING_RETREATS), config);
		expect(shown.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
		await fireEvent.click(shown[2]);
		expect(config.storyPopups).toBe('none');
		config.saveToLocalStorage();
		const loaded = new Config();
		loaded.loadFromLocalStorage();
		expect(loaded.storyPopups).toBe('none');
	});

	it('ignores a stored choice it does not know', () => {
		localStorage.setItem('tomeclicker_config', JSON.stringify({ storyPopups: 'loud' }));
		const config = new Config();
		config.loadFromLocalStorage();
		expect(config.storyPopups).toBe('new');
	});
});

describe('pace', () => {
	const entries = loadStoryEntries();
	const story = entries.find((e) => e.id === 'ch1-awakening')!;
	const scene = entries.find((e) => e.id === SCENE)!;

	it('gets quicker by retreat, and stays at the last delay', () => {
		const game = played();
		for (const delay of [...STORY_REPEAT_BUTTON_DELAYS_MS, STORY_REPEAT_BUTTON_DELAYS_MS.at(-1)]) {
			retreat(game);
			expect(game.getStoryRepeatDelay()).toBe(delay);
		}
	});

	const mount = (entry: typeof story, repeatDelay: number) =>
		render(StoryModal, { props: { entry, repeatDelay, onAcknowledge: vi.fn() } }).container;
	const after = (ms: number) => {
		vi.advanceTimersByTime(ms);
		flushSync();
	};

	it('shows a repeat its button after the given delay, or at once', () => {
		let c = mount({ ...story, repeat: true }, 1000);
		after(999);
		expect(c.querySelector('.dismiss-button')).toBeNull();
		after(1);
		expect(c.querySelector('.dismiss-button')).not.toBeNull();
		cleanup();
		c = mount({ ...story, repeat: true }, 0);
		expect(c.querySelector('.dismiss-button')).not.toBeNull();
	});

	it('gives a new story its full delay however many retreats', () => {
		const c = mount({ ...story, repeat: false }, 0);
		after(STORY_BUTTON_DELAY_MS - 1);
		expect(c.querySelector('.dismiss-button')).toBeNull();
		after(1);
		expect(c.querySelector('.dismiss-button')).not.toBeNull();
	});

	it('plays the scene line by line the first time, and all at once after', () => {
		expect(mount(scene, 0).querySelectorAll('.story-line')).toHaveLength(1);
		cleanup();
		expect(mount({ ...scene, repeat: true }, 0).querySelectorAll('.story-line')).toHaveLength(
			scene.lines!.length
		);
	});

	it('covers the game for the scene only', () => {
		expect(mount(scene, 0).querySelector('.curtain')).not.toBeNull();
		cleanup();
		expect(mount(story, 0).querySelector('.curtain')).toBeNull();
	});

	it('ignores a key held down since before it opened', async () => {
		const onAcknowledge = vi.fn();
		const c = render(StoryModal, {
			props: { entry: { ...story, repeat: true }, repeatDelay: 0, onAcknowledge }
		}).container.querySelector('.modal-container')!;
		await fireEvent.keyDown(c, { key: 'Enter', repeat: true });
		expect(onAcknowledge).not.toHaveBeenCalled();
		await fireEvent.keyDown(c, { key: 'Enter' });
		expect(onAcknowledge).toHaveBeenCalledTimes(1);
	});
});

describe('journal', () => {
	it('fades earlier journeys until their moment comes again', () => {
		const faded = (game: Game) => {
			const n = render(Journal, { props: { game } }).container.querySelectorAll('.earlier').length;
			cleanup();
			return n;
		};
		const game = played();
		expect(faded(game)).toBe(0);
		retreat(game);
		const all = faded(game);
		expect(all).toBeGreaterThan(1);
		game.addExp(MENU_UNLOCK_THRESHOLD);
		pops(game);
		expect(faded(game)).toBe(all - 1);
	});
});
