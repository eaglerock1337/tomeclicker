/**
 * Responsive design breakpoints
 * Based on common device sizes and fronty-boi guidelines
 */

/**
 * Desktop scaling (operator playtest, 2026-12-12). 1920x1080 is the reference
 * desktop. Wider windows zoom the whole page up from it (see utils/desktop-zoom.ts);
 * narrower desktops get a slightly smaller root font in app.css.
 * The height is a 1080p screen's usable browser viewport (minus tabs and toolbars),
 * so a maximised 1920x1080 window sits exactly at zoom 1.
 */
export const DESKTOP_REFERENCE = {
	WIDTH: 1920,
	HEIGHT: 950
} as const;
