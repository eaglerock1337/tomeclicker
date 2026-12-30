import {
	CURRENT_VERSION,
	ENVELOPE_FIELDS,
	GAME_STATE_FIELDS,
	SaveEnvelopeSchema,
	SAVE_STORAGE_KEY,
	SAVE_VERSION,
	compareSaveVersions,
	liveKey,
	parseSaveVersion,
	premigrationKey,
	type FirstVersion,
	type GameState,
	type MigrationRecord
} from './save-schema';
import {
	MIGRATIONS,
	runMigrations,
	v213ToV214Adventure,
	v24ToV25Adventure,
	type MigrationStep,
	type RawSave
} from './save-migrations';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { owedKnowledge } from '#lib/utils/knowledge.ts';

export type { GameState } from './save-schema';

/**
 * Dependencies required by SaveManager
 */
export interface SaveManagerDependencies {
	/**
	 * Get current game state snapshot for saving
	 */
	getGameState: () => GameState;

	/**
	 * Load game state from save data
	 */
	loadGameState: (state: GameState) => void;

	/** The running build's version, recorded in the envelope and the migration history */
	appVersion?: string;
}

/**
 * Result of save operation
 */
export interface SaveResult {
	success: boolean;
	error?: string;
	/** Nothing was written because this tab isn't the writer (setWritesPaused); not a failure to report */
	skipped?: boolean;
}

/**
 * Result of load operation
 */
export interface LoadResult {
	success: boolean;
	state?: GameState;
	error?: string;
	warning?: string;
	/** When the loaded save was written (its envelope timestamp, ms epoch) */
	savedAt?: number;
}

/**
 * Why the live save was left alone (0009 §4, §5). While set, nothing writes
 * the live save key: a failed load must never be followed by an autosave of a
 * blank game over the player's real save.
 */
export interface SaveProblem {
	kind: 'unreadable' | 'migration-failed' | 'newer-major';
	message: string;
}

/** What Settings shows, read-only, so a conversion can be verified in the app */
export interface SaveInfo {
	saveVersion: string;
	/** The running build */
	appVersion: string;
	/** The build the save started on, or the earliest on record */
	firstVersion: FirstVersion;
	migrations: MigrationRecord[];
	/** The key this build reads and writes */
	liveKey: string;
	/** The live key of each older major, which this build never writes (0009, "As built") */
	legacySaves: Array<{ key: string; exists: boolean }>;
	/** One per old major this build migrates from */
	premigrationCopies: Array<{ key: string; exists: boolean }>;
}

const NEWER_MAJOR_MESSAGE = 'this save is from a newer version of tomeclicker. reload to update.';

/**
 * Storage backend abstraction for testing and future cloud storage
 */
export interface StorageBackend {
	setItem(key: string, value: string): void;
	getItem(key: string): string | null;
	removeItem(key: string): void;
}

/**
 * LocalStorage implementation of StorageBackend
 */
export class LocalStorageBackend implements StorageBackend {
	setItem(key: string, value: string): void {
		if (typeof localStorage === 'undefined') return;
		localStorage.setItem(key, value);
	}

	getItem(key: string): string | null {
		if (typeof localStorage === 'undefined') return null;
		return localStorage.getItem(key);
	}

	removeItem(key: string): void {
		if (typeof localStorage === 'undefined') return;
		localStorage.removeItem(key);
	}
}

/** What a save carries besides `gameState` once the manager has read it */
interface SaveContext {
	/** The version the next write claims: never older than the save's own (0009 §1) */
	saveVersion: string;
	/** Null for a game this build started */
	firstVersion: FirstVersion | null;
	migrations: MigrationRecord[];
	/** gameState fields this build doesn't know, written back on every save (0009 §3) */
	extra: Record<string, unknown>;
	/** Top-level envelope fields this build doesn't know, written back the same way */
	envelopeExtra: Record<string, unknown>;
}

