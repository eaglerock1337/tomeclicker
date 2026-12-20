/**
 * Offhand and damage-range sim (design 0023, numbers in
 * design/drafts/0023-numbers.md): compares loadouts at fixed stats on paired
 * seeds, through the real combat core. The sim builds real Combatants (with
 * damageRange and offhand, kind speed and damage multipliers applied to their
 * speed and attack) and calls resolveRun and runSeconds, so a rule change in
 * combat.ts moves these numbers. Everything in the scenario is a sim knob, not
 * live balance.
 */

import { z } from 'zod';
import type { AreaEnemy, Area } from '#lib/adventure/areas.ts';
import {
	combatantFromStats,
	resolveRun,
	type Combatant,
	type PhysicalStats
} from '#lib/adventure/combat.ts';
import { applyGear, gearBonuses, type EquippedGear } from '#lib/adventure/gear.ts';
import { runSeconds } from '#lib/adventure/time.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { GearConfig, GearItem } from '#lib/config/gear.ts';
import { areaLineup, simAreas, type Scenario } from '#lib/sim/adventure/scenario.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

const share = z.number().min(0).max(1);
const positiveInt = z.number().int().positive();
const Kind = z
	.object({ speed: z.number().positive(), damage: z.number().positive(), range: share })
	.strict();
const KindName = z.string().min(1);

const Loadout = z
	.object({
		id: z.string().min(1),
		main: z.object({ item: z.string(), kind: KindName }).strict().optional(),
		off: z
			.object({
				item: z.string(),
				type: z.enum(['shield', 'weapon']),
				held: z.enum(['offhandOnly', 'eitherHand']).default('offhandOnly'),
				attackShare: z.number().positive().default(1)
			})
			.strict()
			.optional()
	})
	.strict();

const Rules = z
	.object({
		/** Per-hit damage rolls: every combatant gets its kind's range */
		range: z.boolean(),
		/** Kind speed and damage multipliers on the wearer */
		kinds: z.boolean(),
		/** Shield bands, parry and the offhand itself */
		offhand: z.boolean(),
		/** Follow-up hits (parry and shield stay on) */
		followUps: z.boolean(),
		/** Enemies carry the kind and offhand their drops imply */
		enemyTraits: z.boolean()
	})
	.strict();

const OffhandScenarioSchema = z
	.object({
		seed: z.number().int().min(0),
		runs: z.object({ farm: positiveInt, sweep: positiveInt }).strict(),
		clearsNeeded: positiveInt,
		kinds: z.record(z.string(), Kind),
		offhand: z
			.object({
				shield: z.object({ deflect: share, block: share, blockShare: share }).strict(),
				weapon: z.object({ parry: share, parryShare: share }).strict(),
				followUpBase: z.object({ offhandOnly: share, eitherHand: share }).strict(),
				followUpStrengthShare: share
			})
			.strict(),
		gearOverrides: z
			.record(
				z.string(),
				z
					.object({
						base: z
							.object({
								maxHp: z.number(),
								attack: z.number(),
								defense: z.number(),
								speed: z.number()
							})
							.partial()
							.strict()
					})
					.strict()
			)
			.default({}),
		enemyTraits: z
			.record(
				z.string(),
				z
					.object({ kind: KindName.optional(), offhand: z.enum(['shield', 'weapon']).optional() })
					.strict()
			)
			.default({}),
		rulesets: z.record(z.string(), Rules),
		tables: z.array(z.string()).min(1),
		loadouts: z.array(Loadout).min(1),
		roles: z.object({ survival: z.string(), speed: z.string() }).strict(),
		areas: z
			.array(
				z
					.object({
						id: z.string(),
						gearLevel: positiveInt,
						armor: z.array(z.string()),
						farm: z.array(z.number().positive()),
						sweep: z
							.object({
								from: z.number().positive(),
								to: z.number().positive(),
								step: z.number().positive()
							})
							.strict()
							.optional()
					})
					.strict()
			)
			.min(1),
		thresholds: z.array(z.number().gt(0).lt(1)).min(1)
	})
	.strict()
	.superRefine((s, ctx) => {
		const bad = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: 'custom', path, message });
		const ids = new Set(s.loadouts.map((l) => l.id));
		for (const role of ['survival', 'speed'] as const) {
			if (!ids.has(s.roles[role])) bad(['roles', role], `unknown loadout ${s.roles[role]}`);
		}
		s.tables.forEach((name, i) => {
			if (!Object.hasOwn(s.rulesets, name)) bad(['tables', i], `unknown ruleset ${name}`);
		});
		const kinds = (name: string | undefined, path: (string | number)[]) => {
			if (name !== undefined && !Object.hasOwn(s.kinds, name)) bad(path, `unknown kind ${name}`);
		};
		s.loadouts.forEach((l, i) => kinds(l.main?.kind, ['loadouts', i, 'main', 'kind']));
		for (const [key, trait] of Object.entries(s.enemyTraits))
			kinds(trait.kind, ['enemyTraits', key]);
		if (!Object.hasOwn(s.kinds, 'normal')) bad(['kinds'], 'the normal kind is required');
	});

