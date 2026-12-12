import { describe, it, expect } from 'vitest';
import {
	createHoldTipState,
	holdTipStep,
	type HoldTipEvent,
	type HoldTipState
} from '#lib/hints/hold-tip.ts';
import { DEFAULT_HINTS, type HintsState } from '#lib/config.ts';
import {
	HOLD_LEARNED_MIN_MS,
	HOLD_TIP_IGNORE_MS,
	HOLD_TIP_RATE_DURATION_MS,
	HOLD_TIP_TAP_THRESHOLD
} from '#lib/constants/game.ts';

/** Small driver that threads state and hints through events. */
class Harness {
	hints: HintsState;
	state: HoldTipState;
	visible = false;
	studying = false;
	constructor(hints: HintsState = { ...DEFAULT_HINTS }) {
		this.hints = hints;
		this.state = createHoldTipState(hints);
	}
	send(event: HoldTipEvent) {
		const r = holdTipStep(this.state, this.hints, event, { studyingUnlocked: this.studying });
		this.state = r.state;
		this.hints = r.hints;
		this.visible = r.visible;
		return r;
	}
	/** n slow taps (1 s apart) starting at t */
	slowTaps(n: number, start = 0, gap = 1000) {
		let t = start;
		for (let i = 0; i < n; i++) {
			this.send({ type: 'tap', at: t });
			t += gap;
		}
		return t;
	}
}

