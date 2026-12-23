import { mount, unmount } from 'svelte';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import Page from '../../src/routes/+page.svelte';
import { SAVE_STORAGE_KEY } from '#lib/managers/save-schema.ts';
import { TAB_LOCK_NAME } from '#lib/utils/tab-lock.ts';
import { FakeLockHub } from '../helpers/fake-locks';
import { MemoryStorage } from '../helpers/memory-storage';

let storage: MemoryStorage;
let hub: FakeLockHub;
let page: ReturnType<typeof mount>;

/** Opens the page and lets it take the lock and load, well short of the 15 s autosave */
async function open() {
	vi.stubGlobal('navigator', { ...navigator, locks: hub.tab() });
	page = mount(Page, { target: document.body });
	await vi.advanceTimersByTimeAsync(1000);
}

const saves = () => storage.writes.filter((key) => key === SAVE_STORAGE_KEY).length;

describe('saving when the player leaves (between autosaves)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		storage = new MemoryStorage();
		hub = new FakeLockHub();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
	});
	afterEach(async () => {
		await unmount(page);
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('saves when the tab is hidden, not when it comes back', async () => {
		await open();
		expect(saves()).toBe(0);
		const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
		document.dispatchEvent(new Event('visibilitychange'));
		expect(saves()).toBe(1);
		state.mockReturnValue('visible');
		document.dispatchEvent(new Event('visibilitychange'));
		expect(saves()).toBe(1);
	});

	it('saves when the page goes away', async () => {
		await open();
		window.dispatchEvent(new Event('pagehide'));
		expect(saves()).toBe(1);
	});

	it('never saves from a tab that does not hold the lock', async () => {
		void hub.tab().request(TAB_LOCK_NAME, () => new Promise(() => {}));
		await open();
		window.dispatchEvent(new Event('pagehide'));
		expect(saves()).toBe(0);
	});
});
