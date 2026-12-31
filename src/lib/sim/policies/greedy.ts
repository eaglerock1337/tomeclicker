import type { Game } from '#lib/game.ts';
import type { Policy, StepContext } from '#lib/sim/types.ts';
import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import { calculateStatExpRequired } from '#lib/utils/calculations.ts';

/**
 * The v1 greedy policy (design 0014 §3). It never touches game formulas: to
 * value a purchase it applies it, reads the real game's rates, and reverts.
 *
 * Purchases: every candidate (level-up, each upgrade) is scored by
 * `wait + payback`, where payback = cost / income gain and wait = time to
 * afford it at the current income. It buys the best-scoring candidate once
 * affordable. Scoring the wait too (rather than buying the affordable one
 * with the shortest payback) stops cheap upgrades from forever eating the EXP
 * a 1000x level-up needs. This is a decision the doc leaves open: see 0014.
 *
 * Idle action: study the cheapest physical stat below the adventure goal once
 * the Adventure goal appears (trainingWanted), else Research.
 *
 * Studying-category upgrades raise no EXP income, so they are valued by the
 * stat-training time they save: gain = income x (time saved / time left), the
 * saving spread over the remaining stat segment. Without this the player sits
 * on a stockpile while 4 stats crawl to 5. A heuristic, flagged in the report.
 * Research is assumed to be the running action when valuing Research upgrades.
 */

const PHYSICAL_STATS = ['strength', 'agility', 'willpower', 'endurance'] as const;
type PhysicalStat = (typeof PHYSICAL_STATS)[number];

/** Safety cap on purchases in one decision, so a bug can't spin forever. */
const MAX_BUYS_PER_DECISION = 500;

/**
 * Expected EXP/s for a persona clicking `clicksPerSec`, from the real game's
 * own getters (an estimate for ranking purchases, not a copy of the payout).
 * @param researchMultiplier - a Research bonus the game doesn't hold (the retreat sim's AP cells)
 */
export function estimateIncome(game: Game, clicksPerSec: number, researchMultiplier = 1): number {
	const clickIncome = clicksPerSec * game.getClickValue() * (1 + game.critChance * game.critDamage);
	if (!game.showTraining()) return clickIncome;

	const cycleSeconds = game.getStudyingDuration('study-research') / 1000;
	const reward = game.getRuminateReward() * researchMultiplier;
	const crit = 1 + game.getRuminateCritChance() * game.getRuminateCritDamage();
	let perCycle = reward * crit;
	const focus = game.getIdleFocusUpgrade();
	if (focus) {
		// Settled Mind tops the cycle up to effectValue x reward, net of clicked EXP
		const clickedPerCycle = clickIncome * cycleSeconds;
		perCycle += Math.max(0, (focus.effectValue - 1) * reward - clickedPerCycle);
	}
	return clickIncome + perCycle / cycleSeconds;
}

/**
 * Game seconds of stat training left before every physical stat reaches the
 * adventure goal, at the current training rate. 0 when nothing is pending.
 */
export function remainingStatSeconds(game: Game): number {
	if (game.adventureModeUnlocked) return 0;
	let statExp = 0;
	for (const stat of PHYSICAL_STATS) {
		const level = game.stats[stat];
		if (level >= ADVENTURE_STAT_REQUIREMENT) continue;
		for (let l = level; l < ADVENTURE_STAT_REQUIREMENT; l++) statExp += calculateStatExpRequired(l);
		statExp -= game.getStatExp(stat);
	}
	if (statExp <= 0) return 0;
	const perCycle =
		game.getStatExpGainPerStudying() *
		(1 + game.getStudyingCritChance() * game.getStudyingCritDamage());
	const cycleSeconds = game.getStudyingDuration('study-athletics') / 1000;
	return (statExp / perCycle) * cycleSeconds;
}

interface Candidate {
	category: 'level' | 'click' | 'research' | 'studying' | 'special';
	id: string;
	cost: number;
	/** Apply for a what-if, and return the undo. */
	trial: () => () => void;
	buy: () => boolean;
}

function candidates(game: Game, levelCap: number): Candidate[] {
	const out: Candidate[] = [];
	if (game.level < levelCap) {
		out.push({
			id: 'level-up',
			category: 'level',
			cost: game.getLevelUpCost(),
			trial: () => {
				game.level++;
				game.recalculateClickMultiplier();
				return () => {
					game.level--;
					game.recalculateClickMultiplier();
				};
			},
			buy: () => game.levelUp()
		});
	}
	for (const u of Object.values(game.upgrades)) {
		if (u.currentLevel >= u.maxLevel) continue;
		if ((u.minLevel ?? 0) > game.level) continue;
		out.push({
			id: u.id,
			category: u.category,
			cost: game.getUpgradeCost(u.id),
			trial: () => {
				u.currentLevel++;
				game.recalculateClickMultiplier();
				return () => {
					u.currentLevel--;
					game.recalculateClickMultiplier();
				};
			},
			buy: () => game.purchaseUpgrade(u.id)
		});
	}
	return out;
}

