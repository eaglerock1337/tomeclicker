/**
 * The retreat sim's input (tests/sim/retreat.yaml): the gates, what a retreat
 * keeps, KP income, candidate KP nodes and the variants to compare. Everything
 * about KP is data here; none of it is in the game.
 */

import { z } from 'zod';
import { loadApUpgrades, loadUpgrades } from '#lib/config/config-loader.ts';
import { PERSONAS } from '#lib/sim/personas.ts';

const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const count = z.number().int().nonnegative();
const share = z.number().min(0).max(1);

const EffectSchema = z
	.object({
		/** Multipliers. charExp also scales entry costs, like Discipline (0006 §8b) */
		charExp: positive,
		statExp: positive,
		ap: positive,
		/** On all four combat stats */
		combat: positive,
		/** Fewer wins to open each area */
		unlockWins: count,
		/** Each enemy's first kill of the run brings back one of its items (0024 §2) */
		firstKillsReturn: z.boolean(),
		/** Upgrade levels the run starts with */
		startUpgrades: z.record(z.string(), positiveInt)
	})
	.partial()
	.strict();

const NodeSchema = z
	.object({
		/** KP for each level */
		costs: z.array(positiveInt).min(1),
		/** The node's whole effect at each level, not what the level adds */
		levels: z.array(EffectSchema).min(1)
	})
	.strict()
	.refine((n) => n.costs.length === n.levels.length, 'costs and levels must match');

const VariantSchema = z
	.object({
		id: z.string(),
		/** Played by default; the others only when asked for by id */
		headline: z.boolean().default(false),
		/** Node ids in the order they are bought; a repeat buys the next level */
		buys: z.array(z.string()),
		/** Which of kp.lifetime's bonuses this variant uses; none if left out */
		lifetime: z.string().optional(),
		/** Zones open in every run */
		openZones: positiveInt,
		/** Fixes the KP each retreat has given in total by then, instead of earning it */
		kpAtRetreat: z.array(count).optional(),
		/** Boss KP works in the run that earned it (0012 §29) */
		spendBossKpNow: z.boolean().default(true),
		/** Never enters a boss area in these runs, to retreat without the boss's KP */
		skipBossRuns: z.array(positiveInt).default([]),
		secondWind: z.boolean().default(true),
		/** False leaves AP unspent once the path's list is done */
		spendsLateAp: z.boolean().default(true),
		runs: positiveInt.optional()
	})
	.strict();

