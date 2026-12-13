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

/**
 * One piece of a migration, on `gameState` alone. Returns a new object, so a
 * sub-step can be tested and reordered on its own.
 */
export type GameStateStep = (gameState: RawSave) => RawSave;

function isRecord(value: unknown): value is RawSave {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// 1.x -> 2.0 (design 0009 §8). Frozen once shipped: don't edit, add a step.
// ---------------------------------------------------------------------------

/**
 * The old loader treated null like a missing field (`||`, `??`), so a 1.x save
 * with a null in it loaded fine. Drop nulls so the schema default applies.
 */
function dropNulls(gameState: RawSave): RawSave {
	const clean = (value: unknown): unknown => {
		if (Array.isArray(value)) return value.map(clean);
		if (!isRecord(value)) return value;
		return Object.fromEntries(
			Object.entries(value)
				.filter(([, v]) => v !== null)
				.map(([k, v]) => [k, clean(v)])
		);
	};
	return clean(gameState) as RawSave;
}

/**
 * What the old validator rejected: no `name` string, no `upgrades` object. A
 * section that is present but the wrong type is a damaged save and throws, so
 * the load locks instead of defaulting it away and autosaving over the real
 * one. Absent sections just take their defaults.
 */
function checkShape(gameState: RawSave): RawSave {
	if (typeof gameState.name !== 'string') throw new Error('the save has no name');
	if (!isRecord(gameState.upgrades)) throw new Error('the save has no upgrades');
	for (const section of ['stats', 'studyingActions', 'meditationActions']) {
		if (gameState[section] !== undefined && !isRecord(gameState[section])) {
			throw new Error(`the save's ${section} is not an object`);
		}
	}
	return gameState;
}

/** The old loader read `level || 1`, so a level of 0 meant 1 */
function fixLevel(gameState: RawSave): RawSave {
	return gameState.level === 0 ? { ...gameState, level: 1 } : gameState;
}

/**
 * Upgrades were saved as their full definitions and only `currentLevel` was
 * ever read. Keep `{ id: level }`, and leave out ids at level 0 (0009 §7).
 */
function slimUpgrades(gameState: RawSave): RawSave {
	const upgrades = gameState.upgrades as RawSave; // checkShape has run
	const levels: Record<string, number> = {};
	for (const [id, upgrade] of Object.entries(upgrades)) {
		const level = isRecord(upgrade) ? upgrade.currentLevel : upgrade;
		if (typeof level === 'number' && level > 0) levels[id] = level;
	}
	return { ...gameState, upgrades: levels };
}

/**
 * The pre-rebrand stat names (ledger #2). Exactly what the old loader did on
 * every load: `agility` falls back to `dexterity`, `willpower` to
 * `intelligence`, `endurance` to `wisdom`. `intelligence` and `wisdom` also
 * name the magic stats, so in a legacy save they fill both the physical and
 * the magic stat. That ambiguity was in every legacy save the old loader
 * read, so it is kept: a player's stats don't change on conversion.
 */
function renameStats(gameState: RawSave): RawSave {
	const s = isRecord(gameState.stats) ? gameState.stats : {};
	return {
		...gameState,
		stats: {
			strength: s.strength ?? 0,
			agility: s.agility ?? s.dexterity ?? 0,
			willpower: s.willpower ?? s.intelligence ?? 0,
			endurance: s.endurance ?? s.wisdom ?? 0,
			intelligence: s.intelligence ?? 0,
			wisdom: s.wisdom ?? 0,
			strengthExp: s.strengthExp ?? 0,
			agilityExp: s.agilityExp ?? s.dexterityExp ?? 0,
			willpowerExp: s.willpowerExp ?? s.intelligenceExp ?? 0,
			enduranceExp: s.enduranceExp ?? s.wisdomExp ?? 0,
			intelligenceExp: s.intelligenceExp ?? 0,
			wisdomExp: s.wisdomExp ?? 0
		}
	};
}

/** Study action ids from before the Training -> Study rebrand (ledger #5) */
const REBRANDED_STUDY_IDS: Record<string, string> = {
	'practice-ruminate': 'study-research',
	'train-strength': 'study-athletics',
	'train-agility': 'study-kinetics',
	'train-willpower': 'study-selfdefense',
	'train-endurance': 'study-fitness'
};

/** If both ids are present the current one wins, as it did in the old loader. */
function remapActionIds(gameState: RawSave): RawSave {
	if (!isRecord(gameState.studyingActions)) return gameState;
	const actions = { ...gameState.studyingActions };
	for (const [oldId, newId] of Object.entries(REBRANDED_STUDY_IDS)) {
		if (!(oldId in actions)) continue;
		if (!actions[newId]) actions[newId] = actions[oldId];
		delete actions[oldId];
	}
	return { ...gameState, studyingActions: actions };
}

/**
 * Actions were saved as full definitions and only these four fields were ever
 * read back. A field that is absent stays absent, and takes its default.
 */
function slimActions(gameState: RawSave): RawSave {
	const slim = (map: unknown): RawSave => {
		const out: RawSave = {};
		if (!isRecord(map)) return out;
		for (const [id, action] of Object.entries(map)) {
			if (!isRecord(action)) continue;
			const kept: RawSave = {};
			for (const key of ['progress', 'isActive', 'lastUpdate', 'completed']) {
				if (action[key] !== undefined) kept[key] = action[key];
			}
			out[id] = kept;
		}
		return out;
	};
	return {
		...gameState,
		studyingActions: slim(gameState.studyingActions),
		meditationActions: slim(gameState.meditationActions)
	};
}

/**
 * Recalculated from upgrades, level and stats at the end of every load, so
 * the saved values were never read. Dropped explicitly so they don't land in
 * `extra` and get carried forever.
 */
function dropDerived(gameState: RawSave): RawSave {
	const { clickMultiplier: _click, idleExpRate: _idle, ...rest } = gameState;
	return rest;
}

/**
 * The sub-steps of 1.x -> 2.0, in order. They are separate so another can
 * slot in: a step that rewrites upgrade levels belongs right after
 * `slimUpgrades`, where levels are plain numbers.
 */
export const V1_TO_V2_STEPS: GameStateStep[] = [
	dropNulls,
	checkShape,
	fixLevel,
	slimUpgrades,
	renameStats,
	remapActionIds,
	slimActions,
	dropDerived
];

/**
 * Pure: works on a copy, reads no clock and no game config. The envelope's
 * `version` becomes `saveVersion`; `appVersion` is stamped by the build that
 * writes the converted save.
 */
export function v1ToV2(save: RawSave): RawSave {
	const { version: _legacyVersion, gameState, ...envelope } = structuredClone(save);
	let state: RawSave = isRecord(gameState) ? gameState : {};
	for (const step of V1_TO_V2_STEPS) state = step(state);
	return { ...envelope, saveVersion: '2.0', gameState: state };
}

/** Keyed by the major version the step starts from. */
export const MIGRATIONS: Record<number, MigrationStep> = {
	1: v1ToV2
};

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
