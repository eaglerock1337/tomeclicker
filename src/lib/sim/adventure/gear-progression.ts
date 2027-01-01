/**
 * Adventure progression with gear over time (0024 Rollout slice 4): the same
 * loop as progression.ts, with an Arsenal that collects loot, refines, earns
 * mastery and re-equips, and a policy that also farms for copies. A baseline
 * runs the same policy with no items at all.
 */

import { resolveRun, type Combatant, type PhysicalStats } from '#lib/adventure/combat.ts';
import { areaLineup, runFights, withMarathons, worldAreas } from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS } from '#lib/adventure/rewards.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import { Arsenal } from '#lib/sim/adventure/arsenal.ts';
import { JEWELRY_SLOTS, type JewelrySlot } from '#lib/config/jewelry.ts';
import type { GearProgressionConfig, SimGear } from '#lib/sim/adventure/gear-config.ts';
import {
	runProgression,
	type JourneyHooks,
	type ProgressionHooks,
	type ProgressionMilestone
} from '#lib/sim/adventure/progression.ts';
import type { AdventurePath, Scenario, SimArea } from '#lib/sim/adventure/scenario.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

/** The player's gear when a milestone fell. */
export interface GearSnapshot {
	worn: number;
	minRefine: number;
	meanRefine: number;
	minMastery: number;
	meanMastery: number;
	jewelry: { id: string; slot: JewelrySlot; level: number }[];
	area: string;
	/** Estimated win rate where the player is farming */
	clearRate: number;
	/** Estimated win rate at the gate zone's area 1 */
	gateRate: number;
}

export type GearMilestone = ProgressionMilestone & { gear?: GearSnapshot };

export interface AreaStats {
	runs: number;
	wins: number;
	kills: number;
	seconds: number;
	/** HP left summed over won runs */
	hpOnWins: number;
	/** The same, each as a share of full HP */
	hpShareOnWins: number;
}

/** An area as the player finds it (policy.arrivalGoodRate). */
export interface Arrival {
	/** When it opened, and the win rate then */
	openSeconds: number;
	openRate: number;
	/** Mean level of the four stats then */
	openStats: number;
	/** When the win rate first reached arrivalGoodRate; null if never */
	goodSeconds: number | null;
}

export interface GearProgressionResult {
	/** By area key; empty unless policy.arrivalGoodRate is set */
	arrivals: Record<string, Arrival>;
	path: AdventurePath;
	seed: number;
	gear: boolean;
	endSeconds: number;
	milestones: GearMilestone[];
	areas: Record<string, AreaStats>;
	deaths: number;
	runs: number;
}

/** A spawn-weighted average enemy, what the loadout policy measures itself against. */
function typicalEnemy(area: SimArea): Combatant {
	const total = area.spawns.reduce((sum, s) => sum + s.weight, 0);
	const mean = (of: (enemy: Combatant) => number) =>
		area.spawns.reduce((sum, s) => sum + of(s.value) * s.weight, 0) / total;
	return {
		maxHp: mean((e) => e.maxHp),
		attack: mean((e) => e.attack),
		defense: mean((e) => e.defense),
		speed: mean((e) => e.speed)
	};
}

/** A combat block on a geometric grid, so near-equal builds share one estimate. */
export function roundBlock(player: Combatant, step: number): Combatant {
	const round = (v: number) => (v > 0 ? step ** Math.round(Math.log(v) / Math.log(step)) : v);
	return {
		...player,
		maxHp: round(player.maxHp),
		attack: round(player.attack),
		defense: round(player.defense),
		speed: round(player.speed),
		...(player.offhand?.type === 'weapon' && {
			offhand: { ...player.offhand, followUpAttack: round(player.offhand.followUpAttack) }
		})
	};
}

/**
 * Win rates for rounded blocks. One fixed seed and no run history in the key or
 * the value, so sharing it between seeds and paths can't change any result.
 */
export function createEstimator(
	areas: SimArea[],
	seed: number,
	adventure: AdventureConfig,
	policy: GearProgressionConfig['policy']
): (index: number, player: Combatant) => number {
	const cache = new Map<string, number>();
	const lineups = areas.map((a) => areaLineup(a, runFights(a, adventure)));
	return (index, player) => {
		const block = roundBlock(player, policy.estimateStep);
		const key = `${index}|${JSON.stringify(block)}`;
		let rate = cache.get(key);
		if (rate === undefined) {
			const rng = createSeededRng(seed);
			let wins = 0;
			for (let i = 0; i < policy.estimateRuns; i++) {
				const enemies = lineups[index](rng);
				const options = { log: false, fights: enemies.length };
				wins += Number(resolveRun(block, enemies, rng, adventure, options).won);
			}
			rate = wins / policy.estimateRuns;
			cache.set(key, rate);
		}
		return rate;
	};
}

