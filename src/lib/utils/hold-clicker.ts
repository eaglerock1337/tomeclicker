import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';

/** idle: nothing held. charging: held, waiting for the first auto-click. active: auto-clicking. */
export type HoldState = 'idle' | 'charging' | 'active';

export interface HoldClickerOptions {
	onClick: () => void;
	onStateChange?: (state: HoldState) => void;
	/** A function is read on each press, so steady hand's AP bonus applies without a rebuild (0018) */
	intervalMs?: number | (() => number);
}

/**
 * Press-and-hold auto-click, kept framework-free so it can be tested with
 * fake timers. The view wires pointer/keyboard/visibility events to it.
 */
export function createHoldClicker({
	onClick,
	onStateChange,
	intervalMs = HOLD_CLICK_INTERVAL_MS
}: HoldClickerOptions) {
	let timer: ReturnType<typeof setInterval> | null = null;
	let state: HoldState = 'idle';
	// True once a hold auto-clicked; makes the trailing native click a no-op.
	let autoFired = false;

	function setState(next: HoldState) {
		if (state === next) return;
		state = next;
		onStateChange?.(next);
	}

	function start() {
		// Key repeat and multi-touch must not stack intervals.
		if (timer !== null) return;
		autoFired = false;
		setState('charging');
		timer = setInterval(
			() => {
				autoFired = true;
				setState('active');
				onClick();
			},
			typeof intervalMs === 'function' ? intervalMs() : intervalMs
		);
	}

	function stop() {
		if (timer !== null) {
			clearInterval(timer);
			timer = null;
		}
		setState('idle');
	}

	/** Handler for the native click event. A plain tap clicks once; a hold's trailing click is swallowed. */
	function click() {
		if (autoFired) {
			autoFired = false;
			return;
		}
		onClick();
	}

	const isHoldKey = (e: { key: string }) => e.key === ' ' || e.key === 'Enter';

	function keyDown(e: { key: string; repeat?: boolean; preventDefault: () => void }) {
		if (!isHoldKey(e)) return;
		// Suppress the browser's synthesized click; we handle taps on keyup.
		e.preventDefault();
		if (e.repeat) return;
		start();
	}

	function keyUp(e: { key: string; preventDefault: () => void }) {
		if (!isHoldKey(e)) return;
		e.preventDefault();
		if (timer === null) return;
		const held = autoFired;
		stop();
		if (!held) onClick();
		autoFired = false;
	}

	return {
		start,
		stop,
		click,
		keyDown,
		keyUp,
		get state() {
			return state;
		}
	};
}

export type HoldClicker = ReturnType<typeof createHoldClicker>;
