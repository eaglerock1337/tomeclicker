import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import type { Game } from '#lib/game.ts';
import { Config } from '#lib/config.ts';
import { loadApUpgrades, loadApUpgradesFromData } from '#lib/config/config-loader.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { GameBuilder } from '../helpers/gameFactory';

// Auto-farm (0018 "Training row 4"): level 1 makes research the default idle
// action, level 2 goes back to a preferred area once research has paid for it

const A1 = 'zone-1/area-1';
const A2 = 'zone-1/area-2';
const RESEARCH = 'study-research';
const cell = loadApUpgrades().cells['auto-farm'];
const ENTRIES = cell.effect.farmEntries!;
const DEFEAT_LIMIT = cell.effect.farmDefeatLimit!;

function own(game: Game, apUpgrades: Record<string, number>): void {
	const state = game.adventure.serialize();
	game.adventure.load({ ...state, apUpgrades: { ...state.apUpgrades, ...apUpgrades } });
}

function setAll(game: Game, n: number): void {
	game.setStats({ ...game.stats, strength: n, agility: n, willpower: n, endurance: n });
}

const strong = (game: Game) => setAll(game, 60);
const weak = (game: Game) => setAll(game, 0);

/** A game at the adventure unlock with rich EXP and auto-farm at this level */
function ready(level: number): Game {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	strong(game);
	game.adventureModeUnlocked = true;
	game.rng = createSeededRng(1);
	if (level > 0) own(game, { 'auto-farm': level });
	return game;
}

const researching = (game: Game) => game.studyingActions[RESEARCH].isActive;
const idle = (game: Game) =>
	!game.adventure.isRunning() && !Object.values(game.studyingActions).some((a) => a.isActive);

function tick(game: Game, ms = 1000): void {
	vi.advanceTimersByTime(ms);
	game.updateIdleActions();
}

function tickUntil(game: Game, until: () => boolean): void {
	game.updateIdleActions();
	for (let i = 0; i < 20_000 && !until(); i++) tick(game);
	expect(until()).toBe(true);
}

const runOver = (game: Game) => tickUntil(game, () => !game.adventure.isRunning());

/** One whole research cycle, and no more */
function researchCycle(game: Game): void {
	game.updateIdleActions();
	tick(game, game.getStudyingDuration(RESEARCH) + 1);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('the cell', () => {
	it('unlocks only its own feature, and auto-retry only its own', () => {
		const farm = ready(2);
		expect(farm.adventure.hasAutoRetry()).toBe(false);
		expect(farm.adventure.getAutoFarm()).toEqual({
			level: 2,
			entries: ENTRIES,
			defeatLimit: DEFEAT_LIMIT
		});

		const retry = ready(0);
		own(retry, { 'auto-retry': 1 });
		expect(retry.adventure.hasAutoRetry()).toBe(true);
		expect(retry.adventure.getAutoFarm().level).toBe(0);
	});

	it('needs its two numbers, and no other cell may carry them', () => {
		const missing = structuredClone(loadApUpgrades());
		delete missing.cells['auto-farm'].effect.farmDefeatLimit;
		expect(() => loadApUpgradesFromData(missing)).toThrow(/go with unlock autoFarm/);

		const stray = structuredClone(loadApUpgrades());
		stray.cells['auto-retry'].effect.farmEntries = 2;
		expect(() => loadApUpgradesFromData(stray)).toThrow(/go with unlock autoFarm/);
	});
});

describe('level 1: research is the default idle action', () => {
	it('leaves the slot empty for a non-owner', () => {
		const game = ready(0);
		game.startAdventure(A1);
		runOver(game);
		expect(idle(game)).toBe(true);
		expect(game.researchTookOver).toBe(false);
	});

	it('takes over after a finished run', () => {
		const game = ready(1);
		game.startAdventure(A1);
		runOver(game);
		expect(game.adventureStop).toBe('finished');
		expect(researching(game)).toBe(true);
		expect(game.researchTookOver).toBe(true);
		expect(game.idleSlotEmpty()).toBe(false);
	});

	it('takes over after a defeat once recovery ends, keeping the combat log', () => {
		const game = ready(1);
		weak(game);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.isRecovering());
		expect(researching(game)).toBe(false);
		runOver(game);
		expect(game.adventureStop).toBe('death');
		expect(researching(game)).toBe(true);
		expect(game.adventure.getRunLog().length).toBeGreaterThan(0);
	});

	it('takes over after a stop, once home', () => {
		const game = ready(1);
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'fight');
		game.stopAdventure();
		expect(researching(game)).toBe(false);
		runOver(game);
		expect(game.adventureStop).toBe('stopped');
		expect(researching(game)).toBe(true);
	});

	it('starts research when bought with the slot empty, not during a run', () => {
		const buy = (game: Game) => {
			own(game, { 'hard-lessons': 1, 'well-rounded': 1, seasoned: 1 });
			game.adventure.load({ ...game.adventure.serialize(), ap: cell.costs[0] });
			expect(game.buyApUpgrade('auto-farm')).toBe(true);
		};
		const empty = ready(0);
		buy(empty);
		expect(researching(empty)).toBe(true);

		const running = ready(0);
		running.startAdventure(A1);
		buy(running);
		expect(running.adventure.isRunning()).toBe(true);
		expect(researching(running)).toBe(false);

		const early = ready(0);
		early.level = 1;
		buy(early);
		expect(idle(early)).toBe(true);
	});

	it('starts research on loading an owner with an empty slot, and leaves other saves alone', () => {
		const reload = (game: Game) => {
			const next = new GameBuilder().build();
			expect(next.importSave(game.exportSave()).success).toBe(true);
			return next;
		};
		expect(researching(reload(ready(1)))).toBe(true);
		expect(idle(reload(ready(0)))).toBe(true);

		const training = ready(1);
		expect(training.startIdleAction('studying', 'study-athletics')).toBe(true);
		const loaded = reload(training);
		expect(loaded.studyingActions['study-athletics'].isActive).toBe(true);
		expect(researching(loaded)).toBe(false);
	});

	it('stays off when the player turns research off', () => {
		const game = ready(1);
		game.startIdleAction('studying', RESEARCH);
		game.stopIdleAction('studying', RESEARCH);
		tick(game);
		tick(game, 60_000);
		expect(idle(game)).toBe(true);
	});
});

