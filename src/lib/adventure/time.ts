/**
 * Adventure run time (design 0006 §11).
 *
 * Pure: a run's game-time length follows from travel, which speed shortens,
 * and the fights themselves, which attack, attack speed and enemy HP set
 * through the round count. Constants come from adventure.yaml's `time:` block
 * (all placeholders for the scaling pass).
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { RunEstimate } from '#lib/adventure/combat.ts';
import type { Weighted } from '#lib/adventure/spawns.ts';

export type TimeConstants = AdventureConfig['time'];

const SECONDS_PER_HOUR = 3600;

/** The two speeds travel depends on (same ratio vocabulary as combat). */
export interface TravelSpeeds {
	/** The player's combat speed */
	player: number;
	/** The area's spawn-weighted mean enemy speed, so the displayed time is deterministic */
	enemyMean: number;
}

/** Spawn-weighted mean speed of an area's enemies. */
export function meanEnemySpeed(spawns: readonly Weighted<{ speed: number }>[]): number {
	const total = spawns.reduce((sum, e) => sum + e.weight, 0);
	if (!(total > 0)) throw new RangeError('meanEnemySpeed needs at least one positive weight');
	return spawns.reduce((sum, e) => sum + e.weight * e.value.speed, 0) / total;
}

/**
 * Travel before a run reaches its area: baseSeconds divided by the player's
 * speed over the area's mean enemy speed, clamped to [1, maxSpeedRatio]. A
 * zero mean enemy speed counts as the largest ratio, a player at 0 as 1.
 */
export function travelSeconds(speeds: TravelSpeeds, time: TimeConstants): number {
	const t = time.travel;
	const ratio =
		speeds.enemyMean > 0 ? speeds.player / speeds.enemyMean : speeds.player > 0 ? Infinity : 1;
	// A negative ratio (negative speed) clamps up to 1 as well
	const clamped = Math.min(t.maxSpeedRatio, Math.max(1, ratio));
	return t.baseSeconds / clamped;
}

/** What a run's length depends on besides speed. */
export interface RunShape {
	/** Combat rounds over the whole run, the fatal fight included */
	rounds: number;
	/** Fights started: every fight won, plus the lost one on a death */
	fightsFought: number;
}

/** Seconds of game time for one run, travel included. */
export function runSeconds(run: RunShape, speeds: TravelSpeeds, time: TimeConstants): number {
	return (
		travelSeconds(speeds, time) +
		run.rounds * time.secondsPerRound +
		run.fightsFought * time.secondsBetweenFights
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
	speeds: TravelSpeeds,
	time: TimeConstants
): RunTime {
	const meanSeconds = runSeconds(
		{
			rounds: estimate.meanRounds,
			fightsFought: estimate.meanFightsWon + (1 - estimate.winRate)
		},
		speeds,
		time
	);
	// A zero-length run (no travel, no rounds) would mean infinite runs per hour
	return { meanSeconds, runsPerHour: meanSeconds > 0 ? SECONDS_PER_HOUR / meanSeconds : 0 };
}