type ReadOutcome =
	| {
			ok: true;
			state: GameState;
			context: SaveContext;
			migratedFrom: number | null;
			savedAt: number;
	  }
	| { ok: false; error: string; problem: SaveProblem };

/** The first format with AP upgrades and the bestiary */
const V25 = { major: 2, minor: 5 };
/** The first format with a per-run combat clock */
const V26 = { major: 2, minor: 6 };
/** The first format with independent Bestiary pickup claims. */
const V27 = { major: 2, minor: 7 };
const V214 = { major: 2, minor: 14 };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const INVALID_FORMAT =
	'invalid save format. expected JSON with a save version and gameState fields.';
const VALIDATION_FAILED = 'save data validation failed. data may be corrupted.';

/**
 * Manages game save/load operations with support for multiple storage backends.
 * Reads a save in four stages (0009 §4): parse the envelope, migrate if its
 * major is old, validate against the schema, then hand the state to the game.
 */
const PAUSED_RESULT: SaveResult = {
	success: false,
	skipped: true,
	error: 'not saved: tomeclicker is open in another tab.'
};

const newContext = (): SaveContext => ({
	saveVersion: SAVE_VERSION,
	firstVersion: null,
	migrations: [],
	extra: {},
	envelopeExtra: {}
});

export class SaveManager {
	private context = newContext();
	private problem: SaveProblem | null = null;
	/** The stored string that failed to load, so Export save can still hand it over */
	private rawStored: string | null = null;
	/** Set while another tab holds the single-writer lock */
	private writesPaused = false;

	/** Another tab plays and saves; this one only shows the save */
	get paused(): boolean {
		return this.writesPaused;
	}

	constructor(
		private deps: SaveManagerDependencies,
		private storage: StorageBackend = new LocalStorageBackend(),
		private steps: Record<number, MigrationStep> = MIGRATIONS
	) {}

	/**
	 * Export current game state as JSON string
	 * @returns JSON string containing the save envelope
	 */
	exportSave(): string {
		// A save that failed to load is still the player's: export it untouched,
		// not the blank game that replaced it.
		if (this.problem && this.rawStored !== null) return this.rawStored;

		const hasExtra = Object.keys(this.context.extra).length > 0;
		return JSON.stringify({
			// Unknown values first, so a known field can never be shadowed (0009)
			...this.context.envelopeExtra,
			saveVersion: this.context.saveVersion,
			appVersion: this.deps.appVersion ?? '',
			firstVersion: this.firstVersion(),
			timestamp: Date.now(),
			gameState: this.deps.getGameState(),
			...(hasExtra ? { extra: this.context.extra } : {}),
			migrations: this.context.migrations
		});
	}

	/**
	 * Import save from JSON string. Never writes the live save: a bad import
	 * leaves everything as it was.
	 * @param saveString - JSON save data
	 * @returns Load result with success status and optional warning/error
	 */
	importSave(saveString: string): LoadResult {
		const outcome = this.readSave(saveString);
		if (!outcome.ok) return { success: false, error: outcome.error };

		// An explicit import is the player's way out of a locked save
		this.commit(outcome.context);
		return { success: true, state: outcome.state };
	}

	/**
	 * Save current game state to storage backend
	 * @returns Save result with success status
	 */
	saveToStorage(): SaveResult {
		if (this.writesPaused) return PAUSED_RESULT;
		if (this.problem) {
			return {
				success: false,
				error: `saving is paused so your stored save isn't overwritten. ${this.problem.message}`
			};
		}
		try {
			this.storage.setItem(SAVE_STORAGE_KEY, this.exportSave());
			return { success: true };
		} catch (error) {
			return {
				success: false,
				error: `failed to save to storage: ${error}`
			};
		}
	}

