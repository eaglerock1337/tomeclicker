/**
 * What the knowledge and retreat pages show (design 0012 §30-32), worked out from
 * knowledge.yaml with the same maths the game uses, so retuning it needs no change here.
 */

import { loadKnowledge } from '#lib/config/knowledge.ts';
import type { KnowledgeManager } from '#lib/managers/knowledge-manager.ts';
import { formatPercent } from '#lib/utils/format.ts';
import {
	knowledgeEffects,
	nodeSpend,
	nodeStatus,
	retreatAward,
	type KnowledgeEffects
} from '#lib/utils/knowledge.ts';

const config = loadKnowledge();

export const KNOWLEDGE_NODES = Object.entries(config.nodes).map(([id, node]) => ({
	id,
	name: node.name,
	costs: node.costs,
	levels: node.levels,
	tier: node.tier,
	main: node.main,
	needs: node.needs
}));

export type KnowledgeNode = (typeof KNOWLEDGE_NODES)[number];

/** A branch as one column: its first node, then whatever hangs below it */
function column(node: KnowledgeNode): KnowledgeNode[] {
	const next = KNOWLEDGE_NODES.find((n) => n.needs === node.id);
	return next ? [node, ...column(next)] : [node];
}

/** The tree as the page draws it: each tier's main line, with the branches off each node */
export const KNOWLEDGE_TIERS = [...new Set(KNOWLEDGE_NODES.map((n) => n.tier))].map((tier) => {
	const nodes = KNOWLEDGE_NODES.filter((n) => n.tier === tier);
	return {
		tier,
		nodes,
		cost: nodes.flatMap((n) => n.costs).reduce((sum, kp) => sum + kp, 0),
		line: nodes
			.filter((n) => n.main)
			.map((node) => ({
				node,
				branches: nodes.filter((n) => !n.main && n.needs === node.id).map(column)
			}))
	};
});

/** The owned node that keeps this one's last level from being taken out, if any */
export function neededBy(levels: Readonly<Record<string, number>>, id: string) {
	if ((levels[id] ?? 0) !== 1) return undefined;
	return KNOWLEDGE_NODES.find((n) => n.needs === id && (levels[n.id] ?? 0) > 0);
}

export function statusOf(levels: Readonly<Record<string, number>>, id: string, free: number) {
	return nodeStatus(config, levels, id, free);
}

const times = (x: number) => `×${Number(x.toFixed(2))}`;
const plus = (x: number) => `+${Math.round((x - 1) * 100)}%`;

const EFFECTS: Record<
	keyof KnowledgeEffects,
	{ label: string; none: number; show: (x: number) => string }
> = {
	charExp: { label: 'character EXP', none: 1, show: times },
	statExp: { label: 'stat EXP', none: 1, show: times },
	combat: { label: 'all combat stats', none: 1, show: plus },
	ap: { label: 'AP', none: 1, show: times },
	unlockWins: { label: 'wins per area', none: 0, show: (n) => (n ? `−${n}` : '0') },
	awayMinutes: {
		label: `time away, paid at ${formatPercent(config.away.rate)}`,
		none: 0,
		show: (n) => `${n}m`
	},
	autoFarm: {
		label: 'auto-farm in every run',
		none: 0,
		show: (n) => (n ? 'yes' : 'no')
	}
};

/** A node's effects at `level`, and at the level after it (null once maxed). */
export function nodeEffectRows(node: KnowledgeNode, level: number) {
	const keys = new Set(node.levels.flatMap((l) => Object.keys(l) as (keyof KnowledgeEffects)[]));
	return [...keys].map((key) => {
		const { label, none, show } = EFFECTS[key];
		const at = (l: number) => show(node.levels[l - 1]?.[key] ?? none);
		return { label, now: at(level), next: level < node.levels.length ? at(level + 1) : null };
	});
}

/** The lifetime bonuses `earned` KP give, as shown. */
export function lifetimeBonuses(earned: number) {
	const { charExp, statExp, ap } = knowledgeEffects(config, earned, {});
	return { charExp: times(charExp), statExp: plus(statExp), ap: plus(ap) };
}

export function spendOn(levels: Readonly<Record<string, number>>): number {
	return nodeSpend(config, levels);
}

/** How many nodes can take their next level with this much KP. */
export function countBuyable(knowledge: KnowledgeManager): number {
	const free = knowledge.getUnspent();
	const { nodes } = knowledge.serialize();
	return KNOWLEDGE_NODES.filter((n) => statusOf(nodes, n.id, free).is === 'open').length;
}

/**
 * KP ever earned and left to spend right after the next retreat, any early credit
 * still owed included (0028). A saved respec
 * applies then; one that no longer fits is dropped (KnowledgeManager.applyPlanned).
 */
export function afterRetreat(
	knowledge: KnowledgeManager,
	retreatCount: number,
	earlyCredit: number
): { earned: number; unspent: number } {
	const earned = knowledge.getEarned() + retreatAward(config, retreatCount) + earlyCredit;
	const current = Object.fromEntries(KNOWLEDGE_NODES.map((n) => [n.id, knowledge.getLevel(n.id)]));
	const planned = knowledge.getPlanned();
	const nodes = planned && spendOn(planned) <= earned ? planned : current;
	return { earned, unspent: Math.max(0, earned - spendOn(nodes)) };
}
