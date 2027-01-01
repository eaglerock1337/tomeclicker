import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureDeps,
	type AdventureState,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import type { PhysicalStat } from '#lib/adventure/rewards.ts';
import { loadAdventure, loadApUpgrades, type ApUpgradesConfig } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import { Game } from '#lib/game.ts';
import { adventureGame } from '../helpers/adventure-fixtures';
import { GameBuilder } from '../helpers/gameFactory';

// AP upgrades: the adventure grid (design 0018, draft ap-upgrades-and-bestiary §1-§5)
const adventure = loadAdventure();
const world = loadZones();
const config = loadApUpgrades();
const A1 = 'zone-1/area-1';

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(
	options: {
		stats?: PhysicalStats;
		state?: Partial<AdventureState>;
		discipline?: number;
		charMult?: number;
		repeat?: boolean;
		apConfig?: ApUpgradesConfig;
		exp?: number;
		rngSeed?: number;
	} = {}
) {
	const paid = {
		exp: options.exp ?? 1e12,
		charExpIn: 0,
		refunded: 0,
		statExp: { strength: 0, agility: 0, willpower: 0, endurance: 0 } as Record<
			PhysicalStat,
			number
		>,
		stops: [] as AdventureStopReason[]
	};
	const deps: AdventureDeps = {
		getStats: () => options.stats ?? uniform(60),
		getCharacterExp: () => paid.exp,
		spendCharacterExp: (n) => {
			paid.exp -= n;
		},
		addCharacterExp: (n) => {
			paid.exp += n;
			paid.charExpIn += n;
		},
		refundCharacterExp: (n) => {
			paid.exp += n;
			paid.refunded += n;
		},
		addStatExp: (stat, n) => {
			paid.statExp[stat] += n;
		},
		getCharExpMultiplier: () => options.charMult ?? 1,
		getStatExpMultiplier: () => 1,
		getDisciplineFactor: () => options.discipline ?? 1,
		onStopped: (reason) => paid.stops.push(reason),
		shouldRepeat: options.repeat === undefined ? undefined : () => options.repeat!,
		rng: createSeededRng(options.rngSeed ?? 7)
	};
	const manager = new AdventureManager(world, adventure, deps, options.apConfig);
	manager.load({ ...emptyAdventureState(), ...options.state });
	return { manager, paid };
}

/** A manager with this much unspent AP and these levels bought */
function withAp(ap: number, apUpgrades: Record<string, number> = {}, extra = {}) {
	return harness({ state: { ap, apUpgrades }, ...extra });
}

const status = (manager: AdventureManager, id: string) =>
	manager.getApGrid().find((c) => c.id === id)!.status;

/** A cell's or scaler's effect value, read from the YAML so retuning needs no test edit */
const cellEffect = (id: string, key: string) =>
	(config.cells[id].effect as Record<string, number>)[key];
const scalerEffect = (id: string, key: string) =>
	(config.scalers[id].effect as Record<string, number>)[key];

describe('entry cost: victories and discounts (0018, draft §1)', () => {
	const base = world.zones[0].areas[0].entryCharExp;

	it('adds perVictory of the base for each of the area’s wins this journey', () => {
		const { perVictory, exponent } = world.rules.entryScaling;
		expect([perVictory, exponent]).toEqual([0.1, 1]);
		for (const v of [0, 1, 10, 25]) {
			const { manager } = harness({ state: { areaCompletions: { [A1]: v } } });
			expect(manager.getEntryCost(A1)).toBeCloseTo(base * (1 + 0.1 * v), 6);
		}
		// Ten wins open the next area, by which point this one costs double
		const { manager } = harness({ state: { areaCompletions: { [A1]: 10 } } });
		expect(manager.getEntryCost(A1)).toBeCloseTo(2 * base, 6);
		expect(manager.getEntryCost('zone-1/area-2')).toBe(world.zones[0].areas[1].entryCharExp);
	});

	it('keeps Discipline (the char EXP multiplier) in the price as the normaliser', () => {
		const scaled = harness({ charMult: 768, state: { areaCompletions: { [A1]: 10 } } }).manager;
		expect(scaled.getEntryCost(A1)).toBeCloseTo(base * 768 * 2, 6);
	});

	it('an area’s own perVictory replaces the rule’s: zone 1’s area 5 grows more slowly', () => {
		const penn = world.zones[0].areas[4];
		const perVictory = penn.entryScaling?.perVictory ?? world.rules.entryScaling.perVictory;
		expect(perVictory).toBeLessThan(world.rules.entryScaling.perVictory);
		const key = 'zone-1/area-5';
		const { manager } = harness({ state: { areaCompletions: { [key]: 20 } } });
		expect(manager.getEntryCost(key)).toBeCloseTo(penn.entryCharExp * (1 + perVictory * 20), 6);
	});

	it('packed lunch multiplies by its factor a level and supply lines divides by 1 + 0.1n', () => {
		const { manager } = withAp(0, { 'packed-lunch': 3, 'supply-lines': 3 });
		const lunch = cellEffect('packed-lunch', 'entryFactor');
		const lines = scalerEffect('supply-lines', 'entryDivisorAdd');
		expect(manager.getEntryCost(A1) / base).toBeCloseTo(lunch ** 3 / (1 + 3 * lines), 9);
	});

	it('charges the run the price of its victories so far, and wins raise the next', () => {
		const { manager, paid } = harness();
		manager.start(A1);
		expect(paid.exp).toBeCloseTo(1e12 - base, 3);
		manager.advance(manager.getRunEndSeconds()!);
		expect(manager.getCompletions(A1)).toBe(1);
		expect(manager.getEntryCost(A1)).toBeCloseTo(base * 1.1, 6);
	});
});

