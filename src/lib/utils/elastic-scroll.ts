/**
 * Horizontal scroller with iOS-style physics: drag, momentum, and a rubber band past
 * either end that stretches up to about a third of the width and springs back.
 *
 * Native overflow scrolling can't do this: iOS fixes the bounce distance, and
 * desktop browsers have no bounce at all. So the container hides its overflow and
 * the action moves an inner track with a transform.
 */

/** UIScrollView's rubber-band constant. */
export const RUBBER_BAND_COEFFICIENT = 0.55;
/** UIScrollView "normal" deceleration rate, per millisecond. */
export const DECELERATION_RATE = 0.998;
/** Spring stiffness for bounce-back (rad/ms). About 0.4 s to settle visually. */
export const SPRING_OMEGA = 0.016;
/** A touch has to move this far before it's a drag rather than a tap. */
export const DRAG_THRESHOLD_PX = 8;

/**
 * Apple's rubber-band curve: distance shown for `overscroll` pixels dragged past an
 * end, in a viewport `dimension` wide. Dragging one full width shows ~35% of it, and
 * it never reaches the full width however far you pull.
 */
export function rubberBand(overscroll: number, dimension: number): number {
	if (dimension <= 0) return 0;
	const sign = Math.sign(overscroll);
	const x = Math.abs(overscroll);
	return sign * (1 - 1 / ((x * RUBBER_BAND_COEFFICIENT) / dimension + 1)) * dimension;
}

/** Inverse of rubberBand: how far the finger travelled to show `shown` pixels. */
export function inverseRubberBand(shown: number, dimension: number): number {
	if (dimension <= 0) return 0;
	const sign = Math.sign(shown);
	// Clamp just short of the asymptote so a full-width value can't divide by zero
	const y = Math.min(Math.abs(shown), dimension * 0.999);
	return (sign * (dimension / RUBBER_BAND_COEFFICIENT) * y) / (dimension - y);
}

/** Inverse of elasticPosition: the raw finger position behind a displayed one. */
export function rawPosition(shown: number, max: number, dimension: number): number {
	if (shown < 0) return inverseRubberBand(shown, dimension);
	if (shown > max) return max + inverseRubberBand(shown - max, dimension);
	return shown;
}

/** Position with the rubber band applied outside [0, max]. */
export function elasticPosition(raw: number, max: number, dimension: number): number {
	if (raw < 0) return rubberBand(raw, dimension);
	if (raw > max) return max + rubberBand(raw - max, dimension);
	return raw;
}

/**
 * Critically damped spring towards 0: offset and velocity after `dt` ms, starting
 * from `x0` with velocity `v0` (px/ms). It never oscillates, so the content settles
 * at the edge without wobbling past it.
 */
export function springStep(x0: number, v0: number, dt: number, omega = SPRING_OMEGA) {
	const decay = Math.exp(-omega * dt);
	const b = v0 + omega * x0;
	return {
		x: (x0 + b * dt) * decay,
		v: (b - omega * (x0 + b * dt)) * decay
	};
}

/** Momentum velocity after `dt` ms of deceleration. */
export function decelerate(v: number, dt: number, rate = DECELERATION_RATE): number {
	return v * Math.pow(rate, dt);
}

interface Sample {
	t: number;
	x: number;
}

/** Release velocity (px/ms) from the last ~100 ms of pointer samples. */
export function releaseVelocity(samples: Sample[], now: number): number {
	const recent = samples.filter((s) => now - s.t <= 100);
	if (recent.length < 2) return 0;
	const first = recent[0];
	const last = recent[recent.length - 1];
	const dt = last.t - first.t;
	return dt > 0 ? (last.x - first.x) / dt : 0;
}

export interface ElasticScrollOptions {
	/** Called whenever the edge state changes, to drive edge fades. */
	onEdges?: (moreLeft: boolean, moreRight: boolean) => void;
}

export interface ElasticScrollApi {
	/** Animate so `element` (a child of the track) is in view, `pad` px clear of the edges (past the 2rem fade). */
	reveal(element: HTMLElement, pad?: number): void;
	/** Re-measure after the content changed size. */
	refresh(): void;
	destroy(): void;
}

