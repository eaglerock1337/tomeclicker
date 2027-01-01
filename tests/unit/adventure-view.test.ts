import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { Config } from '#lib/config.ts';
import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import { formatFine, formatFineRange, formatValue } from '#lib/utils/format.ts';

// These tests cover how zones open, so they lift zones.yaml's openZones lock
// (zone 2 is shut until gear ships, operator 2026-12-17); adventure-zone-lock
// tests the lock itself
vi.mock('#lib/config/zones.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/config/zones.ts')>();
	return {
		...actual,
		loadZones: () => {
			const world = actual.loadZones();
			return { ...world, rules: { ...world.rules, openZones: undefined } };
		}
	};
});

// Phone width unless a test says otherwise: the combat log's default depends on it
const stubWidth = (wide: boolean) =>
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: wide && query.includes('min-width'),
		media: query,
		addEventListener() {},
		removeEventListener() {}
	}));

beforeEach(() => stubWidth(false));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function readyGame() {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	// Revealed means the act II interlude was seen too (0021 §1)
	game.checkStoryUnlocks();
	game.dismissStoryModal('act2-interlude');
	return game;
}

function labels(container: Element, selector: string): string[] {
	return [...container.querySelectorAll(selector)].map((el) =>
		(el.textContent ?? '').replace(/\s+/g, ' ').trim()
	);
}

describe('Adventure unlock page', () => {
	const trained = (stat: number) => {
		const game = new GameBuilder().withLevel(4).build();
		game.setStats({
			...game.stats,
			strength: stat,
			agility: stat,
			willpower: stat,
			endurance: stat
		});
		return game;
	};
	const button = (c: Element) => c.querySelector<HTMLButtonElement>('.unlock-button');

	it('shows the intro, the checklist and a note, but no button, while still training', () => {
		const { container } = render(AdventureHarness, { props: { game: trained(1) } });
		expect(container.querySelector('.intro')?.textContent?.trim()).toBeTruthy();
		expect(container.querySelector('.note')?.textContent?.trim()).toBeTruthy();
		expect(container.querySelector('.note.ready')).toBeNull();
		expect(container.querySelectorAll('.requirement-item')).toHaveLength(4);
		expect(button(container)).toBeNull();
	});

	it('asks for a name on the first click, then unlocks once there is one', async () => {
		const game = trained(ADVENTURE_STAT_REQUIREMENT);
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.note.ready')).not.toBeNull();
		await fireEvent.click(button(container)!);
		expect(game.adventureModeUnlocked).toBe(false);
		expect(container.querySelector('.step:not(.met)')).not.toBeNull();
		expect(button(container)).toBeNull();
		// The block itself leads to where the name is set
		await fireEvent.click(container.querySelector('button.step')!);
		expect(game.menu).toBe('settings');
		expect(game.adventureModeUnlocked).toBe(false);
		cleanup();

		// The themes come next, on the first journey only
		game.nameChanged = true;
		const waiting = render(AdventureHarness, { props: { game } });
		expect(waiting.container.querySelectorAll('.step.met')).toHaveLength(1);
		expect(button(waiting.container)).toBeNull();
		game.retreatCount = 1;
		expect(game.adventureWaitsOn()).toBeNull();
		game.retreatCount = 0;
		cleanup();

		game.themeSeen = true;
		const named = render(AdventureHarness, { props: { game } });
		expect(named.container.querySelectorAll('.step.met')).toHaveLength(2);
		await fireEvent.click(button(named.container)!);
		expect(game.adventureModeUnlocked).toBe(true);
	});

	it('fills each bar to its progress and never past the end', () => {
		const game = trained(ADVENTURE_STAT_REQUIREMENT * 3);
		game.setStats({ ...game.stats, agility: 1 });
		const { container } = render(AdventureHarness, { props: { game } });
		const widths = [...container.querySelectorAll<HTMLElement>('.fill')].map((f) =>
			parseFloat(f.style.width)
		);
		expect(widths[0]).toBe(100);
		expect(widths[1]).toBeCloseTo(100 / ADVENTURE_STAT_REQUIREMENT);
	});
});

describe('the "?" page before adventure (0003)', () => {
	const mount = (stats: Record<string, number>, exp = 1e9) => {
		const game = new GameBuilder().withLevel(3).withExp(exp).withStats(stats).build();
		return { game, ...render(AdventureHarness, { props: { game } }) };
	};
	const one = { strength: 1, agility: 1, willpower: 1, endurance: 1 };

	it('asks for one level in each stat and level 4, unnamed, and leads to the library', async () => {
		const { game, container } = mount({ strength: 1 });
		expect(container.querySelector('h1')?.textContent).toBe('???');
		expect(container.innerHTML.toLowerCase()).not.toContain('adventure');
		expect(labels(container, '.requirement-value')).toEqual([
			'3 / 4',
			'1 / 1 ✓',
			...Array(3).fill('0 / 1')
		]);
		// A stat is named once it has a level
		expect(labels(container, '.requirement-label').slice(1)).toEqual([
			'strength:',
			...Array(3).fill('???:')
		]);
		expect(container.querySelector('.note')).toBeNull();
		expect(container.querySelector('.unlock-button.quiet')).toBeNull();
		await fireEvent.click(container.querySelector('.unlock-button')!);
		expect(game.menu).toBe('library');
	});

	it('is not green when no stat can start, and drops the button once all are trained', () => {
		const poor = mount({}, 0).container;
		expect(poor.querySelector('.unlock-button.quiet')).not.toBeNull();
		cleanup();
		const { container } = mount(one);
		expect(container.querySelector('.unlock-button')).toBeNull();
		expect(container.querySelectorAll('.requirement-item.met')).toHaveLength(4);
	});
});

