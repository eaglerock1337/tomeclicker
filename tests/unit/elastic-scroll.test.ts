import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	createElasticScroll,
	decelerate,
	elasticPosition,
	inverseRubberBand,
	rawPosition,
	releaseVelocity,
	rubberBand,
	springStep
} from '#lib/utils/elastic-scroll.ts';

describe('rubberBand', () => {
	it('shows about a third of the width when dragged one full width past the end', () => {
		expect(rubberBand(390, 390) / 390).toBeCloseTo(0.355, 2);
	});

	it('never reaches the full width however far it is pulled', () => {
		expect(rubberBand(1e6, 390)).toBeLessThan(390);
	});

	it('is symmetric and zero at the edge', () => {
		expect(rubberBand(0, 390)).toBe(0);
		expect(rubberBand(-100, 390)).toBeCloseTo(-rubberBand(100, 390));
	});

	it('resists: each extra pixel shows less than the one before', () => {
		const a = rubberBand(50, 390);
		const b = rubberBand(100, 390) - a;
		expect(b).toBeLessThan(a);
	});
});

describe('elasticPosition', () => {
	it('passes through positions inside the range', () => {
		expect(elasticPosition(40, 100, 390)).toBe(40);
	});

	it('stretches past both ends', () => {
		expect(elasticPosition(-50, 100, 390)).toBeGreaterThan(-50);
		expect(elasticPosition(-50, 100, 390)).toBeLessThan(0);
		expect(elasticPosition(150, 100, 390)).toBeGreaterThan(100);
		expect(elasticPosition(150, 100, 390)).toBeLessThan(150);
	});

	it('stretches even when the content fits (max = 0)', () => {
		expect(elasticPosition(30, 0, 390)).toBeGreaterThan(0);
	});
});

describe('springStep', () => {
	it('settles at the edge without crossing it', () => {
		let x = 80;
		let v = 0;
		let min = x;
		for (let t = 0; t < 1000; t += 16) {
			({ x, v } = springStep(x, v, 16));
			min = Math.min(min, x);
		}
		expect(Math.abs(x)).toBeLessThan(0.5);
		expect(min).toBeGreaterThanOrEqual(-1e-6);
	});

	it('carries momentum past the edge, then returns', () => {
		let x = 0;
		let v = 2; // px/ms, a quick flick hitting the end
		let peak = 0;
		for (let t = 0; t < 1500; t += 16) {
			({ x, v } = springStep(x, v, 16));
			peak = Math.max(peak, x);
		}
		expect(peak).toBeGreaterThan(20);
		expect(peak).toBeLessThan(120);
		expect(Math.abs(x)).toBeLessThan(0.5);
	});
});

describe('decelerate', () => {
	it('loses about 18% of its speed per 100 ms (UIScrollView normal rate)', () => {
		expect(decelerate(1, 100)).toBeCloseTo(0.819, 2);
	});
});

describe('releaseVelocity', () => {
	it('uses only the last 100 ms of samples', () => {
		const samples = [
			{ t: 0, x: 0 },
			{ t: 400, x: 10 },
			{ t: 450, x: 60 },
			{ t: 500, x: 110 }
		];
		expect(releaseVelocity(samples, 500)).toBeCloseTo(1);
	});

	it('is zero for a held finger', () => {
		expect(releaseVelocity([{ t: 0, x: 5 }], 500)).toBe(0);
	});
});

describe('inverseRubberBand / rawPosition', () => {
	it('undoes the band', () => {
		for (const x of [-300, -40, 0, 25, 390]) {
			expect(inverseRubberBand(rubberBand(x, 390), 390)).toBeCloseTo(x, 6);
		}
	});

	it('maps a displayed position back to the raw one on both sides', () => {
		expect(rawPosition(elasticPosition(-80, 70, 390), 70, 390)).toBeCloseTo(-80, 6);
		expect(rawPosition(elasticPosition(200, 70, 390), 70, 390)).toBeCloseTo(200, 6);
		expect(rawPosition(30, 70, 390)).toBe(30);
	});
});

