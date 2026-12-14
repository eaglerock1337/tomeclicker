/**
 * Adventure progression (design 0014, for 0006 §11's stretch from the
 * adventure unlock to the first retreat).
 *
 * A greedy player steps through game time one batch of real, seeded runs at
 * a time: it farms the deepest open area it wins at or above the scenario's
 * win-rate threshold (preferring one that still pays something it needs),
 * and the kills' stat EXP levels its stats through the game's own
 * StatsManager and stat EXP curve. It reports when each milestone falls.
 *
 * Not simulated yet (TODO, ROADMAP §3 Scaling pass; each waits on game code that doesn't exist):
 * - character levels: the level is fixed at the scenario's characterLevel,
 *   which sets the stat cap; character EXP is only totalled
 * - AP spending: AP is only totalled, no AP tree exists yet (0006 §8)
 * - the entry cost's affordability: the char EXP balance may go negative
 * - death's "back to Research" (0006 §8a): after a death the policy just
 *   sets out again, with no Research time in between
 * - area unlocks resetting at retreat, focus runs, the roaming boss, loot
 */

import type { Stats } from '#lib/game.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import { combatantFromStats, resolveRun, type PhysicalStats } from '#lib/adventure/combat.ts';
import { estimateAdventure } from '#lib/adventure/estimate.ts';
import {
	PHYSICAL_STATS,
	addRewards,
	emptyRewards,
	runRewards,
	type RunRewards
} from '#lib/adventure/rewards.ts';
import { runSeconds } from '#lib/adventure/time.ts';
import { StatsManager } from '#lib/managers/stats-manager.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import {
	AREAS_PER_ZONE,
	areaLineup,
	profileStats,
	simAreas,
	type Scenario,
	type SimArea
} from '#lib/sim/adventure/scenario.ts';

export interface ProgressionMilestone {
	id: string;
	label: string;
	/** Game seconds when it was first reached, null if never */
	seconds: number | null;
}

export interface ProgressionResult {
	profile: string;
	seed: number;
	endReason: 'done' | 'time-limit';
	endSeconds: number;
	statCap: number;
	milestones: ProgressionMilestone[];
	finalStats: PhysicalStats;
	totals: RunRewards;
	runs: number;
	deaths: number;
	/** Game seconds spent in each area, by key */
	secondsByArea: Record<string, number>;
}

function startingStats(stats: PhysicalStats): Stats {
	return {
		...stats,
		intelligence: 0,
		wisdom: 0,
		strengthExp: 0,
		agilityExp: 0,
		willpowerExp: 0,
		enduranceExp: 0,
		intelligenceExp: 0,
		wisdomExp: 0
	};
}

function physical(manager: StatsManager): PhysicalStats {
	const s = manager.getStats();
	return {
		strength: s.strength,
		agility: s.agility,
		willpower: s.willpower,
		endurance: s.endurance
	};
}

/** Adds stat EXP through the game's StatsManager, taking every level it pays for (it levels once per call). */
function gainStatExp(manager: StatsManager, stats: RunRewards['statExp']): void {
	for (const stat of PHYSICAL_STATS) {
		if (stats[stat] <= 0) continue;
		manager.addStatExp(stat, stats[stat]);
		while (manager.canStatLevelUp(stat)) manager.addStatExp(stat, 0);
	}
}

/** Milestone ids in report order: each area's first clear, each zone boss, each later zone's entry, stats at cap. */
function milestoneList(
	areas: SimArea[],
	scenario: Scenario,
	statCap: number
): ProgressionMilestone[] {
	const list: ProgressionMilestone[] = [];
	scenario.zones.forEach((zone, z) => {
		if (z > 0) list.push({ id: `enter:${zone.id}`, label: `enter ${zone.id}`, seconds: null });
		for (const area of areas.filter((a) => a.zoneIndex === z)) {
			list.push({ id: `clear:${area.key}`, label: `clear ${area.key}`, seconds: null });
		}
		list.push({ id: `boss:${zone.id}`, label: `${zone.id} boss`, seconds: null });
	});
	list.push({ id: 'stats:cap', label: `all four stats at ${statCap}`, seconds: null });
	return list;
}

