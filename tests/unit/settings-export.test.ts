import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { Config } from '#lib/config.ts';
import { createTestGame } from '../helpers/gameFactory.ts';

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

async function exportWith(clipboard: { writeText: () => Promise<void> } | undefined) {
	vi.stubGlobal('navigator', { clipboard });
	URL.createObjectURL = vi.fn(() => 'blob:save');
	URL.revokeObjectURL = vi.fn();
	const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
	const page = render(SettingsHarness, {
		props: { game: createTestGame(), config: new Config(), onTheme: vi.fn() }
	});
	await fireEvent.click(page.getByRole('button', { name: /export/i }));
	await vi.waitFor(() => expect(page.container.textContent).toMatch(/save exported/));
	return { text: page.container.textContent!, downloads: click.mock.calls.length };
}

describe('exporting a save', () => {
	it('says copied only when the copy worked', async () => {
		const { text, downloads } = await exportWith({ writeText: () => Promise.resolve() });
		expect(text).toContain('copied to clipboard');
		expect(downloads).toBe(1);
	});

	it.each([
		['is refused', { writeText: () => Promise.reject(new Error('denied')) }],
		['is missing', undefined]
	])('still downloads the file when the clipboard %s', async (_, clipboard) => {
		const { text, downloads } = await exportWith(clipboard);
		expect(text).not.toContain('copied to clipboard');
		expect(downloads).toBe(1);
	});
});
