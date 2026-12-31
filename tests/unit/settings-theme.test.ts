import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { Config } from '#lib/config.ts';
import { getThemeNames } from '#lib/constants/themes.ts';
import { createTestGame } from '../helpers/gameFactory.ts';
import { MemoryStorage } from '../helpers/memory-storage.ts';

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
	// Playtest, 2026-12-30: the switches showed before the line they control
	it('hides the switches until Adventure is revealed', () => {
		const game = createTestGame();
		expect(game.adventureRevealed()).toBe(false);
		const { queryByRole } = render(SettingsHarness, {
			props: { game, config: new Config(), onTheme: vi.fn() }
		});
		for (const name of ['status line', 'hide on active', 'show idle']) {
			expect(queryByRole('switch', { name })).toBeNull();
		}
	});

	it('shows three switches with the defaults, and a click reaches the parent', async () => {
		const config = new Config();
		const game = createTestGame();
		game.adventureRevealed = () => true;
		const { getByRole } = render(SettingsHarness, {
			props: { game, config, onTheme: vi.fn() }
		});
		const show = getByRole('switch', { name: 'status line' });
		const hide = getByRole('switch', { name: 'hide on active' });
		const idle = getByRole('switch', { name: 'show idle' });
		expect(show.getAttribute('aria-checked')).toBe('true');
		expect(hide.getAttribute('aria-checked')).toBe('true');
		expect(idle.getAttribute('aria-checked')).toBe('false');

		await fireEvent.click(idle);
		expect(config.statusLineSwitches).toEqual({
			show: true,
			hideOnActivePage: true,
			showIdle: true
		});
		expect(idle.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(show);
		expect(config.statusLineSwitches.show).toBe(false);
		expect(show.getAttribute('aria-checked')).toBe('false');
	});
});

