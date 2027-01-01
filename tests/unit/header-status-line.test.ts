import { formatValue } from '#lib/utils/format.ts';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/svelte';
import Header from '#lib/header.svelte';
import { GameBuilder, createTestGame } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { DEFAULT_STATUS_LINE_SWITCHES, type StatusLineSwitches } from '#lib/config.ts';
import { tick } from '#lib/game-tick.svelte.ts';
import { flushSync } from 'svelte';

afterEach(() => cleanup());

type Kind = 'study' | 'adventure' | null;
type Game = ReturnType<typeof createTestGame>;

const summaries = {
	study: { kind: 'study', label: 'reading', detail: null, progress: 0.5 },
	adventure: {
		kind: 'adventure',
		label: 'Somewhere',
		detail: 'heading out',
		progress: 0.5,
		hp: { name: 'Bob', current: 10, max: 10 },
		enemy: null
	}
} as const;

function stubbedGame(menu: string, kind: Kind, revealed = true): Game {
	const game = createTestGame();
	game.menu = menu as typeof game.menu;
	game.adventureRevealed = () => revealed;
	game.runningActionSummary = () => (kind ? { ...summaries[kind] } : null);
	return game;
}

function lineOf(
	kind: Kind,
	menu: string,
	switches?: Partial<StatusLineSwitches>,
	revealed = true
): 'action' | 'idle' | 'hidden' {
	const game = stubbedGame(menu, kind, revealed);
	const { container } = render(Header, {
		props: { game, switches: { ...DEFAULT_STATUS_LINE_SWITCHES, ...switches } }
	});
	const found = container.querySelector('.running:not(.idle)')
		? 'action'
		: container.querySelector('.running.idle')
			? 'idle'
			: 'hidden';
	cleanup();
	return found;
}

describe('Header status line switches (0021 §3)', () => {
	const pages = ['practice', 'upgrades', 'library', 'adventure', 'settings'];

	it('visibility matrix with the defaults: hide on active page, no idle line', () => {
		for (const menu of pages) {
			// Research or training is shown everywhere but the Library
			expect(lineOf('study', menu), `study on ${menu}`).toBe(
				menu === 'library' ? 'hidden' : 'action'
			);
			// A run is shown everywhere but Adventure
			expect(lineOf('adventure', menu), `run on ${menu}`).toBe(
				menu === 'adventure' ? 'hidden' : 'action'
			);
			expect(lineOf(null, menu), `idle on ${menu}`).toBe('hidden');
		}
	});

	it('shows research on Adventure and a run on the Library', () => {
		expect(lineOf('study', 'adventure')).toBe('action');
		expect(lineOf('adventure', 'library')).toBe('action');
	});

	it('with hide on active page off, shows the action on every page', () => {
		for (const menu of pages) {
			expect(lineOf('study', menu, { hideOnActivePage: false })).toBe('action');
			expect(lineOf('adventure', menu, { hideOnActivePage: false })).toBe('action');
		}
	});

	it('with show off, hides everything including the idle line', () => {
		for (const menu of pages) {
			expect(lineOf('study', menu, { show: false })).toBe('hidden');
			expect(lineOf('adventure', menu, { show: false })).toBe('hidden');
			expect(lineOf(null, menu, { show: false, showIdle: true })).toBe('hidden');
		}
	});

	it('shows the idle line only when show idle is on and nothing runs', () => {
		for (const menu of pages) {
			expect(lineOf(null, menu, { showIdle: true })).toBe('idle');
			expect(lineOf('study', menu, { showIdle: true, hideOnActivePage: false })).toBe('action');
		}
	});

	it('stays out of the way until Adventure is revealed, EXP header included', () => {
		expect(lineOf('study', 'upgrades', {}, false)).toBe('hidden');
		expect(lineOf(null, 'upgrades', { showIdle: true }, false)).toBe('hidden');
		const { container } = render(Header, {
			props: { game: stubbedGame('upgrades', 'study', false) }
		});
		expect(container.textContent).toContain('EXP:');
	});

	it('follows an action switch without navigating', async () => {
		let kind: Kind = 'study';
		const game = stubbedGame('library', null);
		game.runningActionSummary = () => (kind ? { ...summaries[kind] } : null);
		const { container } = render(Header, { props: { game } });
		const shown = () => container.querySelector('.running') !== null;

		expect(shown()).toBe(false); // research on the Library
		kind = 'adventure';
		tick.bump();
		flushSync();
		expect(shown()).toBe(true); // a run starts: the Library shows it
		kind = 'study';
		tick.bump();
		flushSync();
		expect(shown()).toBe(false); // back to research
		game.menu = 'adventure';
		tick.bump();
		flushSync();
		expect(shown()).toBe(true); // research is shown on Adventure
		kind = 'adventure';
		tick.bump();
		flushSync();
		expect(shown()).toBe(false); // a run is hidden on Adventure
	});
});

describe('Header currencies (0022)', () => {
	it('leaves the middle empty until AP unlocks', () => {
		const { container } = render(Header, { props: { game: createTestGame() } });
		expect(container.querySelector('.ap-slot')).toBeNull();
	});

	it.each([
		[0, '0', 100, 100, true],
		[1234, '1,234', 120, 119, false],
		[999999, '999,999', 180, 200, true],
		[1000000, '1.000 M', 180, 140, false],
		[123456789, '123.457 M', 190, 300, true]
	] as const)('fits %i AP between EXP and level', (ap, formatted, width, space, visible) => {
		const game = createTestGame();
		game.adventure.load({ ...emptyAdventureState(), ap, apUnlocked: true });
		const slot = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(space);
		const amount = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width);
		try {
			const { container } = render(Header, { props: { game } });
			const items = container.querySelectorAll('header .container .item');
			expect(items).toHaveLength(3);
			expect(items[0].textContent).toContain('EXP:');
			expect(items[1].textContent?.trim()).toBe(`AP: ${formatted}`);
			expect(items[1].classList.contains('concealed')).toBe(!visible);
			expect(items[2].textContent).toContain('level:');
		} finally {
			slot.mockRestore();
			amount.mockRestore();
		}
	});
});

