import type { LockManagerLike } from '#lib/utils/tab-lock.ts';

type Callback = (lock: unknown) => Promise<unknown>;

/**
 * A LockManager shared by several fake "tabs": exclusive locks queue in order,
 * `ifAvailable` gets null when held, and `closeTab` frees what that tab held,
 * as a browser does when a page goes away.
 */
export class FakeLockHub {
	private held = new Map<string, symbol>();
	private queue: { name: string; owner: symbol; tab: symbol; cb: Callback; done: () => void }[] =
		[];
	private owners = new Map<symbol, symbol>(); // lock -> tab

	/** A tab's own view of the shared manager */
	tab(): LockManagerLike & { id: symbol } {
		const tab = Symbol('tab');
		const request = (name: string, a: unknown, b?: unknown): Promise<unknown> => {
			const options = (typeof a === 'function' ? {} : a) as { ifAvailable?: boolean };
			const cb = (typeof a === 'function' ? a : b) as Callback;
			return this.request(tab, name, options, cb);
		};
		return { id: tab, request } as LockManagerLike & { id: symbol };
	}

	private request(tab: symbol, name: string, options: { ifAvailable?: boolean }, cb: Callback) {
		return new Promise<unknown>((resolve) => {
			if (!this.held.has(name)) return void this.grant(tab, name, cb, resolve);
			if (options.ifAvailable) return void cb(null).then(resolve);
			this.queue.push({ name, owner: Symbol(), tab, cb, done: () => resolve(undefined) });
		});
	}

	private grant(tab: symbol, name: string, cb: Callback, resolve: (v: unknown) => void) {
		const lock = Symbol(name);
		this.held.set(name, lock);
		this.owners.set(lock, tab);
		cb({ name }).then(resolve, resolve);
	}

	/** The tab closed: free its locks and hand them to the next in line */
	closeTab(tab: { id: symbol }) {
		this.queue = this.queue.filter((q) => q.tab !== tab.id);
		for (const [name, lock] of [...this.held]) {
			if (this.owners.get(lock) !== tab.id) continue;
			this.held.delete(name);
			const next = this.queue.findIndex((q) => q.name === name);
			if (next >= 0) {
				const [q] = this.queue.splice(next, 1);
				this.grant(q.tab, name, q.cb, q.done);
			}
		}
	}
}