	/**
	 * Load game state from storage backend. Reads this build's live key; if it
	 * has none, reads an older major's key, converts it in memory and then
	 * writes the new live key. The older key is never written or deleted, so an
	 * older build on the same origin still finds its own save. On any failure
	 * the stored save is left untouched and saving is paused until an import or
	 * a hard reset.
	 * @returns Load result with success status
	 */
	loadFromStorage(): LoadResult {
		let saveString: string | null = null;
		try {
			saveString = this.storage.getItem(SAVE_STORAGE_KEY);
			let fromOlderKey = false;
			for (let major = CURRENT_VERSION.major - 1; !saveString && major >= 1; major--) {
				saveString = this.storage.getItem(liveKey(major));
				fromOlderKey = saveString !== null;
			}
			if (!saveString) {
				return {
					success: false,
					error: 'no save data found in storage.'
				};
			}

			const outcome = this.readSave(saveString);
			if (!outcome.ok) {
				this.lock(outcome.problem, saveString);
				return { success: false, error: outcome.error };
			}

			this.commit(outcome.context);
			if (outcome.migratedFrom !== null) this.keepOriginal(outcome.migratedFrom, saveString);
			this.deps.loadGameState(outcome.state);
			// The converted save goes to the new key only once the game has loaded it
			if (fromOlderKey) this.saveToStorage();
			return { success: true, state: outcome.state, savedAt: outcome.savedAt };
		} catch (error) {
			// Hydrating the game threw: the stored string is fine, so keep it that way
			if (saveString) this.pauseAfterFailedLoad(saveString, error);
			return {
				success: false,
				error: `failed to load from storage: ${error}`
			};
		}
	}

	/**
	 * The game threw while loading a save the manager had accepted. Pause saving
	 * so a half-loaded game can't autosave over the player's save.
	 */
	pauseAfterFailedLoad(raw: string, error: unknown): void {
		this.lock({ kind: 'unreadable', message: `the save could not be loaded: ${error}` }, raw);
	}

	/**
	 * Remove every version of the save (hard reset, 0009 §6): the live save,
	 * the older majors' live saves and the pre-migration copies. Only
	 * `tomeclicker_config` stays: it is settings, not a save.
	 */
	clearSave(): void {
		if (this.writesPaused) return;
		this.storage.removeItem(SAVE_STORAGE_KEY);
		// An older key left behind would be converted again on the next load and
		// bring the pre-reset progress back. The pre-migration copies go too:
		// a hard reset means no save of any version is left (backups of old
		// versions are files, 0010, not localStorage).
		for (let major = 1; major < CURRENT_VERSION.major; major++) {
			this.storage.removeItem(liveKey(major));
			this.storage.removeItem(premigrationKey(major));
		}
		this.context = newContext();
		this.problem = null;
		this.rawStored = null;
	}

	/**
	 * Auto-save current game state
	 * Called periodically by game loop
	 */
	autoSave(): SaveResult {
		return this.saveToStorage();
	}

	/**
	 * Stops every write to storage (save, clear, pre-migration copy) while another
	 * tab owns the save (utils/tab-lock.ts). Reads and in-memory loads still work.
	 */
	setWritesPaused(paused: boolean): void {
		this.writesPaused = paused;
	}

	/** Why the stored save was left alone, or null when saving is normal */
	getProblem(): SaveProblem | null {
		return this.problem;
	}

	/** Version, migration history and pre-migration copies, for Settings */
	getSaveInfo(): SaveInfo {
		const present = (key: string) => {
			try {
				return this.storage.getItem(key) !== null;
			} catch {
				return false; // unreadable storage reads as "not there"
			}
		};
		const premigrationCopies = [];
		const legacySaves = [];
		for (let major = 1; major < CURRENT_VERSION.major; major++) {
			premigrationCopies.push({
				key: premigrationKey(major),
				exists: present(premigrationKey(major))
			});
			legacySaves.push({ key: liveKey(major), exists: present(liveKey(major)) });
		}
		return {
			saveVersion: this.context.saveVersion,
			appVersion: this.deps.appVersion ?? '',
			firstVersion: this.firstVersion(),
			migrations: this.context.migrations,
			liveKey: SAVE_STORAGE_KEY,
			legacySaves,
			premigrationCopies
		};
	}

