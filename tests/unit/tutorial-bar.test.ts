// Design 0033: what the bar shows at each step, its priorities, and its switch in Settings
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { flushSync, tick as settle } from 'svelte';
import Header from '#lib/header.svelte';
import TutorialNotice from '#lib/components/TutorialNotice.svelte';
import SettingsHarness from '../components/SettingsHarness.svelte';
import { Config } from '#lib/config.ts';
import { tick } from '#lib/game-tick.svelte.ts';
import { tutorialBar } from '#lib/utils/tutorial-bar.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { MemoryStorage } from '../helpers/memory-storage.ts';

beforeEach(() => {
	Object.defineProperty(globalThis, 'localStorage', {
		value: new MemoryStorage(),
		configurable: true
	});
});
afterEach(() => cleanup());

type Four = [number, number, number, number];
function at(level: number, stats: Four = [0, 0, 0, 0], exp = 0) {
	const [strength, agility, willpower, endurance] = stats;
	return (
		new GameBuilder()
			.withLevel(level)
			.withStats({ strength, agility, willpower, endurance })
			.withExp(exp)
			// Bought, so its own cue (auto-research.test.ts) stays out of these
			.withUpgrade('back-to-the-books', 1)
			.build()
	);
}
type Game = ReturnType<typeof at>;
/** Makes an action the running one, without its cost */
function run(game: Game, stat: string | null) {
	for (const a of Object.values(game.studyingActions)) {
		a.isActive = stat ? a.trainsStat === stat : a.id === 'study-research';
	}
	return game;
}
const said = (game: Game) => {
	const bar = tutorialBar(game);
	return bar?.kind === 'say' ? [bar.cue, bar.menu] : (bar?.kind ?? null);
};
const words = (game: Game) => {
	const bar = tutorialBar(game);
	return bar?.kind === 'say' ? bar.text : null;
};
// Enough to train a stat, too little to level up
const TRAIN = 5e6;

