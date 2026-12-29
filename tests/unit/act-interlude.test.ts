/**
 * Act interludes (0019): the act II cutscene that replaced ch2-adventure-unlock.
 * Loader and schema, trigger, journal pages, old saves, the journal carousel and
 * the popup's line-by-line reveal.
 */
import { describe, it, expect, afterEach, afterAll, beforeAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushSync } from 'svelte';
import { render, cleanup, fireEvent } from '@testing-library/svelte';
import { loadStoryEntries, parseInterludes, interludeEntries } from '#lib/data/story-loader.ts';
import { StoryManager, type StoryManagerDependencies } from '#lib/managers/story-manager.ts';
import { Game } from '#lib/game.ts';
import StoryModal from '#lib/components/StoryModal.svelte';
import Journal from '#lib/views/journal.svelte';
import {
	INTERLUDE_BUTTON_DELAY_MS,
	INTERLUDE_LINE_MIN_MS,
	INTERLUDE_LINE_MS_PER_CHAR
} from '#lib/constants/game.ts';

const ID = 'act2-interlude';

function deps(overrides: Partial<StoryManagerDependencies> = {}): StoryManagerDependencies {
	return {
		getCurrentExp: () => 0,
		getLifetimeExp: () => 0,
		getCurrentLevel: () => 1,
		getStats: () => ({}) as ReturnType<StoryManagerDependencies['getStats']>,
		getUpgrades: () => ({}),
		getPlayerName: () => 'A Stranger',
		areAllStatsUnlocked: () => false,
		isAdventureModeUnlocked: () => false,
		isAdventureUnlockAttempted: () => false,
		...overrides
	};
}

