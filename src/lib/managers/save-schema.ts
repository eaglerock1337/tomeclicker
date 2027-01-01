/**
 * The save format: version constants and the zod schema for `gameState`
 * (design 0009). Every field has a default, so adding a field is a default,
 * a `SAVE_VERSION` minor bump, a changelog line in design/SAVE-MIGRATIONS.md
 * and a test (the snapshot in tests/unit/save-schema.test.ts enforces it).
 */

import { z } from 'zod';
import { ELEMENTS } from '#lib/config/config-loader.ts';

/**
 * `MAJOR.MINOR` of the format this build writes. Separate from the app's
 * semver, which semantic-release bumps on every release (0009 §2). Never edit
 * the table or a shipped migration step without bumping this.
 */
export const SAVE_VERSION = '3.5';

/**
 * The live save key, one per major (lead decision 2026-12-13, 0009 "A live key per major").
 * Major 1 is the original `tomeclicker_save`. A build never writes or deletes an
 * older major's key except on a hard reset: an older build served on the same origin
 * then finds its own intact (stale, never blank) save and can't see the new one.
 */
export function liveKey(major: number): string {
	return major <= 1 ? 'tomeclicker_save' : `tomeclicker_save_v${major}`;
}

/**
 * The last major from before the fresh start (0028). A save this old or older isn't
 * converted: it opens the notice, and only its early credit crosses over.
 */
export const LAST_RETIRED_MAJOR = 2;

/**
 * One slot per old major: the raw save as it was before it was first converted.
 * Write-once, so nothing later (an old build's blank autosave, an import)
 * can replace the original. A hard reset removes it.
 */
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

/** The live key of this build's major */
export const SAVE_STORAGE_KEY = liveKey(CURRENT_VERSION.major);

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

// Loose: an entry or action this build doesn't know keeps all its fields, so
// it can be written back verbatim (0009 unknown-value policy)
const StoryEntryStateSchema = z
	.object({
		id: z.string(),
		unlocked: z.boolean().default(false),
		acknowledged: z.boolean().default(false),
		timestamp: z.number().optional()
	})
	.loose();

/**
 * The story of a journey after a retreat (2.15, 0026). Null on the first journey, and for a
 * save from before 2.15 until its next retreat: nothing repeats.
 */
const StoryJourneySchema = z.object({
	/** Ids whose moment has come this journey, pop-up or not. Unknown ids round-trip */
	shown: z.array(z.string()).default(() => []),
	/** `adventure.deaths` when the journey began */
	deathsAtStart: z.number().int().min(0).default(0),
	/** Kills of every enemy when the journey began */
	killsAtStart: z.number().int().min(0).default(0),
	/** Items locked when the journey began (3.2). 0 on a journey from before: none counts as found again */
	lockedAtStart: z.number().int().min(0).default(0)
});
export type StoryJourney = z.infer<typeof StoryJourneySchema>;

/**
 * An idle action's progress. The definition (name, duration, cost) comes from
 * the game, so balance changes apply to existing saves (0009 §7).
 */
const SavedActionSchema = z
	.object({
		progress: z.number().default(0),
		isActive: z.boolean().default(false),
		// Offline progress is measured from here, so "now" is the only safe default
		lastUpdate: z.number().default(() => Date.now()),
		// Absent until a one-time action finishes; the loader only copies it when set
		completed: z.boolean().optional()
	})
	.loose();

const StatsSchema = z.object({
	strength: z.number().default(0),
	agility: z.number().default(0),
	willpower: z.number().default(0),
	endurance: z.number().default(0),
	intelligence: z.number().default(0),
	wisdom: z.number().default(0),
	strengthExp: z.number().default(0),
	agilityExp: z.number().default(0),
	willpowerExp: z.number().default(0),
	enduranceExp: z.number().default(0),
	intelligenceExp: z.number().default(0),
	wisdomExp: z.number().default(0)
});

const chance = z.number().min(0).max(1);

/**
 * A run's offhand effects at entry (0023): a shield's bands or an offhand
 * weapon's parry and follow-ups. Optional on the combat block, so a run saved
 * before 0023 loads unchanged.
 */