/**
 * Attach to a container whose first element child is the track. The container
 * should have `overflow: hidden` and `touch-action: pan-y`, so the browser leaves
 * horizontal gestures to this code.
 */
export function createElasticScroll(
	container: HTMLElement,
	options: ElasticScrollOptions = {}
): ElasticScrollApi {
	const track = container.firstElementChild as HTMLElement;
	let pos = 0; // logical scroll offset; outside [0, max] while overscrolled
	let max = 0;
	let width = 0;
	let frame = 0;
	let lastEdges = '';

	// Drag state
	let pointerId: number | null = null;
	let startX = 0;
	let startPos = 0;
	let dragging = false;
	let suppressClick = false;
	let samples: Sample[] = [];

	let clickTimer: ReturnType<typeof setTimeout> | undefined;

	// Read each time: the setting can change while the page is open
	const reducedMotion = () =>
		typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	function render() {
		track.style.transform = `translate3d(${-pos}px, 0, 0)`;
		const edges = `${pos > 1}|${pos < max - 1}`;
		if (edges !== lastEdges) {
			lastEdges = edges;
			options.onEdges?.(pos > 1, pos < max - 1);
		}
	}

	function measure() {
		width = container.clientWidth;
		max = Math.max(0, track.scrollWidth - width);
	}

	function stop() {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
	}

	function animating() {
		return frame !== 0;
	}

	/** Momentum, then a spring once it runs past an end (or straight away if already past). */
	function fling(velocity: number) {
		stop();
		if (reducedMotion()) {
			// No glide or bounce: settle where the finger left it, inside the range
			pos = Math.min(max, Math.max(0, pos));
			render();
			return;
		}
		let v = velocity;
		let last = performance.now();
		const tick = (now: number) => {
			// rAF's timestamp can precede `last` (it's the frame start); a backgrounded tab shouldn't teleport
			const dt = Math.max(0, Math.min(now - last, 32));
			last = now;
			const bound = pos < 0 ? 0 : pos > max ? max : null;
			if (bound !== null) {
				const s = springStep(pos - bound, v, dt);
				pos = bound + s.x;
				v = s.v;
				if (Math.abs(pos - bound) < 0.5 && Math.abs(v) < 0.02) {
					pos = bound;
					render();
					frame = 0;
					return;
				}
			} else {
				v = decelerate(v, dt);
				pos += v * dt;
				if (Math.abs(v) < 0.02) {
					render();
					frame = 0;
					return;
				}
			}
			render();
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
	}

	/** Spring to an in-bounds target (used by reveal). */
	function springTo(target: number) {
		stop();
		if (reducedMotion()) {
			pos = target;
			render();
			return;
		}
		let v = 0;
		let last = performance.now();
		const tick = (now: number) => {
			const dt = Math.max(0, Math.min(now - last, 32));
			last = now;
			const s = springStep(pos - target, v, dt);
			pos = target + s.x;
			v = s.v;
			if (Math.abs(pos - target) < 0.5 && Math.abs(v) < 0.02) {
				pos = target;
				render();
				frame = 0;
				return;
			}
			render();
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
	}

	function onPointerDown(e: PointerEvent) {
		if (e.pointerType === 'mouse' || pointerId !== null) return;
		// Like iOS: a touch on moving content stops it, and doesn't count as a tap
		suppressClick = animating();
		if (clickTimer) clearTimeout(clickTimer);
		stop();
		pointerId = e.pointerId;
		startX = e.clientX;
		// Catching a bounce: start from the finger position behind what's shown, so the
		// band isn't applied twice and the content doesn't jump on the first move
		startPos = rawPosition(pos, max, width);
		dragging = false;
		samples = [{ t: e.timeStamp, x: e.clientX }];
	}

	function onPointerMove(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		const dx = e.clientX - startX;
		if (!dragging) {
			if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
			dragging = true;
			suppressClick = true;
			container.setPointerCapture(e.pointerId);
		}
		samples.push({ t: e.timeStamp, x: e.clientX });
		if (samples.length > 20) samples.shift();
		// Apply the rubber band to the finger's raw travel, so pulling further past
		// an end keeps stretching, ever more stiffly
		pos = elasticPosition(startPos - dx, max, width);
		render();
	}

	function onPointerEnd(e: PointerEvent) {
		if (e.pointerId !== pointerId) return;
		pointerId = null;
		if (container.hasPointerCapture?.(e.pointerId)) container.releasePointerCapture(e.pointerId);
		// The click that follows a drag arrives right after pointerup, if at all. Drop
		// the flag afterwards so it can't swallow a later mouse or keyboard click
		if (suppressClick) {
			if (clickTimer) clearTimeout(clickTimer);
			clickTimer = setTimeout(() => (suppressClick = false), 400);
		}
		if (!dragging) {
			// A plain tap on resting content; still settle if we stopped it mid-bounce
			if (pos < 0 || pos > max) fling(0);
			return;
		}
		dragging = false;
		const ended = e.type === 'pointerup';
		fling(ended ? -releaseVelocity(samples, e.timeStamp) : 0);
	}

	// Only the container's own capture: touch pointers start implicitly captured by
	// the button they land on, and that loss bubbles here when the drag takes over
	function onLostCapture(e: PointerEvent) {
		if (e.target === container) onPointerEnd(e);
	}

	// Swallow the click that follows a drag (or a touch that stopped a fling)
	function onClickCapture(e: MouseEvent) {
		if (!suppressClick) return;
		suppressClick = false;
		e.preventDefault();
		e.stopPropagation();
	}

	// Trackpads and shift+wheel: plain clamped scrolling, no bounce
	function onWheel(e: WheelEvent) {
		const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
		const delta = e.deltaMode === 1 ? raw * 16 : raw; // Firefox wheels report lines
		if (!delta || max === 0) return;
		e.preventDefault();
		stop();
		pos = Math.min(max, Math.max(0, pos + delta));
		render();
	}

	// Keyboard focus on a hidden button scrolls it into view
	function onFocusIn(e: FocusEvent) {
		if (e.target instanceof HTMLElement && e.target !== container) api.reveal(e.target);
	}

	const resizeObserver = new ResizeObserver(() => api.refresh());
	resizeObserver.observe(container);
	resizeObserver.observe(track);

	container.addEventListener('pointerdown', onPointerDown);
	container.addEventListener('pointermove', onPointerMove);
	container.addEventListener('pointerup', onPointerEnd);
	container.addEventListener('pointercancel', onPointerEnd);
	// Capture can end without pointerup (element moved, OS gesture); without this the
	// nav would ignore every later touch
	container.addEventListener('lostpointercapture', onLostCapture);
	container.addEventListener('click', onClickCapture, true);
	container.addEventListener('wheel', onWheel, { passive: false });
	container.addEventListener('focusin', onFocusIn);

	const api: ElasticScrollApi = {
		reveal(element, pad = 44) {
			measure();
			// The track is positioned, so offsetLeft is in track (scroll) coordinates
			const left = element.offsetLeft;
			const right = left + element.offsetWidth;
			let target = pos;
			if (left - pad < pos) target = left - pad;
			else if (right + pad > pos + width) target = right + pad - width;
			target = Math.min(max, Math.max(0, target));
			if (Math.abs(target - pos) > 0.5) springTo(target);
		},
		refresh() {
			measure();
			if (pointerId === null && !animating()) pos = Math.min(max, Math.max(0, pos));
			render();
		},
		destroy() {
			stop();
			if (clickTimer) clearTimeout(clickTimer);
			pointerId = null;
			dragging = false;
			resizeObserver.disconnect();
			container.removeEventListener('pointerdown', onPointerDown);
			container.removeEventListener('pointermove', onPointerMove);
			container.removeEventListener('pointerup', onPointerEnd);
			container.removeEventListener('pointercancel', onPointerEnd);
			container.removeEventListener('lostpointercapture', onLostCapture);
			container.removeEventListener('click', onClickCapture, true);
			container.removeEventListener('wheel', onWheel);
			container.removeEventListener('focusin', onFocusIn);
		}
	};

	measure();
	render();
	return api;
}
