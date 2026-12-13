import type { Game } from '#lib/game.ts';

/**
 * Shared types for the balance simulator (design 0014). Personas, policies,
 * phases and milestones are separate files so each can grow on its own.
 */

/** What a policy and a persona's input can see at one step. */
export interface StepContext {
	/** Game seconds since the run started. */
	t: number;
	/**
	 * Clicks/s the persona averages over a visit cycle, for valuing purchases.
	 * A check-in persona clicks at full rate only while present; this is that
	 * rate times the fraction of time present, so payback estimates are honest.
	 */
	effectiveClicksPerSec: number;
	/** The phase's level cap: the policy doesn't buy levels past it. */
	levelCap: number;
}

/** A named check on game state (design 0014 §4). */
export interface Milestone {
	/** Registry key, e.g. `level:3`, `upgrade:breakthrough`. */
	id: string;
	/** Short column header for the human table. */
	label: string;
	/**
	 * `pacing` milestones are the player-visible beats; the longest gap between
	 * them (up to adventure) is the "dead air". `info` ones are only reported.
	 */
	kind: 'pacing' | 'info';
	check: (game: Game) => boolean;
}

/** Decides what the persona buys and which idle action runs. */
export interface Policy {
	id: string;
	/** Called whenever the persona is present. May click-free act on the game. */
	act(game: Game, ctx: StepContext): void;
}

/** How a persona clicks and when it is at the keyboard. */
export interface PersonaInput {
	/** 'tap' is individual clicks; 'hold' is press-and-hold auto-click. Informational. */
	mode: 'tap' | 'hold';
	/** Clicks/s while present, given elapsed game seconds and the game. */
	clicksPerSec(t: number, game: Game): number;
	/** Present means clicking and letting the policy act this step. */
	isPresent(t: number, game: Game): boolean;
	/** Long-run fraction of time present right now, for payback estimates. */
	presenceFraction(game: Game): number;
}

export interface Persona {
	id: string;
	name: string;
	/** Fixed per persona so a run replays exactly (design 0014 §5). */
	seed: number;
	input: PersonaInput;
	policy: Policy;
	/** Phase ids this persona runs in. */
	phases: string[];
}

/** One phase run with a set of personas (design 0014 §4). */
export interface Phase {
	id: string;
	/** Milestone ids reported, in table order. */
	milestones: string[];
	/** Highest level the greedy policy will buy toward. */
	levelCap: number;
	/** Game seconds before giving up. */
	maxSeconds: number;
	/** The run ends when this is true (act-1: the L5 cap). */
	isDone(game: Game): boolean;
}

export interface MilestoneHit {
	/** Game seconds, or null if never reached. */
	seconds: number | null;
}

export interface RunResult {
	personaId: string;
	personaName: string;
	phaseId: string;
	seed: number;
	endReason: 'done' | 'time-limit';
	/** Game seconds when the run ended. */
	endSeconds: number;
	milestones: Record<string, MilestoneHit>;
	/** Longest gap between consecutive pacing milestones, up to adventure. */
	deadAir: { seconds: number; from: string; to: string } | null;
	/** How much of the run the upgrade cue was lit (design 0015 decision 6). */
	upgradeAvailable: UpgradeAvailability;
}

/**
 * The fraction of game time during which at least one upgrade (or the
 * level-up) was affordable, i.e. `Game.hasAvailableUpgrades()`, the navbar
 * cue. Sampled once per step, after the persona has acted, so a persona who
 * is present and buys what it can doesn't count the moments it just cleared;
 * what is left lit is what it chose to wait on, or couldn't act on while away.
 * The window runs up to the adventure unlock, or to the end of the run if
 * adventure wasn't reached.
 */
export interface UpgradeAvailability {
	/** `seconds / windowSeconds`, 0 for an empty window. */
	fraction: number;
	/** Game seconds in the window with the cue lit. */
	seconds: number;
	windowSeconds: number;
	upTo: 'adventure' | 'end';
}
