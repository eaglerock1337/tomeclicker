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

	it('packed lunch multiplies by 0.85 a level and supply lines divides by 1 + 0.1n', () => {
		const { manager } = withAp(0, { 'packed-lunch': 3, 'supply-lines': 3 });
		// The draft's discount row: 0.85³ / 1.3 = 0.47
		expect(manager.getEntryCost(A1) / base).toBeCloseTo(0.85 ** 3 / 1.3, 9);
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
		const { manager } = withAp(1000);
		expect(manager.getApUpgradeCost('packed-lunch')).toBe(20);
		expect(manager.buyApUpgrade('auto-retry')).toBe(true);
		expect(manager.getAp()).toBe(990);
		expect(manager.buyApUpgrade('auto-retry')).toBe(false);
		expect(manager.getApUpgradeCost('auto-retry')).toBeNull();
		for (const cost of [20, 40, 80]) {
			const before = manager.getAp();
			expect(manager.buyApUpgrade('packed-lunch')).toBe(true);
			expect(before - manager.getAp()).toBe(cost);
		}
		expect(manager.getApUpgradeLevel('packed-lunch')).toBe(3);
		expect(status(manager, 'packed-lunch')).toBe('maxed');
		expect(manager.buyApUpgrade('packed-lunch')).toBe(false);
		expect(manager.buyApUpgrade('no-such-cell')).toBe(false);
	});

	it('refuses what the unspent AP can’t cover, and spends nothing', () => {
		const { manager } = withAp(9);
		expect(manager.canBuyApUpgrade('auto-retry')).toBe(false);
		expect(manager.buyApUpgrade('auto-retry')).toBe(false);
		expect(manager.getAp()).toBe(9);
		expect(manager.getApGrid().find((c) => c.id === 'auto-retry')).toMatchObject({
			status: 'open',
			affordable: false,
			nextCost: 10
		});
	});

	it('opens a column top to bottom: a cell once the cell above has its first level', () => {
		const { manager } = withAp(10_000);
		expect(status(manager, 'hard-lessons')).toBe('open');
		expect(status(manager, 'shortcuts')).toBe('locked');
		expect(manager.buyApUpgrade('shortcuts')).toBe(false);
		expect(manager.buyApUpgrade('hard-lessons')).toBe(true);
		// The first level is enough; the cell above can keep levelling after
		expect(status(manager, 'shortcuts')).toBe('open');
		expect(status(manager, 'well-rounded')).toBe('locked');
		expect(manager.buyApUpgrade('shortcuts')).toBe(true);
		expect(manager.buyApUpgrade('hard-lessons')).toBe(true);
		expect(manager.getApUpgradeLevel('hard-lessons')).toBe(2);
		// No cross-column prerequisites
		expect(status(manager, 'packed-lunch')).toBe('locked');
		expect(status(manager, 'elbow-grease')).toBe('open');
	});

	it('skips the empty passive row 2: deep study opens from quiet study', () => {
		const { manager } = withAp(10_000);
		expect(status(manager, 'deep-study')).toBe('locked');
		manager.buyApUpgrade('quiet-study');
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
			'passive/3',
			'passive/4'
		]);
	});
});

