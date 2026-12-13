/**
 * The save format: version constants and the zod schema for `gameState`
 * (design 0009). Every field has a default, so adding a field is a default,
 * a `SAVE_VERSION` minor bump, a changelog line in design/SAVE-MIGRATIONS.md
 * and a test (the snapshot in tests/unit/save-schema.test.ts enforces it).
 */

import { z } from 'zod';
import { BASE_CRIT_DAMAGE } from '../constants/game';

/**
 * `MAJOR.MINOR` of the format this build writes. Separate from the app's
 * semver, which semantic-release bumps on every release (0009 §2). Never edit
 * the table or a shipped migration step without bumping this.
 */
export const SAVE_VERSION = '1.0';

/** The live save. Hard reset removes only this key (0009 §6). */
export const SAVE_STORAGE_KEY = 'tomeclicker_save';

/** One slot per old major: the raw save as it was before any step ran (0009 §4). */
export function premigrationKey(major: number): string {
	return `tomeclicker_save_premigration_v${major}`;
}

export interface ParsedVersion {
	major: number;
	minor: number;
}

/** Reads `"2.1"`; null for anything else. */
export function parseSaveVersion(version: unknown): ParsedVersion | null {
	if (typeof version !== 'string') return null;
	const m = /^(\d+)\.(\d+)$/.exec(version);
	return m ? { major: Number(m[1]), minor: Number(m[2]) } : null;
}

/** Negative when a is older than b. */
export function compareSaveVersions(a: ParsedVersion, b: ParsedVersion): number {
	return a.major - b.major || a.minor - b.minor;
}

export const CURRENT_VERSION: ParsedVersion = parseSaveVersion(SAVE_VERSION)!;

/** One entry per migration step a save has been through, oldest first. */
const MigrationRecordSchema = z.object({
	from: z.string(),
	to: z.string(),
	/** ms epoch */
	at: z.number(),
	/** The build that ran the step */
	appVersion: z.string().default('')
});
export type MigrationRecord = z.infer<typeof MigrationRecordSchema>;

const StoryEntryStateSchema = z.object({
	id: z.string(),
	unlocked: z.boolean().default(false),
	acknowledged: z.boolean().default(false),
	timestamp: z.number().optional()
});

/**
 * Everything the save persists. Fields are listed in the order they appear in
 * the file. `.default()` takes a function for objects so parses never share a
 * mutable default.
 */
export const GameStateSchema = z
	.object({
		name: z.string().default('A Stranger'),
		exp: z.number().default(0),
		lifetimeExp: z.number().default(0),
		level: z.number().default(1),
		clickMultiplier: z.number().default(1),
		critChance: z.number().default(0),
		critDamage: z.number().default(BASE_CRIT_DAMAGE),
		studyingCritChance: z.number().default(0),
		upgrades: z.record(z.string(), z.any()).default(() => ({})),
		stats: z.record(z.string(), z.number()).default(() => ({})),
		studyingActions: z.record(z.string(), z.any()).default(() => ({})),
		meditationActions: z.record(z.string(), z.any()).default(() => ({})),
		idleExpRate: z.number().default(0),
		adventureModeUnlocked: z.boolean().default(false),
		adventureUnlockAttempted: z.boolean().default(false),
		meditationUnlocked: z.boolean().default(false),
		nameChangeUnlocked: z.boolean().default(false),
		nameChanged: z.boolean().default(false),
		story: z
			.object({ entryStates: z.array(StoryEntryStateSchema).default(() => []) })
			.default(() => ({ entryStates: [] }))
	})
	// Integrity checks that guard against a corrupted or hand-edited save
	.refine((s) => s.exp >= 0 && s.lifetimeExp >= 0 && s.exp <= s.lifetimeExp, {
		message: 'exp must be between 0 and lifetimeExp'
	});

export type GameState = z.infer<typeof GameStateSchema>;

/** Field names `gameState` knows. Anything else in a save goes to `extra`. */
export const GAME_STATE_FIELDS: readonly string[] = Object.keys(GameStateSchema.shape);

/** The envelope around `gameState`. `extra` holds the gameState fields this build doesn't know. */
export const SaveEnvelopeSchema = z.object({
	saveVersion: z.string().default(SAVE_VERSION),
	appVersion: z.string().default(''),
	timestamp: z.number().default(() => Date.now()),
	gameState: GameStateSchema,
	extra: z.record(z.string(), z.unknown()).optional(),
	migrations: z.array(MigrationRecordSchema).default(() => [])
});

export const ENVELOPE_FIELDS: readonly string[] = Object.keys(SaveEnvelopeSchema.shape);
