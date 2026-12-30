import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	adventureGame,
	grantAutoRetry,
	play,
	playUntilWins,
	withFixedClock
} from '../helpers/adventure-fixtures';

// Writes the played fixtures in tests/fixtures/saves/ from seeded games. Skipped unless
// GEN_FIXTURES=1: the fixtures are frozen, and adventure-fixtures.test.ts asserts on them.
// Run it only to add a new one. The 2.x ones came from the builds of their time.
const out = (name: string) => join(process.cwd(), 'tests/fixtures/saves', name);
// Tab-indented, like the other fixtures, so a diff of one is readable
const pretty = (save: string) => JSON.stringify(JSON.parse(save), null, '\t') + '\n';
const generate = process.env.GEN_FIXTURES === '1';

describe.skipIf(!generate)('generate adventure save fixtures', () => {
	it('3.0: zone 1, area 2 run in progress', () =>
		withFixedClock(() => {
			const game = adventureGame(3001);
			grantAutoRetry(game);
			game.startAdventure('zone-1/area-1');
			playUntilWins(game, 'zone-1/area-1', 10);
			game.startAdventure('zone-1/area-2');
			playUntilWins(game, 'zone-1/area-2', 3);
			// Past the recovery, into the next run and a few fights deep
			while (game.adventure.getRunStatus()!.phase !== 'prepare') play(game, 1);
			while (game.adventure.getRunStatus()!.fightIndex < 3) play(game, 1);
			expect(game.adventure.getRunStatus()!.phase).toBe('fight');
			writeFileSync(out('save-v30-zone1-midrun.json'), pretty(game.exportSave()));
		}));
});