describe('Settings cards', () => {
	function setup(game = createTestGame(), config = new Config()) {
		return render(SettingsHarness, { props: { game, config, onTheme: vi.fn() } });
	}
	const toggle = (c: Element, name: string) =>
		Array.from(c.querySelectorAll<HTMLButtonElement>('.card-toggle')).find(
			(b) => b.textContent?.trim() === name
		)!;

	it('allows renaming after Adventure unlocked without the separate flag', async () => {
		const game = createTestGame();
		game.adventureModeUnlocked = true;
		game.nameChangeUnlocked = false;
		const { getByPlaceholderText, getByRole } = setup(game);
		await fireEvent.input(getByPlaceholderText('enter your name'), {
			target: { value: 'Wanderer' }
		});
		await fireEvent.click(getByRole('button', { name: 'save name' }));
		expect(game.name).toBe('Wanderer');
		expect(game.nameChanged).toBe(true);
	});
	it('starts all five open, each heading a button with aria-expanded and aria-controls', () => {
		const { container } = setup();
		for (const name of ['display', 'number format', 'gameplay', 'save', 'danger']) {
			const button = toggle(container, name);
			expect(button.getAttribute('aria-expanded')).toBe('true');
			const body = container.querySelector(`#${button.getAttribute('aria-controls')}`);
			expect(body).not.toBeNull();
		}
	});

	it('collapses and re-opens one card without touching the others', async () => {
		const { container } = setup();
		const save = toggle(container, 'save');
		await fireEvent.click(save);
		expect(save.getAttribute('aria-expanded')).toBe('false');
		// Hidden, not unmounted, so aria-controls always resolves
		expect(container.querySelector<HTMLElement>('#card-save')!.hidden).toBe(true);
		expect(container.querySelector<HTMLElement>('#card-display')!.hidden).toBe(false);
		expect(toggle(container, 'display').getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(save);
		expect(container.querySelector<HTMLElement>('#card-save')!.hidden).toBe(false);
	});

	it('uses real buttons, so Enter and Space operate them natively', () => {
		const { container } = setup();
		const button = toggle(container, 'danger');
		expect(button.tagName).toBe('BUTTON');
		expect(button.getAttribute('type')).toBe('button');
		expect(button.closest('h2')).not.toBeNull();
	});

	it('shows an import error inside the save card as well as at the top', async () => {
		const { container, getByPlaceholderText } = setup();
		const save = toggle(container, 'save');
		await fireEvent.input(getByPlaceholderText('paste your save data here...'), {
			target: { value: 'not a save' }
		});
		// Collapsed first, so the failure has to reopen the card
		await fireEvent.click(save);
		expect(save.getAttribute('aria-expanded')).toBe('false');
		const importButton = Array.from(container.querySelectorAll('button')).find((b) =>
			/import from text/.test(b.textContent ?? '')
		)!;
		await fireEvent.click(importButton);
		const alerts = Array.from(container.querySelectorAll('[role="alert"]'));
		expect(alerts.length).toBeGreaterThan(0);
		expect(container.querySelector('.import-error')?.textContent).not.toBe('');
		expect(container.querySelector('.message.error')).not.toBeNull();
		expect(save.getAttribute('aria-expanded')).toBe('true');
	});

	it('keeps the destructive confirmations: settings reset asks first', async () => {
		const { container, getByRole } = setup();
		expect(container.ownerDocument.body.textContent).not.toContain('confirm reset settings');
		await fireEvent.click(getByRole('button', { name: /^reset settings$/ }));
		expect(container.ownerDocument.body.textContent).toContain('confirm reset settings');
	});

	it('keeps the destructive confirmations: hard reset asks first', async () => {
		const { container, getByRole, queryByText } = setup();
		expect(queryByText('confirm hard reset')).toBeNull();
		await fireEvent.click(getByRole('button', { name: /hard reset/ }));
		expect(container.ownerDocument.body.textContent).toContain('confirm hard reset');
		expect(container.ownerDocument.body.textContent).toContain('this action cannot be undone.');
	});

	it('deletes only after a second confirmation, and can back out of it', async () => {
		const game = createTestGame();
		const { container } = setup(game);
		game.level = 3;
		const click = async (selector: string) => {
			await fireEvent.click(container.querySelector(selector)!);
		};
		await click('.danger-btn');
		await click('.confirm-reset-btn');
		expect(game.level).toBe(3);
		expect(container.querySelectorAll('dialog')).toHaveLength(1);
		await click('.cancel-btn');
		expect(container.querySelector('dialog')).toBeNull();
		expect(game.level).toBe(3);

		await click('.danger-btn');
		await click('.confirm-reset-btn');
		await click('.confirm-reset-btn');
		expect(container.querySelector('dialog')).toBeNull();
		expect(game.level).toBe(1);
	});

	it('leaves nothing of the last game behind: settings, tips and notices start over too', async () => {
		Object.defineProperty(globalThis, 'localStorage', {
			value: new MemoryStorage(),
			configurable: true
		});
		const config = new Config('sap-green', 'dark');
		config.tutorialBar = config.autoResearch = false;
		config.farmArea = 'zone-1/area-1';
		config.hints = {
			...config.hints,
			holdLearned: true,
			aboutSeen: true,
			tutorialSettingSeen: true
		};
		config.saveToLocalStorage();
		localStorage.setItem('tomeclicker-upgrade-collapsed', '["click"]');
		const { container } = setup(createTestGame(), config);
		for (const selector of ['.danger-btn', '.confirm-reset-btn', '.confirm-reset-btn']) {
			await fireEvent.click(container.querySelector(selector)!);
		}
		expect(config).toEqual(new Config());
		expect(localStorage.getItem('tomeclicker_config')).toBeNull();
		expect(localStorage.getItem('tomeclicker-upgrade-collapsed')).toBeNull();
	});
});

it('groups settings in five cards and keeps destructive actions together', () => {
	const { container } = render(SettingsHarness, {
		props: { game: createTestGame(), config: new Config(), onTheme: vi.fn() }
	});
	expect(
		Array.from(container.querySelectorAll('.settings-container h2'), (h) => h.textContent?.trim())
	).toEqual(['display', 'number format', 'gameplay', 'save', 'danger']);
	expect(container.querySelector('.danger-card .danger-btn')).not.toBeNull();
});
