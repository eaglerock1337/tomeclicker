/**
 * Whole runs across retreats (0012 §30). Each run is played in two parts: the
 * real Game with an act-1 persona up to the adventure unlock, then the gear
 * progression with that Game as its purse, so levels, upgrades, Second Wind and
 * entry costs are bought with EXP the player has actually earned.
 *
 * The game's own formulas set every rate. Research and clicks during adventure
 * are paid at their expected rate, not cycle by cycle.
 *
 * Not modelled: time with the game closed, quests, meditation, overflow KP. The
 * player returns to the slot at once unless the policy's `attention` says otherwise.
 */

import { loadApUpgrades, type AdventureConfig } from '#lib/config/config-loader.ts';
import { addRegen, scaleCombatant } from '#lib/adventure/gear.ts';
import { milestoneEffects } from '#lib/config/milestones.ts';
import { ROAMING_BOSS_ID, splitStatExp, type Area } from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS, type Enemy } from '#lib/adventure/rewards.ts';
import { AREAS_PER_ZONE, worldAtRetreat } from '#lib/config/zones.ts';
import { Game } from '#lib/game.ts';
import type { AdventureManager } from '#lib/managers/adventure-manager.ts';
import { runPersona } from '#lib/sim/loop.ts';
import { PERSONAS } from '#lib/sim/personas.ts';
import { ACT_1 } from '#lib/sim/phases.ts';
import type { Persona } from '#lib/sim/types.ts';
import { estimateIncome } from '#lib/sim/policies/greedy.ts';
import { Arsenal } from '#lib/sim/adventure/arsenal.ts';
import {
	gearWorld,
	percentile,
	runGearProgression,
	type AreaStats,
	type Arrival,
	type GearWorld
} from '#lib/sim/adventure/gear-progression.ts';
import {
	kpEffects,
	type KpEffects,
	type RetreatConfig,
	type RetreatVariant
} from '#lib/sim/adventure/retreat-config.ts';
import type { ApPurchase } from '#lib/sim/adventure/spending.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';
import {
	calculateLevelPowerMultiplier,
	calculateMaxStatLevel,
	calculateStatExpRequired,
	calculateStatGainBoost
} from '#lib/utils/calculations.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

const KP_EXP = 'sim-kp-char-exp';
const KP_STAT_EXP = 'sim-kp-stat-exp';
const SECOND_WIND = 'second-wind';
/** One step of waiting at home for a level, seconds */
const REST_STEP = 60;
/** How fast the average of what adventuring pays follows the last run */
const NET_RATE_WEIGHT = 0.2;
const UNSEEN_RUN_SECONDS = 60;
const farmDefeatLimit = loadApUpgrades().cells['auto-farm'].effect.farmDefeatLimit!;

/** The game with this run's level cap and the knowledge tree's multipliers. */
class RetreatGame extends Game {
	constructor(readonly cap: number) {
		super('Sim');
	}

	override isAtLevelCap(): boolean {
		return this.level >= this.cap;
	}

	/** KP multipliers go in as owned upgrades, so the game's own formulas apply them. */
	applyKp(effects: KpEffects): void {
		const add = (id: string, effectType: string, effectValue: number) => {
			this.upgrades[id] = {
				...this.upgrades.breakthrough,
				id,
				effectType,
				effectValue,
				currentLevel: 1,
				maxLevel: 1
			} as Game['upgrades'][string];
		};
		add(KP_EXP, 'discipline', effects.charExp);
		add(KP_STAT_EXP, 'statGainMultiplier', effects.statExp);
		this.recalculateClickMultiplier();
	}
}

/** What survives a retreat (0012 §2, 0024 §2). */
interface Carried {
	arsenal: Arsenal;
	defeats: Record<string, number>;
	/** AP scalers open for good (0018) */
	learned: string[];
	/** Zones whose marathon is won */
	marathonsWon: Set<string>;
	/** KP ever earned */
	kp: number;
}

