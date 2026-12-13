import type { StorageBackend } from '#lib/managers/save-manager.ts';

/** In-memory storage for save tests. `keys()` lets a test assert what was (not) written. */
export class MemoryStorage implements StorageBackend {
	private items = new Map<string, string>();
	/** Keys written, in order, so a test can prove a failed load wrote nothing */
	public writes: string[] = [];

	setItem(key: string, value: string): void {
		this.writes.push(key);
		this.items.set(key, value);
	}

	getItem(key: string): string | null {
		return this.items.get(key) ?? null;
	}

	removeItem(key: string): void {
		this.items.delete(key);
	}

	keys(): string[] {
		return [...this.items.keys()].sort();
	}

	/** localStorage-shaped, for tests that go through Game (it uses LocalStorageBackend) */
	asLocalStorage() {
		return {
			getItem: (k: string) => this.getItem(k),
			setItem: (k: string, v: string) => this.setItem(k, v),
			removeItem: (k: string) => this.removeItem(k),
			clear: () => {
				throw new Error('localStorage.clear() must never be called (0009 §6)');
			}
		};
	}
}
