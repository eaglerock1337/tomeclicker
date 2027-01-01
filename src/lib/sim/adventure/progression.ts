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
 * Not simulated:
 * - character levels: the level is fixed at the scenario's characterLevel,
 *   which sets the stat cap; character EXP is only totalled
 * - entry affordability: assume ample EXP, including for auto-retries
 * - death's "back to Research" (0006 §8a): after a death the policy just
 *   sets out again, with no Research time in between
 * - area unlocks resetting at retreat, focus runs, bestiary bonuses, loot
 *
 * Loot and gear plug in through ProgressionHooks (gear-progression.ts). Without
 * hooks the player is unarmed throughout. The retreat sim's `journey` hooks add
 * character levels, a purse that pays for entries, and which zones are open.
 */

import type { Stats } from '#lib/game.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import {
	resolveRun,
	type Combatant,
	type PhysicalStats,
	type RunResult
} from '#lib/adventure/combat.ts';
import { unarmedCombatant } from '#lib/adventure/gear.ts';
import { estimateAdventure } from '#lib/adventure/estimate.ts';
import {
	PHYSICAL_STATS,
	addRewards,
	emptyRewards,
	runRewards,
	type RunRewards
} from '#lib/adventure/rewards.ts';
import { runFights, splitStatExp, withMarathons } from '#lib/adventure/areas.ts';
import {
	defeatRecoverSeconds,
	prepareSeconds,
	recoverSeconds,
	roundSeconds,
	runSeconds
} from '#lib/adventure/time.ts';
import { calculateMaxStatLevel } from '#lib/utils/calculations.ts';
import { StatsManager } from '#lib/managers/stats-manager.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import {
	AREAS_PER_ZONE,
	areaLineup,
	profileStats,
	simAreas,
	simRules,
	type AdventurePath,
	type Scenario,
	type SimArea
} from '#lib/sim/adventure/scenario.ts';
import { AdventureSpending, type ApEconomy, type ApPurchase } from '#lib/sim/adventure/spending.ts';

export interface ProgressionMilestone {
	id: string;
	label: string;
	/** Game seconds when it was first reached, null if never */
	seconds: number | null;
	apEarned?: number;
	apBalance?: number;
}

/** What a full journey adds to a progression (retreat.ts): levels, EXP and an end of its own. */
export interface JourneyHooks {
	/** Character level now; the scenario's characterLevel is then only the run's cap */
	level(): number;
	/** Whether the player ever sets out for this area */
	isAllowed(index: number): boolean;
	/** Wins that open the next area, from what the AP grid leaves */
	unlockWins(wins: number): number;
	ap: ApEconomy;
	/** Zones whose marathon is won, carried through retreats (0027) */
	marathonsWon: Set<string>;
	started(spending: AdventureSpending): void;
	/** Game seconds spent at home before the next decision */
	rest(stats: PhysicalStats): number;
	/** Pays the entry (before the character EXP multiplier) at `t`; returns seconds spent earning it */
	pay(entry: number, t: number): number;
	/** Whether a run that starts by itself can pay its entry. The slot stands empty otherwise */
	affords(entry: number): boolean;
	/** Whether the player looks at the game during a run that ends at `t` */
	looks(t: number): boolean;
	/** Whether the next run starts by itself after this one */
	restarts(won: boolean): boolean;
	/**
	 * Seconds from a finished run at `t` until the player is back to start something.
	 * @param research - the game has put research in the empty slot
	 */
	idle(t: number, research?: boolean): number;
	/** A finished run's character EXP before the multiplier, with the entry's refund */
	earn(outcome: { charExp: number; refund: number; seconds: number }): void;
	isDone(t: number, stats: PhysicalStats): boolean;
}