const OffhandSchema = z.discriminatedUnion('type', [
	z.object({
		type: z.literal('shield'),
		deflectChance: chance,
		blockChance: chance,
		blockShare: chance
	}),
	z.object({
		type: z.literal('weapon'),
		followUpBase: chance,
		followUpAttack: z.number().min(0),
		followUps: z.boolean().optional(),
		parryChance: chance,
		parryShare: chance
	})
]);

const CombatantSchema = z.object({
	maxHp: z.number().positive(),
	attack: z.number().min(0),
	defense: z.number().min(0),
	speed: z.number().min(0),
	/** Half-width of the per-hit damage roll, snapshotted at entry (0023). Absent: legacy fixed damage */
	damageRange: z.number().min(0).lt(1).optional(),
	offhand: OffhandSchema.optional(),
	/** The main hand's chance of elemental damage at entry (0024 §6). Absent: none */
	elemental: z
		.object({ element: z.enum(ELEMENTS), chance, share: z.number().positive() })
		.optional(),
	/** The amulet's chance to heal each round at entry (2.14, 0027). Absent: none */
	regen: z.object({ chance, share: chance }).optional(),
	/** The base chance to dodge from jewelry and gear at entry (3.1, 0030). Absent: none */
	dodge: chance.optional()
});

/** One item the player has found (2.4, 0017). Loose, so a newer build's per-item fields round-trip. */
const SavedItemSchema = z
	.object({
		/** Copies found, ever; those past `level` are held duplicates (0024 §1) */
		drops: z.number().int().min(0).default(0),
		/** Item level: the refine */
		level: z.number().int().min(0).default(0),
		/** Mastery EXP */
		itemExp: z.number().min(0).default(0),
		/** Found on a run and not looked at yet (2.11). Absent: seen */
		unseen: z.boolean().optional(),
		/** Owned, but not found again this run (2.13, 0024 §2). Absent: not locked */
		locked: z.boolean().optional(),
		/** Best-ever mastery EXP, for the catch-up (2.13, 0024 §2). Absent: itemExp is the best */
		bestMasteryExp: z.number().min(0).optional()
	})
	.loose();

/** An unlocked bestiary record (2.5, 0007). Loose, so a newer build's per-record fields round-trip. */
const BestiaryRecordSchema = z
	.object({
		/** Opened since it unlocked: the unread badge */
		read: z.boolean().default(false)
	})
	.loose();

/**
 * Adventure (2.2, design 0006 §8a, §10; `metEnemies` 2.3; `deaths`, `items`,
 * `loadout` and `run.stoppedAt` 2.4; AP upgrades and the bestiary 2.5, 0018,
 * 0007). The run in progress is its seed, the
 * player's combat block at its start and the seconds played: a reload replays
 * it and resumes (operator, 2026-12-14). Area keys a build doesn't know (a
 * newer build's zones) stay in the maps and round-trip.
 */
