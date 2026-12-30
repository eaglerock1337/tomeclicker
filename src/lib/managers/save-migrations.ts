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
 * Design 0015 Variant B: fewer, bigger levels. Each upgrade's level count
 * shrinks while its per-level effect grows, so the maximum effect is
 * unchanged. The table is fixed here, not read from the live YAML, because a
 * shipped step must keep converting old saves the same way when the YAML is
 * tuned later. `from` is the 1.0 maximum, `to` the 2.0 maximum.
 *
 * Divisor = from / to: 5 for 50 -> 10 levels, 10 for 50 -> 5, 4 for 20 -> 5.
 * Upgrades not listed (Discipline, Breakthrough, Settled Mind, unknown ids)
 * keep their level.
 */
const VARIANT_B_LEVELS: Record<string, { from: number; to: number }> = {
	'click-power': { from: 50, to: 10 },
	'critical-clicks': { from: 50, to: 5 },
	'devastating-click': { from: 50, to: 5 },
	'click-mastery': { from: 20, to: 5 },
	'research-power': { from: 50, to: 10 },
	'research-speed': { from: 50, to: 5 },
	'focus-flow': { from: 50, to: 5 },
	'intense-thoughts': { from: 50, to: 5 },
	'research-mastery': { from: 20, to: 5 },
	'studying-power': { from: 50, to: 10 },
	'studying-speed': { from: 50, to: 5 },
	'studying-efficiency': { from: 50, to: 5 },
	'perfect-form': { from: 50, to: 5 },
	'devastating-studying': { from: 50, to: 5 },
	'studying-mastery': { from: 20, to: 5 }
};

/**
 * Rescales saved upgrade levels to Variant B (0015). Rounds to the nearest
 * level, but a level above 0 never rounds down to 0 (judgement call: a
 * purchase must not vanish; the player has at most a fraction of a level of
 * extra effect), and the result is capped at the new maximum. Runs right
 * after `slimUpgrades`, so levels are plain numbers.
 */