/** What gear changes in a progression: who fights, where, and what a run leaves behind. */
export interface ProgressionHooks {
	/** The world's areas, with enemy traits from these hooks' own drops */
	areas: SimArea[];
	/** Extra milestones; the hooks stamp their `seconds` themselves, in afterRun */
	milestones: ProgressionMilestone[];
	combatant(stats: PhysicalStats): Combatant;
	choose(context: {
		open: number[];
		stats: PhysicalStats;
		/** Still pays something without gear: the next unlock, or stat EXP below the cap */
		isUseful(index: number): boolean;
		/** Its wins still count toward opening the next area */
		isUnlocking(index: number): boolean;
	}): number;
	statExpMultiplier(): number;
	journey?: JourneyHooks;
	afterRun(outcome: {
		areaIndex: number;
		enemies: ReturnType<ReturnType<typeof areaLineup>>;
		run: RunResult;
		seconds: number;
		/** Game seconds at the run's end */
		t: number;
		/** Every milestone, the run's own already stamped */
		milestones: ProgressionMilestone[];
	}): void;
}

export interface ProgressionResult {
	profile: string;
	path: AdventurePath;
	seed: number;
	endReason: 'done' | 'time-limit';
	endSeconds: number;
	statCap: number;
	milestones: ProgressionMilestone[];
	finalStats: PhysicalStats;
	totals: RunRewards;
	runs: number;
	deaths: number;
	apSpent: number;
	apBalance: number;
	purchases: ApPurchase[];
	defeatRecoverySeconds: number;
	defeatRecoverySecondsSaved: number;
	quickMarchSecondsSaved: number;
	longHaulSecondsSaved: number;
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
	profileId: string,
	path: AdventurePath = 'none',
	hooks?: ProgressionHooks
): ProgressionResult {
	const policy = scenario.progression;
	const journey = hooks?.journey;
	const manager = new StatsManager(startingStats(profileStats(scenario, profileId)), {
		getCharacterLevel: () => journey?.level() ?? scenario.characterLevel
	});
	const statCap = calculateMaxStatLevel(scenario.characterLevel);
	// Marathons come after the areas, so an area's index is as before
	const areas =
		hooks?.areas ??
		withMarathons(scenario, simAreas(scenario, adventure), simRules(scenario, adventure));
	const lineups = areas.map((a) => areaLineup(a, runFights(a, adventure)));
	// Runs meet the roaming boss once its zone boss has fallen (0006 §8a). Win
	// estimates leave it out: whoever beat the zone boss beats it nearly every time
	const roamed = areas.map((a) =>
		areaLineup(a, runFights(a, adventure), scenario.rules.roamingBossChance)
	);
	const won = journey?.marathonsWon ?? new Set<string>();
	const hasMarathon = (zoneIndex: number) => scenario.zones[zoneIndex].marathon !== undefined;
	const roams = (i: number) => {
		const { zoneId, zoneIndex, marathon } = areas[i];
		if (marathon) return false;
		if (hasMarathon(zoneIndex)) return won.has(zoneId);
		return areas.some((a, j) => a.boss && a.zoneIndex === zoneIndex && completions[j] > 0);
	};
	const completions = areas.map(() => 0);
	const milestones = [...milestoneList(areas, scenario, statCap), ...(hooks?.milestones ?? [])];
	const hit = (id: string, t: number) => {
		const m = milestones.find((x) => x.id === id);
		if (m && m.seconds === null) {
			m.seconds = t;
			if (id.startsWith('boss:')) {
				m.apEarned = totals.ap;
				m.apBalance = spending?.manager.getAp() ?? totals.ap;
			}
		}
	};
	const secondsByArea: Record<string, number> = Object.fromEntries(areas.map((a) => [a.key, 0]));
	const totals = emptyRewards();
	const rng = createSeededRng(scenario.seed);
	const spending =
		path === 'none'
			? null
			: new AdventureSpending(scenario, adventure, () => physical(manager), path, rng, journey?.ap);
	if (spending) journey?.started(spending);
	const ap = spending?.manager;
	const maxSeconds = policy.maxHours * 3600;
	/** The area that keeps repeating by itself while nobody looks */
	let held: number | null = null;
	const winRates = new Map<string, number>();
	let t = 0;
	let runs = 0;
	let deaths = 0;
	let defeatRecoverySeconds = 0;
	let defeatRecoverySecondsSaved = 0;
	let quickMarchSecondsSaved = 0;
	let longHaulSecondsSaved = 0;

	const statsAtCap = () => PHYSICAL_STATS.every((s) => manager.getStatLevel(s) >= statCap);
	const unlockAt = () => {
		const wins = ap?.getUnlockCompletions() ?? scenario.rules.areaUnlockCompletions;
		return journey?.unlockWins(wins) ?? wins;
	};
	// Area i is open when it's the first area, or the previous one has enough
	// wins; a zone's area 1 opens on the previous zone's first boss kill.
	// With a marathon (0027): it opens on the boss area's wins, holds the zone's
	// other areas until it is won, and the next zone waits for it
	const marathonOpen = (zoneId: string) =>
		areas.some(
			(a, j) => a.boss && a.zoneId === zoneId && !won.has(zoneId) && completions[j] >= unlockAt()
		) && areas.some((a) => a.marathon && a.zoneId === zoneId);
	const isOpen = (i: number) => {
		const { zoneId, zoneIndex, areaIndex, marathon } = areas[i];
		if (marathon) return marathonOpen(zoneId);
		if (areaIndex < AREAS_PER_ZONE - 1 && marathonOpen(zoneId)) return false;
		if (i === 0) return true;
		if (areaIndex > 0) return completions[i - 1] >= unlockAt();
		if (!hasMarathon(zoneIndex - 1)) return completions[i - 1] > 0;
		return won.has(areas[i - 1].zoneId) && completions[i - 1] >= unlockAt();
	};
	const winRate = (i: number, stats: PhysicalStats) => {
		const key = `${i}|${PHYSICAL_STATS.map((s) => stats[s]).join(',')}`;
		let rate = winRates.get(key);
		if (rate === undefined) {
			rate = estimateAdventure(stats, lineups[i], scenario.seed, adventure, {
				runs: policy.estimateRuns,
				fights: runFights(areas[i], adventure),
				meanEnemySpeed: areas[i].meanEnemySpeed
			}).winRate;
			winRates.set(key, rate);
		}
		return rate;
	};
	// Still pays something the player needs: the next unlock, a first clear, or stat EXP below the cap
	const isUseful = (i: number) =>
		completions[i] < unlockAt() ||
		areas[i].favouredStats.some(
			(s) => manager.getStatLevel(s) < manager.getMaxStatLevel('strength')
		);
	const allHit = () =>
		journey?.isDone(t, physical(manager)) ?? milestones.every((m) => m.seconds !== null);

	while (t < maxSeconds && !allHit()) {
		const stats = physical(manager);
		if (held === null) t += journey?.rest(stats) ?? 0;
		const open = areas.map((_, i) => i).filter((i) => isOpen(i) && (journey?.isAllowed(i) ?? true));
		const greedy = () => {
			const rates = new Map(open.map((i) => [i, winRate(i, stats)]));
			const safe = open.filter((i) => rates.get(i)! >= policy.winRateThreshold);
			const safeUseful = safe.filter(isUseful);
			// Deepest safe area that's still useful, else deepest safe one, else the best odds (deeper on ties)
			return (
				safeUseful.at(-1) ??
				safe.at(-1) ??
				open.reduce((best, i) => (rates.get(i)! >= rates.get(best)! ? i : best))
			);
		};
		const isUnlocking = (i: number) => completions[i] < unlockAt();
		const choice: number =
			held ?? (hooks ? hooks.choose({ open, stats, isUseful, isUnlocking }) : greedy());
		const area: SimArea = areas[choice];
		if (area.zoneIndex > 0) hit(`enter:${scenario.zones[area.zoneIndex].id}`, t);

		const unarmed = unarmedCombatant(stats, adventure);
		for (let r = 0; r < policy.runsPerDecision && t < maxSeconds; r++) {
			// Gear can change between runs, so ask again for each
			const player = hooks?.combatant(stats) ?? unarmed;
			const enemies = (roams(choice) ? roamed : lineups)[choice](rng);
			const run = resolveRun(player, enemies, rng, adventure, {
				log: false,
				fights: enemies.length
			});
			const speeds = { player: player.speed, enemyMean: area.meanEnemySpeed };
			const time = adventure.time;
			const entry = ap?.getEntryCost(area.key) ?? area.entryCharExp;
			if (held !== null && journey && !journey.affords(entry)) {
				// The game goes to research when auto-retry can't pay
				t += journey.idle(t, true);
				held = null;
				break;
			}
			t += journey?.pay(entry, t) ?? 0;
			const paid = runRewards(enemies, run, entry);
			const charExp = paid.charExp + entry;
			let refund = 0;
			const gearStatExp = hooks?.statExpMultiplier() ?? 1;
			let seconds = runSeconds(run, speeds, time);
			let bought = false;
			const alone = journey ? !journey.looks(t + seconds) : false;
			if (spending && ap) {
				const { phase, clickedPhaseSeconds, recoverCutAdd } = ap.getApTravelEffects();
				const prepare = prepareSeconds(speeds, time, phase);
				const marchPrepare = spending.marchedSeconds(prepare, clickedPhaseSeconds);
				const fightEnd = marchPrepare + run.rounds * roundSeconds(player.speed, time);
				quickMarchSecondsSaved += prepare - marchPrepare;

				const statMultiplier = ap.getApStatExpMultiplier();
				const totalStatExp = PHYSICAL_STATS.reduce((sum, stat) => sum + paid.statExp[stat], 0);
				const split = splitStatExp(totalStatExp, area.favouredStats, ap.getFavouredShare());
				for (const stat of PHYSICAL_STATS)
					paid.statExp[stat] = (split[stat] ?? 0) * statMultiplier * gearStatExp;
				paid.ap *= ap.getApMultiplier();
				if (run.won) refund = ap.getEntryRefund(area.key, rng);
				paid.charExp += refund;
				gainStatExp(manager, paid.statExp);

				if (run.won) {
					const recover = recoverSeconds(speeds, time, phase);
					const levelChanged = PHYSICAL_STATS.some((s) => manager.getStatLevel(s) !== stats[s]);
					// Assume ample entry EXP. Only auto-retry a win inside the current farming batch.
					// The reporting horizon doesn't change the player's decision to repeat.
					const repeats =
						ap.hasAutoRetry() && (alone || (!levelChanged && r + 1 < policy.runsPerDecision));
					const cut = repeats ? recover * recoverCutAdd : 0;
					const marchReturn = spending.marchedSeconds(recover - cut, clickedPhaseSeconds);
					longHaulSecondsSaved += cut;
					quickMarchSecondsSaved += recover - cut - marchReturn;
					seconds = fightEnd + marchReturn;
					bought = spending.settle(paid.ap, area.key, repeats ? 'repeat' : 'won', t + seconds);
				} else {
					// The fatal blow opens the recovery scaler before recovery starts.
					bought = spending.settle(0, area.key, 'lost', t + fightEnd);
					const { defeatDecay } = ap.getApTravelEffects();
					const recovery = defeatRecoverSeconds(speeds, time, phase, defeatDecay);
					defeatRecoverySeconds += recovery;
					defeatRecoverySecondsSaved += defeatRecoverSeconds(speeds, time, phase) - recovery;
					seconds = fightEnd + recovery;
				}
			} else {
				for (const stat of PHYSICAL_STATS) paid.statExp[stat] *= gearStatExp;
				gainStatExp(manager, paid.statExp);
				if (!run.won) defeatRecoverySeconds += defeatRecoverSeconds(speeds, time);
			}
			t += seconds;
			journey?.earn({ charExp, refund, seconds });
			secondsByArea[area.key] += seconds;
			runs++;
			addRewards(totals, paid);
			if (run.won) {
				completions[choice]++;
				if (area.marathon) won.add(area.zoneId);
				hit(`clear:${area.key}`, t);
				if (area.areaIndex === AREAS_PER_ZONE - 1) {
					hit(`boss:${scenario.zones[area.zoneIndex].id}`, t);
				}
			} else {
				deaths++;
			}
			if (statsAtCap()) hit('stats:cap', t);
			hooks?.afterRun({ areaIndex: choice, enemies, run, seconds, t, milestones });
			const marched: boolean = run.won && area.marathon !== undefined;
			const restarts: boolean = !marched && (journey?.restarts(run.won) ?? true);
			if (!restarts) t += journey?.idle(t) ?? 0;
			held = alone && restarts ? choice : null;
			// Re-decide as soon as stats change, so the policy sees its new odds
			if (marched || bought || PHYSICAL_STATS.some((s) => manager.getStatLevel(s) !== stats[s])) {
				break;
			}
		}
	}

	return {
		profile: profileId,
		path,
		seed: scenario.seed,
		endReason: allHit() ? 'done' : 'time-limit',
		endSeconds: t,
		statCap,
		milestones,
		finalStats: physical(manager),
		totals,
		runs,
		deaths,
		apSpent: spending?.purchases.reduce((sum, p) => sum + p.cost, 0) ?? 0,
		apBalance: ap?.getAp() ?? totals.ap,
		purchases: spending?.purchases ?? [],
		defeatRecoverySeconds,
		defeatRecoverySecondsSaved,
		quickMarchSecondsSaved,
		longHaulSecondsSaved,
		secondsByArea
	};
}