const AdventureSchema = z
	.object({
		/** Area key (`zone-1/area-3`) → won runs */
		areaCompletions: z.record(z.string(), z.number().int().min(0)).default(() => ({})),
		selectedArea: z.string().nullable().default(null),
		run: z
			.object({
				area: z.string(),
				seed: z.number().int().min(0),
				elapsedSeconds: z.number().min(0),
				player: CombatantSchema,
				secondsPerRound: z.number().positive(),
				/**
				 * Combat rules the run started under (0023), so a change to them can
				 * still replay a run paid for before it. Every 3.0 run has 4 or more.
				 */
				rules: z.number().int().min(0).optional(),
				/**
				 * The elapsed second the player stopped the run and turned for home
				 * (2.4, 0006 §15). Absent while the run isn't stopped
				 */
				stoppedAt: z.number().min(0).nullable().optional(),
				/**
				 * The phase multiplier the run started with (2.5): absent unless an
				 * AP upgrade changed it, so a run without one saves as in 2.4
				 */
				phaseMultiplier: z.number().min(0).optional(),
				/** Per-fight chance of the roaming boss at entry (2.8). Absent: none can appear */
				roamingBossChance: chance.optional(),
				/** Drop chance special worn at entry (2.9). Absent: none */
				dropBonus: z.number().min(0).optional(),
				/** The run's own length (2.14, 0027: a marathon). Absent: adventure.run.fights */
				fights: z.number().int().positive().optional()
			})
			.nullable()
			.default(null),
		/** Unspent adventure points */
		ap: z.number().min(0).default(0),
		/** Enemies the player has met (2.3, 0006 §14): `zone-1/enemy-2`, zone id and enemy id */
		metEnemies: z.array(z.string()).default(() => []),
		/** Runs that ended in a death (2.4). Older saves didn't count them: 0 */
		deaths: z.number().int().min(0).default(0),
		/** Item key → copies found, refine, mastery EXP (2.4, 0017; meanings from 0024). Jewelry has only copies (2.9). Keys a build doesn't know round-trip */
		items: z.record(z.string(), SavedItemSchema).default(() => ({})),
		/** Slot → item key (2.4, 0017) */
		loadout: z.record(z.string(), z.string()).default(() => ({})),
		/**
		 * AP earned this journey, after the AP multipliers (2.5, 0018): the
		 * retreat's AP gate
		 */
		journeyAp: z.number().min(0).default(0),
		/** The AP page is open (2.5, 0018) */
		apUnlocked: z.boolean().default(false),
		/** AP upgrade or scaler id → level (2.5, 0018). Unknown ids round-trip */
		apUpgrades: z.record(z.string(), z.number().int().min(0)).default(() => ({})),
		/** Scaler ids open for good (3.5, 0018). Unknown ids round-trip */
		learned: z.array(z.string()).default(() => []),
		/** Enemy key → kills, ever (2.5, 0007) */
		defeats: z.record(z.string(), z.number().int().min(0)).default(() => ({})),
		/** Enemy key → unlocked record (2.5, 0007) */
		bestiary: z.record(z.string(), BestiaryRecordSchema).default(() => ({})),
		/** Enemy key → claimed first-kill gear pickup (2.7, 0017). */
		gearPickupClaims: z.record(z.string(), z.boolean()).default(() => ({})),
		/** Jewelry slots opened during play that the player has looked at (2.9, 0024 §3) */
		seenSlots: z.array(z.string()).default(() => []),
		/** Stories marked read before their record unlocked (2.10, 0007) */
		readStories: z.array(z.string()).default(() => []),
		/** Zone ids whose marathon is won (2.14, 0027). Once ever: kept through retreats */
		marathonsWon: z.array(z.string()).default(() => [])
	})
	.loose();

/**
 * Lifetime records for the Statistics page (2.12, 0020 §10). Display only: nothing
 * in play reads them, and an older save starts them at 0. Loose, so a newer
 * build's records round-trip.
 */
const RecordsSchema = z
	.object({
		/** Clicks made by a tap or key press */
		taps: z.number().int().min(0).default(0),
		/** Clicks made automatically while holding */
		holdClicks: z.number().int().min(0).default(0),
		/** Of both kinds */
		criticalClicks: z.number().int().min(0).default(0),
		clickExp: z.number().min(0).default(0),
		/** Research, with Settled Mind's top-up */
		researchExp: z.number().min(0).default(0),
		adventureExp: z.number().min(0).default(0),
		/** Level → `playTimeMs` when it was first reached */
		levelTimes: z.record(z.string(), z.number().min(0)).default(() => ({}))
	})
	.loose();

export type GameRecords = z.infer<typeof RecordsSchema>;

export function emptyRecords(): GameRecords {
	return RecordsSchema.parse({});
}

const ms = z.number().min(0).default(0);

/** The play log (3.4, 0036). Display only, like the records */
export const PlayLogSchema = z.object({
	/** `playTimeMs` when the log began: 0 covers the whole game */
	sincePlayMs: z.number().min(0),
	/** Clock time (ms epoch) the log began, and its last tick */
	startedAt: z.number(),
	lastAt: z.number(),
	/** Play time between samples; doubles whenever they are thinned */
	sampleSeconds: z.number().positive(),
	ms: z.object({
		/** Play time within 2 s of a click, and within 30 s of any input */
		clicking: ms,
		engaged: ms,
		/** Closed or frozen; and hidden but still running. Neither is play time */
		away: ms,
		hidden: ms,
		/** Play time by what the idle slot held */
		research: ms,
		training: ms,
		adventure: ms,
		nothing: ms
	}),
	/** [play s, clock s since startedAt, `kind.id`, new value] */
	events: z.array(z.tuple([z.number(), z.number(), z.string(), z.union([z.number(), z.string()])])),
	/** Running totals in SAMPLE_FIELDS order (constants/play-log.ts) */
	samples: z.array(z.array(z.number())),
	/** The same totals at each retreat */
	journeys: z.array(z.array(z.number()))
});