describe('Adventure view reveal (0021 §1)', () => {
	it('stays on the locked view, with no zone or enemy names, while the interlude is pending', async () => {
		const game = readyGame();
		// Back to just-unlocked: the interlude is queued but not yet dismissed
		const fresh = new GameBuilder().withLevel(5).withExp(1e15).build();
		fresh.setStats(game.stats);
		fresh.adventureModeUnlocked = true;
		fresh.checkStoryUnlocks();
		expect(fresh.adventureRevealed()).toBe(false);
		const { container, component } = render(AdventureHarness, { props: { game: fresh } });
		void component;
		expect(container.querySelector('.locked-content')).not.toBeNull();
		expect(container.querySelector('.zone-header')).toBeNull();
		const text = container.textContent ?? '';
		for (const zone of fresh.adventure.getZones()) {
			expect(text).not.toContain(zone.name);
			for (const area of zone.areas) expect(text).not.toContain(area.name);
		}
	});

	it('shows the playable page once the interlude is dismissed', async () => {
		const fresh = new GameBuilder().withLevel(5).withExp(1e15).build();
		fresh.adventureModeUnlocked = true;
		fresh.checkStoryUnlocks();
		const { container, rerender } = render(AdventureHarness, { props: { game: fresh } });
		expect(container.querySelector('.zone-header')).toBeNull();
		fresh.dismissStoryModal('act2-interlude');
		// The root re-signals the game every tick; a new prop stands in for that
		await rerender({ game: fresh });
		await Promise.resolve();
		expect(container.querySelector('.locked-content')).toBeNull();
		expect(container.querySelector('.zone-header')).not.toBeNull();
	});
});

