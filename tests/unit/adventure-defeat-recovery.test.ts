import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { recoverSeconds } from '#lib/adventure/time.ts';
import { loadAdventure, loadApUpgrades } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { grantAutoRetry } from '../helpers/adventure-fixtures';

// Timed defeat recovery (0021 §2, §6): a lost run holds the idle slot for
// R × (1 + extraShare × decay^n) and pays nothing more
const adventure = loadAdventure();
const world = loadZones();
const config = loadApUpgrades();
const A1 = 'zone-1/area-1';
const extraShare = adventure.time.defeatRecover.extraShare;
const decay = config.scalers['defeat-recovery'].effect.defeatExtraDecay!;

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(stats: PhysicalStats, state: Partial<AdventureState> = {}, seed = 7) {
	const paid = {
		charExpIn: 0,
		statExp: 0,
		stops: [] as AdventureStopReason[]
	};
	const make = () => {
		const manager = new AdventureManager(world, adventure, {
			getStats: () => stats,
			getCharacterExp: () => 1e12,
			spendCharacterExp: () => undefined,
			addCharacterExp: (n) => {
				paid.charExpIn += n;
			},
			addStatExp: (_stat, n) => {
				paid.statExp += n;
			},
			getCharExpMultiplier: () => 1,
			getStatExpMultiplier: () => 1,
			onStopped: (reason) => paid.stops.push(reason),
			shouldRepeat: () => true,
			rng: createSeededRng(seed)
		});
		manager.load({ ...emptyAdventureState(), ...state });
		return manager;
	};
	return { manager: make(), make, paid };
}

/** Plays a doomed run to the moment its defeat starts recovering */
function intoRecovery(manager: AdventureManager): void {
	manager.start(A1);
	for (let i = 0; i < 100_000 && manager.isRunning() && !manager.getRunStatus()!.defeated; i++) {
		manager.advance(0.25);
	}
	expect(manager.getRunStatus()!.defeated).toBe(true);
}

/** The recovery length of the run a fresh manager would play, found by playing it */
function recoveryLength(state: Partial<AdventureState> = {}): number {
	const { manager } = harness(uniform(5), state);
	intoRecovery(manager);
	return manager.getRunStatus()!.phaseSecondsTotal!;
}

