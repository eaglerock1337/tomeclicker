import { loadUpgrades, type AdventureConfig } from '#lib/config/config-loader.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import { AdventureManager } from '#lib/managers/adventure-manager.ts';
import {
	profileStats,
	type AdventurePath,
	type ApPurchaseTarget,
	type Scenario
} from '#lib/sim/adventure/scenario.ts';
import type { Rng } from '#lib/utils/rng.ts';

export interface ApPurchase {
	id: string;
	level: number;
	seconds: number;
	cost: number;
	balance: number;
	exclusiveSide: ReturnType<AdventureManager['getExclusiveSide']>;
}

export class AdventureSpending {
	readonly manager: AdventureManager;
	readonly purchases: ApPurchase[] = [];
	private readonly targets: ApPurchaseTarget[];
	private readonly holdShare: number;

	constructor(
		scenario: Scenario,
		adventure: AdventureConfig,
		profileId: string,
		path: Exclude<AdventurePath, 'none'>,
		rng: Rng
	) {
		const policy = scenario.progression.spending;
		if (!policy) throw new Error(`AP spending policy is missing for ${path}`);
		this.targets = policy[path];
		this.holdShare = path === 'active' ? policy.holdShare : 0;
		const discipline = loadUpgrades().discipline.effectValue ** policy.disciplineLevel;
		// Progression owns EXP and run transitions. This manager only handles AP.
		const ignore = () => {};
		const baseMultiplier = () => 1;
		this.manager = new AdventureManager(scenario, adventure, {
			getStats: () => profileStats(scenario, profileId),
			getCharacterExp: () => Infinity,
			spendCharacterExp: ignore,
			addCharacterExp: ignore,
			addStatExp: ignore,
			getCharExpMultiplier: baseMultiplier,
			getStatExpMultiplier: baseMultiplier,
			getDisciplineFactor: () => discipline,
			onStopped: ignore,
			rng
		});
	}

	settle(ap: number, key: string, outcome: 'won' | 'repeat' | 'lost', seconds: number): boolean {
		const state = this.manager.serialize();
		if (outcome !== 'lost') {
			state.areaCompletions[key] = (state.areaCompletions[key] ?? 0) + 1;
			state.ap += ap;
			state.journeyAp += ap;
			state.apUnlocked ||= ap > 0;
		} else {
			state.deaths++;
		}
		this.manager.load(state);
		// Auto-retry starts the next run immediately. Bank winnings until the player stops.
		if (outcome === 'repeat' || !this.manager.isApUnlocked()) return false;
		const previous = this.purchases.length;
		while (true) {
			const open = new Set(
				[
					...this.manager.getApGrid().filter((cell) => cell.status === 'open'),
					...this.manager.getApScalers().filter((scaler) => scaler.open)
				].map(({ id }) => id)
			);
			const target = this.targets.find(
				({ id, level }) => open.has(id) && this.manager.getApUpgradeLevel(id) < level
			);
			if (!target) break;
			const cost = this.manager.getApUpgradeCost(target.id)!;
			if (!this.manager.buyApUpgrade(target.id)) break;
			const { id } = target;
			const balance = this.manager.getAp();
			const level = this.manager.getApUpgradeLevel(id);
			this.purchases.push({
				id,
				level,
				seconds,
				cost,
				balance,
				exclusiveSide: this.manager.getExclusiveSide()
			});
		}
		return previous !== this.purchases.length;
	}

	/** Continuous approximation of hold clicks during the chosen share of travel. */
	marchedSeconds(seconds: number, clickedPhaseSeconds: number): number {
		const holdRate = 1000 / HOLD_CLICK_INTERVAL_MS + this.manager.getHoldRateBonus();
		return seconds * (1 - this.holdShare + this.holdShare / (1 + holdRate * clickedPhaseSeconds));
	}
}