export interface GearWorld {
	scenario: Scenario;
	adventure: AdventureConfig;
	config: GearProgressionConfig;
	gear: SimGear;
	areas: SimArea[];
	estimate: (index: number, player: Combatant) => number;
}

export function gearWorld(
	scenario: Scenario,
	adventure: AdventureConfig,
	config: GearProgressionConfig,
	gear: SimGear
): GearWorld {
	// Enemies take their shield or offhand from what they drop (0023), the sim's sets included
	const rules = { gear: gear.config, adventure };
	const areas = withMarathons(scenario, worldAreas(scenario, rules), rules);
	const estimate = createEstimator(areas, scenario.seed, adventure, config.policy);
	return { scenario, adventure, config, gear, areas, estimate };
}

function gearMilestones({ config, gear, scenario }: GearWorld, arsenal: Arsenal) {
	const list: { milestone: ProgressionMilestone; reached: () => boolean }[] = [];
	const add = (id: string, label: string, reached: () => boolean) =>
		list.push({ milestone: { id, label, seconds: null }, reached });
	add('item:first', 'first item', () => arsenal.items.size > 0);
	add('jewelry:first', 'first jewelry', () => arsenal.jewelry.size > 0);
	for (const zone of gear.byZone.keys()) {
		add(`set:${zone}`, `${zone} full set`, () => arsenal.hasSet(zone, () => true));
		for (const n of config.setSteps.refine) {
			add(`set:${zone}:+${n}`, `${zone} set +${n}`, () =>
				arsenal.hasSet(zone, (p) => p.level >= n)
			);
		}
		for (const n of config.setSteps.mastery) {
			add(`set:${zone}:m${n}`, `${zone} set mastery ${n}`, () =>
				arsenal.hasSet(zone, (p) => p.mastery >= n)
			);
		}
	}
	scenario.zones.slice(1).forEach((zone) => {
		add(`wins:${zone.id}`, `${config.zoneWins} wins in ${zone.id}`, () => false);
	});
	add(
		`gate:${config.gate.zone}`,
		`${config.gate.zone} gate ${config.gate.winRate * 100}%`,
		() => false
	);
	return list;
}

/** One run of a longer game (retreat.ts): gear from earlier runs and what the knowledge tree adds. */
export interface GearJourney {
	arsenal: Arsenal;
	hooks: JourneyHooks;
	/** The run's level cap */
	levelCap: number;
	maxHours: number;
	/** Farm copies up to this refine before stat EXP */
	farmRefineTarget: number;
	/** How good an area is for the stats still short, to compare areas */
	statRate(index: number, stats: PhysicalStats): number;
	/** Every source of stat EXP but gear and AP */
	statExpMultiplier(): number;
	/** The player's block with permanent bonuses */
	empower(player: Combatant): Combatant;
	afterRun: ProgressionHooks['afterRun'];
}

