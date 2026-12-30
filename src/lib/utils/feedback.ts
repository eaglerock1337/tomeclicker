import { version } from '$app/env';
import type { Game } from '#lib/game.ts';
import { formatDuration } from '#lib/utils/format.ts';

// The operator's Google Forms (2026-12-30). An entry id belongs to its question, so
// deleting and re-adding one of the "(auto-populated)" questions breaks its filling in.
const FORMS = {
	general: {
		id: '1FAIpQLScPPmfNqV2RuJnPIqSRzela5T6I3I_ZsqHvTESqFlMslfI26g',
		version: 'entry.547639058',
		progress: 'entry.878547358',
		playTime: 'entry.1501813364',
		device: 'entry.1762061899'
	},
	end: {
		id: '1FAIpQLSc07Hbq2vr4dKPOxvUDl9ZIg5W8cShhIdcwXAtEpViEagSldA',
		version: 'entry.1695199995',
		progress: 'entry.281022622',
		playTime: 'entry.104328244',
		device: 'entry.171208769'
	}
};
/** Form 2 also asks what the player ran out of */
const RAN_OUT_OF = 'entry.1266868861';

// First match wins: most browsers also claim to be Chrome or Safari
const BROWSERS: [string, RegExp][] = [
	['Edge', /Edg\w*\/(\d+)/],
	['Opera', /OPR\/(\d+)/],
	['Samsung Internet', /SamsungBrowser\/(\d+)/],
	['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
	['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
	['Safari', /Version\/(\d+).*Safari/]
];
const SYSTEMS: [string, RegExp][] = [
	['iOS', /iPhone|iPod/],
	['iPadOS', /iPad/],
	['Android', /Android/],
	['Windows', /Windows/],
	['ChromeOS', /CrOS/],
	['macOS', /Macintosh/],
	['Linux', /Linux/]
];

/** "Android, Chrome 143, touch, 412×915": facts, with no guess at phone, tablet or laptop */
export function describeDevice(
	userAgent: string,
	touchPoints: number,
	width: number,
	height: number
) {
	let system = SYSTEMS.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? 'unknown system';
	// Safari on an iPad says it is a Mac, and no Mac has a touch screen
	if (system === 'macOS' && touchPoints > 1) system = 'iPadOS';
	const browser = BROWSERS.flatMap(([name, pattern]) => {
		const version = pattern.exec(userAgent)?.[1];
		return version ? [`${name} ${version}`] : [];
	})[0];
	return [
		system,
		browser ?? 'unknown browser',
		touchPoints > 0 ? 'touch' : 'no touch',
		`${width}×${height}`
	].join(', ');
}

/** Said beside every link to a form, since it carries the player's progress (operator, 2026-12-30) */
export const FEEDBACK_NOTE =
	'the form auto-populates with the most important details, but any and all feedback is appreciated.';

/** "level 12, NJ transit": the furthest open zone, left out until adventure has its name */
function progress(game: Game): string {
	const zone = game.adventureRevealed()
		? game.adventure
				.getZones()
				.filter((z) => game.adventure.isZoneOpen(z.id))
				.at(-1)
		: undefined;
	return `level ${game.level}${zone ? `, ${zone.name}` : ''}`;
}

/**
 * A form's address, with what the game knows filled in. Nothing is sent until the player submits.
 * @param ranOutOf - For form 2: the content this link stands in for, such as "zone 3"
 */
export function feedbackUrl(form: keyof typeof FORMS, game: Game, ranOutOf?: string): string {
	const f = FORMS[form];
	const answers = new URLSearchParams({
		usp: 'pp_url',
		[f.version]: version,
		[f.progress]: progress(game),
		// Whole minutes: the seconds say nothing, and would change the link on every one
		[f.playTime]: formatDuration(Math.floor(game.playTimeMs / 60_000) * 60),
		[f.device]: describeDevice(
			navigator.userAgent,
			navigator.maxTouchPoints,
			window.innerWidth,
			window.innerHeight
		)
	});
	if (ranOutOf) answers.set(RAN_OUT_OF, ranOutOf);
	return `https://docs.google.com/forms/d/e/${f.id}/viewform?${answers}`;
}