describe('Adventure view', () => {
	it('lists only open zones, each with its description, and no ??? for the next', () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		const zones = game.adventure.getZones();
		expect(zones.length).toBeGreaterThan(1);
		const headers = container.querySelectorAll('.zone-header');
		expect(headers).toHaveLength(1);
		expect(headers[0].querySelector('.zone-name')!.textContent).toBe(zones[0].name);
		expect(headers[0].querySelector('.zone-description')!.textContent).toBe(zones[0].description);
		expect(container.textContent).not.toContain('???');
		expect(container.textContent).not.toContain(zones[1].name);
		// The carousels are gone
		expect(container.querySelector('[aria-label="next zone"]')).toBeNull();
	});

	it('lists a zone once it opens', () => {
		const game = readyGame();
		const state = emptyAdventureState();
		state.areaCompletions['zone-1/area-1'] = 10;
		state.areaCompletions['zone-1/area-5'] = 10;
		state.marathonsWon = ['zone-1'];
		game.adventure.load(state);
		const { container } = render(AdventureHarness, { props: { game } });
		const names = labels(container, '.zone-name');
		expect(names).toEqual(
			game.adventure
				.getZones()
				.filter((z) => game.adventure.isZoneOpen(z.id))
				.map((z) => z.name)
		);
		expect(names.length).toBeGreaterThan(1);
	});

	it('shows an area tile with description, cost, wins, win chance and a start button', () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		const tiles = container.querySelectorAll('.area-card');
		// Only area 1 is open: no locked tiles
		expect(tiles).toHaveLength(1);
		const tile = tiles[0];
		const area = game.adventure.getOpenAreas('zone-1')[0];
		expect(tile.querySelector('.area-name')!.textContent).toContain(area.name);
		expect(tile.querySelector('.area-description')!.textContent).toBe(area.description);
		expect(tile.querySelector('.area-stats')!.textContent).toMatch(/wins 0 .*cost .* EXP/);
		expect(tile.querySelector('.win-chance')!.textContent).toContain('win chance');
		expect(tile.textContent).toContain('win 10 runs here to unlock the next area');
		const start = tile.querySelector<HTMLButtonElement>('.start-button')!;
		expect(start.textContent!.trim()).toBe('start');
		expect(start.disabled).toBe(false);
	});

	it.each([
		[0, 0, 'very unlikely'],
		[0.244, 24, 'very unlikely'],
		[0.245, 25, 'risky'],
		[0.494, 49, 'risky'],
		[0.495, 50, 'fair'],
		[0.744, 74, 'fair'],
		[0.745, 75, 'good'],
		[1, 100, 'good']
	])('uses the displayed win chance to choose its label (%s)', (estimate, percent, label) => {
		const game = readyGame();
		vi.spyOn(game.adventure, 'getWinChance').mockReturnValue(estimate);
		const { container } = render(AdventureHarness, { props: { game } });
		const card = container.querySelector('.area-card')!;
		const chance = card.querySelector('.win-chance')!;
		expect(chance.textContent).toContain(`${percent}%`);
		expect(chance.querySelector('span')?.textContent).toBe(label);
		const start = card.querySelector<HTMLButtonElement>('.start-button')!;
		expect(start.getAttribute('aria-describedby')).toBe(chance.id);
		expect(start.disabled).toBe(false);
	});

	describe('the quick picker (0029 §5)', () => {
		// Area 1 costs 10 and area 2 costs 20, whatever the balance says
		const twoAreas = (exp: number, chances = [1, 1]) => {
			const game = readyGame();
			const state = emptyAdventureState();
			state.areaCompletions['zone-1/area-1'] = 10;
			game.adventure.load(state);
			game.exp = exp;
			vi.spyOn(game.adventure, 'getEntryCost').mockImplementation((key) =>
				key === 'zone-1/area-1' ? 10 : 20
			);
			vi.spyOn(game.adventure, 'getWinChance').mockImplementation(
				(key) => chances[key === 'zone-1/area-1' ? 0 : 1]
			);
			const { container } = render(AdventureHarness, { props: { game } });
			const picker = container.querySelector('.picker')!;
			return {
				game,
				container,
				select: picker.querySelector('select')!,
				start: picker.querySelector<HTMLButtonElement>('.start-button')!
			};
		};

		it('offers the farthest area that can be paid for, and starts it', async () => {
			const { game, container, select, start } = twoAreas(20);
			expect(select.value).toBe('zone-1/area-2');
			await fireEvent.click(start);
			expect(game.adventure.getRunStatus()!.area.key).toBe('zone-1/area-2');
			expect(container.querySelector('.picker')).toBeNull();
		});

		it('offers a nearer area when the farthest costs too much', () => {
			const { select, start } = twoAreas(19);
			expect(select.value).toBe('zone-1/area-1');
			expect(start.disabled).toBe(false);
		});

		it.each([
			['skips a farther area with poor odds', [0.9, 0.49], 'zone-1/area-1'],
			['takes the farther one from 50%', [0.9, 0.5], 'zone-1/area-2'],
			['takes the best odds when none are decent', [0.3, 0.1], 'zone-1/area-1']
		])('%s', (_, chances, expected) => {
			expect(twoAreas(20, chances).select.value).toBe(expected);
		});

		it('waits on the cheapest when nothing can be paid for', () => {
			const { select, start } = twoAreas(0);
			expect(select.value).toBe('zone-1/area-1');
			expect(start.disabled).toBe(true);
		});

		it('says how much EXP is missing, and only then', () => {
			const reason = (exp: number) => {
				const { container, start } = twoAreas(exp);
				const line = container.querySelector('#quick-short');
				expect(start.getAttribute('aria-describedby')!.includes('quick-short')).toBe(!!line);
				cleanup();
				return line?.textContent;
			};
			expect(reason(3)).toContain(formatValue(7));
			expect(reason(10)).toBeUndefined();
		});

		it('starts the area the player picks instead', async () => {
			const { game, select, start } = twoAreas(20);
			await fireEvent.change(select, { target: { value: 'zone-1/area-1' } });
			await fireEvent.click(start);
			expect(game.adventure.getRunStatus()!.area.key).toBe('zone-1/area-1');
		});
	});

	it('lists every open area of a zone as its own tile', () => {
		const game = readyGame();
		const state = emptyAdventureState();
		state.areaCompletions['zone-1/area-1'] = 10;
		game.adventure.load(state);
		const { container } = render(AdventureHarness, { props: { game } });
		const open = game.adventure.getOpenAreas('zone-1');
		expect(open.length).toBeGreaterThan(1);
		expect(
			container.querySelectorAll('.zone-section')[0].querySelectorAll('.area-card')
		).toHaveLength(open.length);
	});

	it('collapses and expands a zone from its header', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		const header = container.querySelector<HTMLButtonElement>('.zone-header')!;
		expect(header.getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(header);
		expect(header.getAttribute('aria-expanded')).toBe('false');
		expect(container.querySelector('.area-card')).toBeNull();
		await fireEvent.click(header);
		expect(container.querySelector('.area-card')).not.toBeNull();
	});

	it('marks the running area; every start button is greyed while a run goes', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.start-button')!);
		const tile = container.querySelector('.area-card')!;
		expect(tile.querySelector('.tag.now')).not.toBeNull();
		expect(tile.querySelector('.start-button')!.textContent!.trim()).toBe('running');
		// No restart: start buttons stay disabled for the whole run (0006 §17)
		for (const b of container.querySelectorAll<HTMLButtonElement>('.start-button')) {
			expect(b.disabled).toBe(true);
		}
		// The run pane names the zone and area
		const run = container.querySelector('.run')!;
		expect(run.textContent).toContain(game.adventure.getZones()[0].name);
		expect(run.querySelector('h2')!.textContent).toContain(
			game.adventure.getOpenAreas('zone-1')[0].name
		);
	});

	it('starts a run: prepare first with an unnamed enemy, both bars, and no stop button', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.start-button')!);
		expect(game.adventure.isRunning()).toBe(true);
		const run = container.querySelector('.run')!;
		expect(run.textContent).toContain('heading out');
		// A travel bar, not a countdown: starts empty going out
		expect(run.textContent).not.toContain('left');
		const travel = run.querySelector('.bar.progress')!;
		expect(travel.getAttribute('role')).toBe('progressbar');
		expect(travel.getAttribute('aria-valuenow')).toBe('0');
		expect(run.querySelector('[aria-label="your hp"]')).not.toBeNull();
		expect(run.querySelector('[aria-label="enemy hp"]')).not.toBeNull();
		// Stop is offered only mid-fight (operator, 2026-12-15)
		expect(run.querySelector('.stop-button')).toBeNull();
		expect(run.textContent).not.toContain('abandons the entry cost');
	});

	it('shows ??? for an enemy not met, then its name and the blows once fighting', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		// Move past prepare to the first blow
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()?.hits.length === 0; i++) {
			game.adventure.advance(0.1);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		const status = game.adventure.getRunStatus()!;
		expect(status.phase).not.toBe('prepare');
		await fireEvent.click(container.querySelector('.log-toggle')!);
		const enemy = status.enemy!;
		// Met at fight start (saved), so the real name shows
		expect(game.adventure.getEnemyName('zone-1', enemy)).toBe(enemy.name);
		const hits = container.querySelector('.log .hits');
		expect(hits?.querySelector('li')).not.toBeNull();
		// Blows live in the log panel, not the stage (0006 §17)
		expect(container.querySelector('.stage .hits')).toBeNull();

		// A fresh game has met no one: the stage never names an unmet enemy
		const fresh = readyGame();
		expect(fresh.adventure.getEnemyName('zone-1', enemy)).toBe('???');
	});

	it("names the character, not 'you', on the fight pane and in the log", async () => {
		const game = readyGame();
		game.name = 'Wanderer';
		game.adventure.start('zone-1/area-1');
		// Run until the character has landed a blow
		const playerHit = () => game.adventure.getRunStatus()?.hits.some((h) => h.actor === 'player');
		for (let i = 0; i < 20000 && !playerHit(); i++) game.adventure.advance(0.1);
		expect(playerHit()).toBe(true);
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector('.log-toggle')!);
		expect(labels(container, '.stage .hit-range')[0]).toContain('Wanderer');
		const blows = labels(container, '.log .hits li');
		expect(labels(container, '.log .hit-heads span')[0]).toBe('Wanderer');
		expect(container.querySelector('.log li:not(.foe-hit)')?.getAttribute('aria-label')).toMatch(
			/^Wanderer dealt /
		);
		expect(blows.some((b) => b.startsWith('you '))).toBe(false);
	});

	it("shows the blows, then this run's kills with no AP, in the log panel only", async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const ready = () => {
			const st = game.adventure.getRunStatus()!;
			return st.kills.length > 0 && st.hits.length > 0;
		};
		for (let i = 0; i < 20000 && !ready(); i++) game.adventure.advance(0.1);
		expect(ready()).toBe(true);
		const status = game.adventure.getRunStatus()!;
		const { container } = render(AdventureHarness, { props: { game } });
		const kill = status.kills[0];
		expect(labels(container, '.log .kills thead th')).toEqual(['enemy', 'beaten', 'items']);
		expect(labels(container, '.log .kills tbody tr:first-child > *')).toEqual([
			kill.name,
			`${kill.count}`,
			`${kill.items}`
		]);
		expect(container.querySelector('.log .kills')!.textContent).not.toContain('AP');
		expect(container.querySelector('.stage .kills')).toBeNull();
		expect(container.querySelector('.stage .hits')).toBeNull();
		// Two things only, in this order (0006 §17): blows, then kills; no past-fights list
		const body = container.querySelector('.log-body')!;
		expect([...body.children].map((el) => el.className.split(' ')[0])).toEqual(['hits', 'kills']);
	});

	it('gives each beaten enemy a row, and never shows a lost run’s items as kept', () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const real = game.adventure.getRunStatus()!;
		const kills = real.area.spawns.slice(0, 2).map(({ value }, i) => ({
			key: `zone-1/${value.id}`,
			id: value.id,
			name: value.name,
			count: 3 - i,
			ap: 0,
			items: i
		}));
		const spy = vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({ ...real, kills });
		const { container } = render(AdventureHarness, { props: { game } });
		const rows = () =>
			[...container.querySelectorAll('.log .kills tbody tr')].map((row) => labels(row, 'th, td'));
		expect(rows()).toEqual(kills.map((k) => [k.name, `${k.count}`, `${k.items}`]));
		// Only the zero is quiet
		expect(labels(container, '.log .kills .none')).toEqual(['0']);
		cleanup();

		spy.mockReturnValue({ ...real, kills, defeated: true });
		const lost = render(AdventureHarness, { props: { game } }).container;
		expect(labels(lost, '.log .kills thead th')).toEqual(['enemy', 'beaten', 'items lost']);
	});

	it('shows the run AP so far at the top, never the unspent AP or a chest', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const real = game.adventure.getRunStatus()!;
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({ ...real, potentialAp: 12 });
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.run .potential')!.textContent!.replace(/\s+/g, ' ')).toContain(
			'this run: 12 AP so far'
		);
		const text = container.textContent!;
		expect(text).not.toContain('unspent');
		expect(text).not.toContain('chest');
	});
	it('calls the AP settled once the run heads home', () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const real = game.adventure.getRunStatus()!;
		const line = (patch: Partial<typeof real>) => {
			cleanup();
			const status = { ...real, potentialAp: 12, ...patch };
			vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue(status);
			const { container } = render(AdventureHarness, { props: { game } });
			return container.querySelector('.run .potential')!.textContent!.replace(/\s+/g, ' ').trim();
		};
		expect(line({ phase: 'fight' })).toBe('this run: 12 AP so far');
		expect(line({ phase: 'recover' })).toBe('this run: 12 AP');
		expect(line({ phase: 'recover', defeated: true })).toBe('this run: 12 AP lost');
		expect(line({ phase: 'recover', returning: true })).toBe('this run: 12 AP lost');
		expect(line({ phase: 'recover', defeated: true, potentialAp: 0 })).toBe('this run: 0 AP');
	});

	it('shows a rough AP estimate on each area tile', () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		expect(labels(container, '.area-stats')[0]).toMatch(/~\d[\d.,]*\S* AP a run/);
	});

	it('counts levels and purchases before opening adventure, excluding failed attempts', () => {
		const game = new GameBuilder().withExp(0).build();
		expect(game.purchaseUpgrade('click-power')).toBe(false);
		game.exp = 1e9;
		expect(game.purchaseUpgrade('click-power')).toBe(true);
		expect(game.levelUp()).toBe(true);
		expect(game.getSessionLog()).toMatchObject({ levels: 1, purchases: 1 });
	});

	it('separates combat, journey and session logs', () => {
		const game = readyGame();
		vi.spyOn(game.adventure, 'getPastRuns').mockReturnValue([
			{ areaKey: 'zone-1/area-1', areaName: 'Somewhere', result: 'died', ap: 0 }
		]);
		game.adventure.start('zone-1/area-1');
		const { container } = render(AdventureHarness, { props: { game } });
		for (const name of ['combat', 'journey', 'session'])
			expect(container.querySelector('[aria-label="' + name + ' log"]')).not.toBeNull();
		expect(labels(container, '.past-list li')).toEqual(['Somewhere defeated 0 AP']);
		expect(container.querySelector('.log .past-list')).toBeNull();
	});

	it('opens the combat log by default on desktop', () => {
		stubWidth(true);
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const { container } = render(AdventureHarness, { props: { game } });
		const toggle = container.querySelector<HTMLButtonElement>('.log-toggle')!;
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
	});

	it('has no combat log without a run', () => {
		const { container } = render(AdventureHarness, { props: { game: readyGame() } });
		expect(container.querySelector('[aria-label="combat log"]')).toBeNull();
		expect(container.querySelector('[aria-label="journey log"]')).not.toBeNull();
	});

	it('keeps the combat log closed on phones until opened, with nothing to show before a fight', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const { container } = render(AdventureHarness, { props: { game } });
		const toggle = container.querySelector<HTMLButtonElement>('.log-toggle')!;
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		await fireEvent.click(toggle);
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(labels(container, '.log-body .hint')).toEqual(['no fights yet.']);
	});

	it('says why runs stopped', () => {
		const game = readyGame();
		game.adventureStop = 'death';
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.stop-note.death')?.textContent).toContain('defeated');
	});

	it('stopping mid-fight reads as returning, with no stop button on the way home', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase !== 'fight'; i++) {
			game.adventure.advance(0.5);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		const stopButton = container.querySelector<HTMLButtonElement>('.stop-button')!;
		expect(stopButton.textContent!.trim()).toBe('return home');
		await fireEvent.click(stopButton);
		// Asks first: nothing stops until confirmed
		const dialog = document.querySelector('[role="alertdialog"]')!;
		expect(dialog.getAttribute('aria-modal')).toBe('true');
		expect(dialog.textContent).toContain('return home?');
		expect(dialog.textContent).toContain(
			"you keep what you've earned so far, but lose your progress in this area."
		);
		expect(game.adventure.getRunStatus()!.returning).toBeFalsy();
		await fireEvent.click(document.querySelector<HTMLButtonElement>('.confirm-yes')!);
		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
		const run = container.querySelector('.run')!;
		expect(run.querySelector('.meter .name')!.textContent!.trim()).toBe('returning');
		expect(run.querySelector('.bar.progress')!.getAttribute('aria-valuenow')).toBe('100');
		expect(run.querySelector('.stop-button')).toBeNull();
		expect(run.textContent).not.toContain('chest');
	});

	it('a defeat reads as recovering, with no stop button, and holds the run on screen (0021 §2)', () => {
		const game = readyGame();
		game.setStats({ ...game.stats, strength: 5, agility: 5, willpower: 5, endurance: 5 });
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && !game.adventure.getRunStatus()!.defeated; i++) {
			game.adventure.advance(0.5);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		const run = container.querySelector('.run')!;
		expect(run.querySelector('.meter .name')!.textContent!.trim()).toBe('recovering');
		expect(run.querySelector('.stop-button')).toBeNull();
		expect(container.querySelector('.stop-note')).toBeNull();
	});

	it('says the player made it home after a stop', () => {
		const game = readyGame();
		game.adventureStop = 'stopped';
		const { container } = render(AdventureHarness, { props: { game } });
		const note = container.querySelector('.stop-note')!;
		expect(note.classList.contains('death')).toBe(false);
		expect(note.textContent).toContain('you made it home.');
	});

	function midFight() {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase !== 'fight'; i++) {
			game.adventure.advance(0.5);
		}
		return game;
	}

	it('"keep going" closes the dialog without stopping, and focus returns to the button', async () => {
		const game = midFight();
		const { container } = render(AdventureHarness, { props: { game } });
		const stopButton = container.querySelector<HTMLButtonElement>('.stop-button')!;
		await fireEvent.click(stopButton);
		expect(document.activeElement).toBe(document.querySelector('.confirm-no'));
		await fireEvent.click(document.querySelector<HTMLButtonElement>('.confirm-no')!);
		await Promise.resolve();
		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
		expect(game.adventure.getRunStatus()!.returning).toBeFalsy();
		expect(document.activeElement).toBe(stopButton);
	});

	it('Escape closes the dialog without stopping', async () => {
		const game = midFight();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.stop-button')!);
		await fireEvent.keyDown(document.querySelector('[role="alertdialog"]')!, { key: 'Escape' });
		expect(document.querySelector('[role="alertdialog"]')).toBeNull();
		expect(game.adventure.getRunStatus()!.returning).toBeFalsy();
	});
});

