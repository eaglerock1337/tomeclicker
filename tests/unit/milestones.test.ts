// Design 0034 §3 to §5: what retreats give for good, and the page that lists it
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import PageHarness from '../components/PageHarness.svelte';
import Header from '#lib/header.svelte';
import Navbar from '#lib/navbar.svelte';
import Settings from '#lib/views/settings.svelte';
import Milestones from '#lib/views/milestones.svelte';
import { Config } from '#lib/config.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import {
	loadMilestonesFromData,
	MILESTONES,
	MILESTONES_PAGE_AT,
	milestoneEffects,
	milestoneText,
	type MilestoneEffects
} from '#lib/config/milestones.ts';
import { Game } from '#lib/game.ts';
import { MAX_LEVEL_LABEL } from '#lib/utils/upgrade-display.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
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
	localStorage.clear();
});

const at = (effect: keyof MilestoneEffects) => MILESTONES.find((m) => m.effect[effect])!.at;

/** A game that has just made this many retreats */
function afterRetreats(count: number): Game {
	const game = new GameBuilder().build();
	game.retreatCount = count - 1;
	const n = game.getRunStatCap();
	game.level = game.getLevelCap();
	game.setStats({ ...game.stats, strength: n, agility: n, willpower: n, endurance: n });
	const gate = game.getRetreatGate();
	game.journeyExp = gate.exp;
	game.adventure.load({ ...emptyAdventureState(), journeyAp: gate.ap });
	expect(game.retreat()).toBe(true);
	expect(game.retreatCount).toBe(count);
	return game;
}

describe('milestones.yaml', () => {
	it('must rise, and name only known effects', () => {
		const rung = (n: number, effect: object = { startLevel: 2 }) => ({
			id: `m${n}`,
			at: n,
			text: 'x',
			effect
		});
		expect(
			loadMilestonesFromData({ pageAt: 1, retreats: [rung(1), rung(2)] }).retreats
		).toHaveLength(2);
		expect(() => loadMilestonesFromData({ pageAt: 1, retreats: [rung(2), rung(2)] })).toThrow();
		expect(() => loadMilestonesFromData({ pageAt: 1, retreats: [rung(1, { nope: 1 })] })).toThrow();
	});

	it('fills every number in its text', () => {
		for (const m of MILESTONES) expect(milestoneText(m)).not.toMatch(/[{}]|undefined|NaN/);
	});

	it('heals the same share as every other source, so the chances can add up', () => {
		const { share } = milestoneEffects(at('regen')).regen!;
		const others = Object.values(loadJewelry().items).flatMap((i) => (i.regen ? [i.regen] : []));
		expect(others.length).toBeGreaterThan(0);
		for (const regen of others) expect(regen.share).toBe(share);
	});
});

describe('what a retreat gives', () => {
	const owned = (game: Game) => game.getAutoResearchUpgrade()!.currentLevel;

	it('research after training, owned from the start of every journey', () => {
		const first = at('autoResearch');
		expect(owned(afterRetreats(first - 1))).toBe(0);
		const game = afterRetreats(first);
		expect(owned(game)).toBe(1);
		expect(game.ownsAutoResearch()).toBe(true);
		game.hardReset();
		expect(owned(game)).toBe(0);
	});

	it('reaches a save already past the milestone when it loads', () => {
		const load = (retreats: number) => {
			const old = new GameBuilder().withLevel(4).build();
			old.retreatCount = retreats;
			const game = new Game();
			expect(game.importSave(old.exportSave()).success).toBe(true);
			return owned(game);
		};
		expect(load(at('autoResearch') - 1)).toBe(0);
		expect(load(at('autoResearch'))).toBe(1);
	});

	it('healing in every fight, added to the amulet’s', () => {
		const { regen } = milestoneEffects(at('regen'));
		const game = new GameBuilder().withLevel(5).build();
		const heals = () => game.adventure.getPlayerCombatant().regen;
		game.retreatCount = at('regen') - 1;
		expect(heals()).toBeUndefined();
		game.retreatCount++;
		expect(heals()).toEqual(regen);

		const key = 'zone-1/amulet';
		const wearing = {
			...emptyAdventureState(),
			items: { [key]: { drops: 1, level: 1, itemExp: 0 } },
			loadout: { amulet: key }
		};
		game.retreatCount = 0;
		game.adventure.load(wearing);
		const alone = heals()!;
		game.retreatCount = at('regen');
		expect(heals()!.chance).toBeCloseTo(alone.chance + regen!.chance);
		expect(heals()!.share).toBe(alone.share);
	});

	it('a higher starting level, with its EXP rates', () => {
		const first = MILESTONES.find((m) => m.effect.startLevel)!;
		expect(afterRetreats(first.at - 1).level).toBe(1);
		const game = afterRetreats(first.at);
		expect(game.level).toBe(first.effect.startLevel);
		const rate = game.clickMultiplier;
		game.level = 1;
		game.recalculateClickMultiplier();
		expect(rate).toBeGreaterThan(game.clickMultiplier);
		game.hardReset();
		expect(game.level).toBe(1);
	});
});