describe('interludes in story-content.yaml (0019)', () => {
	const entries = loadStoryEntries();
	const interlude = entries.find((e) => e.id === ID)!;

	it('ships the act II interlude before chapter 2, on adventureUnlocked', () => {
		expect(interlude).toBeDefined();
		expect(interlude.title).toBe('act ii');
		expect(interlude.interlude).toEqual({ id: 'act-2', before: 2 });
		expect(interlude.trigger).toEqual({ type: 'adventureUnlocked' });
		// Several lines, so the popup has a sequence to play
		expect(interlude.lines!.length).toBeGreaterThan(1);
		expect(interlude.text).toBe(interlude.lines!.join('\n\n'));
	});

	it('replaces ch2-adventure-unlock', () => {
		expect(entries.find((e) => e.id === 'ch2-adventure-unlock')).toBeUndefined();
	});

	it('keeps every entry id unique across chapters and interludes', () => {
		const ids = entries.map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('orders the interlude after every chapter entry', () => {
		const maxChapterOrder = Math.max(...entries.filter((e) => !e.interlude).map((e) => e.order));
		expect(interlude.order).toBeGreaterThan(maxChapterOrder);
	});
});

describe('parseInterludes (zod)', () => {
	const valid = {
		id: 'act-3',
		title: 'act iii',
		before: 5,
		entry: { id: 'act3-interlude', lines: ['one.', 'two.'], trigger: { type: 'tomesUnlocked' } }
	};

	it('accepts a valid interlude and turns it into an entry', () => {
		const [entry] = interludeEntries(parseInterludes([valid]), 40);
		expect(entry).toMatchObject({
			id: 'act3-interlude',
			chapter: 5,
			title: 'act iii',
			lines: ['one.', 'two.'],
			text: 'one.\n\ntwo.',
			interlude: { id: 'act-3', before: 5 },
			trigger: { type: 'tomesUnlocked' },
			unlocked: false,
			acknowledged: false,
			order: 40
		});
	});

	it('treats a missing block as no interludes', () => {
		expect(parseInterludes(undefined)).toEqual([]);
	});

	it.each([
		['no lines', { ...valid, entry: { ...valid.entry, lines: [] } }, 'entry.lines'],
		['an empty line', { ...valid, entry: { ...valid.entry, lines: ['ok', ''] } }, 'entry.lines.1'],
		['a fractional before', { ...valid, before: 1.5 }, 'before'],
		['no trigger type', { ...valid, entry: { ...valid.entry, trigger: {} } }, 'entry.trigger.type']
	])('rejects %s, naming the path', (_name, bad, path) => {
		expect(() => parseInterludes([bad])).toThrow(`0.${path}`);
	});
});

describe('the interlude in the story manager', () => {
	it('fires when adventure unlocks, and queues for the popup', () => {
		let adventure = false;
		const manager = new StoryManager(
			deps({ isAdventureModeUnlocked: () => adventure }),
			loadStoryEntries()
		);
		manager.checkForNewUnlocks();
		expect(manager.getEntry(ID)!.unlocked).toBe(false);

		adventure = true;
		const result = manager.checkForNewUnlocks();
		expect(result.newlyUnlocked.map((e) => e.id)).toContain(ID);
		expect(manager.getUnreadCount()).toBeGreaterThan(0);
	});

	it('is a page of its own, not a chapter', () => {
		const manager = new StoryManager(
			deps({ getLifetimeExp: () => 100, isAdventureModeUnlocked: () => true }),
			loadStoryEntries()
		);
		manager.checkForNewUnlocks();
		// Chapter 2 has nothing unlocked yet: the interlude still gets its page
		expect(manager.getUnlockedChapters()).toEqual([1]);
		const pages = manager.getJournalPages();
		expect(pages.map((p) => p.kind)).toEqual(['chapter', 'interlude']);
		expect(pages[1]).toMatchObject({ id: 'act-2', title: 'act ii', before: 2 });
		expect(pages[1].entries.map((e) => e.id)).toEqual([ID]);
	});

	it('sits between chapters 1 and 2 once both are open', () => {
		const manager = new StoryManager(
			deps({
				getLifetimeExp: () => 100,
				getCurrentLevel: () => 5,
				isAdventureModeUnlocked: () => true
			}),
			loadStoryEntries()
		);
		manager.checkForNewUnlocks();
		const pages = manager.getJournalPages();
		expect(pages.map((p) => (p.kind === 'chapter' ? `ch${p.chapter}` : p.id))).toEqual([
			'ch1',
			'act-2',
			'ch2'
		]);
		expect(manager.getChapterEntries(2).map((e) => e.id)).not.toContain(ID);
	});
});

describe('old saves (0019: no save format change)', () => {
	const fixture = (name: string) =>
		readFileSync(join(process.cwd(), 'tests/fixtures/saves', name), 'utf8');

	/** A 2.4 save from before the interlude: adventuring, ch2-adventure-unlock read */
	function preInterludeSave(): string {
		const game = new Game();
		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		const save = JSON.parse(game.exportSave());
		const states = save.gameState.story.entryStates.filter((e: { id: string }) => e.id !== ID);
		states.push({ id: 'ch2-adventure-unlock', unlocked: true, acknowledged: true, timestamp: 1 });
		save.gameState.story.entryStates = states;
		return JSON.stringify(save);
	}

	it('loads a save with ch2-adventure-unlock read, and plays the interlude once', () => {
		const game = new Game();
		expect(game.importSave(preInterludeSave())).toMatchObject({ success: true });
		expect(game.getStoryEntry('ch2-adventure-unlock')).toBeUndefined();

		// The page checks triggers right after a load: the scene is new to this player
		const first = game.checkStoryUnlocks();
		expect(first.newlyUnlocked.map((e) => e.id)).toEqual([ID]);
		game.dismissStoryModal(ID);

		// Saved as unlocked, it never plays again
		const again = new Game();
		again.importSave(game.exportSave());
		expect(again.getStoryEntry(ID)!.unlocked).toBe(true);
		expect(again.checkStoryUnlocks().newlyUnlocked).toEqual([]);
	});

	it('writes the retired id back unchanged (unknown-value policy)', () => {
		const game = new Game();
		game.importSave(preInterludeSave());
		game.checkStoryUnlocks();
		const states = JSON.parse(game.exportSave()).gameState.story.entryStates;
		expect(states.find((e: { id: string }) => e.id === 'ch2-adventure-unlock')).toEqual({
			id: 'ch2-adventure-unlock',
			unlocked: true,
			acknowledged: true,
			timestamp: 1
		});
	});

	it('plays the interlude for a real 2.3 save that saw the old entry', () => {
		const raw = fixture('save-adventure-v23-zone1-midfight.json');
		const old = JSON.parse(raw).gameState.story.entryStates.find(
			(e: { id: string }) => e.id === 'ch2-adventure-unlock'
		);
		expect(old.unlocked).toBe(true);

		const game = new Game();
		expect(game.importSave(raw).success).toBe(true);
		expect(game.checkStoryUnlocks().newlyUnlocked.map((e) => e.id)).toContain(ID);
	});

	it('does not play it for a player who has not reached adventure', () => {
		const game = new Game();
		expect(game.importSave(fixture('save-level-3.json')).success).toBe(true);
		expect(game.checkStoryUnlocks().newlyUnlocked.map((e) => e.id)).not.toContain(ID);
	});
});

describe('journal carousel with an interlude', () => {
	afterEach(() => cleanup());

	function journalGame(): Game {
		const game = new Game();
		game.lifetimeExp = 100; // ch1-awakening
		game.level = 5; // ch2-max-level
		game.adventureModeUnlocked = true; // the interlude
		game.checkStoryUnlocks();
		return game;
	}

	const title = (c: HTMLElement) => c.querySelector('.chapter-name')?.textContent?.trim();
	const counter = (c: HTMLElement) => c.querySelector('.chapter-number')?.textContent?.trim();

	it('counts chapters only, and titles the interlude page instead of numbering it', async () => {
		const { container } = render(Journal, { props: { game: journalGame() } });
		const next = container.querySelector<HTMLButtonElement>('.nav-next')!;

		expect(title(container)).toBe('awakening');
		expect(counter(container)).toBe('chapter 1/2');

		await fireEvent.click(next);
		expect(title(container)).toBe('act ii');
		// The small line names the page instead of counting chapters (operator, 2026-12-29)
		expect(counter(container)).toBe('interlude');
		// One monologue: a single card holding every line as a paragraph
		const cards = container.querySelectorAll('.entry-card');
		expect(cards).toHaveLength(1);
		const entry = loadStoryEntries().find((e) => e.id === ID)!;
		expect(cards[0].querySelectorAll('.interlude-line')).toHaveLength(entry.lines!.length);

		await fireEvent.click(next);
		expect(title(container)).toBe('adventure');
		expect(counter(container)).toBe('chapter 2/2');
		expect(next.disabled).toBe(true);
	});

	it('acknowledges the whole interlude with one tap', async () => {
		const game = journalGame();
		const { container } = render(Journal, { props: { game } });
		await fireEvent.click(container.querySelector('.nav-next')!);
		await fireEvent.click(container.querySelector('.entry-card')!);
		expect(game.getStoryEntry(ID)!.acknowledged).toBe(true);
	});
});

describe('StoryModal line sequencing', () => {
	// Unmounting mid-fade cancels the animation, and happy-dom then rejects its
	// `finished` promise, which nobody awaits. Mark those rejections handled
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

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	const lines = ['first line.', 'second line.', 'third line.', 'fourth line.'];
	const interlude = {
		...loadStoryEntries().find((e) => e.id === ID)!,
		lines,
		text: lines.join('\n\n')
	};
	const shownLines = (c: HTMLElement) =>
		[...c.querySelectorAll('.story-line')].map((p) => p.textContent?.trim());
	const button = (c: HTMLElement) => c.querySelector<HTMLButtonElement>('.dismiss-button');
	const wait = (ms: number) => {
		vi.advanceTimersByTime(ms);
		flushSync();
	};
	const lineWait = (line: string) =>
		Math.max(INTERLUDE_LINE_MIN_MS, line.length * INTERLUDE_LINE_MS_PER_CHAR);

	it('reveals one line at a time, then the button after the last', async () => {
		vi.useFakeTimers();
		const onAcknowledge = vi.fn();
		const { container } = render(StoryModal, { props: { entry: interlude, onAcknowledge } });

		expect(shownLines(container)).toEqual(['first line.']);
		wait(lineWait(lines[0]) - 1);
		expect(shownLines(container)).toHaveLength(1);
		wait(1);
		expect(shownLines(container)).toEqual(['first line.', 'second line.']);

		// A tap on the card shows the next line at once
		await fireEvent.click(container.querySelector('.modal-card')!);
		expect(shownLines(container)).toHaveLength(3);

		// So do Enter and Space, while lines remain
		await fireEvent.keyDown(container.querySelector('.modal-container')!, { key: 'Enter' });
		expect(shownLines(container)).toEqual(lines);
		expect(button(container)).toBeNull();
		expect(onAcknowledge).not.toHaveBeenCalled();

		wait(INTERLUDE_BUTTON_DELAY_MS);
		expect(button(container)).not.toBeNull();
		await fireEvent.click(button(container)!);
		expect(onAcknowledge).toHaveBeenCalledWith(ID);
	});

	it('plays through on its own without a tap', () => {
		vi.useFakeTimers();
		const { container } = render(StoryModal, {
			props: { entry: interlude, onAcknowledge: () => {} }
		});
		for (const line of lines.slice(0, -1)) wait(lineWait(line));
		expect(shownLines(container)).toEqual(lines);
		wait(INTERLUDE_BUTTON_DELAY_MS);
		expect(button(container)).not.toBeNull();
	});

	it('interpolates the player name in each line', () => {
		vi.useFakeTimers();
		const entry = { ...interlude, lines: ['I am <adventurer-name>.', 'yes.'] };
		const { container } = render(StoryModal, {
			props: { entry, playerName: 'Pete', onAcknowledge: () => {} }
		});
		expect(shownLines(container)).toEqual(['I am Pete.']);
	});

	it('shows every line at once under reduced motion', () => {
		vi.useFakeTimers();
		vi.stubGlobal('matchMedia', (query: string) => ({
			matches: query.includes('prefers-reduced-motion'),
			media: query
		}));
		const { container } = render(StoryModal, {
			props: { entry: interlude, onAcknowledge: () => {} }
		});
		expect(shownLines(container)).toEqual(lines);
		wait(2999);
		expect(button(container)).toBeNull();
		wait(1);
		expect(button(container)).not.toBeNull();
	});

	it('keeps an ordinary entry as one text with the 3 s button', () => {
		vi.useFakeTimers();
		const entry = loadStoryEntries().find((e) => e.id === 'ch1-awakening')!;
		const { container } = render(StoryModal, { props: { entry, onAcknowledge: () => {} } });
		expect(container.querySelectorAll('.story-line')).toHaveLength(0);
		expect(container.querySelector('#story-text')!.textContent).toContain('I woke up');
		wait(2999);
		expect(button(container)).toBeNull();
		wait(1);
		expect(button(container)).not.toBeNull();
	});
});