describe('buying (0018, draft §2 rules)', () => {
	it('buys a level for its cost, levels up to the cell’s maximum, then refuses', () => {
		const { manager } = withAp(10_000);
		const costs = config.cells['light-pack'].costs;
		expect(costs.length).toBeGreaterThan(1);
		expect(manager.getApUpgradeCost('light-pack')).toBe(costs[0]);
		for (const cost of costs) {
			const before = manager.getAp();
			expect(manager.buyApUpgrade('light-pack')).toBe(true);
			expect(before - manager.getAp()).toBe(cost);
		}
		expect(manager.getApUpgradeLevel('light-pack')).toBe(costs.length);
		expect(status(manager, 'light-pack')).toBe('maxed');
		expect(manager.buyApUpgrade('light-pack')).toBe(false);
		expect(manager.getApUpgradeCost('light-pack')).toBeNull();
		// A one-level cell, once its column is open down to it
		manager.buyApUpgrade('packed-lunch');
		expect(manager.buyApUpgrade('auto-retry')).toBe(true);
		expect(manager.buyApUpgrade('auto-retry')).toBe(false);
		expect(manager.getApUpgradeCost('auto-retry')).toBeNull();
		expect(manager.buyApUpgrade('no-such-cell')).toBe(false);
	});

	it('refuses what the unspent AP can’t cover, and spends nothing', () => {
		const cost = config.cells['light-pack'].costs[0];
		const { manager } = withAp(cost - 1);
		expect(manager.canBuyApUpgrade('light-pack')).toBe(false);
		expect(manager.buyApUpgrade('light-pack')).toBe(false);
		expect(manager.getAp()).toBe(cost - 1);
		expect(manager.getApGrid().find((c) => c.id === 'light-pack')).toMatchObject({
			status: 'open',
			affordable: false,
			nextCost: cost
		});
	});

	it('opens a column top to bottom: a cell once the cell above has its first level', () => {
		const { manager } = withAp(10_000);
		expect(status(manager, 'light-pack')).toBe('open');
		expect(status(manager, 'packed-lunch')).toBe('locked');
		expect(manager.buyApUpgrade('packed-lunch')).toBe(false);
		expect(manager.buyApUpgrade('light-pack')).toBe(true);
		// The first level is enough; the cell above can keep levelling after
		expect(status(manager, 'packed-lunch')).toBe('open');
		expect(status(manager, 'auto-retry')).toBe('locked');
		expect(manager.buyApUpgrade('packed-lunch')).toBe(true);
		expect(manager.buyApUpgrade('light-pack')).toBe(true);
		expect(manager.getApUpgradeLevel('light-pack')).toBe(2);
		// No cross-column prerequisites
		expect(status(manager, 'well-rounded')).toBe('locked');
		expect(status(manager, 'elbow-grease')).toBe('open');
	});

	it('opens passive top to bottom too: haggling from quiet study, deep study from haggling', () => {
		const { manager } = withAp(10_000);
		expect(status(manager, 'haggling')).toBe('locked');
		manager.buyApUpgrade('quiet-study');
		expect(status(manager, 'haggling')).toBe('open');
		expect(status(manager, 'deep-study')).toBe('locked');
		manager.buyApUpgrade('haggling');
		expect(status(manager, 'deep-study')).toBe('open');
	});

	it('lists the grid column by column, top to bottom', () => {
		const { manager } = withAp(0);
		expect(manager.getApGrid().map((c) => `${c.column}/${c.row}`)).toEqual([
			'supplies/1',
			'supplies/2',
			'supplies/3',
			'supplies/4',
			'training/1',
			'training/2',
			'training/3',
			'training/4',
			'active/1',
			'active/2',
			'active/3',
			'active/4',
			'passive/1',
			'passive/2',
			'passive/3',
			'passive/4'
		]);
	});
});