	// Private helper methods

	private firstVersion(): FirstVersion {
		return this.context.firstVersion ?? { appVersion: this.deps.appVersion ?? '', exact: true };
	}

	private commit(context: SaveContext): void {
		this.context = context;
		this.problem = null;
		this.rawStored = null;
	}

	/** Write-once: the first copy of a major's save is the original, so nothing replaces it */
	private keepOriginal(major: number, raw: string): void {
		if (this.writesPaused) return;
		const key = premigrationKey(major);
		try {
			if (this.storage.getItem(key) === null) this.storage.setItem(key, raw);
		} catch {
			// The older live key is untouched and is itself an intact copy
		}
	}

	private lock(problem: SaveProblem, rawStored: string): void {
		this.problem = problem;
		this.rawStored = rawStored;
	}

	/**
	 * Parse, migrate and validate a save string. Writes nothing: steps are pure,
	 * so a save that fails anywhere leaves storage exactly as it was.
	 */
	private readSave(saveString: string): ReadOutcome {
		const fail = (kind: SaveProblem['kind'], error: string): ReadOutcome => ({
			ok: false,
			error,
			problem: { kind, message: error }
		});

		let parsed: unknown;
		try {
			parsed = JSON.parse(saveString);
		} catch (error) {
			return fail('unreadable', `failed to parse save data: ${error}`);
		}
		if (!isRecord(parsed) || !isRecord(parsed.gameState)) return fail('unreadable', INVALID_FORMAT);

		// A save with `version: '0.2.0'` and no `saveVersion` predates versioning: it is 1.0.
		const versionString =
			parsed.saveVersion !== undefined ? parsed.saveVersion : parsed.version ? '1.0' : undefined;
		const version = parseSaveVersion(versionString);
		if (!version || typeof versionString !== 'string') return fail('unreadable', INVALID_FORMAT);

		// Can't interpret a newer major, and must not write one (0009 §5)
		if (version.major > CURRENT_VERSION.major) {
			return fail('newer-major', NEWER_MAJOR_MESSAGE);
		}

		let envelope: RawSave = parsed;
		let history: MigrationRecord[] = [];
		const migrating = version.major < CURRENT_VERSION.major;
		if (migrating) {
			try {
				const outcome = runMigrations(
					structuredClone(parsed),
					versionString,
					CURRENT_VERSION.major,
					this.steps,
					this.deps.appVersion ?? ''
				);
				envelope = outcome.save;
				history = outcome.history;
			} catch (error) {
				const detail = error instanceof Error ? error.message : String(error);
				return fail(
					'migration-failed',
					`converting your save from version ${versionString} failed: ${detail}`
				);
			}
		}

		const failKind = migrating ? 'migration-failed' : 'unreadable';
		const gameState = envelope.gameState;
		if (!isRecord(gameState)) return fail(failKind, VALIDATION_FAILED);

		// Fields a newer build wrote are in `extra`; fold them back in so this
		// build keeps any it does know, and so the rest survive another round trip.
		const merged = { ...(isRecord(envelope.extra) ? envelope.extra : {}), ...gameState };
		const known: Record<string, unknown> = {};
		const extra: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(merged)) {
			(GAME_STATE_FIELDS.includes(key) ? known : extra)[key] = value;
		}

		// A save with no EXP at all is not a save. Defaulting it would load a blank
		// game, and the next autosave would overwrite the player's real one.
		if (typeof known.exp !== 'number' || typeof known.lifetimeExp !== 'number') {
			return fail(failKind, VALIDATION_FAILED);
		}

