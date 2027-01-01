import {
	CURRENT_VERSION,
	ENVELOPE_FIELDS,
	GAME_STATE_FIELDS,
	LAST_RETIRED_MAJOR,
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
	earlyCredit,
	runMigrations,
	type MigrationStep,
	type RawSave
} from './save-migrations';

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
	/** The save is from before the fresh start: nothing was loaded, and the notice is up (0028) */
	freshStart?: boolean;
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

/** A save from before 3.0, found in storage or imported: the notice asks before it is left behind (0028) */
export interface FreshStart {
	/** KP it earns at the first retreat */
	credit: number;
	/** The old save, untouched */
	raw: string;
	/** Imported over a running game, so the player can still go back to that game */
	imported: boolean;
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
	| { ok: false; error: string; problem: SaveProblem }
	/** From before the fresh start: nothing in it is loaded */
	| { ok: false; retired: true };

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
	/** Set while the fresh start notice waits for an answer: nothing is saved until then */
	private freshStart: FreshStart | null = null;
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
		if ('retired' in outcome) return this.offerFreshStart(saveString, true);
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
		if (this.freshStart) return { success: false, skipped: true };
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
	 * a hard reset. A save from before the fresh start (0028) loads nothing: the
	 * notice asks first.
	 * @returns Load result with success status
	 */
	loadFromStorage(): LoadResult {
		let saveString: string | null = null;
		try {
			this.freshStart = null;
			let major = CURRENT_VERSION.major;
			saveString = this.storage.getItem(SAVE_STORAGE_KEY);
			while (!saveString && major > 1) saveString = this.storage.getItem(liveKey(--major));
			if (!saveString) {
				return {
					success: false,
					error: 'no save data found in storage.'
				};
			}
			const fromOlderKey = major < CURRENT_VERSION.major;
			// Not even read: a damaged old save mustn't lock the new game
			if (this.isRetired(major)) return this.offerFreshStart(saveString, false);

			const outcome = this.readSave(saveString);
			if ('retired' in outcome) return this.offerFreshStart(saveString, false);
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
	 * the older majors' live saves and the pre-migration copies. The
	 * settings aren't a save: the Settings page resets them itself.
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
		this.commit(newContext());
	}

	/** The old save the notice is asking about, or null */
	getFreshStart(): FreshStart | null {
		return this.freshStart;
	}

	/**
	 * The player's answer to the notice. True starts the new save, whose older keys
	 * stay as they are; false goes back to the game an import interrupted.
	 */
	answerFreshStart(accepted: boolean): void {
		if (accepted) this.commit(newContext());
		else this.freshStart = null;
	}

	/** The newest save from before the fresh start still in storage, to export (0028) */
	getOldSave(): string | null {
		try {
			for (let major = LAST_RETIRED_MAJOR; major >= 1; major--) {
				const raw = this.storage.getItem(liveKey(major));
				if (raw !== null) return raw;
			}
		} catch {
			// Unreadable storage reads as "not there"
		}
		return null;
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
		this.freshStart = null;
	}

	/**
	 * Majors from before the fresh start have no step. A later one that lacks its step
	 * is a bug: it fails in runMigrations, without touching the save.
	 */
	private isRetired(major: number): boolean {
		return major <= LAST_RETIRED_MAJOR && !this.steps[major];
	}

	private offerFreshStart(raw: string, imported: boolean): LoadResult {
		this.freshStart = { credit: earlyCredit(raw), raw, imported };
		return { success: false, freshStart: true };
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

		if (this.isRetired(version.major)) return { ok: false, retired: true };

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

		// A journey can't have earned more than the lifetime, so clamp a hand edit
		if (typeof known.journeyExp === 'number') {
			known.journeyExp = Math.min(Math.max(known.journeyExp, 0), Math.max(known.lifetimeExp, 0));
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

		// Before 3.3 research followed training for free, so a journey already at level 4
		// keeps it until its retreat (0034 §2). Remove for 0.100.0: SAVE-MIGRATIONS ledger #14
		const { gameState: state } = result.data;
		if (!migrating && version.minor < 3 && state.level >= 4) {
			state.upgrades = { ...state.upgrades, 'back-to-the-books': 1 };
		}
		// Before 3.5 the AP scalers opened almost at once, so a player who has retreated
		// has had them: they stay open. Written out, because old saves never change
		// (0018). Remove for 0.100.0: SAVE-MIGRATIONS ledger #15
		if (!migrating && version.minor < 5 && state.retreatCount > 0) {
			state.adventure.learned = [
				'defeat-recovery',
				'supply-lines',
				'bounty',
				'disciplines-echo',
				'fresh-perspective'
			];
		}

		// Same major: keep a newer minor so a save never claims to be older than
		// its contents. After a migration the save is this build's own version.
		const effective =
			!migrating && compareSaveVersions(version, CURRENT_VERSION) > 0
				? versionString
				: SAVE_VERSION;

		// A save without its first build: the earliest on record is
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
