import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { Config } from '#lib/config.ts';
import { getThemeNames } from '#lib/constants/themes.ts';
import { createTestGame } from '../helpers/gameFactory.ts';

afterEach(() => cleanup());

describe('Settings theme picker', () => {
	// Regression: in 0.11 the picker used bind:value, which changed config in place, so the
	// legacy root page never applied or saved the new theme (fixed in 0.12.1).
	it('reaches the legacy parent when a theme is picked', async () => {
		const config = new Config();
		const target = getThemeNames().find((t) => t !== config.theme);
		expect(target).toBeDefined();
		const onTheme = vi.fn();

		const { container } = render(SettingsHarness, {
			props: { game: createTestGame(), config, onTheme }
		});
		const select = container.querySelector<HTMLSelectElement>('#theme-select');
		expect(select).not.toBeNull();

		// Select the option itself, as a browser does: Svelte's select binding reads the
		// selected option, not select.value
		const option = select!.querySelector<HTMLOptionElement>(`option[value="${target}"]`);
		option!.selected = true;
		await fireEvent.change(select!);

		expect(config.theme).toBe(target);
		// getTheme() adds the light/dark suffix the root page puts on .app
		expect(onTheme).toHaveBeenLastCalledWith(config.getTheme());
	});
});

describe('Settings status line', () => {
	it('renders three buttons, defaulting to not on adventure, and a click reaches the parent', async () => {
		const config = new Config();
		const onTheme = vi.fn();
		const { getByRole } = render(SettingsHarness, {
			props: { game: createTestGame(), config, onTheme }
		});
		const everywhere = getByRole('button', { name: 'everywhere' });
		const notAdventure = getByRole('button', { name: 'not on adventure' });
		const off = getByRole('button', { name: 'off' });
		expect(notAdventure.getAttribute('aria-pressed')).toBe('true');
		expect(everywhere.getAttribute('aria-pressed')).toBe('false');

		await fireEvent.click(off);
		expect(config.statusLine).toBe('off');
		expect(off.getAttribute('aria-pressed')).toBe('true');
		expect(notAdventure.getAttribute('aria-pressed')).toBe('false');
	});
});

it('groups settings in four cards and keeps destructive actions together', () => {
	const { container } = render(SettingsHarness, {
		props: { game: createTestGame(), config: new Config(), onTheme: vi.fn() }
	});
	expect(
		Array.from(container.querySelectorAll('.settings-container h2'), (h) => h.textContent)
	).toEqual(['display', 'save', 'gameplay', 'danger']);
	expect(container.querySelector('.danger-card .danger-btn')).not.toBeNull();
});
