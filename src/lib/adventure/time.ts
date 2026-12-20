/**
 * Adventure run time (design 0006 §11, §14).
 *
 * Pure: a run's game-time length is a prepare phase, the fights themselves
 * (attack, attack speed and enemy HP set the round count) and, after the
 * fights a recover phase, longer after a defeat (0021 §6). Speed shortens both phases somewhat. Constants come from
 * adventure.yaml's `time:` block (all placeholders for the scaling pass).
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { RunEstimate } from '#lib/adventure/combat.ts';
import type { Weighted } from '#lib/adventure/spawns.ts';

export type TimeConstants = AdventureConfig['time'];

const SECONDS_PER_HOUR = 3600;

/** The two speeds the phases depend on (same ratio vocabulary as combat). */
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
 * A phase's length: its base seconds, cut linearly from the full base at a
 * speed ratio of 1 to base × minShare at maxSpeedRatio, where the ratio is the
 * player's speed over the area's mean enemy speed. A zero mean enemy
 * speed counts as the largest ratio, a player at 0 as 1. `multiplier` is the
 * seam for the later upgrade that shortens or removes the phases (0006 §14):
 * 1 changes nothing, 0 removes them.
 */
function phaseSeconds(
	baseSeconds: number,
	speeds: TravelSpeeds,
	time: TimeConstants,
	multiplier: number
): number {
	const ratio =
		speeds.enemyMean > 0 ? speeds.player / speeds.enemyMean : speeds.player > 0 ? Infinity : 1;
	// A negative ratio (negative speed) clamps up to 1 as well
	const { maxSpeedRatio, minShare } = time.phaseSpeed;
	const clamped = Math.min(maxSpeedRatio, Math.max(1, ratio));
	const share = 1 - ((1 - minShare) * (clamped - 1)) / (maxSpeedRatio - 1);
	return baseSeconds * share * Math.max(0, multiplier);
}

/** The prepare phase before a run's first fight. */
export function prepareSeconds(speeds: TravelSpeeds, time: TimeConstants, multiplier = 1): number {
	return phaseSeconds(time.prepare.baseSeconds, speeds, time, multiplier);
}

/** The recover phase after a won run's last fight (a death skips it). */
export function recoverSeconds(speeds: TravelSpeeds, time: TimeConstants, multiplier = 1): number {
	return phaseSeconds(time.recover.baseSeconds, speeds, time, multiplier);
}

/**
 * A lost run's recovery: R × (1 + extraShare × decay), R a normal return (0021 §6).
 * `decay` is the defeat-recovery scaler's decay^level (1 at level 0). Quick march and
 * long haul never apply to it.
 */
export function defeatRecoverSeconds(
	speeds: TravelSpeeds,
	time: TimeConstants,
	multiplier = 1,
	decay = 1
): number {
	return recoverSeconds(speeds, time, multiplier) * (1 + time.defeatRecover.extraShare * decay);
}

/** What a run's length depends on besides speed (no pause between fights, §14). */
export interface RunShape {
	/** Combat rounds over the whole run, the fatal fight included */
	rounds: number;
	/** Every run recovers after its last fight, a lost one for longer (0021 §6) */
	won: boolean;
}

/** Keep early blows readable, then shorten rounds as the player gains speed (0022). */
export function roundSeconds(speed: number, time: TimeConstants): number {
	const { startSpeed, endSpeed, endSeconds } = time.roundRamp;
	const fraction = Math.max(0, Math.min(1, (speed - startSpeed) / (endSpeed - startSpeed)));
	return time.secondsPerRound + fraction * (endSeconds - time.secondsPerRound);
}

/** Seconds of game time for one run: prepare, the fights, then recover (a lost run's is longer). */
export function runSeconds(
	run: RunShape,
	speeds: TravelSpeeds,
	time: TimeConstants,
	phaseMultiplier = 1,
	defeatDecay = 1
): number {
	return (
		prepareSeconds(speeds, time, phaseMultiplier) +
		run.rounds * roundSeconds(speeds.player, time) +
		(run.won
			? recoverSeconds(speeds, time, phaseMultiplier)
			: defeatRecoverSeconds(speeds, time, phaseMultiplier, defeatDecay))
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
 * in whether the run was won (a win recovers for R, a loss for longer), so the
 * mean rounds and the win rate give the exact mean.
 */
export function runTimeFromEstimate(
	estimate: Pick<RunEstimate, 'meanRounds' | 'winRate'>,
	speeds: TravelSpeeds,
	time: TimeConstants,
	defeatDecay = 1
): RunTime {
	const lost = runSeconds(
		{ rounds: estimate.meanRounds, won: false },
		speeds,
		time,
		1,
		defeatDecay
	);
	const meanSeconds =
		lost +
		estimate.winRate *
			(recoverSeconds(speeds, time) - defeatRecoverSeconds(speeds, time, 1, defeatDecay));
	// A zero-length run (no phases, no rounds) would mean infinite runs per hour
	return { meanSeconds, runsPerHour: meanSeconds > 0 ? SECONDS_PER_HOUR / meanSeconds : 0 };
}
