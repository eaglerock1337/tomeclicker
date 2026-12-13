import type { Game } from '#lib/game.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import type { Persona, PersonaInput } from '#lib/sim/types.ts';
import { createGreedyPolicy } from '#lib/sim/policies/greedy.ts';

/**
 * The six v1 personas (design 0014 §3), from 0002 round 2 with the active
 * player split in two. A persona is input + policy + phases, so a new one is
 * a new entry here.
 */

/** Fast clicker rate (operator, 2026-12-12). */
const FAST_TAP_CLICKS_PER_SEC = 8;
/** Casual rate. */
const CASUAL_CLICKS_PER_SEC = 2;
/** Casual players quit clicking after this long (0002 round 2). */
const CASUAL_CLICK_SECONDS = 30 * 60;
/**
 * A level-1 game earns nothing by itself (Research opens at L2), so every
 * persona, even an idle one, clicks through the opening at the casual rate.
 */
const OPENING_LEVEL = 2;
/** How long a check-in visit lasts for a persona that clicks while present. */
const CHECK_IN_VISIT_SECONDS = 60;

/** Press-and-hold clicks at the hold-clicker's own interval, so it follows config changes. */
export const HOLD_CLICKS_PER_SEC = 1000 / HOLD_CLICK_INTERVAL_MS;

const inOpening = (g: Game) => g.level < OPENING_LEVEL;
const always = () => true;

function checkIn(everySeconds: number, visitSeconds: number) {
	return {
		isPresent: (t: number, g: Game) => inOpening(g) || t % everySeconds < visitSeconds,
		presenceFraction: (g: Game) => (inOpening(g) ? 1 : visitSeconds / everySeconds)
	};
}

function watching(mode: PersonaInput['mode'], rate: PersonaInput['clicksPerSec']): PersonaInput {
	return { mode, clicksPerSec: rate, isPresent: always, presenceFraction: () => 1 };
}

const openingOnly = (t: number, g: Game) => (inOpening(g) ? CASUAL_CLICKS_PER_SEC : 0);

const policy = createGreedyPolicy();

export const PERSONAS: Persona[] = [
	{
		id: 'fast-clicker',
		name: 'Fast clicker',
		seed: 1001,
		input: watching('tap', () => FAST_TAP_CLICKS_PER_SEC),
		policy,
		phases: ['act-1']
	},
	{
		id: 'holder',
		name: 'Holder',
		seed: 1002,
		input: watching('hold', () => HOLD_CLICKS_PER_SEC),
		policy,
		phases: ['act-1']
	},
	{
		id: 'casual-watching',
		name: 'Casual, watching',
		seed: 1003,
		input: watching('tap', (t) => (t < CASUAL_CLICK_SECONDS ? CASUAL_CLICKS_PER_SEC : 0)),
		policy,
		phases: ['act-1']
	},
	{
		id: 'idle-watching',
		name: 'Idle, watching',
		seed: 1004,
		input: watching('tap', openingOnly),
		policy,
		phases: ['act-1']
	},
	{
		id: 'casual-checkins-10m',
		name: 'Casual, 10-min check-ins',
		seed: 1005,
		input: {
			mode: 'tap',
			clicksPerSec: () => CASUAL_CLICKS_PER_SEC,
			...checkIn(10 * 60, CHECK_IN_VISIT_SECONDS)
		},
		policy,
		phases: ['act-1']
	},
	{
		id: 'idle-checkins-30m',
		name: 'Idle, 30-min check-ins',
		seed: 1006,
		input: {
			mode: 'tap',
			clicksPerSec: openingOnly,
			// One step per visit: it only decides, it doesn't click.
			...checkIn(30 * 60, 1)
		},
		policy,
		phases: ['act-1']
	}
];

export function personasForPhase(phaseId: string): Persona[] {
	return PERSONAS.filter((p) => p.phases.includes(phaseId));
}