describe('the active/passive choice (0018: rows 3-4 exclusive)', () => {
	const open = { 'elbow-grease': 1, 'steady-hand': 1, 'quiet-study': 1 };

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
	const columnA = { 'auto-retry': 1, 'packed-lunch': 3, haggling: 2, 'light-pack': 1 };
	const columnB = { 'hard-lessons': 4, shortcuts: 2, 'well-rounded': 2, seasoned: 1 };

	it('open when their column is complete', () => {
		const { manager } = withAp(10_000, { ...columnA, haggling: 1 });
		expect(manager.isColumnComplete('supplies')).toBe(false);
		expect(manager.buyApUpgrade('supply-lines')).toBe(false);
		manager.buyApUpgrade('haggling');
		expect(manager.isColumnComplete('supplies')).toBe(true);
		expect(manager.getApScalers()[0]).toMatchObject({ id: 'supply-lines', open: true });
		expect(manager.buyApUpgrade('supply-lines')).toBe(true);
		expect(manager.getApScalers()[1]).toMatchObject({ id: 'disciplines-echo', open: false });
	});

	it('cost round(base × growth^n), with no cap', () => {
		const { manager } = withAp(1e9, columnA);
		const costs: number[] = [];
		for (let n = 0; n < 20; n++) {
			costs.push(manager.getApUpgradeCost('supply-lines')!);
			expect(manager.buyApUpgrade('supply-lines')).toBe(true);
		}
		// The draft's table: levels 1, 2, 3, 5, 10, 20
		expect([costs[0], costs[1], costs[2], costs[4], costs[9], costs[19]]).toEqual([
			100, 150, 225, 506, 3844, 221684
		]);
		expect(manager.getApUpgradeLevel('supply-lines')).toBe(20);
		// Entry ÷ (1 + 0.1 × 20), on top of packed lunch's 0.85³
		expect(manager.getEntryCost(A1)).toBeCloseTo(
			(world.zones[0].areas[0].entryCharExp * 0.85 ** 3) / 3,
			6
		);
	});

	it('bounty opens with the whole grid (one side chosen) and costs 400 × 1.6^n', () => {
		const active = { 'elbow-grease': 3, 'steady-hand': 2, 'in-the-zone': 1, 'quick-march': 1 };
		const { manager } = withAp(1e6, { ...columnA, ...columnB, ...active, 'quiet-study': 2 });
		expect(manager.isColumnComplete('passive')).toBe(false);
		expect(manager.isColumnComplete('grid')).toBe(false);
		manager.buyApUpgrade('quiet-study');
		// The passive side's rows 3-4 are locked out, so quiet study completes it
		expect(manager.isColumnComplete('passive')).toBe(true);
		expect(manager.isColumnComplete('grid')).toBe(true);
		expect(manager.getApUpgradeCost('bounty')).toBe(400);
		manager.buyApUpgrade('bounty');
		expect(manager.getApUpgradeCost('bounty')).toBe(640);
		manager.buyApUpgrade('bounty');
		expect(manager.getApMultiplier()).toBeCloseTo(1.2, 9);
	});

	it('Discipline’s echo: stat EXP × Discipline^(0.25 × (1 − 0.75^n))', () => {
		// Discipline 9 = 2^9 = 512 (0006 §8's example); the draft's table row
		const expected: Record<number, number> = { 1: 1.48, 2: 1.98, 3: 2.46, 5: 3.29, 10: 4.36 };
		for (const n of [1, 2, 3, 5, 10]) {
			const { manager } = withAp(0, { ...columnB, 'disciplines-echo': n }, { discipline: 512 });
			const echo = manager.getApStatExpMultiplier() / (5 * 2);
			expect(echo).toBeCloseTo(512 ** (0.25 * (1 - 0.75 ** n)), 9);
			expect(echo).toBeCloseTo(expected[n], 1);
		}
		const { manager } = withAp(0, { 'disciplines-echo': 100 }, { discipline: 512 });
		// Approaches the 25% share, never reaches it
		expect(manager.getApStatExpMultiplier()).toBeLessThan(512 ** 0.25);
	});

	it('follows Discipline as it changes, with no purchase in between', () => {
		// effects() is cached between purchases; the echo must not be
		const options = { state: { apUpgrades: { 'disciplines-echo': 1 } }, discipline: 16 };
		const { manager } = harness(options);
		const share = 0.25 * (1 - 0.75);
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(16 ** share, 9);
		options.discipline = 512;
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(512 ** share, 9);
	});

	it('picks up purchases, reloads and resets after effects were read', () => {
		const { manager } = withAp(1000);
		const before = manager.getApStatExpMultiplier();
		expect(manager.buyApUpgrade('hard-lessons')).toBe(true);
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before * 2, 9);
		manager.load({ ...manager.serialize(), apUpgrades: {} });
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before, 9);
		manager.load({ ...manager.serialize(), apUpgrades: { 'hard-lessons': 2 } });
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before * 3, 9);
		manager.resetJourney();
		expect(manager.getApStatExpMultiplier()).toBeCloseTo(before, 9);
	});
});

