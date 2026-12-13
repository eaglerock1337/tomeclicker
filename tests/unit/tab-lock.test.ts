import { describe, it, expect, vi, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { Config } from '#lib/config.ts';
import { SaveManager, type GameState } from '#lib/managers/save-manager.ts';
import { SAVE_STORAGE_KEY } from '#lib/managers/save-schema.ts';
import {
	TAB_LOCK_NAME,
	browserLocks,
	createTabLock,
	type LockManagerLike,
	type TabLockState
} from '#lib/utils/tab-lock.ts';
import { FakeLockHub } from '../helpers/fake-locks';
import { MemoryStorage } from '../helpers/memory-storage';

// Single-writer rule: only the tab holding the Web Lock plays and saves

const flush = () => new Promise((r) => setTimeout(r, 0));

function lockedTab(hub: FakeLockHub) {
	const states: TabLockState[] = [];
	const locks = hub.tab();
	const lock = createTabLock((s) => states.push(s), locks);
	return { lock, states, locks };
}

describe('tab lock', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('uses the exclusive tomeclicker_game lock', () => {
		expect(TAB_LOCK_NAME).toBe('tomeclicker_game');
	});

	it('is active at once when the browser has no lock manager', () => {
		const states: TabLockState[] = [];
		const lock = createTabLock((s) => states.push(s), null);
		expect(lock.canWrite).toBe(false);
		lock.start();
		expect(lock.state).toBe('active');
		expect(lock.canWrite).toBe(true);
		expect(states).toEqual(['active']);
	});

	it('is active when the request throws (insecure context)', () => {
		const locks = {
			request: () => {
				throw new DOMException('insecure', 'SecurityError');
			}
		} as unknown as LockManagerLike;
		const lock = createTabLock(() => {}, locks);
		lock.start();
		expect(lock.canWrite).toBe(true);
	});

	it('is active when the request rejects', async () => {
		const locks = { request: () => Promise.reject(new Error('no')) } as unknown as LockManagerLike;
		const lock = createTabLock(() => {}, locks);
		lock.start();
		await flush();
		expect(lock.canWrite).toBe(true);
	});

	it('reads navigator.locks, and nothing when it is missing', () => {
		vi.stubGlobal('navigator', {});
		expect(browserLocks()).toBeNull();
		const locks = {};
		vi.stubGlobal('navigator', { locks });
		expect(browserLocks()).toBe(locks);
		vi.stubGlobal('navigator', undefined);
		expect(browserLocks()).toBeNull();
	});

	it('does not write before the lock answers', () => {
		const { lock } = lockedTab(new FakeLockHub());
		expect(lock.state).toBe('pending');
		expect(lock.canWrite).toBe(false);
	});

	it('the first tab is granted the lock', async () => {
		const { lock, states } = lockedTab(new FakeLockHub());
		lock.start();
		await flush();
		expect(states).toEqual(['active']);
		expect(lock.canWrite).toBe(true);
	});

	it('a second tab is blocked while the first stays open', async () => {
		const hub = new FakeLockHub();
		const first = lockedTab(hub);
		const second = lockedTab(hub);
		first.lock.start();
		second.lock.start();
		await flush();
		expect(first.lock.canWrite).toBe(true);
		expect(second.lock.state).toBe('blocked');
		expect(second.lock.canWrite).toBe(false);
		expect(second.states).toEqual(['blocked']);
	});

	it('the blocked tab takes over when the first tab closes', async () => {
		const hub = new FakeLockHub();
		const first = lockedTab(hub);
		const second = lockedTab(hub);
		first.lock.start();
		second.lock.start();
		await flush();
		hub.closeTab(first.locks);
		await flush();
		expect(second.states).toEqual(['blocked', 'active']);
		expect(second.lock.canWrite).toBe(true);
	});

	it('hands over in order to a third tab', async () => {
		const hub = new FakeLockHub();
		const [a, b, c] = [lockedTab(hub), lockedTab(hub), lockedTab(hub)];
		for (const t of [a, b, c]) t.lock.start();
		await flush();
		hub.closeTab(a.locks);
		await flush();
		expect(b.lock.canWrite).toBe(true);
		expect(c.lock.canWrite).toBe(false);
	});

	it('starts only once', async () => {
		const hub = new FakeLockHub();
		const t = lockedTab(hub);
		t.lock.start();
		t.lock.start();
		await flush();
		expect(t.states).toEqual(['active']);
	});
});

describe('writes while another tab owns the save', () => {
	afterEach(() => vi.unstubAllGlobals());

	function game() {
		const storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
		return { game: new Game(), storage };
	}

	it('Game writes nothing while paused, and records no error', () => {
		const { game: g, storage } = game();
		g.setSavePaused(true);
		g.addExp(5);
		g.autoSave();
		g.saveToLocalStorage();
		expect(storage.writes).toEqual([]);
		expect(g.lastSaveError).toBeNull();
	});

	it('Game writes again once resumed', () => {
		const { game: g, storage } = game();
		g.setSavePaused(true);
		g.autoSave();
		g.setSavePaused(false);
		g.autoSave();
		expect(storage.keys()).toEqual([SAVE_STORAGE_KEY]);
	});

	it('a hard reset leaves storage alone while paused', () => {
		const { game: g, storage } = game();
		g.autoSave();
		g.setSavePaused(true);
		g.hardReset(false);
		expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
	});

	it('loading still reads, and a conversion copy is not written while paused', () => {
		const storage = new MemoryStorage();
		const state = JSON.parse(new Game().exportSave()).gameState as GameState;
		const m = new SaveManager({ getGameState: () => state, loadGameState: () => {} }, storage);
		m.saveToStorage();
		m.setWritesPaused(true);
		storage.writes = [];
		expect(m.loadFromStorage().success).toBe(true);
		expect(m.saveToStorage()).toMatchObject({ success: false, skipped: true });
		m.clearSave();
		expect(storage.writes).toEqual([]);
		expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
	});

	it('Config writes nothing while paused', () => {
		const storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
		const config = new Config();
		config.writesPaused = true;
		config.saveToLocalStorage();
		config.resetToDefaults();
		expect(storage.writes).toEqual([]);
		config.writesPaused = false;
		config.saveToLocalStorage();
		expect(storage.keys()).toEqual(['tomeclicker_config']);
	});
});
