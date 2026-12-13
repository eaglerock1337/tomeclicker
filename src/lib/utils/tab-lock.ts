/**
 * Single-writer guard (0009, SAVE-MIGRATIONS.md "Keys"). Two tabs on one origin
 * share one save, and each autosave overwrote the other's progress. The Web
 * Locks API gives every tab a shot at one exclusive lock; the holder plays and
 * saves, everyone else is read-only until it closes. Browsers release a lock
 * when its page goes away, but that isn't something a unit test can show.
 */

/** The slice of `LockManager` this uses, so tests can pass a fake */
export interface LockManagerLike {
	request(
		name: string,
		options: { ifAvailable?: boolean },
		callback: (lock: unknown) => Promise<unknown>
	): Promise<unknown>;
	request(name: string, callback: (lock: unknown) => Promise<unknown>): Promise<unknown>;
}

export const TAB_LOCK_NAME = 'tomeclicker_game';

/**
 * pending: asking, nobody writes yet. active: this tab plays and saves.
 * blocked: another tab holds the lock; this one is read-only.
 */
export type TabLockState = 'pending' | 'active' | 'blocked';

export interface TabLock {
	readonly state: TabLockState;
	/** True when this tab may tick and write (the only state that may) */
	readonly canWrite: boolean;
	start(): void;
}

/** The browser's lock manager, or null where there isn't one (old browser, insecure context, tests) */
export function browserLocks(): LockManagerLike | null {
	try {
		const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
		return locks ? (locks as unknown as LockManagerLike) : null;
	} catch {
		return null;
	}
}

/**
 * @param onChange - Called on every state change, including the first one from `start()`
 * @param locks - Defaults to `navigator.locks`. Null runs unguarded: always active.
 */
export function createTabLock(
	onChange: (state: TabLockState) => void,
	locks: LockManagerLike | null = browserLocks()
): TabLock {
	let state: TabLockState = 'pending';
	let started = false;

	const set = (next: TabLockState) => {
		if (next === state) return;
		state = next;
		onChange(state);
	};

	// Held for the page's lifetime: the lock frees when the promise settles, which
	// never happens, or when the page goes away
	const hold = () => {
		set('active');
		return new Promise<never>(() => {});
	};

	return {
		get state() {
			return state;
		},
		get canWrite() {
			return state === 'active';
		},
		start() {
			if (started) return;
			started = true;
			if (!locks) return set('active');
			try {
				// Probe first so a blocked tab can say so at once: a plain request
				// can't tell "queued" from "about to be granted"
				locks
					.request(TAB_LOCK_NAME, { ifAvailable: true }, (lock) => {
						if (lock) return hold();
						set('blocked');
						// The exclusive request queues until the other tab releases
						locks.request(TAB_LOCK_NAME, hold).catch(() => set('active'));
						return Promise.resolve();
					})
					.catch(() => set('active'));
			} catch {
				// Insecure context or a browser that refuses: behave as before
				set('active');
			}
		}
	};
}