describe('Header fight line', () => {
	const bars = (enemy: { name: string; short?: string; current: number; max: number } | null) => {
		const game = createTestGame();
		game.menu = 'library' as typeof game.menu;
		game.adventureRevealed = () => true;
		game.runningActionSummary = () => ({
			kind: 'adventure',
			label: 'Somewhere',
			detail: 'fight 1 of 3',
			shortDetail: '1 of 3',
			progress: 0.5,
			hp: { name: 'Bob', current: 9, max: 10 },
			enemy
		});
		const { container } = render(Header, { props: { game } });
		return {
			container,
			names: [...container.querySelectorAll('.running .name')].map((n) => n.textContent!.trim()),
			values: [...container.querySelectorAll('.running [role="progressbar"]')].map((b) =>
				b.getAttribute('aria-valuenow')
			)
		};
	};

	it('has a short name ready for the narrow strip, and only when the enemy has one', () => {
		const texts = (short?: string) =>
			['.roomy', '.tight'].map((c) =>
				[
					...bars({ name: 'a long name', short, current: 1, max: 2 }).container.querySelectorAll(c)
				].map((e) => e.textContent)
			);
		expect(texts('a name')).toEqual([
			['fight 1 of 3', 'a long name'],
			['1 of 3', 'a name']
		]);
		expect(texts()).toEqual([['fight 1 of 3'], ['1 of 3']]);
	});

	it('shows the run, you and the enemy by name as three bars', () => {
		const { names, values } = bars({ name: 'Rat', current: 3, max: 4 });
		expect(names[0]).toContain('1 of 3');
		expect(names.slice(1)).toEqual(['Bob', 'Rat']);
		expect(values).toEqual(['50', '90', '75']);
	});

	it('gives the road one whole bar, with where and how far', () => {
		const { container } = render(Header, { props: { game: stubbedGame('library', 'adventure') } });
		const line = container.querySelector('.running')!;
		expect(line.querySelectorAll('[role="progressbar"]')).toHaveLength(0);
		expect(line.querySelector<HTMLElement>('.running-fill')!.style.width).toBe('50%');
		const text = line.textContent!.replace(/\s+/g, ' ');
		for (const part of ['Somewhere', 'heading out', '50%']) expect(text).toContain(part);
		expect(text).not.toContain('cycle');
	});

	it('keeps the enemy bar, empty, between fights', () => {
		expect(bars(null).values).toEqual(['50', '90', '0']);
	});
});

describe('Library details in the running line', () => {
	it('tracks the stat, cap and EXP independently of cycle progress', () => {
		const game = new GameBuilder().withLevel(5).withExp(1e10).build();
		game.adventureRevealed = () => true;
		game.menu = 'practice';
		game.setStats({ ...game.stats, strength: 5, strengthExp: 42 });
		expect(game.startIdleAction('studying', 'study-athletics')).toBe(true);
		game.studyingActions['study-athletics'].progress = 0.25;
		const { container } = render(Header, { props: { game } });
		const text = () => container.querySelector('.running-text')!.textContent!;
		expect(text()).toMatch(/strength\s+level\s+5\/25/);
		expect(text()).toContain('42/' + formatValue(game.getStatExpRequired('strength')) + ' EXP');
		expect(text()).toMatch(/cycle\s+25%/);
		game.setStats({ ...game.stats, strength: 6, strengthExp: 3 });
		tick.bump();
		flushSync();
		expect(text()).toMatch(/strength\s+level\s+6\/25/);
		expect(text()).toContain('3/' + formatValue(game.getStatExpRequired('strength')) + ' EXP');
	});
	it('shows only completed Research payouts and clears it on import', () => {
		vi.useFakeTimers();
		try {
			const game = new GameBuilder().withLevel(5).withUpgrade('settled-mind', 1).build();
			game.adventureRevealed = () => true;
			game.menu = 'practice';
			expect(game.startIdleAction('studying', 'study-research')).toBe(true);
			const { container } = render(Header, { props: { game } });
			const text = () => container.querySelector('.running-text')!.textContent!;
			expect(text()).toContain('research');
			expect(text()).not.toContain('EXP');
			const before = game.exp;
			vi.advanceTimersByTime(game.studyingActions['study-research'].duration + 100);
			game.updateIdleActions();
			tick.bump();
			flushSync();
			expect(game.exp - before).toBeGreaterThan(game.getRuminateReward());
			expect(text()).toContain('last +' + formatValue(game.exp - before) + ' EXP');
			expect(game.importSave(game.exportSave()).success).toBe(true);
			expect(game.runningActionSummary()?.researchPayout).toBeUndefined();
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('Header level', () => {
	it('is short on a phone and spelled out with room, at the cap too', () => {
		const at = (matches: boolean, level: number) => {
			vi.stubGlobal('matchMedia', () => ({
				matches,
				addEventListener: () => {},
				removeEventListener: () => {}
			}));
			const game = new GameBuilder().withLevel(level).build();
			const { container, unmount } = render(Header, { props: { game } });
			flushSync();
			const text = [...container.querySelectorAll('.container > .item')].at(-1)!.textContent!;
			unmount();
			return text.replace(/\s+/g, ' ').trim();
		};
		try {
			expect([at(true, 2), at(true, 5)]).toEqual(['lv: 2', 'lv: 5 (max level)']);
			expect([at(false, 2), at(false, 5)]).toEqual(['level: 2', 'max level: 5']);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});
