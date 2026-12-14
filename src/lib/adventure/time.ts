/**
 * Adventure run time (design 0006 §11).
 *
 * Pure: a run's game-time length follows from travel, which Agility shortens,
 * and the fights themselves, which attack, attack speed and enemy HP set
 * through the round count. Constants come from adventure.yaml's `time:` block
 * (all placeholders for the scaling pass).
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { RunEstimate } from '#lib/adventure/combat.ts';

export type TimeConstants = AdventureConfig['time'];

const SECONDS_PER_HOUR = 3600;

/**
 * Travel before a run reaches its area. Agility shortens it hyperbolically
 * (halved at `agilityHalvesAt`), so it keeps falling without ever going
 * negative, and it never drops below `minSeconds`.
 */
export function travelSeconds(agility: number, time: TimeConstants): number {
	const t = time.travel;
	const scaled = (t.baseSeconds * t.agilityHalvesAt) / (t.agilityHalvesAt + Math.max(0, agility));
	return Math.max(t.minSeconds, scaled);
}

/** What a run's length depends on besides Agility. */
export interface RunShape {
	/** Combat rounds over the whole run, the fatal fight included */
	rounds: number;
	/** Fights started: every fight won, plus the lost one on a death */
	fightsFought: number;
}

/** Seconds of game time for one run, travel included. */
export function runSeconds(run: RunShape, agility: number, time: TimeConstants): number {
	return (
		travelSeconds(agility, time) +
		run.rounds * time.secondsPerRound +
		run.fightsFought * time.secondsPerFight
	);
}

export interface RunTime {
	/** Mean seconds per run, wins and deaths together */
	meanSeconds: number;
	/** Runs started per hour of uninterrupted play */
	runsPerHour: number;
}

/**
 * Mean run time from a Monte Carlo estimate. Run time is linear in rounds and
 * fights, so the mean of the parts gives the exact mean. Every lost run
 * fought exactly one more fight than it won, so the mean fights fought is
 * meanFightsWon + (1 − winRate).
 */
export function runTimeFromEstimate(
	estimate: Pick<RunEstimate, 'meanRounds' | 'meanFightsWon' | 'winRate'>,
	agility: number,
	time: TimeConstants
): RunTime {
	const meanSeconds = runSeconds(
		{
			rounds: estimate.meanRounds,
			fightsFought: estimate.meanFightsWon + (1 - estimate.winRate)
		},
		agility,
		time
	);
	// A zero-length run (no travel, no rounds) would mean infinite runs per hour
	return { meanSeconds, runsPerHour: meanSeconds > 0 ? SECONDS_PER_HOUR / meanSeconds : 0 };
}