describe('the bigger progress line', () => {
	const header = (retreats: number, bigLine: boolean, exp = 0, patch = (_: Game) => {}) => {
		cleanup();
		const game = new GameBuilder().withLevel(3).withExp(exp).build();
		game.retreatCount = retreats;
		patch(game);
		const { container } = render(Header, { props: { game, bigLine } });
		return { game, text: container.querySelector('[data-testid="progress-goal"]')?.textContent };
	};
	const first = at('bigProgressLine');

	it('shows once its milestone is reached and it is switched on', () => {
		expect(header(first - 1, true).text).toBeUndefined();
		expect(header(first, false).text).toBeUndefined();
		expect(header(first, true).text).toBeTruthy();
	});

	it('names what comes next, how much it has and how far it is', () => {
		const special = (g: Game) => Object.values(g.upgrades).filter((u) => u.category === 'special');
		const own = (g: Game) => special(g).forEach((u) => (u.currentLevel = u.maxLevel));
		const { game, text } = header(first, true, 0);
		expect(text).toContain(`${game.upgrades.discipline.name} 1:`);
		expect(text).toMatch(/ 0%$/);
		const half = header(first, true, game.getLevelUpCost() / 2, own);
		expect(half.text).toContain('level 4:');
		expect(half.text).toMatch(/ 50%$/);
		const capped = header(first, true, 0, (g) => {
			own(g);
			g.level = g.getLevelCap();
		});
		expect(capped.text).toBe(MAX_LEVEL_LABEL);
	});

	it('has its switch in settings from then on, and the choice is remembered', async () => {
		const open = (retreats: number, config: Config) => {
			cleanup();
			const game = new GameBuilder().withLevel(3).build();
			game.retreatCount = retreats;
			const props = { page: Settings as never, game, config };
			return [...render(PageHarness, { props }).container.querySelectorAll('[role="switch"]')].find(
				(s) => s.textContent!.includes('bigger progress line')
			);
		};
		const config = new Config();
		expect(open(first - 1, config)).toBeUndefined();
		await fireEvent.click(open(first, config)!);
		expect(config.bigProgressLine).toBe(true);
		config.saveToLocalStorage();
		const next = new Config();
		next.loadFromLocalStorage();
		expect(next.bigProgressLine).toBe(true);
		next.resetToDefaults();
		expect(next.bigProgressLine).toBe(false);
	});
});

describe('the page', () => {
	const mount = (
		page: typeof Navbar | typeof Milestones,
		retreats: number,
		config = new Config()
	) => {
		const game = new GameBuilder().withLevel(3).build();
		game.retreatCount = retreats;
		return render(PageHarness, { props: { page: page as never, game, config } }).container;
	};
	const navButton = (container: Element) =>
		[...container.querySelectorAll('.track > button')].find(
			(b) => b.querySelector('span')?.textContent === 'milestones'
		);

	it('appears with the second retreat, the first milestone already reached and not new', () => {
		expect(navButton(mount(Navbar, MILESTONES_PAGE_AT - 1))).toBeUndefined();
		cleanup();
		expect(
			navButton(mount(Navbar, MILESTONES_PAGE_AT))!.querySelector('.notification-badge')!
				.textContent
		).toBe('1');
		cleanup();
		const [first, second] = mount(Milestones, MILESTONES_PAGE_AT).querySelectorAll('li');
		expect(first.textContent).toMatch(/1\s+retreat\s/);
		expect(first.classList.contains('reached')).toBe(true);
		expect(first.hasAttribute('data-cue-box')).toBe(false);
		expect(second.dataset.cueBox).toBe('blue');
	});

	it('marks what is new once, and clears the count', () => {
		const config = new Config();
		const count = MILESTONES_PAGE_AT + 1;
		const fresh = () =>
			mount(Milestones, count, config).querySelectorAll('[data-cue-box="blue"]').length;
		expect(fresh()).toBe(2);
		expect(new Config().loadFromLocalStorage()).toBe(true);
		cleanup();
		expect(fresh()).toBe(0);
		cleanup();
		const loaded = new Config();
		loaded.loadFromLocalStorage();
		expect(
			navButton(mount(Navbar, count, loaded))!.querySelector('.notification-badge')
		).toBeNull();
	});

	it('lists the whole ladder, with one rung next until all are reached', () => {
		const rungs = (retreats: number) => {
			cleanup();
			const list = mount(Milestones, retreats);
			return ['li', 'li.reached', 'li.next'].map((s) => list.querySelectorAll(s).length);
		};
		const all = MILESTONES.length;
		expect(rungs(MILESTONES[0].at)).toEqual([all, 1, 1]);
		expect(rungs(MILESTONES.at(-1)!.at)).toEqual([all, all, 0]);
	});
});