describe('the active/passive choice (0018: rows 3-4 exclusive)', () => {
	const open = { 'elbow-grease': 1, 'steady-hand': 1, 'quiet-study': 1, haggling: 1 };

	it('buying active row 3 locks passive rows 3-4 until the retreat; rows 1-2 stay open', () => {
		const { manager } = withAp(10_000, open);
		expect(manager.getExclusiveSide()).toBeNull();
		expect(status(manager, 'deep-study')).toBe('open');
		expect(manager.buyApUpgrade('in-the-zone')).toBe(true);
		expect(manager.getExclusiveSide()).toBe('active');
		expect(status(manager, 'deep-study')).toBe('excluded');
		expect(status(manager, 'long-haul')).toBe('excluded');
		expect(manager.buyApUpgrade('deep-study')).toBe(false);
		expect(status(manager, 'quiet-study')).toBe('open');
		expect(manager.buyApUpgrade('quiet-study')).toBe(true);
		expect(manager.buyApUpgrade('quick-march')).toBe(true);

		manager.resetJourney();
		expect(manager.getExclusiveSide()).toBeNull();
	});

	it('works the other way round', () => {
		const { manager } = withAp(10_000, open);
		expect(manager.buyApUpgrade('deep-study')).toBe(true);
		expect(manager.getExclusiveSide()).toBe('passive');
		expect(status(manager, 'in-the-zone')).toBe('excluded');
		expect(status(manager, 'quick-march')).toBe('excluded');
	});
});

