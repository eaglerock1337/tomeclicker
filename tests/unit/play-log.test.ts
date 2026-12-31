import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '#lib/game.ts';
import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';
import {
	MAX_EVENTS,
	MAX_SAMPLES,
	PlayLog,
	emptyPlayLog,
	type GameTotals
} from '#lib/managers/play-log.ts';

// The play log (0036): a save alone tells how the game was played

beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(1_700_000_000_000);
});
afterEach(() => {
	vi.useRealTimers();
	localStorage.clear();
});

const run = (game: Game, secs: number, each?: () => void) => {
	for (let i = 0; i < secs * 10; i++) {
		vi.setSystemTime(Date.now() + 100);
		game.updateIdleActions();
		if (i % 10 === 0) each?.();
	}
};
const logOf = (game: Game) => JSON.parse(game.exportSave()).gameState.playLog;
const keys = (game: Game) => logOf(game).events.map((e: unknown[]) => e[2]);
const totals = Object.fromEntries(SAMPLE_FIELDS.map((f) => [f, 1])) as unknown as GameTotals;

describe('play log in a game', () => {
	it('tells clicking, being there and an empty slot apart', () => {
		const game = new Game();
		run(game, 60, () => game.click());
		run(game, 100);
		const { ms } = logOf(game);
		expect(ms.clicking / 1000).toBeCloseTo(62, -1);
		expect(ms.engaged / 1000).toBeCloseTo(90, -1);
		expect(ms.nothing).toBe(game.playTimeMs);
		expect(ms.away).toBeLessThan(1000);
	});

	it('records what changed, when, in play time and clock time', () => {
		const game = new Game();
		run(game, 5);
		vi.setSystemTime(Date.now() + 3_600_000);
		run(game, 5);
		game.level = 2;
		game.adventureModeUnlocked = true;
		run(game, 2);
		const { events, ms } = logOf(game);
		const level = events.find((e: unknown[]) => e[2] === 'level' && e[3] === 2);
		expect(level[0]).toBeLessThan(20);
		expect(level[1]).toBeGreaterThan(3600);
		expect(events.some((e: unknown[]) => e[2] === 'adventure')).toBe(true);
		expect(events.find((e: unknown[]) => e[2] === 'away')[3]).toBeCloseTo(3600, -1);
		expect(ms.away / 3_600_000).toBeCloseTo(1, 2);
	});

	it('goes on after a reload, counts the time closed, and repeats nothing', () => {
		const game = new Game();
		run(game, 5);
		const before = keys(game).length;
		game.saveToLocalStorage();
		vi.setSystemTime(Date.now() + 600_000);
		const again = new Game();
		again.loadFromLocalStorage();
		run(again, 3);
		expect(keys(again).slice(before)).toEqual(['open', 'away']);
		expect(logOf(again).ms.away).toBeGreaterThanOrEqual(600_000);
		again.hardReset(false);
		expect(logOf(again).events).toEqual([]);
	});

	it('starts partway in a save from before it, and a broken log never costs the save', () => {
		const game = new Game();
		run(game, 5);
		const save = JSON.parse(game.exportSave());
		for (const playLog of [undefined, { events: 'x' }]) {
			save.gameState.playLog = playLog;
			const loaded = new Game();
			expect(loaded.importSave(JSON.stringify(save)).success).toBe(true);
			expect(logOf(loaded).sincePlayMs).toBe(game.playTimeMs);
		}
	});
});

describe('play log size', () => {
	it('merges levels bought together', () => {
		const log = new PlayLog(emptyPlayLog(), '1', true);
		log.observe(1000, { 'up.a': 1, 'up.b': 1 }, totals);
		log.observe(9000, { 'up.a': 7, 'up.b': 1 }, totals);
		log.observe(90_000, { 'up.a': 8, 'up.b': 1 }, totals);
		expect(log.serialize().events.map((e) => [e[0], e[2], e[3]])).toEqual([
			[1, 'up.a', 7],
			[1, 'up.b', 1],
			[90, 'up.a', 8]
		]);
	});

	it('keeps the splits when it fills up, and stays small', () => {
		const log = new PlayLog(emptyPlayLog(), '1', true);
		log.observe(0, { level: 2 }, totals);
		for (let i = 1; i <= MAX_EVENTS * 3; i++) {
			log.observe(i * 60_000, { level: 2, doing: `zone-1/area-${i}` }, totals);
		}
		const state = log.serialize();
		expect(state.events.length).toBeLessThanOrEqual(MAX_EVENTS);
		expect(state.events[0][2]).toBe('level');
		expect(state.samples.length).toBeLessThanOrEqual(MAX_SAMPLES);
		expect(state.samples[0]).toHaveLength(SAMPLE_FIELDS.length);
		expect(JSON.stringify(state).length).toBeLessThan(200_000);
	});

	it('falls back to the oldest when only splits are left', () => {
		const log = new PlayLog(emptyPlayLog(), '1', true);
		for (let i = 1; i <= MAX_EVENTS + 1; i++) log.observe(i, { level: i }, totals);
		const { events } = log.serialize();
		expect(events.length).toBeLessThan(MAX_EVENTS);
		expect(events.at(-1)![3]).toBe(MAX_EVENTS + 1);
	});

	it('keeps the totals of every retreat', () => {
		const log = new PlayLog(emptyPlayLog(), '1');
		log.endJourney(5000, totals);
		expect(log.serialize().journeys[0][0]).toBe(5);
	});
});
