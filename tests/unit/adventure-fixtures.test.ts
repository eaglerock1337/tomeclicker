import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { SNAPSHOT_NOW } from '../helpers/save-snapshot';
import { play } from '../helpers/adventure-fixtures';

// A run saved mid-fight (0005 Rollout step 4), from a seeded Game
// (tests/unit/adventure-fixtures-gen.test.ts). Frozen: never regenerate to
// make a failure go away, since a failure here means a player's save would break.
const MIDRUN = 'save-v30-zone1-midrun.json';
const read = (name: string) =>
	readFileSync(join(process.cwd(), 'tests/fixtures/saves', name), 'utf8');

const strip = (s: string) => {
	const { timestamp: _t, ...rest } = JSON.parse(s);
	return rest;
};

function load(name: string): Game {
	const game = new Game();
	const result = game.importSave(read(name));
	expect(result.error).toBeUndefined();
	expect(result.success).toBe(true);
	// Run seeds for the repeats come from here, so two loads stay comparable
	game.rng = createSeededRng(99);
	// The app checks the journal every 100 ms after a load, so entries a save
	// already meets (the act II interlude, ch2-journal-ap-bestiary) unlock on
	// load, not at whichever later tick reaches them
	game.checkStoryUnlocks();
	return game;
}

describe('adventure save fixtures (0005 Rollout)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(SNAPSHOT_NOW);
	});
	afterEach(() => vi.useRealTimers());

	describe('zone 1, run in progress', () => {
		const saved = JSON.parse(read(MIDRUN)).gameState.adventure;

		it('is a save with completions, AP and a run part-way through a fight', () => {
			expect(saved.areaCompletions['zone-1/area-1']).toBe(10);
			expect(saved.areaCompletions['zone-1/area-2']).toBeGreaterThan(0);
			expect(saved.ap).toBeGreaterThan(0);
			expect(saved.run.area).toBe('zone-1/area-2');
			expect(load(MIDRUN).adventure.getRunStatus()!.phase).toBe('fight');
		});

		it('resumes at the same elapsed point, not from the start', () => {
			const game = load(MIDRUN);
			const status = game.adventure.getRunStatus()!;
			expect(game.adventure.isRunning()).toBe(true);
			expect(status.elapsedSeconds).toBe(saved.run.elapsedSeconds);
			expect(status.area.key).toBe(saved.run.area);
			expect(status.elapsedSeconds).toBeLessThan(game.adventure.getRunEndSeconds()!);
			expect(game.adventure.serialize().run).toEqual(saved.run);
		});

		it('replays deterministically from its seed', () => {
			const a = load(MIDRUN);
			const b = load(MIDRUN);
			expect(a.adventure.getRunStatus()).toEqual(b.adventure.getRunStatus());
			const remaining = a.adventure.getRunStatus()!;
			const toEnd = a.adventure.getRunEndSeconds()! - remaining.elapsedSeconds;

			// Just short of the end, then over it: the same fights, kills and payout
			for (const game of [a, b]) {
				// Same clock for both, so story unlock timestamps (the Bestiary entry
				// unlocks on the first safe return) match
				vi.setSystemTime(SNAPSHOT_NOW);
				play(game, toEnd - 1);
				expect(game.adventure.getCompletions('zone-1/area-2')).toBe(
					saved.areaCompletions['zone-1/area-2']
				);
				play(game, 2);
				expect(game.adventure.getCompletions('zone-1/area-2')).toBe(
					saved.areaCompletions['zone-1/area-2'] + 1
				);
			}
			expect(a.adventure.getAp()).toBeGreaterThan(saved.ap);
			expect(strip(a.exportSave())).toEqual(strip(b.exportSave()));
		});

		it('replays with the saved player block even if the stats are different now', () => {
			const weak = load(MIDRUN);
			weak.setStats({ ...weak.stats, strength: 1, agility: 1, willpower: 1, endurance: 1 });
			const status = weak.adventure.getRunStatus()!;
			expect(status.maxHp).toBe(saved.run.player.maxHp);
			play(weak, weak.adventure.getRunEndSeconds()! - status.elapsedSeconds + 1);
			expect(weak.adventure.getCompletions('zone-1/area-2')).toBe(
				saved.areaCompletions['zone-1/area-2'] + 1
			);
		});
	});
});