export type OffhandScenario = z.infer<typeof OffhandScenarioSchema>;
export type OffhandRules = z.infer<typeof Rules>;
export type OffhandLoadout = z.infer<typeof Loadout>;
type AreaCase = OffhandScenario['areas'][number];

/** @throws {Error} naming each bad path */
export function loadOffhandScenario(data: unknown): OffhandScenario {
	const result = OffhandScenarioSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid offhand scenario: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

function item(gear: GearConfig, scenario: OffhandScenario, id: string): GearItem {
	const found = gear.items.find((candidate) => candidate.id === id);
	if (!found) throw new Error(`unknown gear item ${id}`);
	const override = scenario.gearOverrides[id];
	return override ? { ...found, base: { ...found.base, ...override.base } } : found;
}

function ruleset(scenario: OffhandScenario, name: string): OffhandRules {
	if (!Object.hasOwn(scenario.rulesets, name)) throw new Error(`unknown ruleset ${name}`);
	return scenario.rulesets[name];
}

/**
 * The player at uniform stat level L, wearing `armor` and the loadout's hands
 * at gearLevel. Under a ruleset with every knob off the result is exactly
 * what applyGear gives: no damageRange, no offhand. Like the draft sim, every
 * worn piece's stats (an off-hand weapon's attack included) apply to the
 * player's own stats; the off-hand weapon's attack also feeds its follow-ups.
 */
export function buildPlayer(
	level: number,
	loadout: OffhandLoadout,
	areaCase: Pick<AreaCase, 'gearLevel' | 'armor'>,
	scenario: OffhandScenario,
	gear: GearConfig,
	adventure: AdventureConfig,
	rules: OffhandRules
): Combatant {
	const stats: PhysicalStats = {
		strength: level,
		agility: level,
		willpower: level,
		endurance: level
	};
	const unarmed = combatantFromStats(stats, adventure.combat);
	const wear = (id: string): EquippedGear => ({
		item: item(gear, scenario, id),
		level: areaCase.gearLevel
	});
	const bonuses = gearBonuses(
		[
			...areaCase.armor.map(wear),
			...[loadout.main?.item, loadout.off?.item].filter((id) => id !== undefined).map(wear)
		],
		gear
	);
	const player = applyGear(unarmed, bonuses);
	const kind = scenario.kinds[loadout.main?.kind ?? 'normal'];
	const out: Combatant = { ...player };
	if (rules.kinds) {
		out.speed *= kind.speed;
		out.attack *= kind.damage;
	}
	if (rules.range) out.damageRange = kind.range;
	const off = loadout.off;
	if (rules.offhand && off) {
		if (off.type === 'shield') {
			const { deflect, block, blockShare } = scenario.offhand.shield;
			out.offhand = { type: 'shield', deflectChance: deflect, blockChance: block, blockShare };
		} else {
			const { parry, parryShare } = scenario.offhand.weapon;
			const growth = 1 + gear.growthPerLevel * (areaCase.gearLevel - 1);
			const offAttack =
				growth * (item(gear, scenario, off.item).base.attack ?? 0) * off.attackShare;
			const strengthAttack = scenario.offhand.followUpStrengthShare * unarmed.attack;
			out.offhand = {
				type: 'weapon',
				followUpBase: scenario.offhand.followUpBase[off.held],
				followUps: rules.followUps,
				followUpAttack:
					(strengthAttack + offAttack) *
					(1 + bonuses.percent.attack) *
					(rules.kinds ? kind.damage : 1),
				parryChance: parry,
				parryShare
			};
		}
	}
	return out;
}

/**
 * An enemy under the ruleset. Enemy speed is authored and no kind changes it;
 * the kind's damage multiplier and range apply, and an offhand from its drop
 * (a weapon offhand's follow-up attack is half the enemy's attack).
 */
export function buildEnemy(
	zoneId: string,
	enemy: AreaEnemy,
	scenario: OffhandScenario,
	rules: OffhandRules
): AreaEnemy {
	const trait = rules.enemyTraits ? scenario.enemyTraits[`${zoneId}/${enemy.id}`] : undefined;
	const kind = scenario.kinds[trait?.kind ?? 'normal'];
	const out: AreaEnemy = { ...enemy };
	if (rules.kinds) out.attack *= kind.damage;
	if (rules.range) out.damageRange = kind.range;
	if (rules.offhand && trait?.offhand === 'shield') {
		const { deflect, block, blockShare } = scenario.offhand.shield;
		out.offhand = { type: 'shield', deflectChance: deflect, blockChance: block, blockShare };
	} else if (rules.offhand && trait?.offhand === 'weapon') {
		const { parry, parryShare } = scenario.offhand.weapon;
		out.offhand = {
			type: 'weapon',
			followUpBase: scenario.offhand.followUpBase.offhandOnly,
			followUps: rules.followUps,
			followUpAttack: scenario.offhand.followUpStrengthShare * out.attack,
			parryChance: parry,
			parryShare
		};
	}
	return out;
}

/** The area with every enemy (boss included) built under the ruleset. */
export function buildArea(area: Area, scenario: OffhandScenario, rules: OffhandRules): Area {
	const build = (enemy: AreaEnemy) => buildEnemy(area.zoneId, enemy, scenario, rules);
	return {
		...area,
		spawns: area.spawns.map(({ value, weight }) => ({ value: build(value), weight })),
		boss: area.boss && build(area.boss)
	};
}

export interface CellResult {
	loadout: string;
	level: number;
	runs: number;
	clears: number;
	clearRate: number;
	/** Mean seconds per run, failures and their longer recovery included */
	meanSeconds: number;
	/** Total seconds over total clears: what one clear costs when failed runs are paid for too; null with no clear */
	secondsPerClear: number | null;
	/** secondsPerClear x clearsNeeded: the gate to the next area */
	secondsForClears: number | null;
}

/**
 * Every loadout on the same runs: run i uses seed + i for its lineup and its
 * fight rolls, whatever the loadout, so differences are the loadouts' own.
 */
export function compareLoadouts(
	scenario: OffhandScenario,
	gear: GearConfig,
	adventure: AdventureConfig,
	area: Area,
	areaCase: AreaCase,
	rules: OffhandRules,
	level: number,
	runs: number,
	loadouts: readonly OffhandLoadout[] = scenario.loadouts
): CellResult[] {
	const built = buildArea(area, scenario, rules);
	const lineup = areaLineup(built, adventure.run.fights);
	const rows = loadouts.map((loadout) => ({
		loadout: loadout.id,
		player: buildPlayer(level, loadout, areaCase, scenario, gear, adventure, rules),
		clears: 0,
		seconds: 0
	}));
	for (let i = 0; i < runs; i++) {
		const runSeed = scenario.seed + i;
		const enemies = lineup(createSeededRng(runSeed));
		for (const row of rows) {
			const run = resolveRun(row.player, enemies, createSeededRng(runSeed), adventure, {
				log: false
			});
			row.clears += Number(run.won);
			row.seconds += runSeconds(
				run,
				{ player: row.player.speed, enemyMean: area.meanEnemySpeed },
				adventure.time
			);
		}
	}
	return rows.map(({ loadout, clears, seconds }) => {
		const perClear = clears ? seconds / clears : null;
		return {
			loadout,
			level,
			runs,
			clears,
			clearRate: clears / runs,
			meanSeconds: seconds / runs,
			secondsPerClear: perClear,
			secondsForClears: perClear === null ? null : perClear * scenario.clearsNeeded
		};
	});
}

export interface Thresholds {
	loadout: string;
	/** First swept stat level at each target clear rate; null if never reached */
	levels: Record<string, number | null>;
}

/** First stat level on the sweep grid at or above each target clear rate, per loadout. */
export function boundaryThresholds(
	scenario: OffhandScenario,
	gear: GearConfig,
	adventure: AdventureConfig,
	area: Area,
	areaCase: AreaCase,
	rules: OffhandRules
): Thresholds[] {
	const sweep = areaCase.sweep;
	if (!sweep) return [];
	const found = scenario.loadouts.map((loadout) => ({
		loadout: loadout.id,
		levels: Object.fromEntries(
			scenario.thresholds.map((target) => [String(target), null])
		) as Record<string, number | null>
	}));
	const open = new Set(found.map((row) => row.loadout));
	const steps = Math.floor((sweep.to - sweep.from) / sweep.step + 1e-9);
	for (let k = 0; k <= steps && open.size; k++) {
		const level = sweep.from + k * sweep.step;
		const cells = compareLoadouts(
			scenario,
			gear,
			adventure,
			area,
			areaCase,
			rules,
			level,
			scenario.runs.sweep,
			scenario.loadouts.filter(({ id }) => open.has(id))
		);
		for (const cell of cells) {
			const row = found.find(({ loadout }) => loadout === cell.loadout)!;
			for (const target of scenario.thresholds) {
				if (row.levels[String(target)] === null && cell.clearRate >= target) {
					row.levels[String(target)] = level;
				}
			}
			if (Object.values(row.levels).every((value) => value !== null)) open.delete(cell.loadout);
		}
	}
	return found;
}

export interface OffhandReport {
	seed: number;
	rulesets: Record<
		string,
		{
			rules: OffhandRules;
			farm: { area: string; level: number; cells: CellResult[] }[];
			boundaries: { area: string; thresholds: Thresholds[] }[];
		}
	>;
}

/** The whole comparison for the named rulesets (default: the scenario's `tables`). */
export function offhandComparison(
	scenario: Scenario,
	offhand: OffhandScenario,
	gear: GearConfig,
	adventure: AdventureConfig,
	names: readonly string[] = offhand.tables
): OffhandReport {
	const areas = simAreas(scenario);
	const report: OffhandReport = { seed: offhand.seed, rulesets: {} };
	for (const name of names) {
		const rules = ruleset(offhand, name);
		const farm: OffhandReport['rulesets'][string]['farm'] = [];
		const boundaries: OffhandReport['rulesets'][string]['boundaries'] = [];
		for (const areaCase of offhand.areas) {
			const area = areas.find(({ key }) => key === areaCase.id);
			if (!area) throw new Error(`unknown area ${areaCase.id}`);
			for (const level of areaCase.farm) {
				farm.push({
					area: area.key,
					level,
					cells: compareLoadouts(
						offhand,
						gear,
						adventure,
						area,
						areaCase,
						rules,
						level,
						offhand.runs.farm
					)
				});
			}
			if (areaCase.sweep) {
				boundaries.push({
					area: area.key,
					thresholds: boundaryThresholds(offhand, gear, adventure, area, areaCase, rules)
				});
			}
		}
		report.rulesets[name] = { rules, farm, boundaries };
	}
	return report;
}

export interface RoleCheck {
	ruleset: string;
	/** Stat levels by which the survival loadout reaches each boundary's 50% first (positive: it leads) */
	survivalLead: { area: string; levels: number | null }[];
	/** Fraction of seconds per clear the speed loadout saves on each farm cell (positive: faster); only where both clear every run */
	speedLead: { area: string; level: number; saved: number }[];
	survivalHolds: boolean;
	speedHolds: boolean;
}

/** Does each role win its own metric under the ruleset? Needs `thresholds` to include 0.5. */
export function checkRoles(
	offhand: OffhandScenario,
	report: OffhandReport,
	name: string
): RoleCheck {
	const { survival, speed } = offhand.roles;
	const set = report.rulesets[name];
	const key = '0.5';
	const survivalLead = set.boundaries.map(({ area, thresholds }) => {
		const a = thresholds.find(({ loadout }) => loadout === survival)?.levels[key] ?? null;
		const b = thresholds.find(({ loadout }) => loadout === speed)?.levels[key] ?? null;
		return { area, levels: a === null ? null : b === null ? Infinity : b - a };
	});
	const speedLead = set.farm.flatMap(({ area, level, cells }) => {
		const a = cells.find(({ loadout }) => loadout === survival);
		const b = cells.find(({ loadout }) => loadout === speed);
		if (!a?.secondsPerClear || !b?.secondsPerClear || a.clearRate < 1 || b.clearRate < 1) return [];
		return [{ area, level, saved: 1 - b.secondsPerClear / a.secondsPerClear }];
	});
	return {
		ruleset: name,
		survivalLead,
		speedLead,
		survivalHolds: survivalLead.every(({ levels }) => levels !== null && levels > 0),
		speedHolds: speedLead.length > 0 && speedLead.every(({ saved }) => saved > 0)
	};
}

const pct = (rate: number) => (rate * 100).toFixed(1);
const secs = (value: number | null) => (value === null ? '-' : value.toFixed(0));

/** Text tables: one farm table and one boundary table per ruleset. */
export function formatOffhandReport(offhand: OffhandScenario, report: OffhandReport): string {
	const out: string[] = [];
	for (const [name, set] of Object.entries(report.rulesets)) {
		const ids = offhand.loadouts.map(({ id }) => id);
		const farmRows = set.farm.map(({ area, level, cells }) => [
			`${area} L${level}`,
			...cells.map(
				(cell) =>
					`${secs(cell.secondsPerClear)}s (${pct(cell.clearRate)}%) x${offhand.clearsNeeded}=${secs(
						cell.secondsForClears === null ? null : cell.secondsForClears / 60
					)}m`
			)
		]);
		out.push(
			`\nruleset ${name} (${offhand.runs.farm} paired runs per cell): seconds per clear (clear rate) and minutes for ${offhand.clearsNeeded} clears\n${formatColumns(['Area, stat level', ...ids], farmRows)}`
		);
		const levelCell = (value: number | null | undefined) =>
			value == null ? '>' : value.toFixed(2);
		const boundaryRows = set.boundaries.map(({ area, thresholds }) => [
			area,
			...ids.map((id) => {
				const row = thresholds.find(({ loadout }) => loadout === id);
				return offhand.thresholds.map((t) => levelCell(row?.levels[String(t)])).join(' / ');
			})
		]);
		out.push(
			`\nruleset ${name} (${offhand.runs.sweep} paired runs per level): first stat level reaching ${offhand.thresholds.map((t) => pct(t) + '%').join(' / ')} clears\n${formatColumns(['Boundary', ...ids], boundaryRows)}`
		);
	}
	return out.join('\n');
}