export function runGearProgression(
	world: GearWorld,
	path: AdventurePath,
	seed: number,
	withGear = true,
	journey?: GearJourney
): GearProgressionResult {
	const { scenario, adventure, config, areas, estimate } = world;
	const { policy } = config;
	const farmRefineTarget = journey?.farmRefineTarget ?? policy.farmRefineTarget;
	const arsenal =
		journey?.arsenal ?? new Arsenal(world.gear, config, adventure, createSeededRng(seed));
	const fighter = (now: PhysicalStats) => {
		const player = arsenal.combatant(now);
		return journey?.empower(player) ?? player;
	};
	const gearOnly = withGear ? gearMilestones(world, arsenal) : [];
	const gateArea = areas.findIndex((a) => a.zoneId === config.gate.zone && a.areaIndex === 0);
	if (gateArea < 0) throw new Error(`unknown gate zone ${config.gate.zone}`);
	const perArea: Record<string, AreaStats> = {};
	const zoneWins: Record<string, number> = {};
	const arrivals: Record<string, Arrival> = {};
	let clock = 0;
	const trackArrivals = (player: Combatant, open: readonly number[] = []) => {
		const good = policy.arrivalGoodRate;
		if (good === undefined) return;
		for (const i of open) {
			arrivals[areas[i].key] ??= {
				openSeconds: clock,
				openRate: estimate(i, player),
				openStats: PHYSICAL_STATS.reduce((sum, s) => sum + stats![s], 0) / PHYSICAL_STATS.length,
				goodSeconds: null
			};
		}
		areas.forEach((area, i) => {
			const arrival = arrivals[area.key];
			if (arrival?.goodSeconds === null && estimate(i, player) >= good) arrival.goodSeconds = clock;
		});
	};
	const loot = createSeededRng(seed);
	let target = 0;
	let equipped = '';
	let stats: PhysicalStats | undefined;

	/** Re-decides the loadout only when something it depends on has moved. */
	const dress = (now: PhysicalStats) => {
		stats = now;
		const key = `${arsenal.version}|${target}|${PHYSICAL_STATS.map((s) => now[s]).join(',')}`;
		if (key === equipped) return;
		arsenal.equip(now, typicalEnemy(areas[target]));
		equipped = key;
	};

	const hooks: ProgressionHooks = {
		areas,
		milestones: gearOnly.map((g) => g.milestone),
		combatant(now) {
			dress(now);
			return fighter(now);
		},
		choose({ open, stats: now, isUseful, isUnlocking }) {
			dress(now);
			const player = fighter(now);
			trackArrivals(player, open);
			const rates = new Map<number, number>();
			const rate = (i: number) => {
				let got = rates.get(i);
				if (got === undefined) rates.set(i, (got = estimate(i, player)));
				return got;
			};
			const safe = (i: number) => rate(i) >= policy.winRateThreshold;
			// A waiting marathon is pushed like a new area; it is no place to farm
			const marathon = open.find((i) => areas[i].marathon);
			if (marathon !== undefined && rate(marathon) >= (policy.pushAt ?? policy.winRateThreshold)) {
				return (target = marathon);
			}
			const deepest = open.filter((i) => i !== marathon).reverse();
			// Copies the area gives toward items still under the farming target
			const need = (i: number) => {
				const area = areas[i];
				const weight = area.spawns.reduce((sum, s) => sum + s.weight, 0);
				return area.spawns.reduce(
					(sum, s) =>
						sum + (s.weight / weight) * arsenal.need(area.zoneId, s.value.id, farmRefineTarget),
					0
				);
			};
			const farm = withGear
				? deepest
						.map((i) => ({ i, need: need(i) }))
						.filter((a) => a.need > 0)
						.sort((a, b) => b.need - a.need || b.i - a.i)
						.map((a) => a.i)
				: [];
			// Push first (unlocks, then stat EXP or copies as the policy says), then the
			// deepest safe area (boss jewelry), else the best odds, deeper on ties
			const useful = deepest.filter(isUseful);
			if (journey) {
				const rates = new Map(useful.map((i) => [i, journey.statRate(i, now)]));
				useful.sort((a, b) => rates.get(b)! - rates.get(a)!);
			}
			const wanted =
				policy.farmOrder === 'stats'
					? [...useful, ...farm]
					: [...deepest.filter(isUnlocking), ...farm, ...useful];
			const next = deepest.find(isUnlocking);
			const pushes =
				policy.pushAt !== undefined && next !== undefined && rate(next) >= policy.pushAt;
			target = pushes
				? next
				: (wanted.find(safe) ??
					deepest.find(safe) ??
					deepest.reduceRight((best, i) => (rate(i) >= rate(best) ? i : best)));
			return target;
		},
		statExpMultiplier: () =>
			(journey?.statExpMultiplier() ?? config.statExpMultiplier) * (1 + arsenal.economy().statExp),
		journey: journey?.hooks,
		afterRun(outcome) {
			const { areaIndex, enemies, run, seconds, t, milestones } = outcome;
			journey?.afterRun(outcome);
			const area = areas[areaIndex];
			const tally = (perArea[area.key] ??= {
				runs: 0,
				wins: 0,
				kills: 0,
				seconds: 0,
				hpOnWins: 0,
				hpShareOnWins: 0
			});
			tally.runs++;
			tally.kills += run.fightsWon;
			tally.seconds += seconds;
			if (run.won) {
				tally.wins++;
				tally.hpOnWins += run.hpLeft;
				tally.hpShareOnWins += run.hpLeft / fighter(stats!).maxHp;
				zoneWins[area.zoneId] = (zoneWins[area.zoneId] ?? 0) + 1;
			}
			if (withGear) {
				arsenal.collect(Math.floor(loot.next('spawns') * 2 ** 32), area.zoneId, enemies, run);
			}
			// Gear just changed, and the run's stats just moved: dress for the snapshot
			dress(stats!);
			for (const { milestone, reached } of gearOnly) {
				if (milestone.seconds === null && reached()) milestone.seconds = t;
			}
			const player = fighter(stats!);
			clock = t;
			trackArrivals(player);
			const gateRate = estimate(gateArea, player);
			for (const m of milestones as GearMilestone[]) {
				if (m.seconds === null) {
					const [kind, zone] = m.id.split(':');
					if (
						(kind === 'wins' && (zoneWins[zone] ?? 0) >= config.zoneWins) ||
						(kind === 'gate' && gateRate >= config.gate.winRate)
					) {
						m.seconds = t;
					}
				}
				if (m.seconds !== null && !m.gear) {
					m.gear = snapshot(arsenal, area.key, estimate(areaIndex, player), gateRate);
				}
			}
		}
	};

	const result = runProgression(
		{
			...scenario,
			seed,
			characterLevel: journey?.levelCap ?? scenario.characterLevel,
			progression: {
				...scenario.progression,
				winRateThreshold: policy.winRateThreshold,
				runsPerDecision: policy.runsPerDecision,
				maxHours: journey?.maxHours ?? (withGear ? config.maxHours : config.baselineMaxHours)
			}
		},
		adventure,
		config.startProfile,
		path,
		hooks
	);
	return {
		path,
		seed,
		gear: withGear,
		endSeconds: result.endSeconds,
		milestones: result.milestones,
		areas: perArea,
		arrivals,
		deaths: result.deaths,
		runs: result.runs
	};
}

