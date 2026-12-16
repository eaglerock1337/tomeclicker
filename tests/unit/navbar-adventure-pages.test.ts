import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { tick } from 'svelte';
import PageHarness from '../components/PageHarness.svelte';
import Navbar from '#lib/navbar.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

// The nav measures its buttons with an IntersectionObserver, which happy-dom lacks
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

afterEach(() => cleanup());

function mount(adventure: Partial<ReturnType<typeof emptyAdventureState>> = {}) {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ...adventure });
	const r = render(PageHarness, { props: { page: Navbar, game } });
	return { game, ...r };
}

const ap = (c: Element) => c.querySelector<HTMLButtonElement>('button[aria-label="AP upgrades"]');
const bestiary = (c: Element) =>
	c.querySelector<HTMLButtonElement>('button[aria-label="bestiary"]');

describe('navbar: AP upgrades and bestiary', () => {
	it('hides both until their systems unlock', () => {
		const { container } = mount();
		expect(ap(container)).toBeNull();
		expect(bestiary(container)).toBeNull();
	});

	it('shows the AP page right after upgrades, and the bestiary right after adventure', () => {
		const { container } = mount({
			apUnlocked: true,
			bestiary: { 'zone-1/enemy-1': { read: true } },
			defeats: { 'zone-1/enemy-1': 1 }
		});
		const labels = [...container.querySelectorAll('.track > button')].map(
			(b) => b.getAttribute('aria-label') ?? ''
		);
		expect(ap(container)).not.toBeNull();
		expect(bestiary(container)).not.toBeNull();
		const buttons = [...container.querySelectorAll('.track > button')];
		const at = (b: Element | null) => buttons.indexOf(b as Element);
		const journal = buttons.findIndex((b) => b.querySelector('svg.lucide-book'));
		// Practice, then the AP page (after Upgrades), ..., the bestiary (after Adventure), then Journal
		expect(at(ap(container))).toBeGreaterThan(0);
		expect(at(ap(container))).toBeLessThan(at(bestiary(container)));
		expect(at(bestiary(container))).toBeLessThan(journal);
		expect(labels).toContain('AP upgrades');
	});

	it('does not ring a page that was already open on load', () => {
		const { container } = mount({ apUnlocked: true });
		expect(ap(container)!.classList.contains('pulse')).toBe(false);
		expect(ap(container)!.classList.contains('cue-ring')).toBe(false);
	});

	it('rings a page that opens mid-session until it is visited', async () => {
		const { container, game } = mount();
		game.adventure.load({ ...emptyAdventureState(), apUnlocked: true });
		await fireEvent.click(container.querySelector('.track button')!); // practice: re-renders
		await tick();
		const button = ap(container)!;
		expect(button.classList.contains('pulse')).toBe(true);
		expect(button.classList.contains('cue-ring')).toBe(true);
		await fireEvent.click(button);
		await tick();
		expect(ap(container)!.classList.contains('cue-ring')).toBe(false);
	});

	it('turns the AP icon green when something is affordable', () => {
		const rich = mount({ apUnlocked: true, ap: 1000 });
		expect(ap(rich.container)!.querySelector('p.green')).not.toBeNull();
		cleanup();
		const poor = mount({ apUnlocked: true, ap: 0 });
		expect(ap(poor.container)!.querySelector('p.green')).toBeNull();
	});

	it('badges the bestiary with the unread count', () => {
		const { container } = mount({
			defeats: { 'zone-1/enemy-1': 2, 'zone-1/boss': 1 },
			bestiary: { 'zone-1/enemy-1': { read: false }, 'zone-1/boss': { read: false } }
		});
		expect(bestiary(container)!.querySelector('.notification-badge')!.textContent).toBe('2');
	});

	it('shows no badge once everything is read', () => {
		const { container } = mount({
			defeats: { 'zone-1/enemy-1': 2 },
			bestiary: { 'zone-1/enemy-1': { read: true } }
		});
		expect(bestiary(container)!.querySelector('.notification-badge')).toBeNull();
	});
});