describe('level 2: a preferred area', () => {
	/** Researching, with auto-farm set on an area */
	function farming(level = 2, area: string | null = A1): Game {
		const game = ready(level);
		game.setFarmArea(area);
		game.startIdleAction('studying', RESEARCH);
		return game;
	}

	it('sets out at the threshold, goes while it can pay, and waits to refill', () => {
		const game = farming();
		const cost = () => game.adventure.getEntryCost(A1);
		game.exp = 0;
		researchCycle(game);
		const payout = game.exp;
		expect(payout).toBeGreaterThan(0);
		expect(payout).toBeLessThan(cost());

		game.exp = ENTRIES * cost() - 2 * payout;
		researchCycle(game);
		expect(game.adventure.isRunning()).toBe(false);
		researchCycle(game);
		expect(game.adventure.getRunStatus()?.area.key).toBe(A1);
		expect(researching(game)).toBe(false);

		// Out of EXP: the run in progress ends, the next entry can't be paid
		game.exp = -1e9;
		runOver(game);
		expect(game.adventureStop).toBe('unaffordable');
		expect(researching(game)).toBe(true);

		// One entry is enough to repeat but not to set out again
		game.exp = (ENTRIES - 1) * cost() - payout;
		researchCycle(game);
		expect(game.adventure.isRunning()).toBe(false);
		game.exp = ENTRIES * cost();
		researchCycle(game);
		expect(game.adventure.isRunning()).toBe(true);
	});

	it('repeats its area without auto-retry, whoever started the run', () => {
		const game = farming();
		game.startAdventure(A1);
		tickUntil(game, () => game.adventure.getCompletions(A1) >= 2);
		expect(game.adventure.isRunning()).toBe(true);
		expect(game.adventureStop).toBeNull();
	});

	it('does nothing at level 1, or when the preference is research', () => {
		for (const game of [farming(1), farming(2, null)]) {
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(false);
			expect(researching(game)).toBe(true);
		}
	});

	it('keeps a pick that is locked or unknown, and waits', () => {
		for (const area of [A2, 'zone-9/area-1']) {
			const game = farming(2, area);
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(false);
			expect(game.farmArea).toBe(area);
		}
	});

	it('counts the first tick after setting out, which a hidden tab can delay', () => {
		const game = farming();
		tickUntil(game, () => game.adventure.isRunning());
		const before = game.adventure.serialize().run!.elapsedSeconds;
		tick(game);
		expect(game.adventure.serialize().run!.elapsedSeconds).toBeGreaterThan(before);
	});

	it('never interrupts stat training', () => {
		const game = ready(2);
		setAll(game, 1); // below the stat cap, so training goes on
		game.setFarmArea(A1);
		game.startIdleAction('studying', 'study-athletics');
		tick(game);
		tick(game, 60_000);
		expect(game.adventure.isRunning()).toBe(false);
		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
	});

	it('lets a run elsewhere finish by its own rules, then researches, then returns', () => {
		const game = farming();
		own(game, { 'auto-retry': 1 });
		game.autoRetry = true;
		const state = game.adventure.serialize();
		game.adventure.load({ ...state, areaCompletions: { [A1]: 10 } });
		game.startAdventure(A2);
		tickUntil(game, () => game.adventure.getCompletions(A2) >= 2);
		expect(game.adventure.getRunStatus()?.area.key).toBe(A2);
		game.autoRetry = false;
		runOver(game);
		expect(researching(game)).toBe(true);
		researchCycle(game);
		expect(game.adventure.getRunStatus()?.area.key).toBe(A1);
	});

	it('counts as an auto-retry repeat for long haul', () => {
		const secondsToWin = (area: string | null) => {
			const game = farming(2, area);
			own(game, { 'long-haul': 10 });
			game.startAdventure(A1);
			let seconds = 0;
			game.updateIdleActions();
			while (game.adventure.getCompletions(A1) === 0) {
				tick(game, 100);
				seconds += 0.1;
			}
			return seconds;
		};
		expect(secondsToWin(A1)).toBeLessThan(secondsToWin(null));
	});

	describe('pauses', () => {
		/** One trip auto-farm sets out on: research pays, the run plays out */
		function trip(game: Game): void {
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(true);
			runOver(game);
		}

		function lose(game: Game, times: number): void {
			weak(game);
			for (let i = 0; i < times; i++) trip(game);
		}

		it(`after ${DEFEAT_LIMIT} defeats in a row, staying in research`, () => {
			const game = farming();
			lose(game, DEFEAT_LIMIT - 1);
			expect(game.farmPause).toBeNull();
			lose(game, 1);
			expect(game.farmPause).toBe('defeats');
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(false);
			expect(researching(game)).toBe(true);
		});

		it('on an area that enemy levels made a sure loss (0006 §8c)', () => {
			const game = farming();
			// Stats that walked area 5 before the levels, with no gear, and can't now
			game.adventure.load({
				...game.adventure.serialize(),
				areaCompletions: {
					'zone-1/area-1': 10,
					'zone-1/area-2': 10,
					'zone-1/area-3': 10,
					'zone-1/area-4': 10
				}
			});
			setAll(game, 20);
			const A5 = 'zone-1/area-5';
			expect(game.adventure.getWinChance(A5)).toBe(0);
			game.setFarmArea(A5);
			for (let i = 0; i < DEFEAT_LIMIT; i++) trip(game);
			expect(game.farmPause).toBe('defeats');
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(false);
		});

		it('counts again from zero after a win', () => {
			const game = farming();
			lose(game, DEFEAT_LIMIT - 1);
			strong(game);
			researchCycle(game);
			tickUntil(game, () => game.adventure.getCompletions(A1) >= 1);
			// The repeat already set out with the strong stats; end the trip
			game.exp = -1e12;
			runOver(game);
			game.exp = 1e15;
			lose(game, DEFEAT_LIMIT - 1);
			expect(game.farmPause).toBeNull();
		});

		it('when the player returns home, until resumed, re-picked or a run started by hand', () => {
			const returnHome = (game: Game) => {
				game.startAdventure(A1);
				tickUntil(game, () => game.adventure.getRunStatus()?.phase === 'fight');
				game.stopAdventure();
				expect(game.farmPause).toBe('returned');
				runOver(game);
			};
			const game = farming();
			returnHome(game);
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(false);

			game.resumeFarm();
			researchCycle(game);
			expect(game.adventure.isRunning()).toBe(true);
			game.exp = -1e12;
			runOver(game);
			game.exp = 1e15;

			returnHome(game);
			game.setFarmArea(A1);
			expect(game.farmPause).toBeNull();
			returnHome(game);
			game.startAdventure(A1);
			expect(game.farmPause).toBeNull();
		});

		it('not on a press that stops nothing', () => {
			const game = farming();
			game.stopAdventure();
			game.startAdventure(A1);
			game.stopAdventure();
			expect(game.farmPause).toBeNull();
		});

		it('are lifted by a hard reset, which keeps the pick as it keeps auto-retry', () => {
			const game = farming();
			game.autoRetry = true;
			game.farmPause = 'returned';
			game.hardReset();
			expect(game.farmPause).toBeNull();
			expect(game.farmArea).toBe(A1);
			expect(game.autoRetry).toBe(true);
		});
	});
});