describe('cell effects (draft §2 table)', () => {
	it('hard lessons adds +100% a level and seasoned doubles adventure stat EXP', () => {
		const plain = harness();
		const trained = withAp(0, { 'hard-lessons': 2, seasoned: 1 });
		expect(trained.manager.getApStatExpMultiplier()).toBe(6);
		for (const { manager } of [plain, trained]) {
			manager.start(A1);
			manager.advance(manager.getRunEndSeconds()!);
		}
		const total = (s: Record<PhysicalStat, number>) =>
			s.strength + s.agility + s.willpower + s.endurance;
		expect(total(trained.paid.statExp)).toBeCloseTo(6 * total(plain.paid.statExp), 3);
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

	it('light pack shortens both phases and snapshots the multiplier into the run', () => {
		const plain = harness();
		const packed = withAp(0, { 'light-pack': 1 });
		plain.manager.start(A1);
		packed.manager.start(A1);
		const prepare = (m: AdventureManager) => m.getRunStatus()!.phaseSecondsTotal!;
		expect(prepare(packed.manager)).toBeCloseTo(prepare(plain.manager) * 0.7, 9);
		expect(packed.manager.serialize().run!.phaseMultiplier).toBeCloseTo(0.7, 9);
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

	it('long haul skips the recover phase of a won run that repeats', () => {
		const plain = harness({ repeat: true });
		const haul = harness({ repeat: true, state: { apUpgrades: { 'long-haul': 1 } } });
		const noRepeat = harness({ repeat: false, state: { apUpgrades: { 'long-haul': 1 } } });
		for (const { manager } of [plain, haul, noRepeat]) manager.start(A1);
		const total = plain.manager.getRunEndSeconds()!;
		const recover = adventure.time.recover.baseSeconds;
		// Played to just after the fights: the long haul's run is already done
		const fightsEnd = total - plain.manager.getRunStatus()!.elapsedSeconds;
		haul.manager.advance(fightsEnd - recover / 4);
		expect(haul.manager.getCompletions(A1)).toBe(1);
		noRepeat.manager.advance(fightsEnd - recover / 4);
		expect(noRepeat.manager.getCompletions(A1)).toBe(0);
		plain.manager.advance(fightsEnd - recover / 4);
		expect(plain.manager.getCompletions(A1)).toBe(0);
	});

	it('long haul keeps the recover phase when the next entry is unaffordable', () => {
		const state = { apUpgrades: { 'long-haul': 1 }, areaCompletions: { [A1]: 100 } };
		const probe = harness({ state }).manager;
		const entry = probe.getEntryCost(A1);
		// Exactly one entry: the run's pay can't cover the next, 100 wins in
		const broke = harness({ repeat: true, exp: entry, state });
		broke.manager.start(A1);
		const total = broke.manager.getRunEndSeconds()!;
		const recover = adventure.time.recover.baseSeconds;
		broke.manager.advance(total - recover / 4);
		expect(broke.manager.getCompletions(A1)).toBe(100);
		broke.manager.advance(recover);
		expect(broke.manager.getCompletions(A1)).toBe(101);
		expect(broke.paid.stops).toEqual(['unaffordable']);

		// With the next entry in hand it skips, and goes on
		const flush = harness({ repeat: true, exp: entry * 3, state });
		flush.manager.start(A1);
		flush.manager.advance(total - recover / 4);
		expect(flush.manager.getCompletions(A1)).toBe(101);
		expect(flush.paid.stops).toEqual([]);
	});

	it('quick march: a click while preparing halves what is left of it, not mid-fight', () => {
		const none = harness();
		none.manager.start(A1);
		expect(none.manager.hurryPhase()).toBe(false);

		const { manager } = withAp(0, { 'quick-march': 1 });
		manager.start(A1);
		const total = manager.getRunStatus()!.phaseSecondsLeft!;
		expect(manager.hurryPhase()).toBe(true);
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(total / 2, 9);
		expect(manager.hurryPhase()).toBe(true);
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(total / 4, 9);
		manager.advance(total);
		expect(manager.getRunStatus()!.phase).toBe('fight');
		expect(manager.hurryPhase()).toBe(false);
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
		game.adventure.load({ ...game.adventure.serialize(), ap: 25 });
		expect(game.buyApUpgrade('quiet-study')).toBe(true);
		expect(game.idleExpRate).toBeCloseTo(before * 1.25, 6);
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
		expect(game.adventure.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(left / 2, 9);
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
		expect(game.buyApUpgrade('auto-retry')).toBe(false);
		game.adventure.load({ ...game.adventure.serialize(), ap: 10 });
		expect(game.buyApUpgrade('auto-retry')).toBe(true);
		expect(game.adventure.hasAutoRetry()).toBe(true);
	});
});
