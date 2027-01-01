import { describe, it, expect } from 'vitest';
import { Game } from '#lib/game.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import {
	ACT_1,
	PERSONAS,
	formatTable,
	getPhase,
	personasForPhase,
	runPersona,
	runPhase
} from '#lib/sim/index.ts';
import { getMilestone, registerMilestone } from '#lib/sim/milestones.ts';
import { HOLD_CLICKS_PER_SEC } from '#lib/sim/personas.ts';
import { estimateIncome, remainingStatSeconds } from '#lib/sim/policies/greedy.ts';

const holder = PERSONAS.find((p) => p.id === 'holder')!;

describe('balance sim smoke (design 0014)', () => {
	// Short horizon: the Holder to L2 takes ~1 game minute and runs in milliseconds
	const toL2 = { until: (g: Game) => g.level >= 2, maxSeconds: 600 };

	it('reaches L2 and is deterministic: same seed, identical result', () => {
		const a = runPersona(holder, ACT_1, toL2);
		const b = runPersona(holder, ACT_1, toL2);
		expect(a.endReason).toBe('done');
		expect(a.milestones['level:2'].seconds).toBeGreaterThan(0);
		expect(a).toEqual(b);
	});

	// Long enough to exercise the purchase loop, idle actions and crit rolls
	it('is deterministic through the purchase loop (fast clicker to L3)', () => {
		const fast = PERSONAS.find((p) => p.id === 'fast-clicker')!;
		const toL3 = { until: (g: Game) => g.level >= 3, maxSeconds: 1800 };
		const a = runPersona(fast, ACT_1, toL3);
		const b = runPersona(fast, ACT_1, toL3);
		expect(a.endReason).toBe('done');
		expect(a.milestones['level:3'].seconds).toBeGreaterThan(a.milestones['level:2'].seconds!);
		expect(a.milestones['upgrade:discipline'].seconds).not.toBeNull();
		expect(a).toEqual(b);
	});

	// Design 0015 decision 6: how much of the time the upgrade cue is lit
	// It plays all of act I, which a busy CI runner can take over 5 s for
	describe('upgrade availability', { timeout: 30_000 }, () => {
		it('covers the run up to adventure, as a fraction of that window', () => {
			const r = runPersona(holder, ACT_1);
			const a = r.upgradeAvailable;
			expect(a.upTo).toBe('adventure');
			expect(a.windowSeconds).toBe(r.milestones['adventure:unlocked'].seconds);
			expect(a.seconds).toBeGreaterThan(0);
			expect(a.seconds).toBeLessThanOrEqual(a.windowSeconds);
			expect(a.fraction).toBeCloseTo(a.seconds / a.windowSeconds, 12);
		});

		it('covers the whole run when adventure is not reached', () => {
			const r = runPersona(holder, ACT_1, toL2);
			expect(r.upgradeAvailable.upTo).toBe('end');
			expect(r.upgradeAvailable.windowSeconds).toBe(r.endSeconds);
		});

		it('is 0 before anything is affordable, and for an empty window', () => {
			const r = runPersona(holder, ACT_1, { maxSeconds: 2 });
			expect(r.upgradeAvailable).toEqual({
				fraction: 0,
				seconds: 0,
				windowSeconds: 2,
				upTo: 'end'
			});
			expect(runPersona(holder, ACT_1, { maxSeconds: 0 }).upgradeAvailable.fraction).toBe(0);
		});

		it('is higher for a check-in persona, who cannot act while away', () => {
			const watching = PERSONAS.find((p) => p.id === 'casual-watching')!;
			const checkins = PERSONAS.find((p) => p.id === 'casual-checkins-10m')!;
			const opts = { maxSeconds: 1800 };
			expect(runPersona(checkins, ACT_1, opts).upgradeAvailable.fraction).toBeGreaterThan(
				runPersona(watching, ACT_1, opts).upgradeAvailable.fraction
			);
		});

		it('is in the JSON report and the table', () => {
			const report = runPhase('act-1', { maxSeconds: 300 });
			for (const r of report.results) {
				expect(r.upgradeAvailable.fraction).toBeGreaterThanOrEqual(0);
				expect(r.upgradeAvailable.fraction).toBeLessThanOrEqual(1);
			}
			expect(formatTable(report)).toContain('Upg ready');
			expect(JSON.parse(JSON.stringify(report))).toEqual(report);
		});
	});

	it('restores real timers after a run', () => {
		const before = Date.now();
		runPersona(holder, ACT_1, { maxSeconds: 3 });
		expect(Math.abs(Date.now() - before)).toBeLessThan(60_000);
	});

	it('reports a time-limit end, counting dead air up to the limit', () => {
		const r = runPersona(holder, ACT_1, { maxSeconds: 2 });
		expect(r.endReason).toBe('time-limit');
		expect(r.endSeconds).toBe(2);
		expect(r.milestones['level:2'].seconds).toBeNull();
		expect(r.deadAir).toEqual({ seconds: 2, from: 'start', to: 'time-limit' });
	});

	it('runs every persona for a short horizon and formats the table', () => {
		const report = runPhase('act-1', { maxSeconds: 300 });
		expect(report.results.map((r) => r.personaId)).toEqual(PERSONAS.map((p) => p.id));
		const table = formatTable(report);
		for (const p of PERSONAS) expect(table).toContain(p.name);
		expect(table).toContain('TIME LIMIT');
		expect(JSON.parse(JSON.stringify(report))).toEqual(report);
	});
});

