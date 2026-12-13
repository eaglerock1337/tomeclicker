/**
 * Ordered save migrations (design 0009 §4).
 *
 * Each step is pure: raw envelope JSON in, raw envelope JSON out, no clock,
 * no storage, no game config. A shipped step is never edited, because it
 * must keep converting old saves exactly as it did when it shipped. A change
 * after that is a new step.
 */

import { parseSaveVersion, type MigrationRecord } from './save-schema';

/** Untyped JSON, because a step runs before any schema applies. */
export type RawSave = Record<string, unknown>;

/** Converts `N.x` to `N+1.0`. */
export type MigrationStep = (save: RawSave) => RawSave;

/** Keyed by the major version the step starts from. */
export const MIGRATIONS: Record<number, MigrationStep> = {};

export interface MigrationOutcome {
	save: RawSave;
	/** One record per step that ran */
	history: MigrationRecord[];
}

/**
 * Steps `save` from `fromVersion` to `toMajor`. Throws if a step is missing
 * or throws; the caller leaves the stored save alone in that case.
 */
export function runMigrations(
	save: RawSave,
	fromVersion: string,
	toMajor: number,
	steps: Record<number, MigrationStep>,
	appVersion: string
): MigrationOutcome {
	const parsed = parseSaveVersion(fromVersion);
	if (!parsed) throw new Error(`Unreadable save version "${fromVersion}"`);

	const history: MigrationRecord[] = [];
	let current = save;
	let version = fromVersion;
	for (let major = parsed.major; major < toMajor; major++) {
		const step = steps[major];
		if (!step) throw new Error(`No migration from save version ${major}.x`);
		current = step(current);
		const to = `${major + 1}.0`;
		history.push({ from: version, to, at: Date.now(), appVersion });
		version = to;
	}
	return { save: current, history };
}