describe('the preference', () => {
	const store = () => {
		const values = new Map<string, string>();
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => values.get(k) ?? null,
			setItem: (k: string, v: string) => values.set(k, v),
			removeItem: (k: string) => values.delete(k)
		});
	};

	it('persists in the browser settings, not the save', () => {
		store();
		const config = new Config();
		expect(config.farmArea).toBeNull();
		config.farmArea = 'zone-9/area-1';
		config.saveToLocalStorage();
		const loaded = new Config();
		loaded.loadFromLocalStorage();
		expect(loaded.farmArea).toBe('zone-9/area-1');
		loaded.resetToDefaults();
		expect(loaded.farmArea).toBeNull();

		const game = ready(2);
		game.setFarmArea('zone-9/area-1');
		expect(game.exportSave()).not.toContain('zone-9/area-1');
	});
});

describe('the adventure page', () => {
	function page(level: number, config = new Config()) {
		vi.stubGlobal('matchMedia', () => ({
			matches: false,
			addEventListener() {},
			removeEventListener() {}
		}));
		const game = ready(level);
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');
		return { game, config, ...render(AdventureHarness, { props: { game, config } }) };
	}
	const select = (c: Element) => c.querySelector<HTMLSelectElement>('#farm-area');

	it('offers the choice only at level 2, listing research and each open area', () => {
		expect(select(page(1).container)).toBeNull();
		cleanup();
		const { container, game } = page(2);
		const open = game.adventure.getOpenAreas('zone-1');
		const options = [...select(container)!.options];
		expect(options.map((o) => o.value)).toEqual(['', ...open.map((a) => a.key)]);
		expect(options.slice(1).map((o) => o.textContent)).toEqual(open.map((a) => a.name));
		expect(container.querySelector('label[for="farm-area"]')).not.toBeNull();
	});

	it('sets the preference, and offers to resume a pause', async () => {
		const { container, game, config } = page(2);
		await fireEvent.change(select(container)!, { target: { value: A1 } });
		expect(config.farmArea).toBe(A1);
		expect(game.farmArea).toBe(A1);
		cleanup();

		game.farmPause = 'returned';
		const again = render(AdventureHarness, { props: { game, config } });
		expect(select(again.container)!.value).toBe(A1);
		const resume = again.container.querySelector<HTMLButtonElement>('.resume-button')!;
		await fireEvent.click(resume);
		expect(game.farmPause).toBeNull();
	});

	it('shows a pick that is not open yet without naming it', () => {
		const config = new Config();
		config.farmArea = A2;
		const { container, game } = page(2, config);
		expect(select(container)!.value).toBe(A2);
		expect(select(container)!.textContent).not.toContain(game.adventure.getArea(A2)!.name);
	});

	it('says research took over after a run only when it did', () => {
		for (const level of [0, 1]) {
			const game = ready(level);
			game.startAdventure(A1);
			runOver(game);
			game.checkStoryUnlocks();
			game.dismissStoryModal('act2-interlude');
			vi.stubGlobal('matchMedia', () => ({
				matches: false,
				addEventListener() {},
				removeEventListener() {}
			}));
			const { container } = render(AdventureHarness, { props: { game } });
			const note = container.querySelector('.stop-note')?.textContent ?? '';
			expect(note.includes('research took over')).toBe(level === 1);
			cleanup();
		}
	});
});

