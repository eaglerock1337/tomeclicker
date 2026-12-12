import { describe, expect, it } from 'vitest';
import {
	decelerate,
	elasticPosition,
	releaseVelocity,
	rubberBand,
	springStep
} from '$lib/utils/elastic-scroll';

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
