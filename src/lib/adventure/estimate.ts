/**
 * Seeded Monte Carlo of an area's economy (design 0006 §9a, §11; 0014): win
 * rate, run time, and what the runs pay per run and per hour. The sibling of
 * combat.ts's expectedRun, with time and rewards on top; for the same seed,
 * lineup and run count its combat numbers match expectedRun's exactly.
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import {
	resolveRun,
	type Combatant,
	type PhysicalStats,
	type RunEstimate
} from '#lib/adventure/combat.ts';
import { unarmedCombatant } from '#lib/adventure/gear.ts';
import {
	addRewards,
	emptyRewards,
	runRewards,
	type Enemy,
	type RunRewards
} from '#lib/adventure/rewards.ts';
import { meanEnemySpeed, runTimeFromEstimate, type RunTime } from '#lib/adventure/time.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

/** A run's enemies: fixed, or drawn per run (spawns.ts). */
export type EnemyLineup = readonly Enemy[] | ((rng: Rng) => readonly Enemy[]);

export interface AdventureEstimate extends RunEstimate, RunTime {
	/** Damage the player's blows took off enemies, per run */
	meanDamage: number;
	/** Mean payout per run started, deaths included */
	perRun: RunRewards;
	/**
	 * Payout per hour of repeated runs: mean per run × runs per hour, the
	 * long-run rate (total paid / total time). A defeat's recovery is counted at
	 * scaler level 0 (0021 §6); the defeat-recovery scaler isn't modelled.
	 */
	perHour: RunRewards;
}

export interface EstimateOptions {
	runs?: number;
	/** Fights in the run, when it isn't adventure.run.fights (a marathon) */
	fights?: number;
	/** Character EXP paid to set out (0006 §8b); forfeited on a death */
	entryCharExp?: number;
	/**
	 * The area's spawn-weighted mean enemy speed, which the prepare and recover times divide
	 * the player's speed by. Defaults to the plain mean of a fixed lineup; a drawn
	 * lineup has to pass it (see meanEnemySpeed in time.ts).
	 */
	meanEnemySpeed?: number;
	/**
	 * Replaces the stat-derived player block (unarmed, under the 0023 rules): the
	 * game's geared player, or a sim's variation on one.
	 */
	player?: Combatant;
}

export function estimateAdventure(
	stats: PhysicalStats,
	lineup: EnemyLineup,
	seed: number,
	adventure: AdventureConfig,
	options: EstimateOptions = {}
): AdventureEstimate {
	const runs = options.runs ?? adventure.estimate.runs;
	if (!Number.isInteger(runs) || runs < 1) {
		throw new RangeError(`estimateAdventure needs a positive whole number of runs, got ${runs}`);
	}
	const player = options.player ?? unarmedCombatant(stats, adventure);
	const enemyMean =
		options.meanEnemySpeed ??
		(typeof lineup === 'function'
			? undefined
			: meanEnemySpeed(lineup.map((value) => ({ value, weight: 1 }))));
	if (enemyMean === undefined) {
		throw new RangeError('estimateAdventure needs meanEnemySpeed for a drawn lineup');
	}
	const rng = createSeededRng(seed);
	const total = emptyRewards();
	let wins = 0;
	let fightsWon = 0;
	let rounds = 0;
	let hpOnWin = 0;
	let damage = 0;
	for (let i = 0; i < runs; i++) {
		const enemies = typeof lineup === 'function' ? lineup(rng) : lineup;
		const run = resolveRun(player, enemies, rng, adventure, {
			log: false,
			fights: options.fights
		});
		addRewards(total, runRewards(enemies, run, options.entryCharExp));
		fightsWon += run.fightsWon;
		rounds += run.rounds;
		run.fights.forEach((fight, f) => (damage += enemies[f].maxHp - Math.max(0, fight.enemyHp)));
		if (run.won) {
			wins++;
			hpOnWin += run.hpLeft;
		}
	}
	const estimate: RunEstimate = {
		runs,
		winRate: wins / runs,
		meanFightsWon: fightsWon / runs,
		meanRounds: rounds / runs,
		meanHpLeftOnWin: wins ? hpOnWin / wins : 0
	};
	const time = runTimeFromEstimate(estimate, { player: player.speed, enemyMean }, adventure.time);
	const perRun = addRewards(emptyRewards(), total, 1 / runs);
	return {
		...estimate,
		...time,
		meanDamage: damage / runs,
		perRun,
		perHour: addRewards(emptyRewards(), perRun, time.runsPerHour)
	};
}