describe('permanent scalers (draft §3)', () => {
	const columnA = { 'light-pack': 5, 'packed-lunch': 3, 'auto-retry': 1, shortcuts: 2 };
	const columnB = { 'hard-lessons': 4, 'well-rounded': 2, seasoned: 1 };
	/** Every lesson open, for what they cost and do */
	const learned = { state: { ap: 1e9, apUpgrades: columnA, learned: Object.keys(config.scalers) } };
	const trainingMax =
		(1 + 4 * cellEffect('hard-lessons', 'statExpAdd')) * cellEffect('seasoned', 'statExpFactor');
	const scalerCost = (id: string, n: number) =>
		Math.round(config.scalers[id].baseCost * config.scalers[id].costGrowth ** n);

	/** A scaler alone behind this gate, with plenty of AP left */
	const gated = (
		opens: ApUpgradesConfig['scalers'][string]['opens'],
		state: Partial<AdventureState>,
		stats = uniform(5)
	) => {
		const custom = structuredClone(config);
		custom.scalers['bounty'].opens = opens;
		const all = { ap: 1e6, journeyAp: 1e6, ...state };
		return harness({ apConfig: custom, state: all, stats }).manager.canBuyApUpgrade('bounty');
	};

	it('a gate opens on what the player has felt, and not a step before', () => {
		const { perVictory } = world.rules.entryScaling;
		const wins = Math.ceil(1 / perVictory);
		expect(gated({ entryGrowth: 2 }, { areaCompletions: { [A1]: wins - 1 } })).toBe(false);
		expect(gated({ entryGrowth: 2 }, { areaCompletions: { [A1]: wins } })).toBe(true);
		expect(gated({ apSpent: 500 }, { journeyAp: 1e6 + 499 })).toBe(false);
		expect(gated({ apSpent: 500 }, { journeyAp: 1e6 + 500 })).toBe(true);
		expect(gated({ stat: 18 }, {}, { ...uniform(5), agility: 17 })).toBe(false);
		expect(gated({ stat: 18 }, {}, { ...uniform(5), agility: 18 })).toBe(true);
		expect(gated({ levelHours: 3 }, {})).toBe(false);
	});

	it('a lesson stays open through a retreat and a reload, with its levels gone', () => {
		const { manager } = harness({
			state: { ap: 1e6, areaCompletions: { [A1]: 100 }, deaths: 0 },
			stats: uniform(5)
		});
		expect(manager.buyApUpgrade('supply-lines')).toBe(true);
		manager.resetJourney();
		const next = harness({ state: { ...manager.serialize(), ap: 1e6 }, stats: uniform(5) }).manager;
		expect(next.getApUpgradeLevel('supply-lines')).toBe(0);
		expect(next.canBuyApUpgrade('supply-lines')).toBe(true);
		// Never felt, so still to learn
		expect(next.canBuyApUpgrade('defeat-recovery')).toBe(false);
	});

	it('a save from before the lessons: kept open after a retreat, bought ones too, and no old hours', () => {
		const reload = (retreats: number, saveVersion: string) => {
			const from = new GameBuilder().withLevel(5).build();
			from.adventure.load({ ...emptyAdventureState(), apUpgrades: { bounty: 1 } });
			const save = JSON.parse(from.exportSave());
			Object.assign(save, { saveVersion });
			save.gameState.retreatCount = retreats;
			save.gameState.playTimeMs = 1e9;
			delete save.gameState.adventure.learned;
			delete save.gameState.levelStartMs;
			const game = new Game();
			expect(game.importSave(JSON.stringify(save))).toEqual({ success: true });
			return game.adventure.getApScalers().filter((lesson) => lesson.open);
		};
		expect(reload(1, '3.4')).toHaveLength(Object.keys(config.scalers).length);
		expect(reload(0, '3.4').map(({ id }) => id)).toEqual(['bounty']);
	});

	it('counts play time at one level, and a level up keeps what it opened', () => {
		const custom = loadApUpgrades().scalers['fresh-perspective'].opens as { levelHours: number };
		const lesson = (g: Game) =>
			g.adventure.getApScalers().find(({ id }) => id === 'fresh-perspective')!;
		const game = new GameBuilder().withLevel(4).build();
		const start = lesson(game).progress;
		game.playTimeMs += (custom.levelHours - start) * 3_600_000 - 1000;
		expect(lesson(game).open).toBe(false);
		game.playTimeMs += 1000;
		expect(lesson(game).open).toBe(true);
		game.exp = game.getLevelUpCost();
		expect(game.levelUp()).toBe(true);
		expect(lesson(game)).toMatchObject({ open: true, progress: 0 });
	});

	it('an owned scaler never relocks, even on a save with its gate unmet', () => {
		const { manager } = withAp(0, {
			'supply-lines': 2,
			bounty: 1,
			'disciplines-echo': 1,
			'defeat-recovery': 1,
			'fresh-perspective': 1
		});
		for (const s of manager.getApScalers()) expect(s.open).toBe(true);
	});

	it('defeat recovery opens on lifetime deaths and prices from its YAML', () => {
		const { defeats } = config.scalers['defeat-recovery'].opens as { defeats: number };
		const few = harness({ state: { ap: 1e6, deaths: defeats - 1 } }).manager;
		expect(few.canBuyApUpgrade('defeat-recovery')).toBe(false);
		const lost = harness({ state: { ap: 1e6, deaths: defeats } }).manager;
		expect(lost.getApUpgradeCost('defeat-recovery')).toBe(scalerCost('defeat-recovery', 0));
		expect(lost.buyApUpgrade('defeat-recovery')).toBe(true);
		expect(lost.getApUpgradeCost('defeat-recovery')).toBe(scalerCost('defeat-recovery', 1));
	});

	it('first prices and growth match the 0021 §6 table', () => {
		const table: Record<string, [number, number]> = {
			'supply-lines': [100, 1.5],
			'disciplines-echo': [125, 1.6],
			bounty: [100, 1.6],
			'defeat-recovery': [25, 1.5],
			// 0018 "The level wait"
			'fresh-perspective': [2500, 1.5]
		};
		for (const [id, [base, growth]] of Object.entries(table)) {
			expect([config.scalers[id].baseCost, config.scalers[id].costGrowth]).toEqual([base, growth]);
		}
	});

	it('cost round(base × growth^n), with no cap', () => {
		const { manager } = withAp(1e9, columnA, learned);
		const costs: number[] = [];
		for (let n = 0; n < 20; n++) {
			costs.push(manager.getApUpgradeCost('supply-lines')!);
			expect(manager.buyApUpgrade('supply-lines')).toBe(true);
		}
		expect(costs).toEqual(costs.map((_, n) => scalerCost('supply-lines', n)));
		expect(costs[19]).toBeGreaterThan(costs[0] * 1000);
		expect(manager.getApUpgradeLevel('supply-lines')).toBe(20);
		// Entry ÷ (1 + 0.1 × 20), on top of packed lunch's three levels
		const lines = scalerEffect('supply-lines', 'entryDivisorAdd');
		expect(manager.getEntryCost(A1)).toBeCloseTo(
			(world.zones[0].areas[0].entryCharExp * cellEffect('packed-lunch', 'entryFactor') ** 3) /
				(1 + lines * 20),
			6
		);
	});

	it('bounty costs base × growth^n and multiplies AP', () => {
		const { manager } = withAp(1e6, {}, learned);
		expect(manager.getApUpgradeCost('bounty')).toBe(scalerCost('bounty', 0));
		manager.buyApUpgrade('bounty');
		expect(manager.getApUpgradeCost('bounty')).toBe(scalerCost('bounty', 1));
		manager.buyApUpgrade('bounty');
		expect(manager.getApMultiplier()).toBeCloseTo(1 + 2 * scalerEffect('bounty', 'apAdd'), 9);
	});

	it('fresh perspective multiplies research and practice, in a run or not', () => {
		const factor = scalerEffect('fresh-perspective', 'ownExpFactor');
		const { manager } = withAp(0, { 'fresh-perspective': 3 });
		expect(manager.getResearchMultiplier()).toBeCloseTo(factor ** 3, 9);
		expect(manager.getPracticeMultiplier()).toBeCloseTo(factor ** 3, 9);
		// The cells' in-run bonus stays its own source
		expect(manager.getPracticeInRunMultiplier()).toBe(1);

		const game = adventureGame(1);
		const [click, research] = [game.getClickValue(), game.getRuminateReward()];
		game.adventure.load({
			...game.adventure.serialize(),
			apUpgrades: { 'fresh-perspective': 1 }
		});
		expect(game.getClickValue() / click).toBeCloseTo(factor, 9);
		expect(game.getRuminateReward() / research).toBeCloseTo(factor, 9);
	});

	it('Discipline’s echo: stat EXP × Discipline^(shareCap × (1 − shareDecay^n))', () => {
		const cap = scalerEffect('disciplines-echo', 'shareCap');
		const decay = scalerEffect('disciplines-echo', 'shareDecay');
		// Discipline 9 = 2^9 = 512 (0006 §8's example)
		let last = 1;
		for (const n of [1, 2, 3, 5, 10]) {
			const { manager } = withAp(0, { ...columnB, 'disciplines-echo': n }, { discipline: 512 });
			const echo = manager.getApStatExpMultiplier() / trainingMax;
			expect(echo).toBeCloseTo(512 ** (cap * (1 - decay ** n)), 9);
			expect(echo).toBeGreaterThan(last);
			last = echo;
		}
		const { manager } = withAp(0, { 'disciplines-echo': 100 }, { discipline: 512 });
		// Approaches the share cap, never reaches it
		expect(manager.getApStatExpMultiplier()).toBeLessThan(512 ** cap);
	});

	it('follows Discipline as it changes, with no purchase in between', () => {
		// effects() is cached between purchases; the echo must not be
		const options = { state: { apUpgrades: { 'disciplines-echo': 1 } }, discipline: 16 };
		const { manager } = harness(options);
		const share =
			scalerEffect('disciplines-echo', 'shareCap') *
			(1 - scalerEffect('disciplines-echo', 'shareDecay'));
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(16 ** share, 9);
		options.discipline = 512;
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(512 ** share, 9);
	});

	it('picks up purchases, reloads and resets after effects were read', () => {
		const { manager } = withAp(1000);
		const add = cellEffect('hard-lessons', 'statExpAdd');
		const before = manager.getApStatExpMultiplier();
		expect(manager.buyApUpgrade('hard-lessons')).toBe(true);
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before * (1 + add), 9);
		manager.load({ ...manager.serialize(), apUpgrades: {} });
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before, 9);
		manager.load({ ...manager.serialize(), apUpgrades: { 'hard-lessons': 2 } });
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before * (1 + 2 * add), 9);
		manager.resetJourney();
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before, 9);
	});
});

