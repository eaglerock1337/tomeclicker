import { describe, it, expect } from 'vitest';
import { computeDesktopZoom, applyDesktopZoom } from '#lib/utils/desktop-zoom.ts';

describe('computeDesktopZoom', () => {
	it('is 1 at the 1920 reference desktop and below', () => {
		expect(computeDesktopZoom(1920, 950, true)).toBe(1);
		expect(computeDesktopZoom(1512, 860, true)).toBe(1);
		expect(computeDesktopZoom(1366, 768, true)).toBe(1);
	});

	it('scales a 1440p monitor by 4/3', () => {
		expect(computeDesktopZoom(2560, 1300, true)).toBe(1.33);
	});

	it('keeps scaling past 2560 (uncapped)', () => {
		expect(computeDesktopZoom(3840, 1960, true)).toBe(2);
	});

	it('is limited by height on short-but-wide windows', () => {
		// 3440x1440 ultrawide: width says 1.79, height ~1.37
		expect(computeDesktopZoom(3440, 1300, true)).toBe(1.37);
		// Half-height window on a big monitor stays at the reference size
		expect(computeDesktopZoom(2560, 700, true)).toBe(1);
	});

	it('never zooms touch-first devices', () => {
		expect(computeDesktopZoom(2560, 1600, false)).toBe(1);
	});
});

describe('applyDesktopZoom', () => {
	it('sets zoom and --zoom, and clears zoom at 1', () => {
		const el = document.createElement('div');
		applyDesktopZoom(el, 1.33);
		expect(el.style.getPropertyValue('--zoom')).toBe('1.33');
		applyDesktopZoom(el, 1);
		expect(el.style.getPropertyValue('--zoom')).toBe('1');
		expect(el.style.zoom).toBe('');
	});
});
