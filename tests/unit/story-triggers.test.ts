import { afterEach, expect, it, vi } from 'vitest';
import { loadNotes } from '#lib/data/notes-loader.ts';
import { loadStoryEntries, parseTrigger } from '#lib/data/story-loader.ts';

afterEach(() => vi.restoreAllMocks());

// An unknown trigger only warns and falls back to 'manual', so the entry would never unlock
it('every story and note trigger is a known type, nested ones included', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	expect(loadStoryEntries().length).toBeGreaterThan(0);
	expect(loadNotes().length).toBeGreaterThan(0);
	expect(warn).not.toHaveBeenCalled();

	// The check sees a typo inside a condition
	parseTrigger({ type: 'all', conditions: [{ type: 'levl', threshold: 2 }] });
	expect(warn).toHaveBeenCalledWith('Unknown trigger type: levl');
});