describe('cell effects (draft §2 table)', () => {
	it('hard lessons adds a share a level and seasoned multiplies adventure stat EXP', () => {
		const plain = harness();
		const trained = withAp(0, { 'hard-lessons': 2, seasoned: 1 });
		const expected =
			(1 + 2 * cellEffect('hard-lessons', 'statExpAdd')) * cellEffect('seasoned', 'statExpFactor');
		expect(trained.manager.getApStatExpMultiplier()).toBeCloseTo(expected, 9);
		for (const { manager } of [plain, trained]) {
			manager.start(A1);
			manager.advance(manager.getRunEndSeconds()!);
		}
		const total = (s: Record<PhysicalStat, number>) =>
			s.strength + s.agility + s.willpower + s.endurance;
		expect(total(trained.paid.statExp)).toBeCloseTo(expected * total(plain.paid.statExp), 3);
	});

	it('shortcuts opens the next area after 8, then 6 wins', () => {
		const areaCompletions = { [A1]: 6 };
		expect(harness({ state: { areaCompletions } }).manager.isUnlocked('zone-1/area-2')).toBe(false);
		const one = harness({ state: { areaCompletions, apUpgrades: { shortcuts: 1 } } }).manager;
		expect(one.getUnlockCompletions()).toBe(8);
		expect(one.isUnlocked('zone-1/area-2')).toBe(false);
		const two = harness({ state: { areaCompletions, apUpgrades: { shortcuts: 2 } } }).manager;
		expect(two.getUnlockRequirement('zone-1/area-2')!.wins).toBe(6);
		expect(two.isUnlocked('zone-1/area-2')).toBe(true);
	});

	it('well rounded moves 10% a level of a kill’s stat EXP to the unfavoured stats', () => {
		const { manager, paid } = withAp(0, { 'well-rounded': 2 });
		expect(manager.getFavouredShare()).toBeCloseTo(0.6, 9);
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()!);
		// Area 1 favours strength and endurance
		const favoured = paid.statExp.strength + paid.statExp.endurance;
		const others = paid.statExp.agility + paid.statExp.willpower;
		expect(favoured / (favoured + others)).toBeCloseTo(0.6, 9);
	});

	it('practice and research multipliers add within a cell and multiply across cells', () => {
		const { manager } = withAp(0, { 'elbow-grease': 3, 'in-the-zone': 1, 'quiet-study': 2 });
		expect(manager.getPracticeInRunMultiplier()).toBeCloseTo(1.75 * 1.5, 9);
		expect(manager.getResearchMultiplier()).toBeCloseTo(1.5, 9);
		expect(withAp(0, { 'deep-study': 1, 'quiet-study': 3 }).manager.getResearchMultiplier()).toBe(
			1.75 * 1.5
		);
		expect(withAp(0, { 'steady-hand': 2 }).manager.getHoldRateBonus()).toBe(2);
	});

	it('bounty multiplies AP as it is earned, and journey AP counts it after the multiplier', () => {
		const plain = harness();
		const bounty = withAp(0, { bounty: 5 });
		for (const { manager } of [plain, bounty]) {
			manager.start(A1);
			manager.advance(manager.getRunEndSeconds()!);
		}
		expect(bounty.manager.getAp()).toBeCloseTo(plain.manager.getAp() * 1.5, 9);
		expect(bounty.manager.getJourneyAp()).toBeCloseTo(bounty.manager.getAp(), 9);
	});

	it('light pack shortens both phases a step a level and snapshots the multiplier into the run', () => {
		const plain = harness();
		const packed = withAp(0, { 'light-pack': 3 });
		const factor = cellEffect('light-pack', 'phaseFactor') ** 3;
		expect(factor).toBeLessThan(1);
		plain.manager.start(A1);
		packed.manager.start(A1);
		const prepare = (m: AdventureManager) => m.getRunStatus()!.phaseSecondsTotal!;
		expect(prepare(packed.manager)).toBeCloseTo(prepare(plain.manager) * factor, 9);
		expect(packed.manager.serialize().run!.phaseMultiplier).toBeCloseTo(factor, 9);
		expect(plain.manager.serialize().run!.phaseMultiplier).toBeUndefined();

		// A reload replays with the snapshot, even with the cell gone (a retreat mid-run can't)
		const saved = packed.manager.serialize();
		const reloaded = harness({ state: { ...saved, apUpgrades: {} } }).manager;
		expect(reloaded.getRunEndSeconds()).toBe(packed.manager.getRunEndSeconds());
	});

	it('haggling refunds half the entry when its roll comes up', () => {
		const sure = structuredClone(config);
		sure.cells['haggling'].effect = { refundChanceAdd: 1, refundShare: 0.5 };
		const { manager, paid } = harness({ apConfig: sure, state: { apUpgrades: { haggling: 1 } } });
		const entry = manager.getEntryCost(A1);
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()!);
		expect(paid.refunded).toBeCloseTo(entry / 2, 6);
		// Nothing refunds without the cell
		const plain = harness({ apConfig: sure });
		plain.manager.start(A1);
		plain.manager.advance(plain.manager.getRunEndSeconds()!);
		expect(plain.paid.refunded).toBe(0);
	});

	it('haggling rolls from the run’s seed, so a reload gets the same refund', () => {
		const coin = structuredClone(config);
		coin.cells['haggling'].effect = { refundChanceAdd: 0.5, refundShare: 0.5 };
		const opts = { apConfig: coin, state: { apUpgrades: { haggling: 1 } } };
		const refunds = new Set<number>();
		for (let runSeed = 1; runSeed <= 6; runSeed++) {
			const { manager } = harness({ ...opts, rngSeed: runSeed });
			manager.start(A1);
			const saved = manager.serialize();
			// Each reload draws from a different live rng; only the run's seed may matter
			const after = [11, 12, 13].map((rngSeed) => {
				const reloaded = harness({ ...opts, rngSeed, state: { ...opts.state, ...saved } });
				reloaded.manager.advance(reloaded.manager.getRunEndSeconds()!);
				return reloaded.paid.refunded;
			});
			expect(after[1]).toBe(after[0]);
			expect(after[2]).toBe(after[0]);
			refunds.add(after[0]);
		}
		// A coin flip across the runs: some refund, some don't
		expect(refunds.size).toBe(2);
	});

	it.each([1, 5, 10])('long haul shortens recovery once at level %i', (level) => {
		const plain = harness({ repeat: true });
		const haul = harness({ repeat: true, state: { apUpgrades: { 'long-haul': level } } });
		const noRepeat = harness({ repeat: false, state: { apUpgrades: { 'long-haul': level } } });
		for (const { manager } of [plain, haul, noRepeat]) manager.start(A1);
		const total = plain.manager.getRunEndSeconds()!;
		plain.manager.advance(total - 0.01);
		const recover = plain.manager.getRunStatus()!.phaseSecondsTotal!;
		const fightsEnd = total - recover;
		haul.manager.advance(fightsEnd);
		const remaining = recover * (1 - level * 0.05);
		expect(haul.manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(remaining);
		haul.manager.advance(remaining - 0.01);
		expect(haul.manager.getCompletions(A1)).toBe(0);
		haul.manager.advance(0.02);
		expect(haul.manager.getCompletions(A1)).toBe(1);
		const single = harness({ repeat: true, state: { apUpgrades: { 'long-haul': level } } });
		single.manager.start(A1);
		single.manager.advance(fightsEnd + remaining + 0.01);
		expect(single.manager.getRunStatus()!.elapsedSeconds).toBeCloseTo(0.01);
		expect(single.paid.exp).toBe(haul.paid.exp);
		noRepeat.manager.advance(total - 0.01);
		expect(noRepeat.manager.getCompletions(A1)).toBe(0);
		expect(plain.manager.getCompletions(A1)).toBe(0);
	});

	it('long haul keeps the recover phase when the next entry is unaffordable', () => {
		const state = { apUpgrades: { 'long-haul': 10 }, areaCompletions: { [A1]: 100 } };
		const probe = harness({ state }).manager;
		const entry = probe.getEntryCost(A1);
		// Exactly one entry: the run's pay can't cover the next, 100 wins in
		const broke = harness({ repeat: true, exp: entry, state });
		broke.manager.start(A1);
		const total = broke.manager.getRunEndSeconds()!;
		probe.start(A1);
		probe.advance(total - 0.01);
		const recover = probe.getRunStatus()!.phaseSecondsTotal!;
		broke.manager.advance(total - recover / 4);
		expect(broke.manager.getCompletions(A1)).toBe(100);
		broke.manager.advance(recover);
		expect(broke.manager.getCompletions(A1)).toBe(101);
		expect(broke.paid.stops).toEqual(['unaffordable']);

		// With the next entry in hand it shortens recovery, and goes on
		const flush = harness({ repeat: true, exp: entry * 3, state });
		flush.manager.start(A1);
		flush.manager.advance(total - recover / 4);
		expect(flush.manager.getCompletions(A1)).toBe(101);
		expect(flush.paid.stops).toEqual([]);
	});

	it('max quick march trims one second and stops at the phase boundary', () => {
		const { manager } = withAp(0, { 'quick-march': 10 });
		manager.start(A1);
		const prepare = manager.getRunStatus()!.phaseSecondsLeft!;
		manager.hurryPhase();
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(prepare - 1);
		manager.advance(prepare - 1.05);
		manager.hurryPhase();
		expect(manager.getRunStatus()!.elapsedSeconds).toBeCloseTo(prepare);
		manager.advance(manager.getRunEndSeconds()! - prepare - 0.05);
		expect(manager.hurryPhase()).toBe(true);
		expect(manager.getCompletions(A1)).toBe(1);
	});

	it('quick march: a click while preparing trims a tenth of a second, not mid-fight', () => {
		const none = harness();
		none.manager.start(A1);
		expect(none.manager.hurryPhase()).toBe(false);

		const { manager } = withAp(0, { 'quick-march': 1 });
		manager.start(A1);
		const total = manager.getRunStatus()!.phaseSecondsLeft!;
		expect(manager.hurryPhase()).toBe(true);
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(total - 0.1, 9);
		expect(manager.hurryPhase()).toBe(true);
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(total - 0.2, 9);
		manager.advance(total);
		expect(manager.getRunStatus()!.phase).toBe('fight');
		expect(manager.hurryPhase()).toBe(false);
	});
});

