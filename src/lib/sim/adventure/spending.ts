import { loadUpgrades, type AdventureConfig } from '#lib/config/config-loader.ts';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import { AdventureManager } from '#lib/managers/adventure-manager.ts';
import {
	type AdventurePath,
	type ApPurchaseTarget,
	type Scenario
} from '#lib/sim/adventure/scenario.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import type { Rng } from '#lib/utils/rng.ts';

export interface ApPurchase {
	id: string;
	level: number;
	seconds: number;
	cost: number;
	balance: number;
	exclusiveSide: ReturnType<AdventureManager['getExclusiveSide']>;
}

/** What a full economy (retreat.ts) changes: live Discipline, a bestiary, and AP past the list. */
export interface ApEconomy {
	disciplineFactor(): number;
	/** Multiplies AP as it is earned */
	apMultiplier(): number;
	/** Once the target list is bought: the cheapest open one of these, forever */
	thenCheapest: readonly string[];
	/** Kills ever by enemy key: the bestiary bonus follows them */
	defeats: Record<string, number>;
	/** Scalers open for good, carried through retreats */
	learned: string[];
	/** Hours at the current character level */
	levelHours(): number;
}

export class AdventureSpending {
	readonly manager: AdventureManager;
	readonly purchases: ApPurchase[] = [];
	private readonly targets: ApPurchaseTarget[];
	private readonly holdShare: number;

	constructor(
		scenario: Scenario,
		adventure: AdventureConfig,
		getStats: () => PhysicalStats,
		path: Exclude<AdventurePath, 'none'>,
		rng: Rng,
		private readonly economy?: ApEconomy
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
			getStats,
			getLevelHours: () => economy?.levelHours() ?? 0,
			getCharacterExp: () => Infinity,
			spendCharacterExp: ignore,
			addCharacterExp: ignore,
			addStatExp: ignore,
			getCharExpMultiplier: baseMultiplier,
			getStatExpMultiplier: baseMultiplier,
			getDisciplineFactor: () => economy?.disciplineFactor() ?? discipline,
			onStopped: ignore,
			rng
		});
	}

	settle(ap: number, key: string, outcome: 'won' | 'repeat' | 'lost', seconds: number): boolean {
		const state = this.manager.serialize();
		if (this.economy) {
			ap *= this.economy.apMultiplier();
			state.defeats = { ...this.economy.defeats };
			state.learned = [...this.economy.learned];
			for (const key of Object.keys(state.defeats)) state.bestiary[key] = { read: false };
		}
		if (outcome !== 'lost') {
			state.areaCompletions[key] = (state.areaCompletions[key] ?? 0) + 1;
			state.ap += ap;
			state.journeyAp += ap;
			state.apUnlocked ||= ap > 0;
		} else {
			state.deaths++;
		}
		this.manager.load(state);
		this.manager.learnLessons();
		this.economy?.learned.splice(0, Infinity, ...this.manager.serialize().learned);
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
			const target =
				this.targets.find(
					({ id, level }) => open.has(id) && this.manager.getApUpgradeLevel(id) < level
				) ?? this.cheapest(open);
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

	private cheapest(open: ReadonlySet<string>): { id: string } | undefined {
		const cost = (id: string) => this.manager.getApUpgradeCost(id)!;
		return this.economy?.thenCheapest
			.filter((id) => open.has(id))
			.sort((a, b) => cost(a) - cost(b))
			.map((id) => ({ id }))[0];
	}

	/** Continuous approximation of hold clicks during the chosen share of travel. */
	marchedSeconds(seconds: number, clickedPhaseSeconds: number): number {
		const holdRate = 1000 / HOLD_CLICK_INTERVAL_MS + this.manager.getHoldRateBonus();
		return seconds * (1 - this.holdShare + this.holdShare / (1 + holdRate * clickedPhaseSeconds));
	}
}
