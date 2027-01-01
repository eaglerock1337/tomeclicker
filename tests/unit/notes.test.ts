/**
 * Unit tests for the Notes page data: loader, unlocks and placeholders (design 0004)
 */

import { describe, it, expect } from 'vitest';
import {
	loadNotes,
	parseNotes,
	findPlaceholders,
	renderNoteText,
	NOTE_PLACEHOLDERS
} from '#lib/data/notes-loader.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import type { Stats } from '#lib/game.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { GameBuilder, createGameAtLevel } from '../helpers/gameFactory.ts';

const topic = (over: Record<string, unknown> = {}) => ({
	id: 't1',
	title: 'Topic',
	text: 'Some text',
	trigger: { type: 'level', threshold: 2 },
	...over
});
const file = (topics: unknown[] = [topic()]) => ({
	acts: [{ id: 'a1', title: 'Act I', topics }]
});

describe('notes loader', () => {
	it('loads a valid file and parses the trigger', () => {
		const acts = parseNotes(file());
		expect(acts[0].topics[0].trigger).toEqual({ type: 'level', threshold: 2, operator: 'gte' });
	});

	it.each([
		['missing text', file([topic({ text: undefined })])],
		['empty title', file([topic({ title: '' })])],
		['unknown trigger type', file([topic({ trigger: { type: 'levle', threshold: 2 } })])],
		['no trigger', file([topic({ trigger: undefined })])],
		['act without topics', file([])],
		['duplicate topic ids', file([topic(), topic()])]
	])('rejects %s', (_name, data) => {
		expect(() => parseNotes(data)).toThrow();
	});

	it('ships Act I with the introduction first', () => {
		const acts = loadNotes();
		expect(acts[0].title).toBe('act i');
		expect(acts[0].topics[0].title).toBe('introduction');
		expect(acts[0].topics.map((t) => t.title)).toEqual([
			'introduction',
			'practice',
			'upgrades',
			'special upgrades',
			'leveling up',
			'library',
			'stats and training',
			'adventure',
			'max level and retreating'
		]);
	});
});

const trainedGame = (level: number, stat: number) =>
	new GameBuilder()
		.withLevel(level)
		.withStats({ strength: stat, agility: stat, willpower: stat, endurance: stat })
		.build();

describe('notes unlocks', () => {
	const titles = (level: number, stat = 0) =>
		trainedGame(level, stat)
			.getNotesActs()
			.flatMap((a) => a.topics.map((t) => t.title));

	it('shows nothing and no nav button at level 1', () => {
		const game = createGameAtLevel(1);
		expect(game.showNotes()).toBe(false);
		expect(game.getNotesActs()).toEqual([]); // an act with no topics is hidden
	});

	it('level 2 opens the first six topics', () => {
		expect(createGameAtLevel(2).showNotes()).toBe(true);
		expect(titles(2)).toEqual([
			'introduction',
			'practice',
			'upgrades',
			'special upgrades',
			'leveling up',
			'library'
		]);
	});

	it('level 4 adds Adventure', () => {
		expect(titles(3)).not.toContain('adventure');
		// Not while the page is still "?", which waits for one level in each stat
		expect(titles(4)).not.toContain('adventure');
		expect(titles(4, 1)).toContain('adventure');
		expect(titles(5, 1)).toHaveLength(8);
	});

	it('hides Stats, which names every stat, until all four are trained', () => {
		const shown = (stats: Partial<Stats>) =>
			new GameBuilder()
				.withLevel(5)
				.withStats(stats)
				.build()
				.getNotesActs()
				.flatMap((a) => a.topics.map((t) => t.id));
		expect(shown({ strength: 3, agility: 1, willpower: 1, endurance: 0 })).not.toContain('stats');
		expect(shown({ strength: 1, agility: 1, willpower: 1, endurance: 1 })).toContain('stats');
	});

	it('keeps the max-level topic hidden until the Retreat is named (0021 §1)', () => {
		const maxLevel = loadNotes()
			.flatMap((a) => a.topics)
			.find((t) => t.id === 'max-level')!;
		expect(titles(5)).not.toContain(maxLevel.title);
		const game = trainedGame(5, 1);
		game.showRetreatStats = () => true;
		const shown = game.getNotesActs().flatMap((a) => a.topics.map((t) => t.id));
		expect(shown).toContain('max-level');
		expect(shown).toHaveLength(9);
	});
});