		// journeyExp (2.1): a save without it predates retreats, so its whole history is
		// one journey. Otherwise clamp into [0, lifetimeExp], since a journey can't have
		// earned more than the lifetime, so a numeric hand edit is clamped. A
		// non-number still fails validation, like exp and lifetimeExp.
		known.journeyExp =
			typeof known.journeyExp === 'number'
				? Math.min(Math.max(known.journeyExp, 0), Math.max(known.lifetimeExp, 0))
				: known.journeyExp === undefined
					? known.lifetimeExp
					: known.journeyExp;

		// 2.5 (0018, 0007): a save from before it seeds the bestiary and journey AP
		// from what it has. After a major migration the save is 2.0, so it runs too
		if ((migrating || compareSaveVersions(version, V25) < 0) && isRecord(known.adventure)) {
			known.adventure = v24ToV25Adventure(known.adventure);
		}

		// Before 2.6 every round took exactly 2.5s. Keep that timeline for paid fights.
		if (
			isRecord(known.adventure) &&
			isRecord(known.adventure.run) &&
			// A rollback to an older build keeps a newer envelope but drops the snapshot.
			(migrating ||
				compareSaveVersions(version, V26) < 0 ||
				known.adventure.run.secondsPerRound === undefined)
		) {
			known.adventure = {
				...known.adventure,
				run: { ...known.adventure.run, secondsPerRound: 2.5 }
			};
		}
		// 2.14 (0027): after the 2.5 step, which seeds the defeats this reads
		if ((migrating || compareSaveVersions(version, V214) < 0) && isRecord(known.adventure)) {
			known.adventure = v213ToV214Adventure(known.adventure);
		}
		// Existing lifetime kills qualify. Preserve any claims kept by an older build.
		if ((migrating || compareSaveVersions(version, V27) < 0) && isRecord(known.adventure)) {
			known.adventure = { gearPickupClaims: {}, ...known.adventure };
		}
		const envelopeFields = Object.fromEntries(
			Object.entries(envelope).filter(([key]) => ENVELOPE_FIELDS.includes(key))
		);
		// Unknown envelope fields stay while the major matches, like unknown gameState
		// fields; a major migration has already dropped them
		const envelopeExtra = Object.fromEntries(
			Object.entries(envelope).filter(([key]) => !ENVELOPE_FIELDS.includes(key))
		);
		const result = SaveEnvelopeSchema.safeParse({ ...envelopeFields, gameState: known });
		if (!result.success) {
			const issue = result.error.issues[0];
			const where = issue ? ` (${issue.path.join('.') || 'save'}: ${issue.message})` : '';
			return fail(failKind, `${VALIDATION_FAILED}${where}`);
		}

		// 2.13 (0012 §31): a save must hold at least the KP its retreats and banked
		// boss defeats pay. This pays a pre-2.13 save for the bosses it has beaten.
		// Not gated by version: an older 2.x build playing a 2.13 save writes it back as
		// 2.13, and a boss first beaten there would otherwise never pay
		const { knowledge, retreatCount, adventure } = result.data.gameState;
		knowledge.earned = Math.max(
			knowledge.earned,
			owedKnowledge(loadKnowledge(), retreatCount, adventure.bestiary)
		);

		// Same major: keep a newer minor so a save never claims to be older than
		// its contents. After a migration the save is this build's own version.
		const effective =
			!migrating && compareSaveVersions(version, CURRENT_VERSION) > 0
				? versionString
				: SAVE_VERSION;

		// A save from before 2.12 didn't note its first build. The earliest on record is
		// the one that converted it, then the one that last wrote it
		const migrations = [...result.data.migrations, ...history];
		const firstVersion = result.data.firstVersion ?? {
			appVersion:
				migrations[0]?.appVersion || result.data.appVersion || (this.deps.appVersion ?? ''),
			exact: false
		};

		return {
			ok: true,
			state: result.data.gameState,
			migratedFrom: migrating ? version.major : null,
			savedAt: result.data.timestamp,
			context: {
				saveVersion: effective,
				firstVersion,
				migrations,
				extra,
				envelopeExtra
			}
		};
	}
}
