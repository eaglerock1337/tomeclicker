/**
 * Knowledge maths (design 0012 §3, §4, §28-31): what nodes cost and give, what
 * bosses have paid and what a retreat's gate asks. Pure; KnowledgeManager holds
 * the state.
 */

import type { KnowledgeConfig } from '#lib/config/knowledge.ts';
import { ROAMING_BOSS_ID } from '#lib/adventure/areas.ts';

/** Node id → level. May hold ids a newer build wrote. */
export type NodeLevels = Readonly<Record<string, number>>;

export interface KnowledgeEffects {
	/** Multipliers. charExp also scales entry costs, like Discipline (0006 §8b) */
	charExp: number;
	statExp: number;
	ap: number;
	/** On maxHp, attack, defense and speed in fights */
	combat: number;
	/** Fewer wins to open an area */
	unlockWins: number;
	/** Minutes of time away that are paid (0025) */
	awayMinutes: number;
	/** 1: the auto-farm AP upgrade is owned from the start of every run (0012 §33) */
	autoFarm: number;
}

/** A node's level as this build can read it: 0 to its last level, 0 for an unknown id. */
export function nodeLevel(config: KnowledgeConfig, nodes: NodeLevels, id: string): number {
	if (!Object.hasOwn(config.nodes, id) || !Object.hasOwn(nodes, id)) return 0;
	return Math.min(nodes[id], config.nodes[id].costs.length);
}

/**
 * KP the owned levels cost. An unknown node (a newer build's) has no known price
 * and counts as free here; it is kept, so the newer build still charges for it.
 */
export function nodeSpend(config: KnowledgeConfig, nodes: NodeLevels): number {
	let spent = 0;
	for (const id of Object.keys(config.nodes)) {
		const { costs } = config.nodes[id];
		for (let l = 0; l < nodeLevel(config, nodes, id); l++) spent += costs[l];
	}
	return spent;
}

/** What stands between a player with `free` KP and a node's next level (0012 §33). */
export type NodeStatus =
	{ is: 'open' } | { is: 'maxed' } | { is: 'locked'; needs: string } | { is: 'short'; kp: number };

/** The status of a known node's next level. */
export function nodeStatus(
	config: KnowledgeConfig,
	nodes: NodeLevels,
	id: string,
	free: number
): NodeStatus {
	const { costs, needs } = config.nodes[id];
	const level = nodeLevel(config, nodes, id);
	if (level >= costs.length) return { is: 'maxed' };
	if (needs !== undefined && nodeLevel(config, nodes, needs) === 0) return { is: 'locked', needs };
	const kp = costs[level] - free;
	return kp > 0 ? { is: 'short', kp } : { is: 'open' };
}

/**
 * The lifetime bonus on all KP ever earned, times every node's effect: sources
 * multiply (0006 Open questions). All 1s and 0 with no KP and no nodes.
 */
export function knowledgeEffects(
	config: KnowledgeConfig,
	earned: number,
	nodes: NodeLevels
): KnowledgeEffects {
	const { lifetime } = config;
	const total: KnowledgeEffects = {
		charExp: 1 + lifetime.charExp * earned,
		statExp: 1 + lifetime.statExp * earned,
		ap: 1 + lifetime.ap * earned,
		combat: 1,
		unlockWins: 0,
		awayMinutes: 0,
		autoFarm: 0
	};
	for (const id of Object.keys(config.nodes)) {
		const level = nodeLevel(config, nodes, id);
		if (level === 0) continue;
		const effect = config.nodes[id].levels[level - 1];
		total.charExp *= effect.charExp ?? 1;
		total.statExp *= effect.statExp ?? 1;
		total.ap *= effect.ap ?? 1;
		total.combat *= effect.combat ?? 1;
		total.unlockWins += effect.unlockWins ?? 0;
		total.awayMinutes += effect.awayMinutes ?? 0;
		total.autoFarm = Math.max(total.autoFarm, effect.autoFarm ?? 0);
	}
	return total;
}

/** KP for a boss's first defeat, by its bestiary key (`zone-1/boss`); 0 for anything else. */
export function bossAward(config: KnowledgeConfig, key: string): number {
	const [zone, enemy] = key.split('/');
	const { bosses } = config.awards;
	if (!Object.hasOwn(bosses, zone)) return 0;
	if (enemy === 'boss') return bosses[zone].zoneBoss;
	return enemy === ROAMING_BOSS_ID ? bosses[zone].roamingBoss : 0;
}

/** KP the next retreat pays, after `retreatCount` retreats; past the list, its last amount (0012 §33). */
export function retreatAward(config: KnowledgeConfig, retreatCount: number): number {
	const { perRetreat } = config.awards;
	return perRetreat[Math.min(retreatCount, perRetreat.length - 1)];
}

/**
 * The least KP a save with this history has earned: its retreats' base awards
 * and every boss with an unlocked record (the banked first defeat, 0007).
 */
export function owedKnowledge(
	config: KnowledgeConfig,
	retreatCount: number,
	bestiary: Readonly<Record<string, unknown>>
): number {
	const { perRetreat } = config.awards;
	const listed = perRetreat.slice(0, retreatCount).reduce((sum, kp) => sum + kp, 0);
	const past = Math.max(0, retreatCount - perRetreat.length) * perRetreat[perRetreat.length - 1];
	return Object.keys(bestiary).reduce((sum, key) => sum + bossAward(config, key), listed + past);
}

/** The journey totals the next retreat needs, after `retreatCount` retreats. */
export function retreatGate(
	config: KnowledgeConfig,
	retreatCount: number
): { ap: number; exp: number } {
	const { list, beyond } = config.gates;
	const past = Math.max(0, retreatCount - (list.length - 1));
	const gate = list[retreatCount - past];
	return { ap: gate.ap * beyond.apFactor ** past, exp: gate.exp * beyond.expFactor ** past };
}