/**
 * Knowledge (2.13, 0012 §31). Loose, so a newer build's fields round-trip, and
 * node ids this build doesn't know stay in the maps.
 */
const KnowledgeSchema = z
	.object({
		/** KP ever earned */
		earned: z.number().int().min(0).default(0),
		/** Node id → level */
		nodes: z.record(z.string(), z.number().int().min(0)).default(() => ({})),
		/** The respec the next retreat applies; null is none, {} refunds everything */
		planned: z.record(z.string(), z.number().int().min(0)).nullable().default(null)
	})
	.loose();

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
		/** EXP earned this journey (since the last retreat, 0012 §28) */
		journeyExp: z.number().default(0),
		level: z.number().min(1).default(1),
		/** upgrade id -> level; ids at level 0 are left out */
		upgrades: z.record(z.string(), z.number()).default(() => ({})),
		stats: StatsSchema.default(() => StatsSchema.parse({})),
		studyingActions: z.record(z.string(), SavedActionSchema).default(() => ({})),
		meditationActions: z.record(z.string(), SavedActionSchema).default(() => ({})),
		adventureModeUnlocked: z.boolean().default(false),
		adventureUnlockAttempted: z.boolean().default(false),
		meditationUnlocked: z.boolean().default(false),
		nameChangeUnlocked: z.boolean().default(false),
		nameChanged: z.boolean().default(false),
		story: z
			.object({
				entryStates: z.array(StoryEntryStateSchema).default(() => []),
				journey: StoryJourneySchema.nullable().default(null)
			})
			.default(() => ({ entryStates: [], journey: null })),
		/** Active play time in ms, not offline time (0010 §3) */
		playTimeMs: z.number().default(0),
		/** `playTimeMs` when the current level began (3.5, 0018). Null in an older save: counts from its load */
		levelStartMs: z.number().min(0).nullable().default(null),
		/** Ids of Notes topics the player has opened (0004): the Notes unread badge */
		seenNotes: z.array(z.string()).default(() => []),
		adventure: AdventureSchema.default(() => AdventureSchema.parse({})),
		/** Ids of upgrades the player has seen unlocked (2.4), for the "new" badges */
		seenUpgrades: z.array(z.string()).default(() => []),
		records: RecordsSchema.default(emptyRecords),
		/** Retreats so far (2.13, 0012 §31): sets the level cap and the next gate */
		retreatCount: z.number().int().min(0).default(0),
		knowledge: KnowledgeSchema.default(() => KnowledgeSchema.parse({})),
		/** KP a player of an early version is still owed (3.0, 0028): the first retreat pays it */
		earlyCredit: z.number().int().min(0).max(3).default(0),
		/** Absent in an older save: the log starts now. A broken one is dropped, never the save */
		playLog: PlayLogSchema.optional().catch(undefined)
	})
	// Integrity checks that guard against a corrupted or hand-edited save
	.refine((s) => s.exp >= 0 && s.lifetimeExp >= 0 && s.exp <= s.lifetimeExp, {
		message: 'exp must be between 0 and lifetimeExp'
	});

export type GameState = z.infer<typeof GameStateSchema>;

/** Field names `gameState` knows. Anything else in a save goes to `extra`. */
export const GAME_STATE_FIELDS: readonly string[] = Object.keys(GameStateSchema.shape);

const FirstVersionSchema = z.object({
	appVersion: z.string(),
	/** False when the save is older than this field, so it is only the earliest build on record */
	exact: z.boolean()
});
export type FirstVersion = z.infer<typeof FirstVersionSchema>;

/** The envelope around `gameState`. `extra` holds the gameState fields this build doesn't know. */
export const SaveEnvelopeSchema = z.object({
	saveVersion: z.string().default(SAVE_VERSION),
	appVersion: z.string().default(''),
	/** The build this save started on (2.12). Without it, the earliest build on record */
	firstVersion: FirstVersionSchema.optional(),
	timestamp: z.number().default(() => Date.now()),
	gameState: GameStateSchema,
	extra: z.record(z.string(), z.unknown()).optional(),
	migrations: z.array(MigrationRecordSchema).default(() => [])
});

export const ENVELOPE_FIELDS: readonly string[] = Object.keys(SaveEnvelopeSchema.shape);