describe('defeat recovery (0021 §2)', () => {
	it('counts the defeat once at the fatal fight, then holds the slot until recovery ends', () => {
		const { manager, paid } = harness(uniform(5));
		intoRecovery(manager);
		expect(manager.getDeaths()).toBe(1);
		expect(paid.stops).toEqual([]);
		expect(manager.isRunning()).toBe(true);
		expect(manager.isRecovering()).toBe(true);
		const status = manager.getRunStatus()!;
		expect(status.phase).toBe('recover');
		expect(status.returning).toBe(false);
		manager.advance(status.phaseSecondsLeft! - 0.01);
		expect(manager.isRunning()).toBe(true);
		manager.advance(0.02);
		expect(manager.isRunning()).toBe(false);
		expect(paid.stops).toEqual(['death']);
		// Releasing the slot is no second defeat
		expect(manager.getDeaths()).toBe(1);
		expect(manager.getPastRuns().filter((r) => r.result === 'died')).toHaveLength(1);
	});

	it('recovers for R × (1 + extraShare) at level 0, twice a return with the 2026-12-19 value', () => {
		const { manager } = harness(uniform(5));
		intoRecovery(manager);
		const status = manager.getRunStatus()!;
		const R = recoverSeconds(
			{ player: manager.serialize().run!.player.speed, enemyMean: status.area.meanEnemySpeed },
			adventure.time
		);
		expect(status.phaseSecondsTotal!).toBeCloseTo(R * (1 + extraShare), 9);
		expect(extraShare).toBeGreaterThan(0);
	});

	it('freezes the log, keeps the kills and stat EXP earned, and pays nothing else', () => {
		const { manager, paid } = harness(uniform(5));
		intoRecovery(manager);
		const frozen = JSON.stringify(manager.getRunLog());
		const kills = manager.getRunStatus()!.kills;
		const statExp = paid.statExp;
		const apBefore = manager.getAp();
		manager.advance(manager.getRunStatus()!.phaseSecondsLeft! / 2);
		expect(JSON.stringify(manager.getRunLog())).toBe(frozen);
		expect(manager.getRunStatus()!.kills).toEqual(kills);
		expect(paid.statExp).toBe(statExp);
		manager.advance(1e6);
		expect(paid.charExpIn).toBe(0);
		expect(manager.getAp()).toBe(apBefore);
		expect(manager.getAp()).toBe(0);
		expect(manager.getJourneyAp()).toBe(0);
		expect(manager.getCompletions(A1)).toBe(0);
		// The fatal fight stays in the log after release
		expect(manager.getRunLog().length).toBeGreaterThan(0);
	});

	it('never auto-retries, even with repeating on', () => {
		const { manager, paid } = harness(uniform(5));
		intoRecovery(manager);
		manager.advance(1e6);
		expect(manager.isRunning()).toBe(false);
		expect(paid.stops).toEqual(['death']);
	});

	it('one large tick lands where many small ones do', () => {
		const big = harness(uniform(5));
		big.manager.start(A1);
		big.manager.advance(1e6);
		const small = harness(uniform(5));
		small.manager.start(A1);
		for (let i = 0; i < 100_000 && small.manager.isRunning(); i++) small.manager.advance(0.1);
		for (const h of [big, small]) {
			expect(h.manager.isRunning()).toBe(false);
			expect(h.paid.stops).toEqual(['death']);
			expect(h.manager.getDeaths()).toBe(1);
			expect(h.manager.getAp()).toBe(0);
		}
		expect(big.paid.statExp).toBeCloseTo(small.paid.statExp, 6);
	});

	it('a reload mid-recovery resumes where it was, without a second defeat', () => {
		const { manager, make, paid } = harness(uniform(5));
		intoRecovery(manager);
		manager.advance(manager.getRunStatus()!.phaseSecondsLeft! / 2);
		const left = manager.getRunStatus()!.phaseSecondsLeft!;
		const saved = JSON.parse(JSON.stringify(manager.serialize()));
		expect(saved.deaths).toBe(1);

		const again = make();
		again.load(saved);
		expect(again.isRecovering()).toBe(true);
		expect(again.getDeaths()).toBe(1);
		expect(again.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(left, 9);
		expect(again.getRunStatus()!.defeated).toBe(true);
		const kills = manager.getRunStatus()!.kills;
		expect(again.getRunStatus()!.kills).toEqual(kills);
		again.advance(left + 0.01);
		expect(again.isRunning()).toBe(false);
		expect(again.getDeaths()).toBe(1);
		expect(paid.stops).toEqual(['death']);
	});

	it('a reload just before the fatal fight ends counts the defeat once, after it', () => {
		const { manager, make } = harness(uniform(5));
		manager.start(A1);
		for (let i = 0; i < 100_000 && manager.getRunStatus()!.phase !== 'recover'; i++) {
			if (manager.getRunStatus()!.phase === 'fight') {
				const saved = JSON.parse(JSON.stringify(manager.serialize()));
				const again = make();
				again.load(saved);
				// Same state either side of the save
				expect(again.getDeaths()).toBe(manager.getDeaths());
			}
			manager.advance(0.5);
		}
		expect(manager.getDeaths()).toBe(1);
	});

	it('refuses a new start during recovery, even straight from the manager', () => {
		const { manager } = harness(uniform(5));
		intoRecovery(manager);
		expect(manager.canStart(A1)).toBe(false);
		expect(manager.start(A1)).toBe(false);
		expect(manager.isRecovering()).toBe(true);
	});

	it('cannot be stopped during recovery: the player is already on the way home', () => {
		const { manager, paid } = harness(uniform(5));
		intoRecovery(manager);
		manager.stop();
		expect(manager.isRunning()).toBe(true);
		expect(manager.getRunStatus()!.returning).toBe(false);
		expect(manager.getRunStatus()!.defeated).toBe(true);
		expect(paid.stops).toEqual([]);
	});

	it('a voluntary stop mid-fight keeps the safe-return path: no defeat is counted', () => {
		const { manager, paid } = harness(uniform(5));
		manager.start(A1);
		for (let i = 0; i < 100_000 && manager.getRunStatus()!.phase !== 'fight'; i++) {
			manager.advance(0.25);
		}
		manager.stop();
		expect(manager.getRunStatus()!.returning).toBe(true);
		expect(manager.getRunStatus()!.defeated).toBe(false);
		manager.advance(1e6);
		expect(paid.stops).toEqual(['stopped']);
		expect(manager.getDeaths()).toBe(0);
	});

	it('reports recovering only for a lost run past its fights', () => {
		const { manager } = harness(uniform(5));
		manager.start(A1);
		expect(manager.isRecovering()).toBe(false);
		intoRecovery(manager);
		expect(manager.isRecovering()).toBe(true);
		manager.advance(1e6);
		expect(manager.isRecovering()).toBe(false);
	});
});

describe('the defeat-recovery scaler (0021 §6)', () => {
	it('each level removes decay of the extra time: R × (1 + extraShare × decay^n)', () => {
		const base = recoveryLength();
		const R = base / (1 + extraShare);
		for (const n of [1, 3, 5]) {
			const len = recoveryLength({ apUpgrades: { 'defeat-recovery': n } });
			expect(len).toBeCloseTo(R * (1 + extraShare * decay ** n), 9);
			expect(len).toBeGreaterThan(R);
		}
	});

	it('quick march never shortens it, and long haul does not apply', () => {
		const base = recoveryLength();
		const { manager } = harness(uniform(5), {
			apUpgrades: { 'quick-march': 10, 'long-haul': 10 }
		});
		intoRecovery(manager);
		const total = manager.getRunStatus()!.phaseSecondsTotal!;
		expect(total).toBeCloseTo(base, 9);
		const left = manager.getRunStatus()!.phaseSecondsLeft!;
		expect(manager.hurryPhase()).toBe(false);
		expect(manager.getRunStatus()!.phaseSecondsLeft).toBeCloseTo(left, 9);
	});

	it('light pack shortens R and so the recovery, as it does a normal return', () => {
		const base = recoveryLength();
		const packed = recoveryLength({ apUpgrades: { 'light-pack': 3 } });
		expect(packed / base).toBeCloseTo(config.cells['light-pack'].effect.phaseFactor! ** 3, 9);
	});

	it('a level bought mid-recovery shortens the rest at once, and a reload agrees', () => {
		const { manager, make } = harness(uniform(5), {
			ap: 1e6,
			learned: ['defeat-recovery']
		});
		intoRecovery(manager);
		const before = manager.getRunStatus()!.phaseSecondsTotal!;
		expect(manager.buyApUpgrade('defeat-recovery')).toBe(true);
		const after = manager.getRunStatus()!.phaseSecondsTotal!;
		const R = before / (1 + extraShare * 1);
		expect(after).toBeCloseTo(R * (1 + extraShare * decay), 9);
		const again = make();
		again.load(JSON.parse(JSON.stringify(manager.serialize())));
		expect(again.getRunStatus()!.phaseSecondsTotal).toBeCloseTo(after, 9);
	});

	it('words its next effect from data', async () => {
		const { scalerNextEffect } = await import('#lib/utils/ap-display.ts');
		expect(scalerNextEffect('defeat-recovery', 0)).toContain('extra recovery time');
	});
});

describe('Game: recovering holds the slot', () => {
	afterEach(() => vi.useRealTimers());

	function ready(): Game {
		const game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(5) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(1);
		return game;
	}

	function tickUntil(game: Game, until: () => boolean): void {
		game.updateIdleActions();
		for (let i = 0; i < 10_000 && !until(); i++) {
			vi.advanceTimersByTime(1000);
			game.updateIdleActions();
		}
	}

	it('shows recovering, blocks Library studying and restarts, then releases without a retry', () => {
		vi.useFakeTimers();
		const game = ready();
		grantAutoRetry(game);
		expect(game.startAdventure(A1)).toBe(true);
		tickUntil(game, () => game.adventure.getRunStatus()?.defeated === true);
		expect(game.runningActionSummary()!.detail).toBe('recovering');
		expect(game.isAdventuring()).toBe(true);
		expect(game.startIdleAction('studying', 'study-research')).toBe(false);
		expect(game.startAdventure(A1)).toBe(false);
		expect(game.adventureStop).toBeNull();

		tickUntil(game, () => !game.adventure.isRunning());
		expect(game.adventureStop).toBe('death');
		expect(game.adventure.isRunning()).toBe(false);
		expect(game.adventure.getDeaths()).toBe(1);
		expect(game.runningActionSummary()).toBeNull();
	});
});