/** The candidate with the lowest wait + payback, or null if nothing helps. */
function pickBest(game: Game, ctx: StepContext): Candidate | null {
	const base = estimateIncome(game, ctx.effectiveClicksPerSec);
	const statSeconds = trainingWanted(game) ? remainingStatSeconds(game) : 0;
	let best: Candidate | null = null;
	let bestScore = Infinity;
	for (const c of candidates(game, ctx.levelCap)) {
		const undo = c.trial();
		let gain: number;
		if (c.category === 'studying') {
			const saved = statSeconds - remainingStatSeconds(game);
			gain = statSeconds > 0 ? (base * saved) / statSeconds : 0;
		} else {
			gain = estimateIncome(game, ctx.effectiveClicksPerSec) - base;
		}
		undo();
		if (!(gain > 0)) continue;
		const wait = c.cost <= game.exp ? 0 : base > 0 ? (c.cost - game.exp) / base : Infinity;
		const score = wait + c.cost / gain;
		if (score < bestScore) {
			bestScore = score;
			best = c;
		}
	}
	return best;
}

function activeStudying(game: Game) {
	return Object.values(game.studyingActions).find((a) => a.isActive);
}

function statActionId(game: Game, stat: PhysicalStat): string {
	const action = Object.values(game.studyingActions).find((a) => a.trainsStat === stat);
	if (!action) throw new Error(`No studying action trains ${stat}`);
	return action.id;
}

/** Cheapest physical stat that is below the goal and not at its cap. */
function cheapestStatBelowGoal(game: Game): PhysicalStat | null {
	let best: PhysicalStat | null = null;
	let bestCost = Infinity;
	for (const stat of PHYSICAL_STATS) {
		if (game.stats[stat] >= game.getStatGoal()) continue;
		if (game.stats[stat] >= game.getMaxStatLevel(stat)) continue;
		const cost = game.getStatStudyingCost(stat);
		if (cost < bestCost) {
			bestCost = cost;
			best = stat;
		}
	}
	return best;
}

/**
 * Stat training follows the game's own goal (0003): one level in each stat from
 * level 3, then the adventure requirement from level 4. No more than that at
 * level 3: while training, the idle slot earns no EXP, and EXP is what pays for
 * the level-ups, so an idle player who trains further early starves.
 */
function trainingWanted(game: Game): boolean {
	return game.showStatTraining() && !game.adventureModeUnlocked;
}

/**
 * Research after training (0034 §2) raises no rate, so pickBest never wants it. A player
 * buys it as the tutorial bar asks: once a stat has a level.
 */
function buyAutoResearch(game: Game): void {
	const upgrade = game.getAutoResearchUpgrade();
	if (!upgrade || game.level < (upgrade.minLevel ?? 0)) return;
	const { strength, agility, willpower, endurance } = game.stats;
	if (strength + agility + willpower + endurance > 0) game.purchaseUpgrade(upgrade.id);
}

function manageIdleAction(game: Game): void {
	if (!game.showTraining()) return;
	const active = activeStudying(game);
	const activeStat = active?.trainsStat as PhysicalStat | undefined;
	// Training continues on its own (the game restarts it); only step in when
	// the running action isn't doing the job.
	const target = trainingWanted(game) ? cheapestStatBelowGoal(game) : null;

	if (target) {
		if (activeStat && game.stats[activeStat] < game.getStatGoal()) return;
		const id = statActionId(game, target);
		if (game.canStartStudying(id) && game.startIdleAction('studying', id)) return;
	}
	if (!active || (activeStat && !target)) {
		game.startIdleAction('studying', 'study-research');
	} else if (activeStat && game.stats[activeStat] >= game.getStatGoal()) {
		// Past the goal and the next stat isn't affordable yet: earn EXP instead
		game.startIdleAction('studying', 'study-research');
	}
}

export function createGreedyPolicy(): Policy {
	return {
		id: 'greedy',
		act(game, ctx) {
			if (game.showAdventure() && !game.adventureModeUnlocked) game.unlockAdventureMode();
			manageIdleAction(game);
			for (let i = 0; i < MAX_BUYS_PER_DECISION; i++) {
				const best = pickBest(game, ctx);
				if (!best || best.cost > game.exp) break;
				if (!best.buy()) break;
			}
			buyAutoResearch(game);
			manageIdleAction(game);
		}
	};
}