describe('hold tip', () => {
	describe('triggers', () => {
		it('is hidden before the tap threshold', () => {
			const h = new Harness();
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD - 1);
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(0);
		});

		it('appears on the 25th tap and counts one show', () => {
			const h = new Harness();
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			expect(h.visible).toBe(true);
			expect(h.hints.holdTipShows).toBe(1);
		});

		it('reports hintsChanged only when the tip is shown', () => {
			const h = new Harness();
			const results = [];
			for (let i = 0; i < HOLD_TIP_TAP_THRESHOLD; i++) {
				results.push(h.send({ type: 'tap', at: i * 1000 }));
			}
			expect(results.slice(0, -1).every((r) => !r.hintsChanged)).toBe(true);
			expect(results.at(-1)!.hintsChanged).toBe(true);
		});

		it('appears after 10 s of tapping faster than 2 taps/s, before 25 taps', () => {
			const h = new Harness();
			// one tap every 450 ms (~2.2/s) for 10 s = ~23 taps
			let t = 0;
			let taps = 0;
			while (!h.visible && t <= HOLD_TIP_RATE_DURATION_MS + 1000) {
				h.send({ type: 'tap', at: t });
				taps++;
				t += 450;
			}
			expect(h.visible).toBe(true);
			expect(taps).toBeLessThan(HOLD_TIP_TAP_THRESHOLD);
			expect(t - 450).toBeGreaterThanOrEqual(HOLD_TIP_RATE_DURATION_MS);
		});

		it('does not count tapping at exactly 2 taps/s as fast', () => {
			const h = new Harness();
			for (let i = 0; i < 24; i++) h.send({ type: 'tap', at: i * 500 }); // 11.5 s, 24 taps
			expect(h.visible).toBe(false);
		});

		it('a pause resets the fast run', () => {
			const h = new Harness();
			for (let i = 0; i < 15; i++) h.send({ type: 'tap', at: i * 400 }); // 5.6 s fast
			for (let i = 0; i < 6; i++) h.send({ type: 'tap', at: 10000 + i * 400 }); // new run, 2 s
			expect(h.visible).toBe(false);
		});

		it('never triggers without taps (tick and level-up alone)', () => {
			const h = new Harness();
			h.send({ type: 'tick', at: 100000 });
			h.send({ type: 'levelUp', at: 100001 });
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(0);
		});
	});

	describe('retiring', () => {
		it('a hold of 1 s or more retires the tip for good', () => {
			const h = new Harness();
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			const r = h.send({ type: 'hold', at: 40000, durationMs: HOLD_LEARNED_MIN_MS });
			expect(r.visible).toBe(false);
			expect(r.hints.holdLearned).toBe(true);
			expect(r.hintsChanged).toBe(true);
			// level-up and more taps never bring it back
			h.send({ type: 'levelUp', at: 50000 });
			h.slowTaps(100, 60000);
			expect(h.visible).toBe(false);
		});

		it('a short hold does not retire or hide the tip', () => {
			const h = new Harness();
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			const r = h.send({ type: 'hold', at: 30000, durationMs: HOLD_LEARNED_MIN_MS - 1 });
			expect(r.visible).toBe(true);
			expect(r.hints.holdLearned).toBe(false);
			expect(r.hintsChanged).toBe(false);
		});

		it('a long hold before the tip ever shows prevents it from showing', () => {
			const h = new Harness();
			h.send({ type: 'hold', at: 0, durationMs: 2000 });
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD * 2, 1000);
			expect(h.visible).toBe(false);
			expect(h.hints).toEqual({ holdTipShows: 0, holdLearned: true });
		});
	});

	describe('ignored, then once more after a level-up', () => {
		it('is hidden after being visible for the ignore window', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			const shownAt = end - 1000;
			h.send({ type: 'tick', at: shownAt + HOLD_TIP_IGNORE_MS - 1 });
			expect(h.visible).toBe(true);
			h.send({ type: 'tick', at: shownAt + HOLD_TIP_IGNORE_MS });
			expect(h.visible).toBe(false);
		});

		it('stays hidden while tapping continues after being ignored', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			h.send({ type: 'tick', at: end + HOLD_TIP_IGNORE_MS });
			h.slowTaps(200, end + HOLD_TIP_IGNORE_MS + 1000);
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(1);
		});

		it('shows once more at the next level-up, then never again', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			h.send({ type: 'tick', at: end + HOLD_TIP_IGNORE_MS });
			const r = h.send({ type: 'levelUp', at: end + HOLD_TIP_IGNORE_MS + 5000 });
			expect(r.visible).toBe(true);
			expect(r.hints.holdTipShows).toBe(2);

			// ignored again
			const t = end + HOLD_TIP_IGNORE_MS + 5000;
			h.send({ type: 'tick', at: t + HOLD_TIP_IGNORE_MS });
			expect(h.visible).toBe(false);

			// further level-ups and taps do nothing; shows is capped at 2
			h.send({ type: 'levelUp', at: t + HOLD_TIP_IGNORE_MS + 1000 });
			h.slowTaps(100, t + HOLD_TIP_IGNORE_MS + 2000);
			h.send({ type: 'levelUp', at: t + 10_000_000 });
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(2);
		});

		it('a level-up while the tip is visible does not consume the second show', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			h.send({ type: 'levelUp', at: end + 1000 });
			expect(h.visible).toBe(true);
			expect(h.hints.holdTipShows).toBe(1);
		});

		it('a hold during the second showing retires it', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			h.send({ type: 'tick', at: end + HOLD_TIP_IGNORE_MS });
			h.send({ type: 'levelUp', at: end + HOLD_TIP_IGNORE_MS + 1 });
			h.send({ type: 'hold', at: end + HOLD_TIP_IGNORE_MS + 2, durationMs: 1500 });
			expect(h.visible).toBe(false);
			expect(h.hints.holdLearned).toBe(true);
		});
	});

	describe('Studying unlocked', () => {
		it('never shows once Studying is unlocked', () => {
			const h = new Harness();
			h.studying = true;
			h.slowTaps(HOLD_TIP_TAP_THRESHOLD * 2);
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(0);
		});

		it('hides a visible tip when Studying unlocks', () => {
			const h = new Harness();
			const end = h.slowTaps(HOLD_TIP_TAP_THRESHOLD);
			expect(h.visible).toBe(true);
			h.studying = true;
			h.send({ type: 'tick', at: end });
			expect(h.visible).toBe(false);
		});

		it('does not show on a level-up while waiting for the second show', () => {
			const h = new Harness({ holdTipShows: 1, holdLearned: false });
			h.studying = true;
			h.send({ type: 'levelUp', at: 0 });
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(1);
		});
	});

	describe('resuming from persisted hints', () => {
		it('holdLearned: never shows', () => {
			const h = new Harness({ holdTipShows: 0, holdLearned: true });
			h.slowTaps(100);
			h.send({ type: 'levelUp', at: 999999 });
			expect(h.visible).toBe(false);
		});

		it('holdTipShows 2: never shows', () => {
			const h = new Harness({ holdTipShows: 2, holdLearned: false });
			h.slowTaps(100);
			h.send({ type: 'levelUp', at: 999999 });
			expect(h.visible).toBe(false);
			expect(h.hints.holdTipShows).toBe(2);
		});

		it('holdTipShows 1: taps alone do not re-show, the next level-up does', () => {
			const h = new Harness({ holdTipShows: 1, holdLearned: false });
			h.slowTaps(100);
			expect(h.visible).toBe(false);
			h.send({ type: 'levelUp', at: 200000 });
			expect(h.visible).toBe(true);
			expect(h.hints.holdTipShows).toBe(2);
		});
	});

	it('does not mutate the hints it was given', () => {
		const hints = { ...DEFAULT_HINTS };
		const state = createHoldTipState(hints);
		let s = state;
		let hh = hints;
		for (let i = 0; i < HOLD_TIP_TAP_THRESHOLD; i++) {
			const r = holdTipStep(s, hh, { type: 'tap', at: i * 1000 }, { studyingUnlocked: false });
			s = r.state;
			hh = r.hints;
		}
		expect(hints).toEqual(DEFAULT_HINTS);
		expect(hh.holdTipShows).toBe(1);
	});
});
