/**
 * The same journeys played in different ways (0031 round 2): who starts the next
 * run and when, which area they pick, and what AP goes on. A style is a retreat sim
 * player with a few settings changed; tests/sim/playstyles.yaml lists them.
 */

import { z } from 'zod';
import type { GearProgressionConfig } from '#lib/sim/adventure/gear-config.ts';
import { percentile, type AreaStats } from '#lib/sim/adventure/gear-progression.ts';
import {
	playRuns,
	type Mark,
	type Policy,
	type RetreatWorld,
	type RunSummary
} from '#lib/sim/adventure/retreat.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';

const chance = z.number().min(0).max(1);

const ConfigSchema = z
	.object({
		seeds: z.number().int().positive(),
		journeys: z.number().int().positive(),
		/** The retreat.yaml variant every style plays */
		variant: z.string(),
		styles: z
			.array(
				z
					.object({
						id: z.string(),
						/** What to read the row for */
						about: z.string(),
						/** Played only when asked for by id */
						extra: z.boolean().default(false),
						/** Over the first retreat.yaml policy; checked with the rest of them */
						player: z.record(z.string(), z.unknown()).default({}),
						/** Over the gear progression policy */
						choices: z
							.object({
								winRateThreshold: chance,
								pushAt: chance,
								farmOrder: z.enum(['stats', 'copies'])
							})
							.partial()
							.strict()
							.default({}),
						/** AP bought before the path's own list */
						apFirst: z
							.array(z.object({ id: z.string(), level: z.number().int().positive() }).strict())
							.default([]),
						/** False skips the path's list: the cheapest open upgrade each time */
						apList: z.boolean().default(true),
						/** Over gear.yaml's rules; checked by the gear sim's loader */
						gearOverrides: z.record(z.string(), z.unknown()).optional(),
						farmRefineTarget: z.number().int().positive().optional()
					})
					.strict()
			)
			.min(1)
	})
	.strict();

export type PlaystyleConfig = z.infer<typeof ConfigSchema>;
export type Playstyle = PlaystyleConfig['styles'][number];

export function loadPlaystyles(data: unknown): PlaystyleConfig {
	return ConfigSchema.parse(data);
}

/**
 * One style's journeys, a list for each seed.
 * @param world - built with the style's own gearOverrides
 */
export function playStyle(
	world: RetreatWorld,
	{ seeds, journeys, variant: variantId }: PlaystyleConfig,
	style: Playstyle,
	policy: Policy
): RunSummary[][] {
	const { gear, config } = world;
	const variant = config.variants.find((v) => v.id === variantId);
	if (!variant) throw new Error(`unknown variant ${variantId}`);
	const { scenario } = gear;
	const spending = scenario.progression.spending!;
	const list = [...style.apFirst, ...(style.apList ? spending[policy.path] : [])];
	const gearConfig: GearProgressionConfig = {
		...gear.config,
		policy: { ...gear.config.policy, ...style.choices }
	};
	const styled: RetreatWorld = {
		...world,
		config: {
			...config,
			farmRefineTarget: style.farmRefineTarget ?? config.farmRefineTarget,
			// Without a list everything is bought by price, the other cells included
			thenCheapest: style.apList
				? config.thenCheapest
				: [...new Set([...spending[policy.path].map(({ id }) => id), ...config.thenCheapest])]
		},
		gear: {
			...gear,
			config: gearConfig,
			scenario: {
				...scenario,
				progression: {
					...scenario.progression,
					spending: { ...spending, [policy.path]: list }
				}
			}
		}
	};
	return Array.from({ length: seeds }, (_, i) =>
		playRuns(styled, { ...variant, runs: journeys }, policy, scenario.seed + i)
	);
}

export interface StyleResult {
	style: string;
	path: Policy['path'];
	seeds: RunSummary[][];
}

const median = (values: (number | null | undefined)[]) =>
	percentile(
		values.map((v) => v ?? Infinity),
		0.5
	);
const fixed = (value: number, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '-');

