import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';
import { LAST_RETIRED_MAJOR, SAVE_VERSION, SaveEnvelopeSchema } from '#lib/managers/save-schema.ts';
import { withFixedClock } from '../helpers/adventure-fixtures';

// Every save ever kept as a fixture (tests/fixtures/saves/README.md). One from before the
// fresh start opens the notice with its credit (0028); any later one must load, whatever
// the current version. Fixtures are never deleted.
const dir = join(process.cwd(), 'tests/fixtures/saves');
const read = (file: string) => readFileSync(join(dir, file), 'utf8');
const fixtures = readdirSync(dir).filter((f) => f.endsWith('.json'));
const majorOf = (file: string) => Number(JSON.parse(read(file)).saveVersion?.split('.')[0] ?? 1);
const retired = fixtures.filter((file) => majorOf(file) <= LAST_RETIRED_MAJOR);
const kept = fixtures.filter((file) => !retired.includes(file));

/** KP each old save earns: a new fixture needs its line */
const CREDIT: Record<string, number> = {
	'save-level-2.json': 0,
	'save-level-3.json': 0,
	'save-adventure-unlocked.json': 0,
	'save-synthetic-legacy.json': 0,
	'save-adventure-v21-no-adventure.json': 0,
	'save-adventure-v22-zone1-midrun.json': 1,
	'save-adventure-v23-zone1-midfight.json': 1,
	'save-adventure-v24-zone1-area2.json': 1,
	'save-v29-zone1-no-boss.json': 1,
	'save-adventure-v22-zone2-reached.json': 3,
	'save-v29-zone1-bosses-beaten.json': 3
};

const strip = (save: string) => {
	const { timestamp: _t, ...rest } = JSON.parse(save);
	return rest;
};

afterEach(() => vi.useRealTimers());

it('has old and new saves to check', () => {
	expect(retired.slice().sort()).toEqual(Object.keys(CREDIT).sort());
	expect(kept.length).toBeGreaterThan(0);
});

it.each(retired)('%s opens the notice with its credit, and stays as it is', (file) => {
	const game = new Game();
	const before = strip(game.exportSave());
	const result = game.importSave(read(file));
	expect(result).toMatchObject({ success: false, freshStart: true });
	expect(result.error).toBeUndefined();
	expect(game.freshStart).toEqual({ credit: CREDIT[file], raw: read(file), imported: true });
	expect(strip(game.exportSave())).toEqual(before);
});

describe.each(kept)('%s', (file) => {
	const load = (raw: string) => {
		const game = new Game();
		expect(game.importSave(raw)).toEqual({ success: true });
		return game;
	};

	it('loads and exports a valid current save', () => {
		const saved = JSON.parse(load(read(file)).exportSave());
		expect(saved.saveVersion).toBe(SAVE_VERSION);
		expect(SaveEnvelopeSchema.safeParse(saved).success).toBe(true);
	});

	it('survives an export and re-import unchanged', () =>
		withFixedClock(() => {
			const once = load(read(file)).exportSave();
			expect(strip(load(once).exportSave())).toEqual(strip(once));
		}));
});
