import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adventureGame, play, playUntilWins, withFixedClock } from '../helpers/adventure-fixtures';
import { GameBuilder } from '../helpers/gameFactory';

// Writes the adventure-era fixtures in tests/fixtures/saves/ by playing seeded
// games. Skipped unless GEN_FIXTURES=1: the fixtures are frozen, and
// adventure-fixtures.test.ts asserts on them. Run it only to add a new one.
const out = (name: string) => join(process.cwd(), 'tests/fixtures/saves', name);
// Tab-indented, like the other fixtures, so a diff of one is readable
const pretty = (save: string) => JSON.stringify(JSON.parse(save), null, '\t') + '\n';
const generate = process.env.GEN_FIXTURES === '1';

describe.skipIf(!generate)('generate adventure save fixtures', () => {
	it('zone 1, area 2 run in progress', () =>
		withFixedClock(() => {
			const game = adventureGame(2201);
			game.startAdventure('zone-1/area-1');
			playUntilWins(game, 'zone-1/area-1', 10);
			game.startAdventure('zone-1/area-2');
			playUntilWins(game, 'zone-1/area-2', 3);
			play(game, 20);
			expect(game.adventure.getRunStatus()!.elapsedSeconds).toBeGreaterThan(0);
			writeFileSync(out('save-adventure-v22-zone1-midrun.json'), pretty(game.exportSave()));
		}));

	it('zone 2 reached: zone 1 boss beaten', () =>
		withFixedClock(() => {
			const game = adventureGame(2202);
			for (let a = 1; a <= 5; a++) {
				const key = `zone-1/area-${a}`;
				game.startAdventure(key);
				playUntilWins(game, key, a === 5 ? 1 : 10);
			}
			// The boss win repeats the run; step out and pick zone 2's first area.
			// stop() is a no-op while preparing, so drop the run directly
			expect(game.startAdventure('zone-2/area-1')).toBe(true);
			game.adventure.abandon();
			writeFileSync(out('save-adventure-v22-zone2-reached.json'), pretty(game.exportSave()));
		}));

	it('2.1: adventure unlocked, no adventure section', () =>
		withFixedClock(() => {
			const game = new GameBuilder().withLevel(5).withExp(1e9).build();
			game.adventureModeUnlocked = true;
			const save = JSON.parse(game.exportSave());
			save.saveVersion = '2.1';
			delete save.gameState.adventure;
			writeFileSync(out('save-adventure-v21-no-adventure.json'), pretty(JSON.stringify(save)));
		}));

	it('2.3: zone 1, area 1 run in progress, mid-fight, enemies met', () =>
		withFixedClock(() => {
			const game = adventureGame(2301);
			game.startAdventure('zone-1/area-1');
			playUntilWins(game, 'zone-1/area-1', 2);
			// Into the next run, past a few fights, so some kills are paid and the save is mid-fight
			while (game.adventure.getRunStatus()!.phase !== 'fight') play(game, 1);
			while (game.adventure.getRunStatus()!.fightIndex < 3) play(game, 1);
			expect(game.adventure.getRunStatus()!.phase).toBe('fight');
			writeFileSync(out('save-adventure-v23-zone1-midfight.json'), pretty(game.exportSave()));
		}));

	it('2.4: zone 1 areas 1-2 played, enemies met, AP, a run in area 2', () =>
		withFixedClock(() => {
			const game = adventureGame(2401);
			game.autoRetry = true;
			game.startAdventure('zone-1/area-1');
			playUntilWins(game, 'zone-1/area-1', 10);
			game.startAdventure('zone-1/area-2');
			playUntilWins(game, 'zone-1/area-2', 2);
			play(game, 40);
			expect(game.adventure.getRunStatus()!.elapsedSeconds).toBeGreaterThan(0);
			writeFileSync(out('save-adventure-v24-zone1-area2.json'), pretty(game.exportSave()));
		}));
});
