/**
 * Per-area power thresholds and stat sensitivity (design 0014, for the
 * scaling pass in design/drafts/adventure-scaling.md §3 and §16).
 *
 * A uniform player (all four stats at level L, no gear) is swept upward per
 * area until its run win rate first reaches the low and the high mark, then
 * the run time is read at the high level and a few levels above it. The sweep
 * builds the player straight from stats, not through the stat cap or any
 * progression, so it may go past the cap; cells above it are flagged instead.
 *
 * Concentration (draft §8, superseded in part by 0006 §12) is a sim-only
 * multiplier M on attack, defense and speed, not HP. It is applied to the
 * whole run, prepare and recover included, as a player who holds for the
 * whole run would get it. The click meter itself is not implemented.
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import { type Combatant, type PhysicalStats } from '#lib/adventure/combat.ts';
import { unarmedCombatant } from '#lib/adventure/gear.ts';
import { estimateAdventure } from '#lib/adventure/estimate.ts';
import { PHYSICAL_STATS, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { StatsManager } from '#lib/managers/stats-manager.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';
import { areaLineup, simAreas, type Scenario, type SimArea } from '#lib/sim/adventure/scenario.ts';

/** Concentration: ×M on attack, defense and speed, HP untouched (draft §8). */
export function withConcentration(player: Combatant, m: number): Combatant {
	return {
		maxHp: player.maxHp,
		attack: player.attack * m,
		defense: player.defense * m,
		speed: player.speed * m
	};
}

export function uniformStats(level: number): PhysicalStats {
	return { strength: level, agility: level, willpower: level, endurance: level };
}

/** The highest stat level run 1 can reach: the game's own cap at the scenario's character level. */
export function scenarioStatCap(scenario: Scenario): number {
	const manager = new StatsManager(
		{
			...uniformStats(1),
			intelligence: 0,
			wisdom: 0,
			strengthExp: 0,
			agilityExp: 0,
			willpowerExp: 0,
			enduranceExp: 0,
			intelligenceExp: 0,
			wisdomExp: 0
		},
		{ getCharacterLevel: () => scenario.characterLevel }
	);
	return manager.getMaxStatLevel('strength');
}

export interface Outcome {
	winRate: number;
	meanSeconds: number;
}

/** One cell: the scenario's seed and table run count, so cells differ only by what they change. */
export function evaluate(
	area: SimArea,
	stats: PhysicalStats,
	concentration: number,
	scenario: Scenario,
	adventure: AdventureConfig
): Outcome {
	const player = withConcentration(unarmedCombatant(stats, adventure), concentration);
	const e = estimateAdventure(
		stats,
		areaLineup(area, adventure.run.fights),
		scenario.seed,
		adventure,
		{ runs: scenario.table.runs, meanEnemySpeed: area.meanEnemySpeed, player }
	);
	return { winRate: e.winRate, meanSeconds: e.meanSeconds };
}

export interface ThresholdRow {
	area: string;
	/** First level at the low / high win rate, null if not reached by maxLevel */
	lowLevel: number | null;
	highLevel: number | null;
	/** Mean run seconds at the high level, then at each plusLevels offset above it */
	secondsAtHigh: number | null;
	secondsPlus: { plus: number; seconds: number | null }[];
}

export interface ThresholdTable {
	concentration: number;
	statCap: number;
	lowWinRate: number;
	highWinRate: number;
	rows: ThresholdRow[];
}

export function thresholdTable(
	scenario: Scenario,
	adventure: AdventureConfig,
	concentration: number
): ThresholdTable {
	const cfg = scenario.thresholds;
	const rows = simAreas(scenario, adventure).map((area): ThresholdRow => {
		let lowLevel: number | null = null;
		let highLevel: number | null = null;
		for (let level = 1; level <= cfg.maxLevel && highLevel === null; level++) {
			const { winRate } = evaluate(area, uniformStats(level), concentration, scenario, adventure);
			if (lowLevel === null && winRate >= cfg.lowWinRate) lowLevel = level;
			if (winRate >= cfg.highWinRate) highLevel = level;
		}
		const secondsAt = (level: number | null) =>
			level === null
				? null
				: evaluate(area, uniformStats(level), concentration, scenario, adventure).meanSeconds;
		return {
			area: area.key,
			lowLevel,
			highLevel,
			secondsAtHigh: secondsAt(highLevel),
			secondsPlus: cfg.plusLevels.map((plus) => ({
				plus,
				seconds: secondsAt(highLevel === null ? null : highLevel + plus)
			}))
		};
	});
	return {
		concentration,
		statCap: scenarioStatCap(scenario),
		lowWinRate: cfg.lowWinRate,
		highWinRate: cfg.highWinRate,
		rows
	};
}