describe('a save bought on the pre-rebalance grid (playtest 1, 0018 round 4)', () => {
	// Every id survived the rebalance; some moved column or changed price, and
	// an id this build doesn't know (a draft cell) must still round-trip
	const old = {
		'auto-retry': 1,
		'packed-lunch': 3,
		haggling: 2,
		'light-pack': 1,
		'hard-lessons': 4,
		shortcuts: 2,
		'well-rounded': 2,
		seasoned: 1,
		'field-guide': 1
	};

	it('keeps every level, applies the new effects, and round-trips unknown ids', () => {
		const { manager } = withAp(0, old);
		expect(manager.serialize().apUpgrades).toEqual(old);
		expect(manager.hasAutoRetry()).toBe(true);
		expect(manager.getUnlockCompletions()).toBe(world.rules.areaUnlockCompletions - 4);
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(
			(1 + 4 * cellEffect('hard-lessons', 'statExpAdd')) * cellEffect('seasoned', 'statExpFactor'),
			9
		);
		expect(manager.getApGrid().some((c) => c.id === 'field-guide')).toBe(false);
		// Light pack now has more levels to buy
		expect(status(manager, 'light-pack')).toBe('open');
		manager.load({ ...manager.serialize() });
		expect(manager.serialize().apUpgrades).toEqual(old);
	});
});