describe('createElasticScroll', () => {
	const WIDTH = 300;
	const TRACK = 500; // max = 200

	function setup() {
		// Reduced motion makes reveal and release instant, so no rAF timing is involved
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe() {}
				disconnect() {}
			}
		);
		const container = document.createElement('div');
		const track = document.createElement('div');
		const buttons = [0, 1, 2, 3, 4].map((i) => {
			const b = document.createElement('button');
			Object.defineProperty(b, 'offsetLeft', { value: i * 100 });
			Object.defineProperty(b, 'offsetWidth', { value: 100 });
			track.appendChild(b);
			return b;
		});
		container.appendChild(track);
		document.body.appendChild(container);
		Object.defineProperty(container, 'clientWidth', { value: WIDTH });
		Object.defineProperty(track, 'scrollWidth', { value: TRACK });
		container.setPointerCapture = () => {};
		container.releasePointerCapture = () => {};
		container.hasPointerCapture = () => false;
		const edges: Array<[boolean, boolean]> = [];
		const api = createElasticScroll(container, { onEdges: (l, r) => edges.push([l, r]) });
		const offset = () => -new DOMMatrix(track.style.transform).m41;
		const pointer = (type: string, x: number, target: Element = container) =>
			target.dispatchEvent(
				new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: x, bubbles: true })
			);
		return { container, track, buttons, api, edges, offset, pointer };
	}

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
		document.body.innerHTML = '';
	});

	it('starts at the left edge with more to the right', () => {
		const { edges, offset } = setup();
		expect(offset()).toBeCloseTo(0);
		expect(edges.at(-1)).toEqual([false, true]);
	});

	it('reveal brings a hidden button into view, clear of the fade, within range', () => {
		const { api, buttons, offset } = setup();
		api.reveal(buttons[3]); // right edge 400 + 44 pad - 300 = 144
		expect(offset()).toBeCloseTo(144);
		api.reveal(buttons[4]); // would be 244, clamped to max 200
		expect(offset()).toBeCloseTo(200);
		api.reveal(buttons[0]); // back to 0
		expect(offset()).toBeCloseTo(0);
	});

	it('a drag scrolls and swallows the click that follows', () => {
		const { buttons, offset, pointer } = setup();
		const clicked = vi.fn();
		buttons[1].addEventListener('click', clicked);
		pointer('pointerdown', 200, buttons[1]);
		pointer('pointermove', 150, buttons[1]);
		pointer('pointermove', 100, buttons[1]);
		expect(offset()).toBeCloseTo(100);
		pointer('pointerup', 100, buttons[1]);
		buttons[1].click();
		expect(clicked).not.toHaveBeenCalled();
	});

	it('a cancelled drag does not eat a later click', () => {
		vi.useFakeTimers();
		const { buttons, pointer } = setup();
		const clicked = vi.fn();
		buttons[2].addEventListener('click', clicked);
		pointer('pointerdown', 200);
		pointer('pointermove', 150);
		pointer('pointercancel', 150);
		vi.advanceTimersByTime(500);
		buttons[2].click(); // e.g. keyboard Enter, with no pointerdown first
		expect(clicked).toHaveBeenCalledOnce();
	});

	it('a tap without movement still clicks', () => {
		const { buttons, pointer } = setup();
		const clicked = vi.fn();
		buttons[0].addEventListener('click', clicked);
		pointer('pointerdown', 50, buttons[0]);
		pointer('pointermove', 53, buttons[0]);
		pointer('pointerup', 53, buttons[0]);
		buttons[0].click();
		expect(clicked).toHaveBeenCalledOnce();
	});

	it("ignores a button's lost implicit capture, so the drag continues", () => {
		const { buttons, offset, pointer } = setup();
		pointer('pointerdown', 200, buttons[1]);
		pointer('pointermove', 150, buttons[1]);
		pointer('lostpointercapture', 150, buttons[1]); // bubbles from the button
		pointer('pointermove', 100, buttons[1]);
		expect(offset()).toBeCloseTo(100);
	});

	it('pulling past the end stretches, and release settles back in range', () => {
		const { offset, pointer } = setup();
		pointer('pointerdown', 290);
		pointer('pointermove', 280);
		pointer('pointermove', 0); // raw 290 > max 200
		expect(offset()).toBeGreaterThan(200);
		expect(offset()).toBeLessThan(290);
		pointer('pointerup', 0);
		expect(offset()).toBeCloseTo(200); // reduced motion: settles immediately
	});

	it('stops responding to pointers after destroy', () => {
		const { api, pointer, offset } = setup();
		pointer('pointerdown', 200);
		pointer('pointermove', 150);
		api.destroy();
		pointer('pointermove', 0);
		expect(offset()).toBeCloseTo(50);
	});
});
