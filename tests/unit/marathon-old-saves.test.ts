import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';
import { SAVE_VERSION } from '#lib/managers/save-schema.ts';

import { withFixedClock } from '../helpers/adventure-fixtures';

// 2.14 (0027): saves from before marathons, frozen fixtures
const load = (file: string, edit: (save: any) => void = () => {}) =>
	withFixedClock(() => {
		const save = JSON.parse(
			readFileSync(join(process.cwd(), 'tests/fixtures/saves', file), 'utf8')
		);
		edit(save);
		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		return { game, save };
	});

describe('saves from before marathons', () => {
	it('before zone 2: nothing kept, no marathon won', () => {
		const { game, save } = load('save-v29-zone1-no-boss.json');
		const out = JSON.parse(game.exportSave());
		expect(out.saveVersion).toBe(SAVE_VERSION);
		expect(out.gameState.adventure).toMatchObject({
			keptZones: [],
			marathonsWon: [],
			areaCompletions: save.gameState.adventure.areaCompletions
		});
		expect(game.adventure.isZoneOpen('zone-2')).toBe(false);
	});

	it('zone 2 open: it stays open and areas 1-4 are not held, until a retreat', () => {
		const { game } = load('save-adventure-v22-zone2-reached.json');
		expect(game.adventure.isZoneOpen('zone-2')).toBe(true);
		expect(game.adventure.serialize().keptZones).toEqual(['zone-2']);
		expect(game.adventure.isMarathonWon('zone-1')).toBe(false);
		game.adventure.resetJourney();
		expect(game.adventure.isZoneOpen('zone-2')).toBe(false);
	});

	it('keeps the roaming boss record, kills and stories; he waits for the marathon', () => {
		const { game, save } = load('save-v29-zone1-bosses-beaten.json');
		const before = save.gameState.adventure;
		const after = game.adventure.serialize();
		expect(after.defeats).toEqual(before.defeats);
		expect(after.bestiary).toEqual(before.bestiary);
		expect(after.items).toEqual(before.items);
		expect(after.metEnemies).toEqual(before.metEnemies);
		expect(after.keptStories).toContain('zone-1/roaming-boss');
		expect(game.adventure.isMarathonWon('zone-1')).toBe(false);
	});

	it('after a retreat: zone 2 is not kept, and nothing it earned is lost', () => {
		const { game, save } = load('save-v29-zone1-bosses-beaten.json', (s) => {
			// What a retreat leaves: no wins, no run, the kills and records kept
			s.saveVersion = '2.13';
			Object.assign(s.gameState, { retreatCount: 1 });
			Object.assign(s.gameState.adventure, { areaCompletions: {}, run: null });
		});
		expect(game.adventure.serialize().keptZones).toEqual([]);
		expect(game.adventure.isZoneOpen('zone-2')).toBe(false);
		expect(game.adventure.serialize().defeats).toEqual(save.gameState.adventure.defeats);
	});

	it.each([
		'save-adventure-v22-zone1-midrun.json',
		'save-adventure-v23-zone1-midfight.json',
		'save-adventure-v24-zone1-area2.json'
	])('mid-run (%s): the run replays without the new rules', (file) => {
		const { game, save } = load(file);
		const run = game.adventure.serialize().run!;
		expect(run).toEqual({ ...save.gameState.adventure.run, secondsPerRound: 2.5 });
		expect(run.player.regen).toBeUndefined();
		expect(game.adventure.getRunStatus()!.fights).toBe(12);
	});
});
