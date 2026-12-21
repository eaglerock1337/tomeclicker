/**
 * Per-area economy table (design 0014, for 0006 §11): for each player stat
 * profile and each area, the win rate, run time and what an hour of repeated
 * runs pays. Every cell uses the scenario seed, so a change to one area or
 * constant moves only the numbers it touches.
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import { estimateAdventure, type AdventureEstimate } from '#lib/adventure/estimate.ts';
import { areaLineup, simAreas, type Scenario } from '#lib/sim/adventure/scenario.ts';

export interface AreaRow {
	profile: string;
	area: string;
	winRate: number;
	meanSeconds: number;
	runsPerHour: number;
	perHour: AdventureEstimate['perHour'];
}

export function areaTable(scenario: Scenario, adventure: AdventureConfig): AreaRow[] {
	const areas = simAreas(scenario, adventure);
	return scenario.profiles.flatMap((profile) =>
		areas.map((area) => {
			const e = estimateAdventure(
				profile.stats,
				areaLineup(area, adventure.run.fights),
				scenario.seed,
				adventure,
				{
					runs: scenario.table.runs,
					entryCharExp: area.entryCharExp,
					meanEnemySpeed: area.meanEnemySpeed
				}
			);
			return {
				profile: profile.id,
				area: area.key,
				winRate: e.winRate,
				meanSeconds: e.meanSeconds,
				runsPerHour: e.runsPerHour,
				perHour: e.perHour
			};
		})
	);
}

/** Right-aligned columns, the first left-aligned, as the act-1 table does. */
export function formatColumns(header: string[], rows: string[][]): string {
	const widths = header.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)));
	const fmt = (row: string[]) =>
		row.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
	return [fmt(header), widths.map((w) => '-'.repeat(w)).join('  '), ...rows.map(fmt)].join('\n');
}

/** Compact big numbers: 950, 12.3k, 4.5M. */
export function compact(n: number): string {
	const abs = Math.abs(n);
	if (abs >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
	if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
	if (abs >= 1e4) return `${(n / 1e3).toFixed(1)}k`;
	return n.toFixed(0);
}

export function formatAreaTable(rows: AreaRow[]): string {
	const header = [
		'Profile / area',
		'Win%',
		'Run s',
		'Runs/h',
		'STR/h',
		'AGI/h',
		'WIL/h',
		'END/h',
		'CharEXP/h',
		'AP/h'
	];
	const body = rows.map((r) => [
		`${r.profile}  ${r.area}`,
		(r.winRate * 100).toFixed(1),
		r.meanSeconds.toFixed(0),
		r.runsPerHour.toFixed(1),
		compact(r.perHour.statExp.strength),
		compact(r.perHour.statExp.agility),
		compact(r.perHour.statExp.willpower),
		compact(r.perHour.statExp.endurance),
		compact(r.perHour.charExp),
		compact(r.perHour.ap)
	]);
	return [
		'Adventure areas: per profile, repeated runs of one area (stat EXP / char EXP / AP per hour of game time)',
		formatColumns(header, body)
	].join('\n');
}