describe('sim definitions', () => {
	it('has the six personas of the 0014 table, each with its own seed', () => {
		expect(PERSONAS).toHaveLength(6);
		expect(new Set(PERSONAS.map((p) => p.seed)).size).toBe(6);
		expect(personasForPhase('act-1')).toHaveLength(6);
		expect(personasForPhase('nope')).toHaveLength(0);
	});

	it("reads the Holder's rate from the hold-clicker config", () => {
		expect(HOLD_CLICKS_PER_SEC).toBe(1000 / HOLD_CLICK_INTERVAL_MS);
		expect(holder.input.clicksPerSec(0, new Game())).toBe(HOLD_CLICKS_PER_SEC);
		expect(holder.input.mode).toBe('hold');
	});

	it('check-in personas are present at the opening and then only at check-ins', () => {
		const idle = PERSONAS.find((p) => p.id === 'idle-checkins-30m')!;
		const game = new Game();
		expect(idle.input.isPresent(500, game)).toBe(true); // level 1 opening
		game.level = 2;
		expect(idle.input.isPresent(500, game)).toBe(false);
		expect(idle.input.isPresent(1800, game)).toBe(true);
		expect(idle.input.presenceFraction(game)).toBeLessThan(0.01);
	});

	it('registers milestones once and rejects unknown ids', () => {
		expect(getMilestone('level:3').kind).toBe('pacing');
		expect(() => getMilestone('nope')).toThrow(/Unknown milestone/);
		expect(() => registerMilestone(getMilestone('level:3'))).toThrow(/already registered/);
		expect(() => getPhase('nope')).toThrow(/Unknown phase/);
	});

	it('milestones read real game state', () => {
		const game = new Game();
		expect(getMilestone('level:2').check(game)).toBe(false);
		game.level = 2;
		expect(getMilestone('level:2').check(game)).toBe(true);
		expect(getMilestone('upgrade:breakthrough').check(game)).toBe(false);
		game.upgrades['breakthrough'].currentLevel = 1;
		expect(getMilestone('upgrade:breakthrough').check(game)).toBe(true);
	});
});

describe('greedy policy estimates', () => {
	it('income grows with clicks and with Click Power', () => {
		const game = new Game();
		const none = estimateIncome(game, 0);
		const clicking = estimateIncome(game, 5);
		expect(clicking).toBeGreaterThan(none);
		game.upgrades['click-power'].currentLevel = 5;
		game.recalculateClickMultiplier();
		expect(estimateIncome(game, 5)).toBeGreaterThan(clicking);
	});

	it('counts Research once it opens, and Settled Mind for a non-clicker', () => {
		const game = new Game();
		game.level = 3;
		game.recalculateClickMultiplier();
		const before = estimateIncome(game, 0);
		expect(before).toBeGreaterThan(0);
		game.upgrades['settled-mind'].currentLevel = 1;
		expect(estimateIncome(game, 0)).toBeGreaterThan(before);
	});

	it('reports stat training left until adventure, and none once unlocked', () => {
		const game = new Game();
		const left = remainingStatSeconds(game);
		expect(left).toBeGreaterThan(0);
		game.upgrades['studying-speed'].currentLevel = 10;
		expect(remainingStatSeconds(game)).toBeLessThan(left);
		game.adventureModeUnlocked = true;
		expect(remainingStatSeconds(game)).toBe(0);
	});
});
