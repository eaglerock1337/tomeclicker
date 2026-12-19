import { describe, it, expect } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	PAST_RUNS_KEPT,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// The run's potential AP, an area's AP estimate and the past-runs list (0006 §18)
const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function make(stats: PhysicalStats, repeat = false) {
	const stops: AdventureStopReason[] = [];
	const manager = new AdventureManager(world, adventure, {
		getStats: () => stats,
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: (reason) => stops.push(reason),
		shouldRepeat: () => repeat,
		rng: createSeededRng(7)
	});
	return { manager, stops };
}

function playUntil(manager: AdventureManager, until: () => boolean): void {
	for (let i = 0; i < 100_000 && manager.isRunning() && !until(); i++) manager.advance(0.25);
}

describe('run AP so far', () => {
	it('starts at 0, grows with kills, and is not paid until a won run ends', () => {
		const { manager } = make(uniform(40));
		manager.start(A1);
		expect(manager.getRunStatus()!.potentialAp).toBe(0);
		playUntil(manager, () => manager.getRunStatus()!.fightsBeaten >= 2);
		const status = manager.getRunStatus()!;
		const sum = status.kills.reduce((n, k) => n + k.ap, 0) * manager.getApMultiplier();
		expect(status.potentialAp).toBeGreaterThan(0);
		expect(status.potentialAp).toBeCloseTo(sum, 9);
		expect(manager.getAp()).toBe(0);
	});
});

describe('expected AP for a full run', () => {
	it('is positive for every area, grows through the zone, and is 0 for an unknown key', () => {
		const { manager } = make(uniform(5));
		const areas = manager.getAreas().filter((a) => a.zoneId === 'zone-1');
		const values = areas.map((a) => manager.getExpectedRunAp(a.key));
		for (const v of values) expect(v).toBeGreaterThan(0);
		expect(values[values.length - 1]).toBeGreaterThan(values[0]);
		expect(manager.getExpectedRunAp('zone-9/area-1')).toBe(0);
	});

	it('is close to what a won run pays, on average', () => {
		let paid = 0;
		let runs = 0;
		for (let i = 0; i < 40; i++) {
			const { manager } = make(uniform(60));
			const before = manager.getAp();
			manager.start(A1);
			playUntil(manager, () => false);
			if (manager.getCompletions(A1) === 1) {
				paid += manager.getAp() - before;
				runs++;
			}
		}
		const { manager } = make(uniform(60));
		expect(runs).toBeGreaterThan(0);
		// Same seed every time, so one lineup: only the order of magnitude is asserted
		expect(paid / runs).toBeGreaterThan(manager.getExpectedRunAp(A1) * 0.25);
		expect(paid / runs).toBeLessThan(manager.getExpectedRunAp(A1) * 4);
	});
});

describe('past runs', () => {
	it('records a win, newest first, capped, and forgets on a reload', () => {
		const { manager } = make(uniform(60));
		expect(manager.getPastRuns()).toEqual([]);
		for (let i = 0; i < PAST_RUNS_KEPT + 2; i++) {
			manager.start(A1);
			playUntil(manager, () => false);
		}
		const past = manager.getPastRuns();
		expect(manager.getSessionTotals().won).toBe(PAST_RUNS_KEPT + 2);
		expect(manager.getSessionTotals().kills).toBeGreaterThan(0);
		expect(past).toHaveLength(PAST_RUNS_KEPT);
		expect(past[0]).toMatchObject({ areaKey: A1, result: 'won' });
		const { manager: fresh } = make(uniform(60));
		fresh.load(manager.serialize());
		expect(fresh.getPastRuns()).toEqual([]);
		expect(fresh.getSessionTotals()).toEqual({ won: 0, died: 0, stopped: 0, kills: 0 });
	});

	it('records a death and a stop', () => {
		const weak = make(uniform(1));
		weak.manager.start(A1);
		playUntil(weak.manager, () => false);
		expect(weak.manager.getSessionTotals().died).toBe(1);
		expect(weak.manager.getPastRuns()[0].result).toBe('died');

		const { manager } = make(uniform(40));
		manager.start(A1);
		playUntil(manager, () => manager.getRunStatus()!.phase === 'fight');
		manager.stop();
		playUntil(manager, () => false);
		expect(manager.getSessionTotals().stopped).toBe(1);
		expect(manager.getPastRuns()[0].result).toBe('stopped');
	});
});

describe('AP earned, for the journey and session logs (0021 §2)', () => {
	it('records what a won run paid, bonus included, and 0 for a defeat and a stop', () => {
		const { manager } = make(uniform(60));
		manager.start(A1);
		playUntil(manager, () => false);
		const won = manager.getPastRuns()[0];
		expect(won.result).toBe('won');
		expect(won.ap).toBeGreaterThan(0);
		// What the run paid is what the pool gained, multiplier included
		expect(won.ap).toBeCloseTo(manager.getAp(), 9);

		const weak = make(uniform(1));
		weak.manager.start(A1);
		playUntil(weak.manager, () => false);
		expect(weak.manager.getPastRuns()[0]).toMatchObject({ result: 'died', ap: 0 });

		const stopper = make(uniform(40));
		stopper.manager.start(A1);
		playUntil(stopper.manager, () => stopper.manager.getRunStatus()!.phase === 'fight');
		stopper.manager.stop();
		playUntil(stopper.manager, () => false);
		expect(stopper.manager.getPastRuns()[0]).toMatchObject({ result: 'stopped', ap: 0 });
		expect(stopper.manager.getSessionAp()).toBe(0);
	});

	it('adds up gross AP and is not lowered by a purchase', () => {
		const { manager } = make(uniform(60));
		manager.start(A1);
		playUntil(manager, () => false);
		const gross = manager.getSessionAp();
		expect(gross).toBeGreaterThan(0);
		expect(gross).toBeCloseTo(manager.getAp(), 9);
		const spent = manager.getApUpgradeCost('light-pack')!;
		manager.load({ ...manager.serialize(), ap: spent + 5 });
		const before = manager.getAp();
		expect(manager.buyApUpgrade('light-pack')).toBe(true);
		expect(manager.getAp()).toBeLessThan(before);
		expect(manager.getSessionAp()).toBe(gross);
	});

	it('starts at 0 on a reload and never reaches the save', () => {
		const { manager } = make(uniform(60));
		manager.start(A1);
		playUntil(manager, () => false);
		const saved = manager.serialize();
		expect(JSON.stringify(saved)).not.toContain('sessionAp');
		// Nothing new under any name: the saved keys are the save shape's keys
		expect(Object.keys(saved).sort()).toEqual(Object.keys(emptyAdventureState()).sort());
		const { manager: fresh } = make(uniform(60));
		fresh.load(saved);
		expect(fresh.getSessionAp()).toBe(0);
		expect(fresh.getPastRuns()).toEqual([]);
	});
});