describe('tutorialBar', () => {
	it('starts at level 2 and ends when adventure is unlocked', () => {
		expect(tutorialBar(at(1))).toBeNull();
		expect(tutorialBar(at(2))).not.toBeNull();
		const game = at(4, [5, 5, 5, 5]);
		game.adventureModeUnlocked = true;
		expect(tutorialBar(game)).toBeNull();
	});

	it('at level 2 asks for research, then the EXP to level 3, then the level up', () => {
		const game = at(2);
		expect(said(game)).toEqual(['red', 'library']);
		run(game, null);
		game.exp = game.getLevelUpCost() / 4;
		expect(tutorialBar(game)).toMatchObject({
			kind: 'level',
			level: 3,
			cost: game.getLevelUpCost(),
			progress: 0.25
		});
		game.exp = game.getLevelUpCost();
		expect(said(game)).toEqual(['green', 'upgrades']);
	});

	it('fills each stat toward its next level, and stays full at the goal', () => {
		const game = run(at(4, [4, 5, 1, 2]), 'strength');
		const need = (stat: 'strength' | 'willpower') => game.getStatExpRequired(stat);
		game.setStats({
			...game.stats,
			strengthExp: need('strength') / 4,
			willpowerExp: need('willpower') / 2
		});
		const bar = tutorialBar(game);
		if (bar?.kind !== 'stats') throw new Error('expected the stats');
		expect(bar.stats.every((s) => s.goal === 5)).toBe(true);
		expect(bar.stats.map((s) => s.progress)).toEqual([0.25, 1, 0.5, 0]);
	});

	it('names a stat only from its first level, and counts to 1 on the first journey', () => {
		const bar = tutorialBar(run(at(3, [1, 0, 0, 0]), 'agility'));
		if (bar?.kind !== 'stats') throw new Error('expected the stats');
		expect(bar.stats.map((s) => s.name)).toEqual(['STR', '???', '???', '???']);
		expect(bar.stats.map((s) => s.done)).toEqual([true, false, false, false]);
		expect(bar.stats.map((s) => s.training)).toEqual([false, true, false, false]);
		expect(bar.stats.every((s) => s.goal === 1)).toBe(true);
	});

	it('at level 3 asks for another stat over the research that took over', () => {
		expect(said(run(at(3, [1, 0, 0, 0], TRAIN), null))).toEqual(['green', 'library']);
		expect(words(run(at(3, [1, 0, 0, 0], TRAIN), null))).not.toBe(
			words(at(3, [0, 0, 0, 0], TRAIN))
		);
		// Not affordable: nothing to do yet
		expect(said(run(at(3, [1, 0, 0, 0]), null))).toBe('stats');
	});

	it('shows the EXP to level 4 once every stat has begun', () => {
		expect(said(run(at(3, [1, 1, 1, 1], TRAIN), null))).toBe('level');
	});

	it('at level 4 asks for a switch only when the stat in training is done', () => {
		expect(said(run(at(4, [4, 1, 1, 1], TRAIN), 'strength'))).toBe('stats');
		expect(said(run(at(4, [5, 1, 1, 1], TRAIN), 'strength'))).toEqual(['green', 'library']);
		expect(said(run(at(4, [5, 1, 1, 1], TRAIN), 'agility'))).toBe('stats');
		// Research was the player's choice
		expect(said(run(at(4, [5, 1, 1, 1], TRAIN), null))).toBe('stats');
		expect(said(at(4, [5, 1, 1, 1], TRAIN))).toEqual(['red', 'library']);
	});

	it('sends a ready player to adventure, then to the name', () => {
		const game = run(at(4, [5, 5, 5, 5], 1e30), 'strength');
		expect(said(game)).toEqual(['green', 'adventure']);
		game.menu = 'adventure';
		game.exp = 0;
		expect(said(game)).toBe('stats');
		game.adventureUnlockAttempted = true;
		expect(said(game)).toEqual(['yellow', 'settings']);
		const forName = words(game);
		game.nameChanged = true;
		expect(said(game)).toEqual(['yellow', 'settings']);
		expect(words(game)).not.toBe(forName);
		game.themeSeen = true;
		expect(game.adventureUnlockCue()).toBe('green');
	});

	it('after a retreat counts to 5 at once', () => {
		const game = run(at(3, [1, 0, 0, 0]), 'strength');
		game.retreatCount = 1;
		const bar = tutorialBar(game);
		expect(bar?.kind === 'stats' && bar.stats[0].goal).toBe(5);
	});
});

describe('the bar in the header', () => {
	it('shows the stats in their colors, and a tap opens the library', async () => {
		const onopen = vi.fn();
		const game = run(at(4, [5, 2, 1, 1]), 'agility');
		const { getByTestId } = render(Header, { props: { game, onopen } });
		const bar = getByTestId('tutorial-bar');
		const stats = [...bar.querySelectorAll<HTMLElement>('.stat')];
		expect(stats.map((s) => s.style.getPropertyValue('--stat'))).toEqual(
			['str', 'agi', 'wil', 'end'].map((s) => `var(--stat-${s})`)
		);
		expect(stats[0].textContent).toContain('✓');
		expect(stats[1].textContent).toContain('2/5');
		expect(stats[1].classList.contains('training')).toBe(true);
		await fireEvent.click(bar);
		expect(onopen).toHaveBeenCalledWith('library');
	});

	it('fills brightly only while the EXP line above fills toward the same level', () => {
		const game = run(at(3, [1, 1, 1, 1]), null);
		game.exp = game.getLevelUpCost() / 4;
		const show = () => {
			cleanup();
			return render(Header, { props: { game } }).container.querySelector<HTMLElement>('.bright');
		};
		// Discipline, Breakthrough and Settled Mind cost less than level 4, so the line is theirs
		expect(tutorialBar(game)?.kind).toBe('level');
		expect(show()).toBeNull();
		for (const u of Object.values(game.upgrades)) {
			if (u.category === 'special') u.currentLevel = u.maxLevel;
		}
		expect(show()!.style.clipPath).toContain('75%');
	});

	it('says how much EXP the next level takes', () => {
		const { getByTestId } = render(Header, { props: { game: run(at(2), null) } });
		expect(getByTestId('tutorial-bar').textContent).toContain('get 1 M EXP');
	});

	it('can be turned off', () => {
		const { queryByTestId } = render(Header, { props: { game: at(2), tutorial: false } });
		expect(queryByTestId('tutorial-bar')).toBeNull();
	});
});