/** A ready game with auto-retry bought (0018 A1), the preference left as it is */
function readyWithAutoRetry() {
	const game = readyGame();
	game.adventure.load({ ...game.adventure.serialize(), apUpgrades: { 'auto-retry': 1 } });
	return game;
}

describe('Adventure view: auto-retry', () => {
	it('hides the toggle until auto-retry is bought', () => {
		const game = readyGame();
		const { queryByRole, container } = render(AdventureHarness, { props: { game } });
		expect(queryByRole('switch', { name: 'auto-retry' })).toBeNull();
		expect(container.textContent).not.toContain('repeat the area after a won run.');
	});

	it('shows the toggle off, with its hint', () => {
		const game = readyWithAutoRetry();
		const { getByRole, container } = render(AdventureHarness, { props: { game } });
		const toggle = getByRole('switch', { name: 'auto-retry' });
		expect(toggle.getAttribute('aria-checked')).toBe('false');
		expect(container.textContent).toContain('repeat the area after a won run.');
	});

	it('flipping it sets config.autoRetry and game.autoRetry', async () => {
		const game = readyWithAutoRetry();
		const config = new Config();
		const { getByRole } = render(AdventureHarness, { props: { game, config } });
		const toggle = getByRole('switch', { name: 'auto-retry' });
		await fireEvent.click(toggle);
		expect(config.autoRetry).toBe(true);
		expect(game.autoRetry).toBe(true);
		expect(toggle.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(toggle);
		expect(config.autoRetry).toBe(false);
		expect(game.autoRetry).toBe(false);
	});

	it('reads the stored preference', () => {
		const game = readyWithAutoRetry();
		const config = new Config();
		config.autoRetry = true;
		const { getByRole } = render(AdventureHarness, { props: { game, config } });
		expect(getByRole('switch', { name: 'auto-retry' }).getAttribute('aria-checked')).toBe('true');
	});

	it('leaves a plain finished run to the offer, with no note', () => {
		for (const game of [readyGame(), readyWithAutoRetry()]) {
			game.adventureStop = 'finished';
			const { container } = render(AdventureHarness, { props: { game } });
			expect(container.querySelector('.stop-note')).toBeNull();
			expect(container.querySelector('.picker .start-button')).not.toBeNull();
			cleanup();
		}
	});
});

describe('Adventure logs (0021 §2)', () => {
	const hit = (actor: 'player' | 'enemy', damage: number) => ({
		round: 1,
		actor,
		damage,
		targetHp: 10
	});

	it('toggles each log on its own, with aria-expanded and aria-controls', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const { container } = render(AdventureHarness, { props: { game } });
		const toggles = [...container.querySelectorAll<HTMLButtonElement>('button.log-toggle')];
		expect(toggles.map((t) => t.textContent!.trim())).toEqual([
			'combat log',
			'journey log',
			'session log'
		]);
		expect(container.textContent).not.toMatch(/(show|hide) combat log/);
		for (const t of toggles) {
			expect(t.closest('h3')).not.toBeNull();
			expect(document.getElementById(t.getAttribute('aria-controls')!)).not.toBeNull();
		}
		const [combat, journey, session] = toggles;
		const body = (t: HTMLElement) => document.getElementById(t.getAttribute('aria-controls')!)!;
		expect(combat.getAttribute('aria-expanded')).toBe('false');
		expect(body(combat).hidden).toBe(true);
		await fireEvent.click(combat);
		expect(combat.getAttribute('aria-expanded')).toBe('true');
		expect(body(combat).hidden).toBe(false);
		// The others did not move
		expect(journey.getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(session);
		expect(session.getAttribute('aria-expanded')).toBe('false');
		expect(journey.getAttribute('aria-expanded')).toBe('true');
		expect(combat.getAttribute('aria-expanded')).toBe('true');
	});

	it('keeps the open or closed choice through combat ticks', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const { container, rerender } = render(AdventureHarness, { props: { game } });
		const [combat, journey] = [
			...container.querySelectorAll<HTMLButtonElement>('button.log-toggle')
		];
		await fireEvent.click(combat);
		await fireEvent.click(journey);
		for (let i = 0; i < 40; i++) {
			game.adventure.advance(0.5);
			await rerender({ game });
		}
		// Fresh nodes: a remount that reset the state would fail here, where the
		// old detached buttons would still read as clicked
		const [combatNow, journeyNow] = [
			...container.querySelectorAll<HTMLButtonElement>('button.log-toggle')
		];
		expect(combatNow).toBe(combat);
		expect(combatNow.getAttribute('aria-expanded')).toBe('true');
		expect(journeyNow.getAttribute('aria-expanded')).toBe('false');

		// Between runs the combat log goes; the next one brings the choice back
		game.adventure.load(emptyAdventureState());
		await rerender({ game });
		expect(container.querySelector('[aria-label="combat log"]')).toBeNull();
		game.adventure.start('zone-1/area-1');
		await rerender({ game });
		const next = container.querySelector<HTMLButtonElement>('[aria-label="combat log"] button')!;
		expect(next.getAttribute('aria-expanded')).toBe('true');
	});

	it('lists blows one a row in order, keeping repeats and fractional damage', () => {
		const game = readyGame();
		game.name = 'Wanderer';
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const real = game.adventure.getRunStatus()!;
		// Oldest first, as the manager returns them: two player blows in a row, then the enemy
		const hits = [hit('player', 4.25), hit('player', 7), hit('enemy', 2.5), hit('player', 3.5)];
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({ ...real, hits });
		const { container } = render(AdventureHarness, { props: { game } });
		const rows = labels(container, '.log .hits li');
		const foe = game.adventure.getEnemyName(real.area.zoneId, real.enemy!);
		// Newest first, one row each; the figures go through the shared fine formatter
		expect(rows).toEqual([
			`${formatFine(3.5)} dmg`,
			`${formatFine(2.5)} dmg`,
			`${formatFine(7)} dmg`,
			`${formatFine(4.25)} dmg`
		]);
		expect(formatFine(4.25)).toBe('4.2');
		const foes = [...container.querySelectorAll('.log .hits li')].map((li) =>
			li.classList.contains('foe-hit')
		);
		expect(foes).toEqual([false, true, false, false]);
		// The column heads name who is who
		expect(labels(container, '.log .hit-heads span')).toEqual(['Wanderer', foe]);
	});

	it('shows the hit range against the enemy in the ring, from the manager', () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		expect(game.adventure.getRunStatus()!.damageRange).toBeNull();
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const range = game.adventure.getRunStatus()!.damageRange!;
		expect(range.low).toBeLessThan(range.high);
		const { container } = render(AdventureHarness, { props: { game } });
		const el = container.querySelector<HTMLElement>('.hit-range')!;
		expect(Number(el.dataset.low)).toBe(range.low);
		expect(Number(el.dataset.high)).toBe(range.high);
		// The whole readout is rounded outward, so both figures reach the screen
		expect(el.textContent).toContain(formatFineRange(range.low, range.high));
	});

	it('shows a single number when the range has no spread', () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const real = game.adventure.getRunStatus()!;
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({
			...real,
			damageRange: { low: 3.5, high: 3.5 }
		});
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.hit-range')!.textContent).toContain(formatFine(3.5));
		expect(container.querySelector('.hit-range')!.textContent).not.toMatch(/[–-]/);
	});

	it('gives a follow-up its own row and a defense a suffix on the hit it cut', () => {
		const game = readyGame();
		game.name = 'Wanderer';
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const real = game.adventure.getRunStatus()!;
		const hits = [
			hit('player', 4),
			{ ...hit('player', 2), followUp: true as const },
			{ ...hit('enemy', 1.25), defense: 'block' as const, absorbed: 1.5 },
			{ ...hit('enemy', 0), defense: 'deflect' as const, absorbed: 3 },
			{ ...hit('enemy', 2), defense: 'parry' as const, absorbed: 2 }
		];
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({ ...real, hits });
		const { container } = render(AdventureHarness, { props: { game } });
		const rows = [...container.querySelectorAll('.log .hits li')];
		// Newest first: one row per entry, none merged
		expect(rows).toHaveLength(5);
		const [parry, deflect, block, followUp, plain] = rows;
		expect(parry.querySelector('[data-defense="parry"]')).not.toBeNull();
		expect(deflect.querySelector('[data-defense="deflect"]')).not.toBeNull();
		expect(block.querySelector('[data-defense="block"]')!.textContent).toContain(formatFine(1.5));
		expect(block.getAttribute('aria-label')).toContain(formatFine(1.25));
		expect(block.getAttribute('aria-label')).toContain(formatFine(1.5));
		// A defense sits in the defender's column: your block of the enemy's hit on your side
		const cells = (li: Element) => [...li.children].map((c) => c.className.split(' ')[0]);
		expect(cells(block)).toEqual(['defense', 'blow']);
		expect(cells(plain)).toEqual(['blow', 'defense']);
		expect(block.firstElementChild!.querySelector('[data-defense="block"]')).not.toBeNull();
		expect(block.lastElementChild!.querySelector('[data-defense]')).toBeNull();
		expect(followUp.classList.contains('follow-up')).toBe(true);
		expect(plain.classList.contains('follow-up')).toBe(false);
		expect(plain.querySelector('[data-defense]')).toBeNull();
	});

	it('names the elemental part of a hit', () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		const real = game.adventure.getRunStatus()!;
		const shock = {
			...hit('player', 6),
			elemental: { element: 'shock' as const, damage: 2 }
		};
		vi.spyOn(game.adventure, 'getRunStatus').mockReturnValue({
			...real,
			hits: [hit('player', 4), shock]
		});
		const { container } = render(AdventureHarness, { props: { game } });
		const [shocked, plain] = container.querySelectorAll('.log .hits li');
		expect(shocked.querySelector('[data-element="shock"]')!.textContent).toContain(formatFine(2));
		expect(shocked.getAttribute('aria-label')).toContain('shock');
		expect(plain.querySelector('[data-element]')).toBeNull();
	});

	it("puts the enemy's block of your hit in its column, and keeps the box during a fight", () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase === 'prepare'; i++) {
			game.adventure.advance(0.5);
		}
		const real = game.adventure.getRunStatus()!;
		const blocked = { ...hit('player', 6), defense: 'block' as const, absorbed: 2 };
		const spy = vi.spyOn(game.adventure, 'getRunStatus');
		spy.mockReturnValue({ ...real, phase: 'fight', hits: [blocked] });
		const { container, unmount } = render(AdventureHarness, { props: { game } });
		const row = container.querySelector('.log .hits li')!;
		expect(row.firstElementChild!.querySelector('.amount')!.textContent).toContain(formatFine(6));
		expect(row.lastElementChild!.querySelector('[data-defense="block"]')!.textContent).toContain(
			formatFine(2)
		);
		unmount();
		// No blow yet this fight: the box is there, empty, so it doesn't pop in
		spy.mockReturnValue({ ...real, phase: 'fight', hits: [] });
		const empty = render(AdventureHarness, { props: { game } });
		expect(empty.container.querySelector('.log .hits')).not.toBeNull();
		expect(empty.container.querySelectorAll('.log .hits li')).toHaveLength(0);
	});

	it('shows the AP each past run earned, 0 for a defeat and a stop', () => {
		const game = readyGame();
		vi.spyOn(game.adventure, 'getPastRuns').mockReturnValue([
			{ areaKey: 'zone-1/area-1', areaName: 'Alpha', result: 'won', ap: 12 },
			{ areaKey: 'zone-1/area-1', areaName: 'Beta', result: 'died', ap: 0 },
			{ areaKey: 'zone-1/area-1', areaName: 'Gamma', result: 'stopped', ap: 0 }
		]);
		const { container } = render(AdventureHarness, { props: { game } });
		expect(labels(container, '.past-list li')).toEqual([
			'Alpha won 12 AP',
			'Beta defeated 0 AP',
			'Gamma stopped 0 AP'
		]);
	});

	it('lists what a run found under it, one line per item', () => {
		const game = readyGame();
		vi.spyOn(game.adventure, 'getPastRuns').mockReturnValue([
			{
				areaKey: 'zone-1/area-1',
				areaName: 'Alpha',
				result: 'won',
				ap: 12,
				loot: ['a cap', 'a stick', 'a cap']
			}
		]);
		const { container } = render(AdventureHarness, { props: { game } });
		expect(labels(container, '.past-list .loot li')).toEqual(['a cap ×2', 'a stick']);
	});

	it('shows gross AP in the session log, and a new game starts at 0', () => {
		const game = readyGame();
		vi.spyOn(game.adventure, 'getSessionAp').mockReturnValue(42);
		const { container } = render(AdventureHarness, { props: { game } });
		const row = () => labels(container, '.session > div').find((r) => r.startsWith('AP earned'))!;
		expect(row()).toBe('AP earned 42');
		// A reload is a new Game: nothing carried over
		expect(readyGame().getSessionLog().ap).toBe(0);
	});
});
