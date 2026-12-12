import { DESKTOP_REFERENCE } from '#lib/constants/breakpoints.ts';

/**
 * Page zoom for windows larger than the 1920 reference desktop: the factor that
 * makes the reference layout fill the window. Limited by the smaller ratio, so a
 * short-but-wide window (ultrawide, half-height) never overflows vertically.
 * Never below 1: narrower windows keep the normal responsive layout.
 * Touch-first devices (coarse pointer) are never zoomed.
 */
export function computeDesktopZoom(width: number, height: number, finePointer: boolean): number {
	if (!finePointer) return 1;
	const ratio = Math.min(width / DESKTOP_REFERENCE.WIDTH, height / DESKTOP_REFERENCE.HEIGHT);
	// Round so tiny resizes don't re-layout the whole page for a 0.1% change
	return Math.max(1, Math.round(ratio * 100) / 100);
}

/**
 * Applies the zoom to the root element. CSS zoom also multiplies viewport units
 * inside the page, so the factor is exposed as --zoom for the few full-height
 * rules to divide by (calc(100dvh / var(--zoom, 1))).
 */
export function applyDesktopZoom(root: HTMLElement, zoom: number): void {
	root.style.zoom = zoom === 1 ? '' : String(zoom);
	root.style.setProperty('--zoom', String(zoom));
}