/** Median hours from the start of each journey, and what the time went on. */
export function formatPace(results: StyleResult[]): string {
	const rows = results.flatMap(({ style, path, seeds }) =>
		Array.from({ length: Math.max(...seeds.map((s) => s.length)) }, (_, i) => {
			const runs = seeds.flatMap((s) => s[i] ?? []);
			const of = (field: (r: RunSummary) => number | null | undefined) => median(runs.map(field));
			const mark = (m: Mark) => fixed(of((r) => r.hours[m]));
			const opens = (key: string) =>
				fixed(of((r) => r.arrivals[key] && r.openingHours + r.arrivals[key].openSeconds / 3600));
			const ends = runs.map((r) => r.hours.retreat ?? Infinity);
			const total = (field: (a: AreaStats) => number) =>
				of((r) => Object.values(r.areas).reduce((sum, a) => sum + field(a), 0));
			return [
				style,
				path,
				String(i + 1),
				mark('adventure'),
				...[2, 3, 4, 5].map((n) => opens(`zone-1/area-${n}`)),
				mark('boss1'),
				opens('zone-2/area-1'),
				mark('level5'),
				mark('statsCap'),
				mark('ap'),
				mark('exp'),
				mark('retreat'),
				`${fixed(percentile(ends, 0.1))}-${fixed(percentile(ends, 0.9))}`,
				fixed(
					total((a) => a.runs),
					0
				),
				fixed(
					total((a) => a.runs - a.wins),
					0
				),
				fixed(of((r) => r.idleHours)),
				fixed(of((r) => r.refuelHours + r.restHours)),
				`${runs.filter((r) => r.done).length}/${seeds.length}`
			];
		})
	);
	return formatColumns(
		[
			'style',
			'path',
			'jrn',
			'unlock',
			'area 2',
			'area 3',
			'area 4',
			'area 5',
			'boss',
			'zone 2',
			'level 5',
			'stats',
			'AP',
			'EXP',
			'retreat',
			'p10-p90',
			'runs',
			'defeats',
			'empty',
			'home',
			'done'
		],
		rows
	);
}

/** Zone 1 area by area on the first journey: how ready the player is, and how it goes. */
export function formatAreas({ seeds }: StyleResult, zone = 'zone-1'): string {
	const runs = seeds.map((s) => s[0]);
	const keys = [...new Set(runs.flatMap((r) => Object.keys(r.areas)))]
		.filter((key) => key.startsWith(zone))
		.sort();
	return formatColumns(
		['area', 'stats', 'win% then', 'runs', 'win%', 'HP left%', 'defeats', 'hours'],
		keys.map((key) => {
			const at = runs.map((r) => r.arrivals[key]);
			const all = runs.flatMap((r) => r.areas[key] ?? []);
			const sum = (field: keyof AreaStats) => all.reduce((total, a) => total + a[field], 0);
			const each = (value: number) => value / runs.length;
			return [
				key,
				fixed(median(at.map((a) => a?.openStats))),
				fixed(median(at.map((a) => a && a.openRate * 100)), 0),
				fixed(each(sum('runs')), 0),
				fixed((sum('wins') / sum('runs')) * 100, 0),
				fixed((sum('hpShareOnWins') / sum('wins')) * 100, 0),
				fixed(each(sum('runs') - sum('wins'))),
				fixed(each(sum('seconds')) / 3600)
			];
		})
	);
}

/** Worn gear as each journey reaches a mark: pieces, mean item level and mean expertise. */
export function formatGear(results: StyleResult[], marks: readonly Mark[]): string {
	return formatColumns(
		['style', 'path', 'jrn', ...marks.map((m) => `${m}: pieces +level/expertise`)],
		results.flatMap(({ style, path, seeds }) =>
			Array.from({ length: Math.max(...seeds.map((s) => s.length)) }, (_, i) => {
				const runs = seeds.flatMap((s) => s[i] ?? []);
				return [
					style,
					path,
					String(i + 1),
					...marks.map((m) => {
						const of = (field: 'pieces' | 'level' | 'mastery') =>
							fixed(median(runs.map((r) => r.gear[m]?.[field])), 0);
						return `${of('pieces')} +${of('level')}/${of('mastery')}`;
					})
				];
			})
		)
	);
}
