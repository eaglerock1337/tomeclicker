/** Knowledge data (design 0012 §30): knowledge.yaml, validated. */

import { z } from 'zod';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';
import knowledgeYaml from './knowledge.yaml';

const positive = z.number().positive();
const positiveInt = z.number().int().positive();
const count = z.number().int().nonnegative();

const EffectSchema = z
	.object({
		charExp: positive,
		statExp: positive,
		ap: positive,
		combat: positive,
		unlockWins: count,
		awayMinutes: positive,
		autoFarm: z.literal(1)
	})
	.partial()
	.strict();

const NodeSchema = z
	.object({
		name: z.string().min(1),
		tier: positiveInt,
		/** On the tier's main line; the rest are optional branches */
		main: z.boolean().default(false),
		/** The node this one needs a level of */
		needs: z.string().optional(),
		/** KP for each level */
		costs: z.array(positiveInt).min(1),
		/** The node's whole effect at each level, not what the level adds */
		levels: z.array(EffectSchema).min(1)
	})
	.strict()
	.refine((n) => n.costs.length === n.levels.length, 'costs and levels must match');

const GateSchema = z.object({ ap: positive, exp: positive }).strict();

const KnowledgeSchema = z
	.object({
		awards: z
			.object({
				perRetreat: z.array(positiveInt).min(1),
				bosses: z.record(
					z.string(),
					z.object({ zoneBoss: positiveInt, roamingBoss: positiveInt }).strict()
				)
			})
			.strict(),
		lifetime: z
			.object({ charExp: z.number().min(0), statExp: z.number().min(0), ap: z.number().min(0) })
			.strict(),
		nodes: z.record(z.string(), NodeSchema),
		away: z.object({ rate: positive.max(1) }).strict(),
		gates: z
			.object({
				list: z.array(GateSchema).min(1),
				beyond: z.object({ apFactor: z.number().min(1), expFactor: z.number().min(1) }).strict()
			})
			.strict()
	})
	.strict();

export type KnowledgeConfig = z.infer<typeof KnowledgeSchema>;

/** @throws {Error} naming each bad path */
export function loadKnowledgeFromData(
	data: unknown,
	world: ZonesConfig = loadZones()
): KnowledgeConfig {
	const fail = (message: string, cause?: unknown) =>
		new Error(`invalid knowledge configuration: ${message}`, { cause });
	const parsed = KnowledgeSchema.safeParse(data);
	if (!parsed.success) {
		throw fail(
			parsed.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', '),
			parsed.error
		);
	}
	const { bosses } = parsed.data.awards;
	for (const zone of Object.keys(bosses)) {
		if (!world.zones.some((z) => z.id === zone)) throw fail(`unknown zone ${zone}`);
	}
	for (const { id } of world.zones.slice(0, world.rules.openZones)) {
		if (!Object.hasOwn(bosses, id)) throw fail(`open zone ${id} has no boss award`);
	}
	const nodes = Object.entries(parsed.data.nodes);
	nodes.forEach(([id, { needs, main }], i) => {
		if (needs === undefined) {
			if (!main) throw fail(`branch ${id} needs no node, so the page can't place it`);
			return;
		}
		// Listed earlier, so a node can't need itself in a circle
		const before = nodes.slice(0, i);
		const parent = before.find(([other]) => other === needs)?.[1];
		if (!parent) throw fail(`${id} needs ${needs}, which isn't listed before it`);
		if (main && !parent.main) throw fail(`${id} is on the main line but needs a branch`);
		// The page draws a branch as one column, so it can't fork
		if (!parent.main && before.some(([, other]) => other.needs === needs)) {
			throw fail(`branch ${needs} forks at ${id}`);
		}
	});
	return parsed.data;
}

export function loadKnowledge(world?: ZonesConfig): KnowledgeConfig {
	return loadKnowledgeFromData(knowledgeYaml, world);
}