/** Hours from the start of the run, null if never. */
export interface RunSummary {
	run: number;
	/** Hours to the adventure unlock, where the arrivals' clock starts */
	openingHours: number;
	/** By area key; empty unless the gear policy records them */
	arrivals: Record<string, Arrival>;
	kpAtStart: number;
	kpAtEnd: number;
	done: boolean;
	hours: Record<Mark, number | null>;
	/** Hours at home: earning entries, and waiting for the level */
	refuelHours: number;
	restHours: number;
	/** Hours the slot stood empty, waiting for the player (policy.attention) */
	idleHours: number;
	areas: Record<string, AreaStats>;
	/** AP upgrades in the order bought */
	purchases: ApPurchase[];
	/** The worn gear when a mark fell: mean item level and expertise */
	gear: Partial<Record<Mark, { pieces: number; level: number; mastery: number }>>;
	/** Journey AP and EXP when the level and stats were met */
	apAtGate: number | null;
	expAtGate: number | null;
	discipline: number;
}

export const MARKS = [
	'adventure',
	'boss1',
	'roaming1',
	'level5',
	'stats25',
	'regained',
	'level6',
	'level7',
	'boss2',
	'statsCap',
	'ap',
	'exp',
	'retreat'
] as const;
export type Mark = (typeof MARKS)[number];

export interface RetreatWorld {
	gear: GearWorld;
	config: RetreatConfig;
	adventure: AdventureConfig;
	/** Openings already played, by what decides them */
	openings: Map<string, Opening>;
}

/** Stat EXP from one level to another. */
function statExpTo(level: number, target: number): number {
	let sum = 0;
	for (let l = level; l < target; l++) sum += calculateStatExpRequired(l);
	return sum;
}

/** What a won run pays on average, before every multiplier. */
function runPay(area: Area, fights: number): { statExp: number; charExp: number } {
	const total = area.spawns.reduce((sum, s) => sum + s.weight, 0);
	const statExp = ({ rewards }: Enemy) =>
		PHYSICAL_STATS.reduce((sum, s) => sum + (rewards.statExp[s] ?? 0), 0);
	const mean = (of: (enemy: Enemy) => number) =>
		area.spawns.reduce((sum, s) => sum + of(s.value) * s.weight, 0) / total;
	const { boss } = area;
	const all = (of: (enemy: Enemy) => number) =>
		boss ? mean(of) * (fights - 1) + of(boss) : mean(of) * fights;
	return { statExp: all(statExp), charExp: all((e) => e.rewards.charExp) };
}

export type Policy = RetreatConfig['policies'][number];

/** Where the opening left a game: all that the rest of the run reads. */
interface Opening {
	seconds: number;
	exp: number;
	journeyExp: number;
	level: number;
	upgrades: Record<string, number>;
}

/**
 * The run up to the adventure unlock, on the real Game with the persona's own
 * seed. Only crits vary there, so every seed of the run shares one opening.
 */
function playOpening(
	{ openings, config }: RetreatWorld,
	persona: Persona,
	cap: number,
	kp: KpEffects
): { game: RetreatGame; seconds: number } {
	const key = JSON.stringify([persona.id, cap, kp.charExp, kp.statExp, kp.startUpgrades]);
	const fresh = (upgrades: Record<string, number>) => {
		const game = new RetreatGame(cap);
		// What this many retreats give (0034 §3)
		const given = milestoneEffects(cap - config.firstLevelCap);
		game.level = given.startLevel;
		if (given.autoResearch) game.getAutoResearchUpgrade()!.currentLevel = 1;
		for (const [id, level] of Object.entries(upgrades)) game.upgrades[id].currentLevel = level;
		game.applyKp(kp);
		return game;
	};
	let opening = openings.get(key);
	if (!opening) {
		const game = fresh(kp.startUpgrades);
		const phase = {
			...ACT_1,
			levelCap: cap,
			isDone: (g: Game) => g.adventureModeUnlocked,
			maxSeconds: config.maxHours * 3600
		};
		const { endSeconds } = runPersona(persona, phase, { game });
		if (!game.adventureModeUnlocked) throw new Error(`${persona.id} never unlocks adventure`);
		const upgrades = Object.values(game.upgrades).filter(
			({ id }) => id !== KP_EXP && id !== KP_STAT_EXP
		);
		opening = {
			seconds: endSeconds,
			exp: game.exp,
			journeyExp: game.journeyExp,
			level: game.level,
			upgrades: Object.fromEntries(upgrades.map((u) => [u.id, u.currentLevel]))
		};
		openings.set(key, opening);
	}
	const game = fresh(opening.upgrades);
	game.exp = opening.exp;
	game.journeyExp = opening.journeyExp;
	game.level = opening.level;
	game.adventureModeUnlocked = true;
	game.recalculateClickMultiplier();
	return { game, seconds: opening.seconds };
}