function rescaleUpgradesVariantB(gameState: RawSave): RawSave {
	if (!isRecord(gameState.upgrades)) return gameState;
	const levels: Record<string, unknown> = {};
	for (const [id, level] of Object.entries(gameState.upgrades)) {
		const rule = VARIANT_B_LEVELS[id];
		if (!rule || typeof level !== 'number' || !(level > 0)) {
			levels[id] = level;
			continue;
		}
		const scaled = Math.round(level / (rule.from / rule.to));
		levels[id] = Math.min(rule.to, Math.max(1, scaled));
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
	const {
		clickMultiplier: _click,
		idleExpRate: _idle,
		critChance: _crit,
		critDamage: _critDamage,
		studyingCritChance: _studyingCrit,
		...rest
	} = gameState;
	return rest;
}

/**
 * What 2.0 knows, frozen here so the step stays pure. A major migration clears
 * every unknown value (0009), which is how a field or id can be deleted in a
 * major: a 1.x save's leftovers are dropped, not carried into 2.x forever. Every
 * future `vNToVN+1` does the same with its own snapshot. An id that only a
 * later 2.x adds can't be in a 1.x save, so a snapshot of 2.0 is enough.
 */
export const V2_KNOWN = {
	envelope: ['saveVersion', 'appVersion', 'timestamp', 'gameState', 'migrations'],
	gameState: [
		'name',
		'exp',
		'lifetimeExp',
		'level',
		'upgrades',
		'stats',
		'studyingActions',
		'meditationActions',
		'adventureModeUnlocked',
		'adventureUnlockAttempted',
		'meditationUnlocked',
		'nameChangeUnlocked',
		'nameChanged',
		'story',
		'playTimeMs',
		'seenNotes'
	],
	upgrades: [
		'click-power',
		'critical-clicks',
		'devastating-click',
		'click-mastery',
		'research-power',
		'research-speed',
		'focus-flow',
		'intense-thoughts',
		'research-mastery',
		'studying-power',
		'studying-speed',
		'studying-efficiency',
		'perfect-form',
		'devastating-studying',
		'studying-mastery',
		'discipline',
		'breakthrough',
		'settled-mind'
	],
	studyingActions: [
		'study-research',
		'study-athletics',
		'study-kinetics',
		'study-selfdefense',
		'study-fitness'
	],
	meditationActions: ['disassociate'],
	story: [
		'ch1-awakening',
		'ch1-discipline',
		'ch1-level2',
		'ch1-level3',
		'ch1-first-stat',
		'ch1-breakthrough',
		'ch1-settled-mind',
		'ch1-level4',
		'ch1-stats-unlocked',
		'ch1-name-set',
		'ch2-adventure-unlock'
	]
};

/** Keeps only the entries of `map` whose key 2.0 knows. When 2.0 knows an id, its value wins as is. */
function onlyKnown(map: unknown, known: string[]): RawSave {
	if (!isRecord(map)) return {};
	return Object.fromEntries(Object.entries(map).filter(([id]) => known.includes(id)));
}

function dropUnknown(gameState: RawSave): RawSave {
	const out: RawSave = Object.fromEntries(
		Object.entries(gameState).filter(([key]) => V2_KNOWN.gameState.includes(key))
	);
	out.upgrades = onlyKnown(out.upgrades, V2_KNOWN.upgrades);
	out.studyingActions = onlyKnown(out.studyingActions, V2_KNOWN.studyingActions);
	out.meditationActions = onlyKnown(out.meditationActions, V2_KNOWN.meditationActions);
	if (isRecord(out.story) && Array.isArray(out.story.entryStates)) {
		out.story = {
			...out.story,
			entryStates: out.story.entryStates.filter(
				(e) => isRecord(e) && typeof e.id === 'string' && V2_KNOWN.story.includes(e.id)
			)
		};
	}
	return out;
}

/**
 * The sub-steps of 1.x -> 2.0, in order. They are separate so another can
 * slot in. `rescaleUpgradesVariantB` sits right after `slimUpgrades`, where
 * levels are plain numbers.
 */
export const V1_TO_V2_STEPS: GameStateStep[] = [
	dropNulls,
	checkShape,
	fixLevel,
	slimUpgrades,
	rescaleUpgradesVariantB,
	renameStats,
	remapActionIds,
	slimActions,
	dropDerived,
	dropUnknown
];

/**
 * Pure: works on a copy, reads no clock and no game config. The envelope's
 * `version` becomes `saveVersion`; `appVersion` is stamped by the build that
 * writes the converted save. Clears unknown values, per the rule above.
 */
export function v1ToV2(save: RawSave): RawSave {
	const { gameState, ...envelope } = structuredClone(save);
	let state: RawSave = isRecord(gameState) ? gameState : {};
	for (const step of V1_TO_V2_STEPS) state = step(state);
	// Unknown envelope fields (and the legacy `version`, and `extra`) go too
	const known = Object.fromEntries(
		Object.entries(envelope).filter(([key]) => V2_KNOWN.envelope.includes(key))
	);
	return { ...known, saveVersion: '2.0', gameState: state };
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

// ---------------------------------------------------------------------------
// Minor steps within 2.x. Additive, so not recorded in `migrations` (0009):
// the schema's defaults fill new fields, and a step here seeds the ones whose
// value an older save implies. Frozen once shipped, like the major steps.
// ---------------------------------------------------------------------------

/**
 * 2.4 → 2.5 (AP upgrades 0018, bestiary 0007), on `gameState.adventure`. Seeds
 * only fields the save lacks:
 * - `defeats`: 1 for each met enemy, and `bestiary`: each of them unlocked,
 *   unread (operator, 2026-12-16). Met isn't defeated, but older saves didn't
 *   count kills, and a met enemy has almost always been beaten. A roaming
 *   boss gets a record only if its zone boss is met too, the rule new play
 *   keeps (`unlockRecords`); its defeat waits for the next safe return.
 * - `journeyAp`: the unspent AP. Nothing spent AP before 2.5 and nobody has
 *   retreated, so it is every AP earned.
 * - `apUnlocked`: the save has earned AP.
 */
export function v24ToV25Adventure(adventure: RawSave): RawSave {
	const out = { ...adventure };
	const met = Array.isArray(adventure.metEnemies)
		? adventure.metEnemies.filter((key): key is string => typeof key === 'string')
		: [];
	if (out.defeats === undefined) out.defeats = Object.fromEntries(met.map((key) => [key, 1]));
	if (out.bestiary === undefined) {
		const metSet = new Set(met);
		// Keys are `zone/enemy` (areas.ts's enemyKey); string-matched
		// here because a migration step takes no game config.
		const recorded = met.filter((key) => {
			if (!key.endsWith('/roaming-boss')) return true;
			return metSet.has(key.slice(0, -'roaming-boss'.length) + 'boss');
		});
		out.bestiary = Object.fromEntries(recorded.map((key) => [key, { read: false }]));
	}
	const ap = typeof adventure.ap === 'number' && adventure.ap > 0 ? adventure.ap : 0;
	if (out.journeyAp === undefined) out.journeyAp = ap;
	if (out.apUnlocked === undefined) out.apUnlocked = ap > 0;
	return out;
}

/**
 * 2.14 (0027): marathons. A save that had zone 2 open (one zone 1 boss area win
 * opened it) keeps it for this journey, and what it had killed keeps its story
 * order, which the roaming boss now joins. Values already there win.
 */
export function v213ToV214Adventure(adventure: Record<string, unknown>): Record<string, unknown> {
	const { areaCompletions, defeats } = adventure;
	const bossWins = isRecord(areaCompletions) ? areaCompletions['zone-1/area-5'] : 0;
	return {
		keptZones: typeof bossWins === 'number' && bossWins > 0 ? ['zone-2'] : [],
		keptStories: isRecord(defeats) ? Object.keys(defeats) : [],
		...adventure
	};
}