// 0012 §33: the first tier's major KP upgrade
describe('auto-farm owned through KP', () => {
	const [id] = Object.entries(loadKnowledge().nodes).find(([, n]) => n.levels[0].autoFarm)!;
	const learned = () => {
		const game = ready(0);
		expect(game.adventure.getAutoFarm().level).toBe(0);
		game.knowledge.ensureEarned(100);
		expect(game.knowledge.buy('levels')).toBe(true);
		expect(game.knowledge.buy(id)).toBe(true);
		return game;
	};

	it('is owned in full at once, with nothing left to buy with AP', () => {
		const game = learned();
		expect(game.adventure.getAutoFarm()).toEqual({
			level: cell.costs.length,
			entries: ENTRIES,
			defeatLimit: DEFEAT_LIMIT
		});
		expect(game.adventure.getApUpgradeCost('auto-farm')).toBeNull();
		expect(game.adventure.getApGrid().find((c) => c.id === 'auto-farm')!.status).toBe('maxed');
		// Never written as an AP purchase, so a respec takes it away again
		expect(game.adventure.serialize().apUpgrades).toEqual({});
	});

	it('repeats the picked area, and hands research the slot from any other', () => {
		const farm = learned();
		farm.setFarmArea(A1);
		expect(farm.startAdventure(A1)).toBe(true);
		tickUntil(farm, () => farm.adventure.getCompletions(A1) >= 2);
		expect(farm.adventure.isRunning()).toBe(true);

		const game = learned();
		expect(game.startAdventure(A1)).toBe(true);
		runOver(game);
		expect(researching(game)).toBe(true);
	});

	it('stays through a new journey, and goes with a respec', () => {
		const game = learned();
		game.adventure.resetJourney();
		expect(game.adventure.getAutoFarm().level).toBe(cell.costs.length);
		expect(game.knowledge.plan({ levels: 1 })).toBe(true);
		game.knowledge.applyPlanned();
		expect(game.adventure.getAutoFarm().level).toBe(0);
	});
});
