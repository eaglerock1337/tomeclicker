// Design 0029 §4 and §5: the page list and its keyboard use, and the phone's closed logs
import { describe, it, expect, afterEach, beforeAll, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { tick } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import Navbar from '#lib/navbar.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

beforeAll(() => {
	globalThis.IntersectionObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
		takeRecords() {
			return [];
		}
	} as never;
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function mount() {
	const game = new GameBuilder().withLevel(5).withExp(1e12).build();
	const { container } = render(PageHarness, { props: { page: Navbar, game } });
	const name = container.querySelector<HTMLButtonElement>('.name-button')!;
	const list = () => container.querySelector('.page-list');
	const open = async () => {
		name.focus();
		await fireEvent.click(name);
		await tick();
	};
	return { game, container, name, list, open };
}

const names = (buttons: Iterable<Element>) =>
	[...buttons].map(
		(b) => b.getAttribute('aria-label') ?? b.querySelector('span')!.textContent!.trim()
	);

describe('page list', () => {
	it('lists every page on the strip, each with its name and badge', async () => {
		const { container, list, open, name } = mount();
		expect(list()).toBeNull();
		expect(name.getAttribute('aria-expanded')).toBe('false');
		await open();
		expect(name.getAttribute('aria-expanded')).toBe('true');
		expect(name.getAttribute('aria-controls')).toBe(list()!.id);
		const items = [...list()!.querySelectorAll('button')];
		expect(names(items)).toEqual(names(container.querySelectorAll('.track > button')));
		for (const item of items) expect(item.querySelector('.menu-name')!.textContent).toBeTruthy();
		expect(list()!.querySelectorAll('.notification-badge').length).toBe(
			container.querySelectorAll('.track .notification-badge').length
		);
		const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('focuses the current page on opening, and closes on Escape back to the name', async () => {
		const { game, list, open, name, container } = mount();
		// A page further down the list, so "the first button" wouldn't pass
		await fireEvent.click(container.querySelector('.track button[aria-label="upgrades"]')!);
		expect(game.menu).toBe('upgrades');
		await open();
		expect(document.activeElement).toBe(list()!.querySelector('button.current'));
		await fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
		expect(list()).toBeNull();
		expect(document.activeElement).toBe(name);
	});

	it('goes to the chosen page and closes', async () => {
		const { game, list, open, name } = mount();
		await open();
		const settings = [...list()!.querySelectorAll('button')].find((b) =>
			b.textContent!.includes('settings')
		)!;
		await fireEvent.click(settings);
		expect(game.menu).toBe('settings');
		expect(list()).toBeNull();
		expect(document.activeElement).toBe(name);
		expect(name.textContent).toContain('settings');
	});

	it('closes when focus leaves it', async () => {
		const { container, list, open } = mount();
		await open();
		container.querySelector<HTMLButtonElement>('.track button')!.focus();
		await tick();
		expect(list()).toBeNull();
	});
});

describe('leaving the page list by its name button', () => {
	it('closes when focus moves on to the strip', async () => {
		const { container, list, open, name } = mount();
		await open();
		name.focus();
		await tick();
		expect(list()).not.toBeNull();
		container.querySelector<HTMLButtonElement>('.track button')!.focus();
		await tick();
		expect(list()).toBeNull();
	});
});

describe('adventure logs on a phone', () => {
	const logs = (phone: boolean) => {
		vi.stubGlobal('matchMedia', (query: string) => ({
			matches: phone && query.includes('max-width'),
			media: query,
			addEventListener() {},
			removeEventListener() {}
		}));
		const game = new GameBuilder().withLevel(5).build();
		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');
		const { container } = render(AdventureHarness, { props: { game } });
		return ['journey-log-body', 'session-log-body'].map((id) =>
			container.querySelector(`[aria-controls="${id}"]`)!.getAttribute('aria-expanded')
		);
	};

	it('starts the journey and session logs closed', () => {
		expect(logs(true)).toEqual(['false', 'false']);
	});

	it('starts them open on a wider screen', () => {
		expect(logs(false)).toEqual(['true', 'true']);
	});
});
