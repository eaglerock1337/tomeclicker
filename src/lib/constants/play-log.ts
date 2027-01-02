/** The running totals each sample carries; appended to, never reordered: saves hold them by position.
 * On its own here so scripts/play-report.mjs can read it without the game */
export const SAMPLE_FIELDS = [
	'playSeconds',
	'wallSeconds',
	'level',
	'retreats',
	'exp',
	'lifetimeExp',
	'clickExp',
	'researchExp',
	'adventureExp',
	'taps',
	'holdClicks',
	'deaths',
	'kills',
	'clicking',
	'engaged',
	'away',
	'hidden',
	'research',
	'training',
	'adventure',
	'nothing',
	// Save 3.6. KP ever earned, and this journey's AP; a retreat's row counts the KP it pays
	'kp',
	'ap'
] as const;
