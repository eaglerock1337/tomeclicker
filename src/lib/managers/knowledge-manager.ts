/**
 * Knowledge (design 0012 §3, §4): KP earned, the nodes bought with it and the
 * respec planned for the next retreat. One concern: this state and what it adds
 * up to. The Game wires the effects in.
 */

import { loadKnowledge, type KnowledgeConfig } from '#lib/config/knowledge.ts';
import {
	bossAward,
	knowledgeEffects,
	nodeLevel,
	nodeSpend,
	nodeStatus,
	retreatAward,
	type KnowledgeEffects,
	type NodeLevels
} from '#lib/utils/knowledge.ts';

/** The knowledge section of the save. */
export interface KnowledgeState {
	/** KP ever earned; never goes down */
	earned: number;
	/** Node id → level. Unspent KP is worked out from it */
	nodes: Record<string, number>;
	/** The allocation the next retreat applies; null is no respec, {} is refund everything */
	planned: Record<string, number> | null;
	/** Fields a newer build wrote: kept and written back */
	[field: string]: unknown;
}

export function emptyKnowledgeState(): KnowledgeState {
	return { earned: 0, nodes: {}, planned: null };
}

export class KnowledgeManager {
	private state = emptyKnowledgeState();
	/** Read on every click and tick; null after anything that moves it */
	private cache: KnowledgeEffects | null = null;

	constructor(
		/** Effects changed during play (an award or a purchase): cached rates must follow */
		private readonly onChange: () => void = () => {},
		private readonly config: KnowledgeConfig = loadKnowledge()
	) {}

	getEarned(): number {
		return this.state.earned;
	}

	/** Never negative: a price change, or nodes bought by a newer build, can overspend. */
	getUnspent(): number {
		return Math.max(0, this.state.earned - nodeSpend(this.config, this.state.nodes));
	}

	getLevel(id: string): number {
		return nodeLevel(this.config, this.state.nodes, id);
	}

	getPlanned(): NodeLevels | null {
		return this.state.planned && { ...this.state.planned };
	}

	effects(): KnowledgeEffects {
		this.cache ??= knowledgeEffects(this.config, this.state.earned, this.state.nodes);
		return this.cache;
	}

	/** KP for a boss's first banked defeat. The caller makes sure it is the first. */
	awardBoss(key: string): void {
		const amount = bossAward(this.config, key);
		if (amount === 0) return;
		this.state.earned += amount;
		this.changed();
	}

	/**
	 * The base KP of one retreat, `retreatsBefore` retreats having come before it
	 * (0012 §33), plus the early credit still owed (0028).
	 */
	awardRetreat(retreatsBefore: number, earlyCredit = 0): void {
		this.state.earned += retreatAward(this.config, retreatsBefore) + earlyCredit;
		this.changed();
	}

	/** Raises `earned` to what the save's history must have paid; never lowers it. */
	ensureEarned(owed: number): void {
		if (owed <= this.state.earned) return;
		this.state.earned = owed;
		this.changed();
	}

	/**
	 * Buys a node's next level with unspent KP, effective at once (0012 §29).
	 * @returns false for an unknown, maxed or locked node, or too little KP
	 */
	buy(id: string): boolean {
		if (!Object.hasOwn(this.config.nodes, id)) return false;
		if (nodeStatus(this.config, this.state.nodes, id, this.getUnspent()).is !== 'open')
			return false;
		this.state.nodes[id] = this.getLevel(id) + 1;
		this.changed();
		return true;
	}

	/**
	 * Sets the allocation the next retreat applies (0012 §4: respec is free), or
	 * cancels it with null. Doesn't check `needs`: nodes bought before the tree stay
	 * owned without theirs, and a plan may keep them.
	 * @returns false if it names an unknown node or level, or costs more than was earned
	 */
	plan(nodes: NodeLevels | null): boolean {
		if (nodes === null) {
			this.state.planned = null;
			return true;
		}
		const valid = Object.entries(nodes).every(
			([id, level]) =>
				Object.hasOwn(this.config.nodes, id) &&
				Number.isInteger(level) &&
				level >= 0 &&
				level <= this.config.nodes[id].costs.length
		);
		if (!valid || nodeSpend(this.config, nodes) > this.state.earned) return false;
		this.state.planned = { ...nodes };
		return true;
	}

	/**
	 * For the retreat to call: swaps in the planned allocation. Unknown nodes (a
	 * newer build's) stay. A plan that no longer fits, after a price change, is
	 * dropped and the nodes stay as they are.
	 * @returns whether a plan was applied
	 */
	applyPlanned(): boolean {
		const { planned } = this.state;
		if (!planned) return false;
		this.state.planned = null;
		if (nodeSpend(this.config, planned) > this.state.earned) return false;
		const unknown = Object.entries(this.state.nodes).filter(
			([id]) => !Object.hasOwn(this.config.nodes, id)
		);
		this.state.nodes = { ...Object.fromEntries(unknown), ...planned };
		this.changed();
		return true;
	}

	serialize(): KnowledgeState {
		return structuredClone(this.state);
	}

	/** Quiet: the caller recalculates once the whole game is loaded. */
	load(saved: KnowledgeState): void {
		this.state = structuredClone(saved);
		this.cache = null;
	}

	private changed(): void {
		this.cache = null;
		this.onChange();
	}
}