function snapshot(
	arsenal: Arsenal,
	area: string,
	clearRate: number,
	gateRate: number
): GearSnapshot {
	const worn = arsenal.worn();
	const refine = worn.map((w) => w.level);
	const mastery = worn.map((w) => w.mastery ?? 0);
	const min = (v: number[]) => (v.length ? Math.min(...v) : 0);
	const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
	return {
		worn: worn.length,
		minRefine: min(refine),
		meanRefine: mean(refine),
		minMastery: min(mastery),
		meanMastery: mean(mastery),
		jewelry: arsenal
			.wornJewelry()
			.map(({ item, level }) => ({ id: item.id, slot: item.slot, level })),
		area,
		clearRate,
		gateRate
	};
}

/** Linear-interpolated percentile; never-reached sorts last as Infinity. */
export function percentile(values: readonly number[], p: number): number {
	const sorted = [...values].sort((a, b) => a - b);
	const at = (sorted.length - 1) * p;
	const low = sorted[Math.floor(at)];
	const high = sorted[Math.ceil(at)];
	return low === high ? low : low + (high - low) * (at - Math.floor(at));
}

export interface MilestoneSummary {
	id: string;
	label: string;
	reached: number;
	seeds: number;
	/** Seconds; null where that percentile of seeds never got there */
	p10: number | null;
	median: number | null;
	p90: number | null;
	/** Medians over the seeds that reached it */
	gear: (Omit<GearSnapshot, 'area' | 'jewelry'> & { jewelry: Record<JewelrySlot, number> }) | null;
}

export function summarizeMilestones(results: GearProgressionResult[]): MilestoneSummary[] {
	const median = (v: number[]) => percentile(v, 0.5);
	return results[0].milestones.map(({ id, label }) => {
		const all = results.map((r) => r.milestones.find((m) => m.id === id)!);
		const times = all.map((m) => m.seconds ?? Infinity);
		const snaps = all.flatMap((m) => (m.gear ? [m.gear] : []));
		const at = (p: number) => {
			const value = percentile(times, p);
			return Number.isFinite(value) ? value : null;
		};
		const field = (of: (s: GearSnapshot) => number) => median(snaps.map(of));
		return {
			id,
			label,
			reached: times.filter(Number.isFinite).length,
			seeds: results.length,
			p10: at(0.1),
			median: at(0.5),
			p90: at(0.9),
			gear: snaps.length
				? {
						worn: field((s) => s.worn),
						minRefine: field((s) => s.minRefine),
						meanRefine: field((s) => s.meanRefine),
						minMastery: field((s) => s.minMastery),
						meanMastery: field((s) => s.meanMastery),
						// Levels worn in each slot kind, two rings added together
						jewelry: Object.fromEntries(
							JEWELRY_SLOTS.map((slot) => [
								slot,
								field((s) => s.jewelry.reduce((sum, j) => sum + (j.slot === slot ? j.level : 0), 0))
							])
						) as Record<JewelrySlot, number>,
						clearRate: field((s) => s.clearRate),
						gateRate: field((s) => s.gateRate)
					}
				: null
		};
	});
}