export function runProgression(
	scenario: Scenario,
	adventure: AdventureConfig,
	profileId: string
): ProgressionResult {
	const policy = scenario.progression;
	const unlockAt = scenario.rules.areaUnlockCompletions;
	const fights = adventure.run.fights;
	const manager = new StatsManager(startingStats(profileStats(scenario, profileId)), {
		getCharacterLevel: () => scenario.characterLevel
	});
	const statCap = manager.getMaxStatLevel('strength');
	const areas = simAreas(scenario);
	const lineups = areas.map((a) => areaLineup(a, fights));
	const completions = areas.map(() => 0);
	const milestones = milestoneList(areas, scenario, statCap);
	const hit = (id: string, t: number) => {
		const m = milestones.find((x) => x.id === id);
		if (m && m.seconds === null) m.seconds = t;
	};
	const secondsByArea: Record<string, number> = Object.fromEntries(areas.map((a) => [a.key, 0]));
	const totals = emptyRewards();
	const rng = createSeededRng(scenario.seed);
	const maxSeconds = policy.maxHours * 3600;
	const winRates = new Map<string, number>();
	let t = 0;
	let runs = 0;
	let deaths = 0;

	const statsAtCap = () => PHYSICAL_STATS.every((s) => manager.getStatLevel(s) >= statCap);
	// Area i is open when it's the first area, or the previous one has enough
	// wins; a zone's area 1 opens on the previous zone's first boss kill.
	const isOpen = (i: number) =>
		i === 0 || (areas[i].areaIndex === 0 ? completions[i - 1] > 0 : completions[i - 1] >= unlockAt);
	const winRate = (i: number, stats: PhysicalStats) => {
		const key = `${i}|${PHYSICAL_STATS.map((s) => stats[s]).join(',')}`;
		let rate = winRates.get(key);
		if (rate === undefined) {
			rate = estimateAdventure(stats, lineups[i], scenario.seed, adventure, {
				runs: policy.estimateRuns,
				meanEnemySpeed: areas[i].meanEnemySpeed
			}).winRate;
			winRates.set(key, rate);
		}
		return rate;
	};
	// Still pays something the player needs: the next unlock, a first clear, or stat EXP below the cap
	const isUseful = (i: number) =>
		completions[i] < unlockAt ||
		areas[i].favouredStats.some((s) => manager.getStatLevel(s) < statCap);
	const allHit = () => milestones.every((m) => m.seconds !== null);

	while (t < maxSeconds && !allHit()) {
		const stats = physical(manager);
		const open = areas.map((_, i) => i).filter(isOpen);
		const rates = new Map(open.map((i) => [i, winRate(i, stats)]));
		const safe = open.filter((i) => rates.get(i)! >= policy.winRateThreshold);
		const safeUseful = safe.filter(isUseful);
		// Deepest safe area that's still useful, else deepest safe one, else the best odds (deeper on ties)
		const choice =
			safeUseful.at(-1) ??
			safe.at(-1) ??
			open.reduce((best, i) => (rates.get(i)! >= rates.get(best)! ? i : best));
		const area = areas[choice];
		if (area.zoneIndex > 0) hit(`enter:${scenario.zones[area.zoneIndex].id}`, t);

		const player = combatantFromStats(stats, adventure.combat);
		for (let r = 0; r < policy.runsPerDecision && t < maxSeconds; r++) {
			const enemies = lineups[choice](rng);
			const run = resolveRun(player, enemies, rng, adventure, { log: false });
			const seconds = runSeconds(
				{ rounds: run.rounds, fightsFought: run.won ? run.fightsWon : run.fightsWon + 1 },
				{ player: player.speed, enemyMean: area.meanEnemySpeed },
				adventure.time
			);
			t += seconds;
			secondsByArea[area.key] += seconds;
			runs++;
			const paid = runRewards(enemies, run, area.entryCharExp);
			addRewards(totals, paid);
			gainStatExp(manager, paid.statExp);
			if (run.won) {
				completions[choice]++;
				hit(`clear:${area.key}`, t);
				if (area.areaIndex === AREAS_PER_ZONE - 1) {
					hit(`boss:${scenario.zones[area.zoneIndex].id}`, t);
				}
			} else {
				deaths++;
			}
			if (statsAtCap()) hit('stats:cap', t);
			// Re-decide as soon as stats change, so the policy sees its new odds
			if (PHYSICAL_STATS.some((s) => manager.getStatLevel(s) !== stats[s])) break;
		}
	}

	return {
		profile: profileId,
		seed: scenario.seed,
		endReason: allHit() ? 'done' : 'time-limit',
		endSeconds: t,
		statCap,
		milestones,
		finalStats: physical(manager),
		totals,
		runs,
		deaths,
		secondsByArea
	};
}

const minutes = (s: number | null) => (s === null ? '-' : (s / 60).toFixed(1));

export function formatProgression(result: ProgressionResult): string {
	const width = Math.max(...result.milestones.map((m) => m.label.length));
	const lines = result.milestones.map(
		(m) => `  ${m.label.padEnd(width)}  ${minutes(m.seconds).padStart(7)}`
	);
	const s = result.finalStats;
	const spent = Object.entries(result.secondsByArea)
		.filter(([, sec]) => sec > 0)
		.map(([key, sec]) => `${key} ${minutes(sec)}`)
		.join(', ');
	return [
		`Adventure progression from profile "${result.profile}" (seed ${result.seed}, stat cap ${result.statCap}): minutes of game time (- = not reached)`,
		...lines,
		`  ended: ${result.endReason === 'done' ? 'done' : 'TIME LIMIT'} at ${minutes(result.endSeconds)} min; ${result.runs} runs, ${result.deaths} deaths`,
		`  final stats: STR ${s.strength}  AGI ${s.agility}  WIL ${s.willpower}  END ${s.endurance}`,
		`  totals: char EXP ${result.totals.charExp.toFixed(0)}, AP ${result.totals.ap.toFixed(0)} (unspent: TODO, no character levels or AP tree yet)`,
		`  minutes by area: ${spent}`
	].join('\n');
}