const raised = new WeakMap<GearWorld, Map<number, GearWorld>>();

/** The gear world a run is played in, built once so that every seed shares its win-rate estimates. */
function gearWorldFor(first: GearWorld, run: number): GearWorld {
	if (run === 1) return first;
	let byRun = raised.get(first);
	if (!byRun) raised.set(first, (byRun = new Map()));
	let world = byRun.get(run);
	if (!world) {
		const { scenario, adventure, config, gear } = first;
		const zones = worldAtRetreat(scenario, run - 1).zones;
		byRun.set(run, (world = gearWorld({ ...scenario, zones }, adventure, config, gear)));
	}
	return world;
}

function playRun(
	world: RetreatWorld,
	variant: RetreatVariant,
	policy: Policy,
	seed: number,
	run: number,
	carried: Carried
): RunSummary {
	const { config } = world;
	const gear = gearWorldFor(world.gear, run);
	const { areas } = gear;
	const persona = PERSONAS.find((p) => p.id === policy.persona)!;
	const cap = config.firstLevelCap + run - 1;
	const statCap = calculateMaxStatLevel(cap);
	const firstCap = calculateMaxStatLevel(config.firstLevelCap);
	const gate = config.gates[Math.min(run, config.gates.length) - 1];
	const kpAtStart = carried.kp;
	let kp = kpEffects(config, variant, carried.kp);

	const hours = Object.fromEntries(MARKS.map((m) => [m, null])) as RunSummary['hours'];
	const { game, seconds: opening } = playOpening(world, persona, cap, kp);
	const runSeed = seed * 100 + run;
	const wornAt: RunSummary['gear'] = {};
	const mark = (id: Mark, t: number) => {
		if (hours[id] !== null) return;
		hours[id] = (opening + t) / 3600;
		const worn = carried.arsenal.worn();
		const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / (values.length || 1);
		wornAt[id] = {
			pieces: worn.length,
			level: mean(worn.map((w) => w.level)),
			mastery: mean(worn.map((w) => w.mastery ?? 0))
		};
	};
	mark('adventure', 0);

	const clicks = persona.input.clicksPerSec(Infinity, game) * persona.input.presenceFraction(game);
	let now = 0;
	let ap: AdventureManager;
	let levelNow = game.level;
	let levelSince = 0;
	let purchases: ApPurchase[] = [];
	let entry = 0;
	/** What adventuring pays, before the character EXP multiplier, a second. Starts high: go and see */
	let netRate = Infinity;
	const lastSeconds = new Map<number, number>();
	let refuel = 0;
	let rest = 0;
	let idle = 0;
	const { attention } = policy;
	const every = attention && 'every' in attention ? attention.every : null;
	/** Looks so far, when they come at fixed times */
	let visit = 0;
	/** Whether the player has looked since the last run ended, and so can buy */
	let present = true;
	let defeatsInARow = 0;
	/** Seconds until the player is there, from a moment that needs them */
	const untilBack = (t: number) => {
		if (!attention) return 0;
		if (every === null) return (attention as { delay: number }).delay;
		visit = Math.floor(t / every + 1e-9) + 1;
		return visit * every - t;
	};
	const farms = (level: number) => ap.getApUpgradeLevel('auto-farm') >= level;
	let apAtGate: number | null = null;
	let expAtGate: number | null = null;

	const charMultiplier = () =>
		calculateLevelPowerMultiplier(game.level) * game.getDisciplineMultiplier();
	const holdClicks = () => (clicks > 0 ? clicks + ap.getHoldRateBonus() : 0);
	const homeRate = () =>
		estimateIncome(game, holdClicks() * ap.getPracticeMultiplier(), ap.getResearchMultiplier());
	const clickRate = () =>
		holdClicks() *
		game.getClickValue() *
		(1 + game.critChance * game.critDamage) *
		ap.getPracticeMultiplier() *
		ap.getPracticeInRunMultiplier();

	/** Buys with everything above `held`, which stays out of the policy's sight. */
	const buyAbove = (held: number) => {
		const kept = Math.min(game.exp, held);
		game.exp -= kept;
		persona.policy.act(game, { t: now, effectiveClicksPerSec: holdClicks(), levelCap: cap });
		game.exp += kept;
	};
	const shop = () => {
		const wind = game.upgrades[SECOND_WIND];
		if (variant.secondWind && wind.currentLevel === 0 && game.level >= wind.minLevel!) {
			if (!game.purchaseUpgrade(SECOND_WIND)) {
				buyAbove(game.exp * (1 - config.savingSpendShare));
				return;
			}
		}
		buyAbove(game.isAtLevelCap() ? config.reserveEntries * entry * charMultiplier() : 0);
	};

	const gainKp = (amount: number) => {
		if (variant.kpAtRetreat) return;
		carried.kp += amount;
		if (!variant.spendBossKpNow) return;
		kp = kpEffects(config, variant, carried.kp);
		game.applyKp(kp);
	};

	const { arrivals, areas: areaStats } = runGearProgression(gear, policy.path, runSeed, true, {
		arsenal: carried.arsenal,
		levelCap: cap,
		maxHours: config.maxHours,
		farmRefineTarget: config.farmRefineTarget,
		statRate(i, stats) {
			const area = areas[i];
			const cap = calculateMaxStatLevel(game.level);
			const left = Object.fromEntries(PHYSICAL_STATS.map((s) => [s, statExpTo(stats[s], cap)]));
			const most = Math.max(1, ...Object.values(left));
			const pays = runPay(area, world.adventure.run.fights);
			const split = splitStatExp(pays.statExp, area.favouredStats, ap.getFavouredShare());
			const useful = PHYSICAL_STATS.reduce((sum, s) => sum + (split[s]! * left[s]) / most, 0);
			const short = Math.max(0, ap.getEntryCost(area.key) - pays.charExp) * charMultiplier();
			// Unseen areas look quick, so the player tries them once they are safe
			return useful / ((lastSeconds.get(i) ?? UNSEEN_RUN_SECONDS) + short / homeRate());
		},
		statExpMultiplier: () => calculateStatGainBoost(game.upgrades) * ap.getBestiaryMultiplier(),
		empower(player) {
			const strong = scaleCombatant(player, kp.combat);
			const { regen } = milestoneEffects(run - 1);
			if (regen) addRegen(strong, regen);
			return strong;
		},
		afterRun({ areaIndex, enemies, run: fought, seconds, t }) {
			lastSeconds.set(areaIndex, seconds);
			const { zoneId } = areas[areaIndex];
			for (const { id } of enemies.slice(0, fought.fightsWon)) {
				const key = `${zoneId}/${id}`;
				const first = !carried.defeats[key];
				carried.defeats[key] = (carried.defeats[key] ?? 0) + 1;
				if (id === 'boss') {
					mark(zoneId === areas[0].zoneId ? 'boss1' : 'boss2', t);
					if (first) gainKp(config.kp.zoneBoss[zoneId] ?? 0);
				} else if (id === ROAMING_BOSS_ID) {
					mark('roaming1', t);
					if (first) gainKp(config.kp.roamingBoss[zoneId] ?? 0);
				}
			}
		},
		hooks: {
			level: () => game.level,
			marathonsWon: carried.marathonsWon,
			isAllowed: (i) =>
				areas[i].zoneIndex < variant.openZones &&
				!(variant.skipBossRuns.includes(run) && areas[i].areaIndex === AREAS_PER_ZONE - 1),
			unlockWins: (wins) => Math.max(1, wins - kp.unlockWins),
			ap: {
				disciplineFactor: () => game.getDisciplineFactor(),
				apMultiplier: () => kp.ap,
				thenCheapest: variant.spendsLateAp ? config.thenCheapest : [],
				defeats: carried.defeats,
				learned: carried.learned,
				levelHours() {
					if (game.level !== levelNow) [levelNow, levelSince] = [game.level, now];
					return (now - levelSince) / 3600;
				}
			},
			started(spending) {
				ap = spending.manager;
				purchases = spending.purchases;
			},
			// With nothing left to train until the next level, go home if that levels sooner
			rest(stats) {
				const { level } = game;
				let waited = 0;
				const capped = PHYSICAL_STATS.every((s) => stats[s] >= calculateMaxStatLevel(level));
				const stayHome = () =>
					game.level < policy.homeUntilLevel ||
					(capped &&
						game.level === level &&
						!game.isAtLevelCap() &&
						homeRate() > netRate * charMultiplier() + clickRate());
				while (stayHome()) {
					const step = every === null ? REST_STEP : untilBack(now);
					game.addExp(homeRate() * step);
					waited += step;
					now += step;
					shop();
				}
				rest += waited;
				return waited;
			},
			pay(cost, t) {
				entry = cost;
				const price = cost * charMultiplier();
				let seconds = Math.max(0, price - game.exp) / homeRate();
				// Auto-farm's second level sets out by itself once research has paid
				if (seconds > 0 && !farms(2)) seconds += untilBack(t + seconds);
				game.addExp(seconds * homeRate());
				game.exp = Math.max(0, game.exp - price);
				refuel += seconds;
				return seconds;
			},
			earn({ charExp, refund, seconds }) {
				game.addExp(charExp * charMultiplier() + clickRate() * seconds);
				game.exp += refund * charMultiplier();
				const net = (charExp + refund - entry) / seconds;
				netRate = Number.isFinite(netRate) ? netRate + NET_RATE_WEIGHT * (net - netRate) : net;
				if (present) shop();
			},
			// Auto-farm's second level researches until the next entry is paid
			affords: (cost) => farms(2) || game.exp >= cost * charMultiplier(),
			looks(t) {
				if (every === null) return true;
				const looked = Math.floor(t / every + 1e-9);
				present = looked > visit;
				visit = Math.max(visit, looked);
				return present;
			},
			restarts(won) {
				defeatsInARow = won ? 0 : defeatsInARow + 1;
				if (!attention) return true;
				if (farms(2)) return defeatsInARow < farmDefeatLimit;
				return won && ap.hasAutoRetry();
			},
			idle(t, research = farms(1)) {
				const seconds = untilBack(t);
				// Auto-farm's first level hands an empty slot to research
				if (research) game.addExp(estimateIncome(game, 0, ap.getResearchMultiplier()) * seconds);
				else idle += seconds;
				shop();
				return seconds;
			},
			isDone(t, stats) {
				now = t;
				for (const level of [5, 6, 7] as const) if (game.level >= level) mark(`level${level}`, t);
				const lowest = Math.min(...PHYSICAL_STATS.map((s) => stats[s]));
				if (lowest >= firstCap) mark('stats25', t);
				if (hours.stats25 !== null && hours.level5 !== null && hours.boss1 !== null) {
					mark('regained', t);
				}
				if (lowest >= statCap) mark('statsCap', t);
				if (ap.getJourneyAp() >= gate.ap) mark('ap', t);
				if (game.journeyExp >= gate.exp) mark('exp', t);
				const ready = hours.statsCap !== null && game.isAtLevelCap();
				if (ready) {
					apAtGate ??= ap.getJourneyAp();
					expAtGate ??= game.journeyExp;
				}
				const done = ready && hours.ap !== null && hours.exp !== null;
				if (done) mark('retreat', t);
				return done;
			}
		}
	});

	const done = hours.retreat !== null;
	carried.kp = variant.kpAtRetreat
		? (variant.kpAtRetreat[run - 1] ?? variant.kpAtRetreat.at(-1)!)
		: carried.kp + config.kp.perRetreat[Math.min(run, config.kp.perRetreat.length) - 1];
	if (done) {
		const next = kpEffects(config, variant, carried.kp);
		carried.arsenal.retreat(next.firstKillsReturn);
	}
	return {
		run,
		openingHours: opening / 3600,
		arrivals,
		kpAtStart,
		kpAtEnd: carried.kp,
		done,
		hours,
		refuelHours: refuel / 3600,
		restHours: rest / 3600,
		idleHours: idle / 3600,
		areas: areaStats,
		purchases,
		gear: wornAt,
		apAtGate,
		expAtGate,
		discipline: game.upgrades.discipline.currentLevel
	};
}

