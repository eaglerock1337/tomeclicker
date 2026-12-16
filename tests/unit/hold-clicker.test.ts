import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import { createHoldClicker } from '#lib/utils/hold-clicker.ts';

const key = (k: string, repeat = false) => ({ key: k, repeat, preventDefault: vi.fn() });

describe('hold clicker', () => {
	let clicks: number;
	let hold: ReturnType<typeof createHoldClicker>;

	beforeEach(() => {
		vi.useFakeTimers();
		clicks = 0;
		hold = createHoldClicker({ onClick: () => clicks++ });
	});
	afterEach(() => vi.useRealTimers());

	it('clicks once per interval while held', () => {
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 5);
		expect(clicks).toBe(5);
		expect(hold.state).toBe('active');
	});

	it('is charging before the first auto-click', () => {
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS - 1);
		expect(hold.state).toBe('charging');
		expect(clicks).toBe(0);
	});

	it('stop (release, cancel, leave, hidden) ends the hold', () => {
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 2);
		hold.stop();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 10);
		expect(clicks).toBe(2);
		expect(hold.state).toBe('idle');
	});

	it('a tap gives exactly one click', () => {
		hold.start();
		vi.advanceTimersByTime(50);
		hold.stop();
		hold.click();
		expect(clicks).toBe(1);
	});

	it('a hold does not add a trailing click, and the next tap still works', () => {
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 3);
		hold.stop();
		hold.click();
		expect(clicks).toBe(3);
		hold.start();
		hold.stop();
		hold.click();
		expect(clicks).toBe(4);
	});

	it('a swallowed-click flag from a hold with no trailing click does not eat the next tap', () => {
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS);
		hold.stop(); // released off-button: no click event
		hold.start();
		hold.stop();
		hold.click();
		expect(clicks).toBe(2);
	});

	it('repeated start calls do not stack intervals', () => {
		hold.start();
		hold.start();
		hold.start();
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 2);
		expect(clicks).toBe(2);
	});

	it('key repeat does not stack; keyup stops', () => {
		hold.keyDown(key(' '));
		for (let i = 0; i < 5; i++) hold.keyDown(key(' ', true));
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 3);
		expect(clicks).toBe(3);
		hold.keyUp(key(' '));
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 5);
		expect(clicks).toBe(3);
	});

	it('a key tap clicks once and prevents the native click', () => {
		const down = key('Enter');
		const up = key('Enter');
		hold.keyDown(down);
		hold.keyUp(up);
		expect(clicks).toBe(1);
		expect(down.preventDefault).toHaveBeenCalled();
		expect(up.preventDefault).toHaveBeenCalled();
	});

	it('ignores other keys', () => {
		const k = key('a');
		hold.keyDown(k);
		vi.advanceTimersByTime(HOLD_CLICK_INTERVAL_MS * 3);
		expect(clicks).toBe(0);
		expect(k.preventDefault).not.toHaveBeenCalled();
	});
});

describe('hold clicker interval from a function', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('reads the interval at each press, so a faster steady hand applies', () => {
		let interval = 200;
		let clicks = 0;
		const hold = createHoldClicker({ onClick: () => clicks++, intervalMs: () => interval });
		hold.start();
		vi.advanceTimersByTime(1000);
		hold.stop();
		expect(clicks).toBe(5);
		interval = 100;
		hold.start();
		vi.advanceTimersByTime(1000);
		hold.stop();
		expect(clicks).toBe(15);
	});
});