describe('the switch in Settings', () => {
	const open = (retreats: number, config = new Config()) => {
		const game = at(2);
		game.retreatCount = retreats;
		return render(SettingsHarness, { props: { game, config, onTheme: vi.fn() } });
	};

	it('shows from the first retreat, and is remembered', async () => {
		expect(open(0).queryByRole('switch', { name: 'tutorial bar' })).toBeNull();
		cleanup();
		const config = new Config();
		await fireEvent.click(open(1, config).getByRole('switch', { name: 'tutorial bar' }));
		expect(config.tutorialBar).toBe(false);
		config.saveToLocalStorage();
		const loaded = new Config();
		loaded.loadFromLocalStorage();
		expect(loaded.tutorialBar).toBe(false);
		loaded.resetToDefaults();
		expect(loaded.tutorialBar).toBe(true);
	});

	it('a config from before the bar keeps it on', () => {
		localStorage.setItem('tomeclicker_config', JSON.stringify({ hints: { holdTipShows: 1 } }));
		const config = new Config();
		config.loadFromLocalStorage();
		expect(config.tutorialBar).toBe(true);
		expect(config.hints.tutorialSettingSeen).toBeUndefined();
	});
});

describe('the notice that it can be hidden', () => {
	function notice(retreats: number, config = new Config()) {
		const game = run(at(2), null);
		game.retreatCount = retreats;
		const onopen = vi.fn();
		const view = render(TutorialNotice, { props: { game, config, onopen } });
		const refresh = async () => {
			tick.bump();
			flushSync();
			await settle();
		};
		const shown = () => view.queryByRole('button', { name: 'dismiss' }) !== null;
		return { ...view, game, config, onopen, refresh, shown };
	}
	const stored = () => {
		const config = new Config();
		config.loadFromLocalStorage();
		return config.hints.tutorialSettingSeen === true;
	};

	it('shows after a retreat, and only while there is a bar to hide', async () => {
		expect(notice(0).shown()).toBe(false);
		cleanup();
		const off = new Config();
		off.tutorialBar = false;
		expect(notice(1, off).shown()).toBe(false);
		cleanup();
		const { game, refresh, shown } = notice(1);
		expect(shown()).toBe(true);
		game.level = 1;
		await refresh();
		expect(shown()).toBe(false);
	});

	it('a tap opens Settings, and seeing Settings ends it for good', async () => {
		const { game, onopen, refresh, shown, getByRole } = notice(1);
		await fireEvent.click(getByRole('button', { name: /settings/ }));
		expect(onopen).toHaveBeenCalledOnce();
		game.menu = 'settings';
		await refresh();
		expect(shown()).toBe(false);
		game.menu = 'practice';
		await refresh();
		expect(shown()).toBe(false);
		expect(stored()).toBe(true);
	});

	it('dismiss ends it for good without going anywhere', async () => {
		const { onopen, shown, getByRole } = notice(1);
		await fireEvent.click(getByRole('button', { name: 'dismiss' }));
		flushSync();
		expect(shown()).toBe(false);
		expect(onopen).not.toHaveBeenCalled();
		expect(stored()).toBe(true);
	});

	it('a visit to Settings before the first retreat does not count', async () => {
		const { game, refresh } = notice(0);
		game.menu = 'settings';
		await refresh();
		expect(stored()).toBe(false);
	});
});