/** Per area, all seeds pooled. */
export function summarizeAreas(results: GearProgressionResult[]) {
	const keys = [...new Set(results.flatMap((r) => Object.keys(r.areas)))].sort();
	return keys.map((key) => {
		const total = { runs: 0, wins: 0, kills: 0, seconds: 0, hpOnWins: 0, hpShareOnWins: 0 };
		for (const stats of results.flatMap((r) => (r.areas[key] ? [r.areas[key]] : []))) {
			for (const field of Object.keys(total) as (keyof AreaStats)[]) total[field] += stats[field];
		}
		return {
			area: key,
			runs: total.runs,
			winRate: total.wins / total.runs,
			meanRunSeconds: total.seconds / total.runs,
			meanHpLeftOnWin: total.wins ? total.hpOnWins / total.wins : null,
			meanHpShareOnWin: total.wins ? total.hpShareOnWins / total.wins : null,
			deaths: total.runs - total.wins,
			killsPerHour: (total.kills / total.seconds) * 3600
		};
	});
}

const hours = (s: number | null) => (s === null ? '-' : (s / 3600).toFixed(2));
const pct = (r: number) => (r * 100).toFixed(0);

export function formatGearSummary(
	path: AdventurePath,
	gear: GearProgressionResult[],
	baseline: GearProgressionResult[]
): string {
	const base = new Map(summarizeMilestones(baseline).map((m) => [m.id, m]));
	const milestones = summarizeMilestones(gear).map((m) => {
		const g = m.gear;
		return [
			m.label,
			`${m.reached}/${m.seeds}`,
			hours(m.p10),
			hours(m.median),
			hours(m.p90),
			base.has(m.id) ? hours(base.get(m.id)!.median) : '',
			g ? `${g.worn.toFixed(0)}` : '',
			g ? `${g.minRefine.toFixed(0)}/${g.meanRefine.toFixed(0)}` : '',
			g ? `${g.minMastery.toFixed(0)}/${g.meanMastery.toFixed(0)}` : '',
			g ? JEWELRY_SLOTS.map((slot) => g.jewelry[slot].toFixed(0)).join('/') : '',
			g ? pct(g.clearRate) : '',
			g ? pct(g.gateRate) : ''
		];
	});
	const baseAreas = new Map(summarizeAreas(baseline).map((a) => [a.area, a]));
	const areaRows = summarizeAreas(gear).map((a) => {
		const b = baseAreas.get(a.area);
		return [
			a.area,
			String(a.runs),
			a.meanRunSeconds.toFixed(0),
			pct(a.winRate),
			a.meanHpLeftOnWin?.toFixed(0) ?? '-',
			String(a.deaths),
			a.killsPerHour.toFixed(0),
			b ? b.meanRunSeconds.toFixed(0) : '-',
			b ? pct(b.winRate) : '-',
			b ? b.killsPerHour.toFixed(0) : '-'
		];
	});
	return [
		`path ${path} · ${gear.length} seeds · hours of game time (- = not reached); worn set and jewelry are medians when it fell`,
		formatColumns(
			[
				'milestone',
				'seeds',
				'p10',
				'median',
				'p90',
				'no gear',
				'worn',
				'refine min/mean',
				'mastery min/mean',
				'amu/ring/chm',
				'farm%',
				'gate%'
			],
			milestones
		),
		'',
		formatColumns(
			[
				'area',
				'runs',
				'run s',
				'win%',
				'HP left',
				'deaths',
				'kills/h',
				'no gear run s',
				'win%',
				'kills/h'
			],
			areaRows
		)
	].join('\n');
}