describe('act ii notes', () => {
	const act2 = (game: ReturnType<typeof trainedGame>) =>
		game
			.getNotesActs()
			.filter((a) => a.id === 'act-2')
			.flatMap((a) => a.topics.map((t) => t.id));

	it('open with adventure, the introduction first, and stay after a retreat', () => {
		const game = trainedGame(5, 5);
		expect(act2(game)).toEqual([]);
		game.adventureModeUnlocked = true;
		expect(act2(game)).toEqual(['act-2-intro', 'combat']);
		game.adventureModeUnlocked = false;
		game.retreatCount = 1;
		expect(act2(game)).toEqual(['act-2-intro', 'combat']);
	});

	it('the arsenal page opens with the first item, and stays while a retreat locks it', () => {
		const game = trainedGame(5, 5);
		game.adventureModeUnlocked = true;
		expect(act2(game)).not.toContain('arsenal');
		const item = { drops: 1, level: 1, itemExp: 0 };
		const find = (locked?: true) =>
			game.adventure.load({
				...emptyAdventureState(),
				items: { 'zone-1/enemy-1/hand': { ...item, ...(locked && { locked }) } }
			});
		find();
		expect(act2(game)).toContain('arsenal');
		find(true);
		expect(act2(game)).toContain('arsenal');
	});
});

describe('notes placeholders', () => {
	it('fills holdRate from the hold interval as a whole number', () => {
		expect(renderNoteText('{holdRate}/s')).toBe(`${1000 / HOLD_CLICK_INTERVAL_MS}/s`);
		expect(NOTE_PLACEHOLDERS.holdRate).toMatch(/^\d+$/);
	});

	it('leaves an unknown placeholder as written', () => {
		expect(renderNoteText('a {nope} b', { x: '1' })).toBe('a {nope} b');
	});

	it('every placeholder in the shipped notes is known', () => {
		for (const act of loadNotes()) {
			for (const t of act.topics) {
				for (const key of findPlaceholders(t.text)) {
					expect(Object.keys(NOTE_PLACEHOLDERS), `${t.id}: {${key}}`).toContain(key);
				}
			}
		}
	});
});

describe('notes unread badge (0004)', () => {
	const visibleIds = (game: ReturnType<typeof createGameAtLevel>) =>
		game.getNotesActs().flatMap((a) => a.topics.map((t) => t.id));

	it('counts every unlocked topic until it is opened', () => {
		const game = createGameAtLevel(3);
		const ids = visibleIds(game);
		expect(ids.length).toBeGreaterThan(0);
		expect(game.getUnreadNotesCount()).toBe(ids.length);

		game.markNoteSeen(ids[0]);
		expect(game.isNoteSeen(ids[0])).toBe(true);
		expect(game.getUnreadNotesCount()).toBe(ids.length - 1);
	});

	it('marks a topic once, however often it is opened', () => {
		const game = createGameAtLevel(3);
		const [id] = visibleIds(game);
		game.markNoteSeen(id);
		game.markNoteSeen(id);
		expect(game.seenNotes).toEqual([id]);
	});

	it('counts a newly unlocked topic as unread', () => {
		const game = trainedGame(3, 1);
		for (const id of visibleIds(game)) game.markNoteSeen(id);
		expect(game.getUnreadNotesCount()).toBe(0);

		game.level = 4;
		expect(game.getUnreadNotesCount()).toBe(visibleIds(game).length - game.seenNotes.length);
		expect(game.getUnreadNotesCount()).toBeGreaterThan(0);
	});

	it('keeps opened topics across a save and load', () => {
		const game = createGameAtLevel(3);
		const [id] = visibleIds(game);
		game.markNoteSeen(id);
		const loaded = createGameAtLevel(1);
		expect(loaded.importSave(game.exportSave()).success).toBe(true);
		expect(loaded.isNoteSeen(id)).toBe(true);
	});
});
