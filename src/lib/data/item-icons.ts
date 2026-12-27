/**
 * Item art for the arsenal (0024 §3): one-color line drawings on Lucide's 24px grid, as SVG
 * paths. An item names one with `icon` in gear.yaml or jewelry.yaml; without it, the item
 * shows its slot's glyph.
 */
export const ITEM_ART = {
	cap: [
		'M3 16v-2.5a8 8 0 0 1 16 0V16z',
		'M12 16h8.2c1.3 0 1.8.8 1.8 1.4 0 1-2.5 1.6-5 1.6-2.2 0-4-1.2-5-3z',
		'M11 5.5V4',
		'M11 5.5C8.5 8 7.5 11.5 7.5 16'
	],
	'selfie-stick': [
		'm14.5 1.5 6.5 3.8-5 8.7-6.5-3.8z',
		'M12.7 12.2 10.5 16',
		'm9.3 15.3 2.4 1.4-3 5.2-2.4-1.4z',
		'M16.3 5h.01'
	],
	gloves: [
		'M7 17v-1.5l-3.3-4a1.5 1.5 0 0 1 2.3-1.9L7.5 11V5a1.5 1.5 0 0 1 3 0v4.5V3.5a1.5 1.5 0 0 1 3 0v6V5a1.5 1.5 0 0 1 3 0v5-2.5a1.5 1.5 0 0 1 3 0V13c0 2-1 3-2 4z',
		'M7 17h10.5v4.5H7z',
		'M10.5 19.5v2',
		'M14 19.5v2'
	],
	salami: [
		'M5.2 13.2l8-8a4 4 0 0 1 5.6 5.6l-8 8a4 4 0 0 1-5.6-5.6z',
		'm19 5 2.5-2.5',
		'm5 19-2.5 2.5',
		'M20 1.5 22.5 4',
		'M1.5 20 4 22.5',
		'M8.5 15.5h.01',
		'M11.3 11.3h.01',
		'M12.7 14.2h.01',
		'M15.7 8.5h.01',
		'M15.8 11.3h.01'
	],
	sweatpants: [
		'M6 2.5h12l1.5 16H14L12 11.5l-2 7H4.5z',
		'M5.7 6h12.6',
		'M10.7 6v2.5',
		'M13.3 6v2.5',
		'M5 18.5v3h4.5v-3',
		'M14.5 18.5v3H19v-3'
	],
	jacket: [
		'M9 2.5 4.5 5 2 17h4v4.5h12V17h4L19.5 5 15 2.5l-3 3z',
		'M12 5.5v16',
		'M6 17v-6',
		'M18 17v-6',
		'M8.3 10h1.5',
		'M14.2 10h1.5',
		'M8.3 16.5h1.5',
		'M14.2 16.5h1.5'
	],
	'running-shoe': [
		'M2.5 15.5V7c2.5 1.3 5 1.2 7.5-1l1.5.5c1 2.5 2.8 4 5.5 4.7 2.5.6 4.5 1.5 4.5 4.3z',
		'M2.5 15.5 2 18c-.2 1.2.5 2 1.5 2H19c1.8 0 3-1.7 2.5-4.5',
		'm12.8 8.7-1.8 1.3',
		'm15 10.5-1.5 1.5'
	],
	metrocard: [
		'M5 2c.5 4.5 3.5 6.5 7 8 3.5-1.5 6.5-3.5 7-8',
		'M4.5 10H18l2.5 2.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20v-8.5A1.5 1.5 0 0 1 4.5 10z',
		'M3 18.2h17.5',
		'M6.5 14.2h6.5'
	],
	'signet-ring': [
		'M7 9.6a7 7 0 1 0 10 0',
		'M7 2h10l2 3.5-2 4.1H7L5 5.5z',
		'M10 4.2 14.5 5.8 10 7.4'
	],
	// The token's lettering runs around the band
	'token-ring': [
		'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
		'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z',
		'M12 4.5v.5',
		'M12 19v.5',
		'M4.5 12H5',
		'M19 12h.5',
		'm6.7 6.7.35.35',
		'm16.95 16.95.35.35',
		'm17.3 6.7-.35.35',
		'm7.05 16.95-.35.35'
	],
	// The classic New York street cart cup, with its Greek key band
	'greek-cup': [
		'M4.5 6.5 6.7 20.7A1.5 1.5 0 0 0 8.2 22h7.6a1.5 1.5 0 0 0 1.5-1.3L19.5 6.5z',
		'M5.6 13.2h2V10h3v3.2h2.8V10h3v3.2h2',
		'M6.5 17.8h11',
		'M9.5 1.5c-1 1 1 1.7 0 2.7',
		'M14.5 1.5c-1 1 1 1.7 0 2.7'
	],
	'pipe-wrench': [
		'M15.5 10.3L17.3 8L11.8 3.7L14.4 1.7L20.3 6.3A2.3 2.3 0 0 1 20.7 9.5L18.4 12.6',
		'M15.1 10L10.2 6.2L8.9 7.8L10.9 12.4L6 18.7A2 2 0 0 0 9.1 21.2L14.8 14',
		'M15.1 10L18.9 13L16.8 15.6L13.1 12.6z'
	]
} as const satisfies Record<string, readonly string[]>;

/** Art Lucide already has: drawn by its own components (icons/ItemIcon.svelte) */
export const LUCIDE_ART = ['umbrella', 'backpack', 'pizza'] as const;

export type ItemArtName = keyof typeof ITEM_ART | (typeof LUCIDE_ART)[number];
export const ITEM_ART_NAMES = [...Object.keys(ITEM_ART), ...LUCIDE_ART] as ItemArtName[];