/** One player's runs in a row; stops after a run that never meets its gate. */
export function playRuns(
	world: RetreatWorld,
	variant: RetreatVariant,
	policy: Policy,
	seed: number
): RunSummary[] {
	const { gear, config, adventure } = world;
	const carried: Carried = {
		arsenal: new Arsenal(
			gear.gear,
			gear.config,
			adventure,
			createSeededRng(seed),
			gear.gear.config.mastery.catchUp
		),
		defeats: {},
		learned: [],
		marathonsWon: new Set(),
		kp: 0
	};
	const runs: RunSummary[] = [];
	for (let run = 1; run <= (variant.runs ?? config.runs); run++) {
		const summary = playRun(world, variant, policy, seed, run, carried);
		runs.push(summary);
		if (!summary.done) break;
	}
	return runs;
}

export interface VariantResult {
	variant: string;
	path: Policy['path'];
	seeds: RunSummary[][];
}

const median = (values: (number | null)[]) =>
	percentile(
		values.map((v) => v ?? Infinity),
		0.5
	);
const hour = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '-');

/** One row per run: median hours from the start of that run. */
export function formatRetreats(results: VariantResult[]): string {
	const rows = results.flatMap(({ variant, path, seeds }) =>
		Array.from({ length: Math.max(...seeds.map((s) => s.length)) }, (_, i) => {
			const runs = seeds.flatMap((s) => (s[i] ? [s[i]] : []));
			const of = (field: (r: RunSummary) => number | null) => median(runs.map(field));
			const ends = runs.map((r) => r.hours.retreat ?? Infinity);
			return [
				variant,
				path,
				String(i + 1),
				`${of((r) => r.kpAtStart)}>${of((r) => r.kpAtEnd)}`,
				...MARKS.map((m) => hour(of((r) => r.hours[m]))),
				`${hour(percentile(ends, 0.1))}-${hour(percentile(ends, 0.9))}`,
				hour(of((r) => r.refuelHours)),
				hour(of((r) => r.restHours)),
				of((r) => r.apAtGate).toFixed(0),
				of((r) => r.expAtGate).toExponential(1),
				String(of((r) => r.discipline)),
				`${runs.filter((r) => r.done).length}/${seeds.length}`
			];
		})
	);
	return formatColumns(
		[
			'variant',
			'path',
			'run',
			'KP',
			...MARKS,
			'p10-p90',
			'refuel',
			'wait L',
			'AP then',
			'EXP then',
			'disc',
			'done'
		],
		rows
	);
}