const minutes = (s: number | null) => (s === null ? '-' : `${(s / 60).toFixed(1)} min`);

export function formatThresholdTable(table: ThresholdTable): string {
	const pct = (x: number) => `${Math.round(x * 100)}%`;
	const level = (l: number | null) => (l === null ? '-' : l > table.statCap ? `${l}*` : `${l}`);
	const plus = table.rows[0]?.secondsPlus ?? [];
	const header = [
		'Area',
		`${pct(table.lowWinRate)} win`,
		`${pct(table.highWinRate)} win`,
		`Run time at ${pct(table.highWinRate)}`,
		...plus.map((p) => `+${p.plus} levels`)
	];
	const body = table.rows.map((r) => [
		r.area,
		level(r.lowLevel),
		level(r.highLevel),
		minutes(r.secondsAtHigh),
		...r.secondsPlus.map((p) => minutes(p.seconds))
	]);
	return [
		`Area thresholds, Concentration x${table.concentration.toFixed(1)}: first uniform stat level L (all four, no gear) reaching each run win rate (* = above the run-1 stat cap of ${table.statCap}; - = not reached)`,
		formatColumns(header, body)
	].join('\n');
}

export interface SensitivityRow {
	area: string;
	level: number;
	bump: number;
	base: Outcome;
	/** Per stat: the outcome with that stat raised by `bump` */
	bumped: Record<PhysicalStat, Outcome>;
}

export function sensitivityTable(scenario: Scenario, adventure: AdventureConfig): SensitivityRow[] {
	const { bump, cases } = scenario.sensitivity;
	const areas = simAreas(scenario, adventure);
	return cases.map(({ area: key, level }) => {
		const area = areas.find((a) => a.key === key);
		if (!area) throw new Error(`sensitivity: unknown area ${key}`);
		const run = (stats: PhysicalStats) => evaluate(area, stats, 1, scenario, adventure);
		return {
			area: key,
			level,
			bump,
			base: run(uniformStats(level)),
			bumped: Object.fromEntries(
				PHYSICAL_STATS.map((s) => [s, run({ ...uniformStats(level), [s]: level + bump })])
			) as Record<PhysicalStat, Outcome>
		};
	});
}

export function formatSensitivity(rows: SensitivityRow[]): string {
	const header = [
		'Start point',
		'Base',
		...PHYSICAL_STATS.map((s) => `+${rows[0]?.bump ?? 0} ${s}`)
	];
	const cell = (o: Outcome) => `${(o.winRate * 100).toFixed(0)}%, ${o.meanSeconds.toFixed(0)} s`;
	const body = rows.map((r) => [
		`${r.area}, all ${r.level}`,
		cell(r.base),
		...PHYSICAL_STATS.map((s) => cell(r.bumped[s]))
	]);
	const deltas = rows.map((r) => [
		`${r.area}, all ${r.level} (delta vs base)`,
		'',
		...PHYSICAL_STATS.map((s) => {
			const dw = (r.bumped[s].winRate - r.base.winRate) * 100;
			const dt = r.bumped[s].meanSeconds - r.base.meanSeconds;
			return `${dw >= 0 ? '+' : ''}${dw.toFixed(0)} pt, ${dt >= 0 ? '+' : ''}${dt.toFixed(0)} s`;
		})
	]);
	return [
		'Stat sensitivity: one stat raised from an all-equal start (win rate, mean run seconds)',
		formatColumns(header, [...body, ...deltas])
	].join('\n');
}