const ConfigSchema = z
	.object({
		seeds: positiveInt,
		runs: positiveInt,
		maxHours: positive,
		/** Each AP path and the act-1 persona that plays its clicking */
		policies: z
			.array(
				z
					.object({
						path: z.enum(['active', 'passive']),
						persona: z.string(),
						/** Does Research at home until this level before setting out */
						homeUntilLevel: count,
						/**
						 * When the player isn't there to start the next run at once. The game stays
						 * open. `delay`: seconds until they notice each time something needs them.
						 * `every`: they only look once every this many seconds
						 */
						attention: z
							.union([
								z.object({ delay: positive }).strict(),
								z.object({ every: positive }).strict()
							])
							.optional()
					})
					.strict()
			)
			.min(1),
		firstLevelCap: positiveInt,
		/** Journey totals a retreat needs, by run; the last repeats */
		gates: z.array(z.object({ ap: positive, exp: positive }).strict()).min(1),
		/** AP cells and scalers bought cheapest first once the path's list is done */
		thenCheapest: z.array(z.string()),
		/** Farm copies up to this refine before stat EXP: 1 only finds every item again */
		farmRefineTarget: positiveInt,
		/** At the level cap, keep this many entries in the purse when buying upgrades */
		reserveEntries: z.number().min(0),
		/** Saving for Second Wind, spend at most this share of the purse on anything else */
		savingSpendShare: share,
		kp: z
			.object({
				perRetreat: z.array(positiveInt).min(1),
				zoneBoss: z.record(z.string(), positiveInt),
				roamingBoss: z.record(z.string(), positiveInt),
				/** Candidate bonuses per KP ever earned, added up, by name */
				lifetime: z.record(
					z.string(),
					z
						.object({
							charExp: z.number().min(0),
							statExp: z.number().min(0),
							ap: z.number().min(0)
						})
						.strict()
				)
			})
			.strict(),
		nodes: z.record(z.string(), NodeSchema),
		variants: z.array(VariantSchema).min(1)
	})
	.strict()
	.superRefine((c, ctx) => {
		const fail = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: 'custom', path, message });
		const ap = loadApUpgrades();
		c.thenCheapest.forEach((id, i) => {
			if (!(id in ap.cells) && !(id in ap.scalers))
				fail(['thenCheapest', i], `unknown AP upgrade ${id}`);
		});
		c.policies.forEach(({ persona }, i) => {
			if (!PERSONAS.some((p) => p.id === persona))
				fail(['policies', i], `unknown persona ${persona}`);
		});
		const upgrades = loadUpgrades();
		for (const [id, node] of Object.entries(c.nodes)) {
			for (const level of node.levels) {
				for (const upgrade of Object.keys(level.startUpgrades ?? {})) {
					if (!(upgrade in upgrades)) fail(['nodes', id], `unknown upgrade ${upgrade}`);
				}
			}
		}
		c.variants.forEach((v, i) => {
			if (v.lifetime !== undefined && !(v.lifetime in c.kp.lifetime))
				fail(['variants', i, 'lifetime'], `unknown lifetime bonus ${v.lifetime}`);
			for (const id of new Set(v.buys)) {
				const node = c.nodes[id];
				if (!node) fail(['variants', i, 'buys'], `unknown node ${id}`);
				else if (v.buys.filter((b) => b === id).length > node.costs.length)
					fail(['variants', i, 'buys'], `more levels of ${id} than it has`);
			}
		});
	});

export type RetreatConfig = z.infer<typeof ConfigSchema>;
export type RetreatVariant = RetreatConfig['variants'][number];
export type KpEffects = Required<z.infer<typeof EffectSchema>>;

/** @throws {Error} naming each bad path */
export function loadRetreatConfig(data: unknown): RetreatConfig {
	const result = ConfigSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid retreat config: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/**
 * What a KP balance buys down the variant's list, stopping at the first node it
 * can't afford, and the effects: sources multiply (0012, 0006 Open questions).
 */
export function kpEffects(config: RetreatConfig, variant: RetreatVariant, kp: number): KpEffects {
	const owned = new Map<string, number>();
	let left = kp;
	for (const id of variant.buys) {
		const level = owned.get(id) ?? 0;
		left -= config.nodes[id].costs[level];
		if (left < 0) break;
		owned.set(id, level + 1);
	}
	const { lifetime } = config.kp;
	const perKp = variant.lifetime === undefined ? undefined : lifetime[variant.lifetime];
	const passive = (of: 'charExp' | 'statExp' | 'ap') => 1 + (perKp?.[of] ?? 0) * kp;
	const total: KpEffects = {
		charExp: passive('charExp'),
		statExp: passive('statExp'),
		ap: passive('ap'),
		combat: 1,
		unlockWins: 0,
		firstKillsReturn: false,
		startUpgrades: {}
	};
	for (const [id, level] of owned) {
		const e = config.nodes[id].levels[level - 1];
		total.charExp *= e.charExp ?? 1;
		total.statExp *= e.statExp ?? 1;
		total.ap *= e.ap ?? 1;
		total.combat *= e.combat ?? 1;
		total.unlockWins += e.unlockWins ?? 0;
		total.firstKillsReturn ||= e.firstKillsReturn ?? false;
		for (const [upgrade, n] of Object.entries(e.startUpgrades ?? {})) {
			total.startUpgrades[upgrade] = Math.max(total.startUpgrades[upgrade] ?? 0, n);
		}
	}
	return total;
}