describe('the retreat resets the journey (0018)', () => {
	it('clears AP, journey AP, purchases and victories; keeps the unlock and the bestiary', () => {
		const { manager } = harness();
		manager.start(A1);
		manager.advance(manager.getRunEndSeconds()!);
		manager.load({
			...manager.serialize(),
			ap: 500,
			apUpgrades: { 'auto-retry': 1, 'packed-lunch': 2, 'supply-lines': 3 }
		});
		const before = manager.serialize();
		expect(before.apUnlocked).toBe(true);
		expect(Object.keys(before.bestiary).length).toBeGreaterThan(0);

		manager.resetJourney();
		const after = manager.serialize();
		expect(after).toMatchObject({
			ap: 0,
			journeyAp: 0,
			apUpgrades: {},
			areaCompletions: {},
			run: null,
			selectedArea: null,
			apUnlocked: true
		});
		expect(after.defeats).toEqual(before.defeats);
		expect(after.bestiary).toEqual(before.bestiary);
		expect(after.metEnemies).toEqual(before.metEnemies);
		expect(manager.hasAutoRetry()).toBe(false);
		expect(manager.getEntryCost(A1)).toBe(world.zones[0].areas[0].entryCharExp);
	});
});

describe('Game: AP upgrades', () => {
	afterEach(() => vi.useRealTimers());

	function ready(): Game {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(60) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(3);
		return game;
	}

	function playOneRun(game: Game): void {
		vi.useFakeTimers();
		game.startAdventure(A1);
		game.updateIdleActions();
		for (let i = 0; i < 10_000 && game.adventure.isRunning(); i++) {
			vi.advanceTimersByTime(1000);
			game.updateIdleActions();
		}
	}

	it('opens the AP page with the first AP earned, and keeps it open after a retreat', () => {
		const game = ready();
		expect(game.showApUpgrades()).toBe(false);
		playOneRun(game);
		expect(game.adventure.getAp()).toBeGreaterThan(0);
		expect(game.showApUpgrades()).toBe(true);
		game.adventure.resetJourney();
		expect(game.showApUpgrades()).toBe(true);
		const reloaded = new Game();
		expect(reloaded.importSave(game.exportSave()).success).toBe(true);
		expect(reloaded.showApUpgrades()).toBe(true);
	});

	it('a click pays more while a run is going with the active column bought', () => {
		const game = ready();
		game.adventure.load({
			...game.adventure.serialize(),
			apUpgrades: { 'elbow-grease': 2 }
		});
		const idle = game.getClickValue();
		game.startAdventure(A1);
		expect(game.getClickValue()).toBeCloseTo(idle * 1.5, 9);
	});

	it('research pays more with the passive column, in the shown and the paid reward', () => {
		const game = ready();
		const before = game.getRuminateReward();
		game.adventure.load({ ...game.adventure.serialize(), apUpgrades: { 'quiet-study': 2 } });
		expect(game.getRuminateReward()).toBeCloseTo(before * 1.5, 6);
	});

	it('the shown idle rate follows the research cells, from a purchase and a reload', () => {
		const game = ready();
		const before = game.idleExpRate;
		expect(before).toBeGreaterThan(0);
		const cost = config.cells['quiet-study'].costs[0];
		game.adventure.load({ ...game.adventure.serialize(), ap: cost });
		expect(game.buyApUpgrade('quiet-study')).toBe(true);
		expect(game.idleExpRate).toBeCloseTo(
			before * (1 + cellEffect('quiet-study', 'researchAdd')),
			6
		);
		const reloaded = new Game();
		expect(reloaded.importSave(game.exportSave()).success).toBe(true);
		expect(reloaded.idleExpRate).toBeCloseTo(game.idleExpRate, 6);
	});

	it('quick march hurries the phase on a Practice click', () => {
		const game = ready();
		game.adventure.load({ ...game.adventure.serialize(), apUpgrades: { 'quick-march': 1 } });
		game.startAdventure(A1);
		const left = game.adventure.getRunStatus()!.phaseSecondsLeft!;
		game.click();
		expect(game.adventure.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(left - 0.1, 9);
	});

	it('steady hand shortens the hold interval by a click a second a level', () => {
		const game = ready();
		const base = 1000 / HOLD_CLICK_INTERVAL_MS;
		expect(game.getHoldClickIntervalMs()).toBeCloseTo(HOLD_CLICK_INTERVAL_MS, 9);
		game.adventure.load({ ...game.adventure.serialize(), apUpgrades: { 'steady-hand': 2 } });
		expect(game.getHoldClickIntervalMs()).toBeCloseTo(1000 / (base + 2), 9);
	});

	it('Discipline’s echo reads Discipline’s own factor, not Breakthrough', () => {
		const game = new GameBuilder().withUpgrade('discipline', 3).build();
		expect(game.getDisciplineFactor()).toBe(game.upgrades['discipline'].effectValue ** 3);
		expect(new Game().getDisciplineFactor()).toBe(1);
	});

	it('buyApUpgrade goes through the manager', () => {
		const game = ready();
		const above = { 'light-pack': 1, 'packed-lunch': 1 };
		game.adventure.load({ ...game.adventure.serialize(), apUpgrades: above });
		expect(game.buyApUpgrade('auto-retry')).toBe(false);
		const cost = config.cells['auto-retry'].costs[0];
		game.adventure.load({ ...game.adventure.serialize(), ap: cost });
		expect(game.buyApUpgrade('auto-retry')).toBe(true);
		expect(game.getSessionLog().purchases).toBe(1);
		expect(game.adventure.hasAutoRetry()).toBe(true);
	});
});
