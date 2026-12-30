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

/** Keyed by the major version the step starts from. Majors 1 and 2 have none: see earlyCredit */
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

// ---------------------------------------------------------------------------
// The fresh start (0028): a 1.x or 2.x save isn't converted. The only thing
// read from it is how far it got.
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** How many of `key` an old save's map holds; 0 for anything that isn't a count */
function countOf(map: unknown, key: string): number {
	const value = isRecord(map) ? map[key] : 0;
	return typeof value === 'number' && value > 0 ? value : 0;
}

/**
 * The KP an old save earns for having played early (operator, 2026-12-30): 3 for a
 * retreat or a megarat defeat, 2 for Penn Station open or entered, 1 for any won
 * run, else 0. Takes the raw string and never throws: a damaged save earns what
 * can still be read. The ids and counts are written out because old saves never change.
 */
export function earlyCredit(raw: string): number {
	let save: unknown;
	try {
		save = JSON.parse(raw);
	} catch {
		return 0;
	}
	const state = isRecord(save) ? save.gameState : null;
	if (!isRecord(state)) return 0;
	const adventure = isRecord(state.adventure) ? state.adventure : {};
	const { areaCompletions: wins, defeats, apUpgrades, run, metEnemies } = adventure;

	// Kills count since 2.5. Before that a win at Penn Station, the megarat's area, tells
	const megarat = countOf(defeats, 'zone-1/boss') + countOf(wins, 'zone-1/area-5');
	if (countOf(state, 'retreatCount') + megarat > 0) return 3;

	const entered =
		(isRecord(run) && run.area === 'zone-1/area-5') ||
		(Array.isArray(metEnemies) && metEnemies.includes('zone-1/boss'));
	// Ten wins in the area before it opened it, two fewer per level of shortcuts
	const needed = 10 - 2 * countOf(apUpgrades, 'shortcuts');
	if (entered || countOf(wins, 'zone-1/area-4') >= needed) return 2;

	const won = isRecord(wins) && Object.keys(wins).some((area) => countOf(wins, area) > 0);
	return won ? 1 : 0;
}
