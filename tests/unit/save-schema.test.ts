import { describe, it, expect } from 'vitest';
import {
	ENVELOPE_FIELDS,
	GAME_STATE_FIELDS,
	SAVE_VERSION,
	parseSaveVersion
} from '#lib/managers/save-schema.ts';

describe('save schema (0009 §1)', () => {
	// The field-name snapshot. If this fails you added, removed or renamed a saved
	// field. Follow 0009 §1: an additive change bumps the minor, a breaking one
	// bumps the major and needs a migration step and a fixture. Then update
	// SAVE_VERSION, this snapshot and the format changelog in design/SAVE-MIGRATIONS.md
	// together. Never change a field and just update the snapshot.
	it('lists the same fields as the SAVE_VERSION it ships with', () => {
		expect({
			saveVersion: SAVE_VERSION,
			envelope: [...ENVELOPE_FIELDS],
			gameState: [...GAME_STATE_FIELDS]
		}).toMatchInlineSnapshot(`
			{
			  "envelope": [
			    "saveVersion",
			    "appVersion",
			    "firstVersion",
			    "timestamp",
			    "gameState",
			    "extra",
			    "migrations",
			  ],
			  "gameState": [
			    "name",
			    "exp",
			    "lifetimeExp",
			    "journeyExp",
			    "level",
			    "upgrades",
			    "stats",
			    "studyingActions",
			    "meditationActions",
			    "adventureModeUnlocked",
			    "adventureUnlockAttempted",
			    "meditationUnlocked",
			    "nameChangeUnlocked",
			    "nameChanged",
			    "story",
			    "playTimeMs",
			    "levelStartMs",
			    "seenNotes",
			    "adventure",
			    "seenUpgrades",
			    "records",
			    "retreatCount",
			    "knowledge",
			    "earlyCredit",
			    "playLog",
			  ],
			  "saveVersion": "3.6",
			}
		`);
	});

	it('uses MAJOR.MINOR', () => {
		expect(parseSaveVersion(SAVE_VERSION)).not.toBeNull();
		expect(parseSaveVersion('2')).toBeNull();
		expect(parseSaveVersion('2.0.1')).toBeNull();
		expect(parseSaveVersion(2)).toBeNull();
	});
});