const minutes = (s: number | null) => (s === null ? '-' : (s / 60).toFixed(1));

export function formatProgression(result: ProgressionResult): string {
	const width = Math.max(...result.milestones.map((m) => m.label.length));
	const lines = result.milestones.map(
		(m) =>
			`  ${m.label.padEnd(width)}  ${minutes(m.seconds).padStart(7)}` +
			(m.apEarned === undefined
				? ''
				: `  (${m.apEarned.toFixed(0)} AP earned, ${m.apBalance?.toFixed(0)} available)`)
	);
	const s = result.finalStats;
	const spent = Object.entries(result.secondsByArea)
		.filter(([, sec]) => sec > 0)
		.map(([key, sec]) => `${key} ${minutes(sec)}`)
		.join(', ');
	return [
		`Adventure progression from profile "${result.profile}" (${result.path}, seed ${result.seed}, stat cap ${result.statCap}): minutes of game time (- = not reached)`,
		...lines,
		`  ended: ${result.endReason === 'done' ? 'done' : 'TIME LIMIT'} at ${minutes(result.endSeconds)} min; ${result.runs} runs, ${result.deaths} deaths`,
		`  final stats: STR ${s.strength}  AGI ${s.agility}  WIL ${s.willpower}  END ${s.endurance}`,
		`  totals: net base char EXP ${result.totals.charExp.toFixed(0)} (ample entry EXP assumed), AP ${result.totals.ap.toFixed(0)} earned, ${result.apSpent} spent, ${result.apBalance.toFixed(2)} available`,
		`  defeat recovery: ${minutes(result.defeatRecoverySeconds)} min, ${result.defeatRecoverySecondsSaved.toFixed(1)} s saved by the scaler`,
		`  Quick March saved ${result.quickMarchSecondsSaved.toFixed(1)} s, Long Haul saved ${result.longHaulSecondsSaved.toFixed(1)} s`,
		...result.purchases.map(
			(p) =>
				`  AP purchase at ${minutes(p.seconds)} min: ${p.id} level ${p.level} for ${p.cost} AP (${p.balance.toFixed(2)} left)`
		),
		`  minutes by area: ${spent}`
	].join('\n');
}
