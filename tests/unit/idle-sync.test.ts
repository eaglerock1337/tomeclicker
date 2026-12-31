import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Game } from '#lib/game.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import { IdleActionManager } from '#lib/managers/idle-action-manager.ts';
import { calculateStatExpRequired } from '#lib/utils/calculations.ts';

/** Stat EXP one short of the adventure goal's level: the next session crosses it */
const ONE_SHORT = calculateStatExpRequired(ADVENTURE_STAT_REQUIREMENT - 1) - 1;

/** Advances the clock past the action's duration and ticks the game once */
function completeCycle(game: Game, actionId: string): void {
	vi.advanceTimersByTime(game.studyingActions[actionId].duration + 100);
	game.updateIdleActions();
}

/** A game at level 3 (stat cap 15) with plenty of EXP, studying unlocked */
function trainingGame(stats: Parameters<GameBuilder['withStats']>[0] = { strength: 1 }): Game {
	return new GameBuilder()
		.withLevel(3)
		.withExp(1e12)
		.withStats(stats)
		.withUpgrade('back-to-the-books', 1)
		.build();
}

/** Past the "?" page (0003): the goal is adventure's own stat requirement */
function adventureGoalGame(stats: Parameters<GameBuilder['withStats']>[0]): Game {
	const one = { agility: 1, willpower: 1, endurance: 1 };
	return new GameBuilder()
		.withLevel(4)
		.withExp(1e12)
		.withStats({ ...one, ...stats })
		.withUpgrade('back-to-the-books', 1)
		.build();
}

describe('Idle action durations follow speed upgrades', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('buying Research Speed mid-cycle shortens the running cycle and keeps progress', () => {
		const game = new GameBuilder().withLevel(2).withExp(1e6).build();
		game.startIdleAction('studying', 'study-research');
		const research = game.studyingActions['study-research'];
		const before = research.duration;

		vi.advanceTimersByTime(before / 2);
		game.updateIdleActions();
		const progress = research.progress;
		expect(progress).toBeCloseTo(0.5, 1);

		expect(game.purchaseUpgrade('research-speed')).toBe(true);

		expect(research.duration).toBeLessThan(before);
		expect(research.duration).toBe(game.getStudyingDuration('study-research'));
		expect(research.progress).toBe(progress);
	});

	it('buying Speed Reading mid-cycle shortens a running stat session', () => {
		const game = trainingGame();
		game.startIdleAction('studying', 'study-athletics');
		const action = game.studyingActions['study-athletics'];
		const before = action.duration;

		expect(game.purchaseUpgrade('studying-speed')).toBe(true);
		expect(action.duration).toBeLessThan(before);
	});

	it('uses the new duration on the next auto-restart', () => {
		const game = new GameBuilder().withLevel(2).withExp(1e6).build();
		game.startIdleAction('studying', 'study-research');
		const research = game.studyingActions['study-research'];
		const base = research.duration;

		// Set the level directly so only the restart path can pick it up
		game.upgrades['research-speed'].currentLevel = 5;
		completeCycle(game, 'study-research');

		expect(research.isActive).toBe(true);
		expect(research.duration).toBeLessThan(base);
		expect(research.duration).toBe(game.getStudyingDuration('study-research'));
	});

	it('gives a loaded save speed-adjusted durations', () => {
		const source = new GameBuilder().withLevel(2).withUpgrade('research-speed', 5).build();
		source.startIdleAction('studying', 'study-research');
		const expected = source.getStudyingDuration('study-research');

		// A save stores progress only, never durations, so they come from the upgrades
		const save = JSON.parse(source.exportSave());
		expect(save.gameState.studyingActions['study-research'].duration).toBeUndefined();

		const loaded = new Game();
		expect(loaded.importSave(JSON.stringify(save)).success).toBe(true);
		const research = loaded.studyingActions['study-research'];
		expect(research.isActive).toBe(true);
		expect(research.duration).toBe(expected);
		expect(research.duration).toBeLessThan(research.baseDuration);
	});
});

describe('Displayed reward equals the paid reward', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('Research: getRuminateReward matches the EXP granted (crit chance 0)', () => {
		const game = new GameBuilder()
			.withLevel(3)
			.withUpgrade('research-power', 3)
			.withUpgrade('research-mastery', 2)
			.withUpgrade('discipline', 1)
			.build();
		expect(game.getRuminateCritChance()).toBe(0);
		game.startIdleAction('studying', 'study-research');

		const displayed = game.getRuminateReward();
		const before = game.exp;
		completeCycle(game, 'study-research');

		expect(game.exp - before).toBe(displayed);
	});

	it('Stat: getStatExpGainPerStudying matches the stat EXP granted (crit chance 0)', () => {
		const game = trainingGame({ strength: 1 });
		game.upgrades['studying-power'].currentLevel = 2;
		game.upgrades['studying-mastery'].currentLevel = 3;
		expect(game.getStudyingCritChance()).toBe(0);
		game.startIdleAction('studying', 'study-athletics');

		const displayed = game.getStatExpGainPerStudying();
		const before = game.getStatExp('strength');
		completeCycle(game, 'study-athletics');

		expect(game.getStatExp('strength') - before).toBe(displayed);
	});
});

describe('Stat training hands over to Research', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('falls back to Research when the restart is unaffordable', () => {
		const game = trainingGame({ strength: 1 });
		game.exp = game.getStatStudyingCost('strength'); // exactly one session
		expect(game.startIdleAction('studying', 'study-athletics')).toBe(true);

		completeCycle(game, 'study-athletics');

		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'unaffordable' });
	});

	it('falls back to Research when the stat is at its cap', () => {
		const game = trainingGame({ strength: 15 }); // level 3 caps stats at 15
		game.startIdleAction('studying', 'study-athletics');

		completeCycle(game, 'study-athletics');

		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'cap' });
	});

	it('stops at the first level of a stat on the "?" page, and repeats if started again', () => {
		const game = trainingGame({ strength: 0, strengthExp: calculateStatExpRequired(0) - 1 });
		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');

		expect(game.stats.strength).toBe(1);
		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'goal' });

		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');
		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
	});

	it('goes on past the first level when it opens adventure, or after a retreat', () => {
		const almost = { strength: 0, strengthExp: calculateStatExpRequired(0) - 1 };
		const opening = adventureGoalGame(almost);
		const retreated = trainingGame(almost);
		retreated.retreatCount = 1;
		for (const game of [opening, retreated]) {
			game.startIdleAction('studying', 'study-athletics');
			completeCycle(game, 'study-athletics');
			expect(game.stats.strength).toBe(1);
			expect(game.studyingActions['study-athletics'].isActive).toBe(true);
		}
	});

	it('keeps training at the adventure goal and flags it, with adventure locked', () => {
		const game = adventureGoalGame({
			strength: ADVENTURE_STAT_REQUIREMENT - 1,
			strengthExp: ONE_SHORT
		});
		game.startIdleAction('studying', 'study-athletics');

		completeCycle(game, 'study-athletics');

		expect(game.stats.strength).toBeGreaterThanOrEqual(ADVENTURE_STAT_REQUIREMENT);
		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
		expect(game.studyingActions['study-research'].isActive).toBe(false);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'goal' });
		expect(game.hasBlockedStudying()).toBe(true);
	});

	it('keeps training past the goal when adventure is unlocked', () => {
		const game = adventureGoalGame({
			strength: ADVENTURE_STAT_REQUIREMENT - 1,
			strengthExp: ONE_SHORT
		});
		game.adventureModeUnlocked = true;
		game.startIdleAction('studying', 'study-athletics');

		completeCycle(game, 'study-athletics');

		expect(game.stats.strength).toBeGreaterThanOrEqual(ADVENTURE_STAT_REQUIREMENT);
		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
		expect(game.trainingPause).toBeNull();
	});

	it('flags the goal only on the crossing', () => {
		const game = adventureGoalGame({
			strength: ADVENTURE_STAT_REQUIREMENT - 1,
			strengthExp: ONE_SHORT
		});
		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');
		expect(game.trainingPause?.reason).toBe('goal');

		// Player opens the Library (clears the notice); training is still running
		game.clearTrainingPause();
		const levelAfterGoal = game.stats.strength;
		completeCycle(game, 'study-athletics');

		expect(game.stats.strength).toBeGreaterThanOrEqual(levelAfterGoal);
		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
		expect(game.trainingPause).toBeNull();
	});

	it('reports the stop, not the goal, when the crossing cycle cannot restart', () => {
		const game = adventureGoalGame({
			strength: ADVENTURE_STAT_REQUIREMENT - 1,
			strengthExp: ONE_SHORT
		});
		game.startIdleAction('studying', 'study-athletics');
		game.exp = 0; // can't pay for the next session

		completeCycle(game, 'study-athletics');

		expect(game.stats.strength).toBeGreaterThanOrEqual(ADVENTURE_STAT_REQUIREMENT);
		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'unaffordable' });
	});

	it('does not let a goal notice overwrite an unacknowledged stop', () => {
		const game = adventureGoalGame({
			strength: ADVENTURE_STAT_REQUIREMENT - 1,
			strengthExp: ONE_SHORT
		});
		game.startIdleAction('studying', 'study-athletics');
		game.trainingPause = { stat: 'agility', reason: 'cap' };

		completeCycle(game, 'study-athletics');

		expect(game.studyingActions['study-athletics'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'agility', reason: 'cap' });
	});

	it('sets the marker, and clears it via clearTrainingPause or a training start', () => {
		const game = trainingGame({ strength: 15 });
		expect(game.trainingPause).toBeNull();
		expect(game.hasBlockedStudying()).toBe(false);

		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');
		expect(game.trainingPause).not.toBeNull();
		expect(game.hasBlockedStudying()).toBe(true);

		game.clearTrainingPause();
		expect(game.trainingPause).toBeNull();
		expect(game.hasBlockedStudying()).toBe(false);

		// Pause again, then clear by starting any stat training
		game.stopIdleAction('studying', 'study-research');
		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');
		expect(game.trainingPause).not.toBeNull();
		game.startIdleAction('studying', 'study-kinetics');
		expect(game.trainingPause).toBeNull();
	});

	it('does not persist the marker', () => {
		const game = trainingGame({ strength: 15 });
		game.startIdleAction('studying', 'study-athletics');
		completeCycle(game, 'study-athletics');
		expect(game.trainingPause).not.toBeNull();

		const save = game.exportSave();
		expect(save).not.toContain('trainingPause');

		const loaded = new Game();
		loaded.importSave(save);
		expect(loaded.trainingPause).toBeNull();
	});

	it('resolves an old save stuck at progress 1.0 on the first tick', () => {
		const source = trainingGame({ strength: 1 });
		source.startIdleAction('studying', 'study-athletics');
		const save = JSON.parse(source.exportSave());
		// The old freeze: active stat action parked at 100% with EXP below the cost
		save.gameState.exp = 0;
		save.gameState.studyingActions['study-athletics'].progress = 1.0;

		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		game.updateIdleActions();

		expect(game.studyingActions['study-athletics'].isActive).toBe(false);
		expect(game.studyingActions['study-research'].isActive).toBe(true);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'unaffordable' });
	});
});

describe('getAffordableSpecialUpgrade', () => {
	it('returns null when no special upgrade is affordable', () => {
		const game = new GameBuilder().withLevel(5).withExp(0).build();
		expect(game.getAffordableSpecialUpgrade()).toBeNull();
	});

	it('returns the first affordable special upgrade', () => {
		const game = new GameBuilder().withLevel(5).withExp(1e12).build();
		const special = Object.values(game.upgrades).filter((u) => u.category === 'special');
		expect(game.getAffordableSpecialUpgrade()?.id).toBe(special[0].id);
	});

	it('skips upgrades above the current level', () => {
		const game = new GameBuilder().withLevel(1).withExp(1e12).build();
		const result = game.getAffordableSpecialUpgrade();
		expect(result === null || (result.minLevel ?? 0) <= 1).toBe(true);
		for (const u of Object.values(game.upgrades)) {
			if (u.category === 'special' && (u.minLevel ?? 0) > 1) {
				expect(result?.id).not.toBe(u.id);
			}
		}
	});

	it('skips maxed upgrades', () => {
		const game = new GameBuilder().withLevel(5).withExp(1e12).build();
		for (const u of Object.values(game.upgrades)) {
			if (u.category === 'special') u.currentLevel = u.maxLevel;
		}
		expect(game.getAffordableSpecialUpgrade()).toBeNull();
	});

	it('skips special upgrades that cost more than the current EXP', () => {
		const game = new GameBuilder().withLevel(5).withExp(1e12).build();
		const special = Object.values(game.upgrades).filter((u) => u.category === 'special');
		game.exp = game.getUpgradeCost(special[0].id) - 1;
		const result = game.getAffordableSpecialUpgrade();
		expect(result?.id).not.toBe(special[0].id);
	});
});

describe('Goal notice on the final crossing', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('still fires when the same completion unlocks adventure', () => {
		let level = ADVENTURE_STAT_REQUIREMENT - 1;
		let adventureUnlocked = false;
		const manager = new IdleActionManager({
			getStudyingSpeedMultiplier: () => 1,
			getStudyingCostMultiplier: () => 1,
			getRuminateExpBonus: () => 0,
			getDisciplineMultiplier: () => 1,
			getCurrentLevel: () => 3,
			getGlobalIdleSpeedMultiplier: () => 1,
			getRuminateSpeedMultiplier: () => 1,
			getStatStudyingCost: () => 1,
			// The last stat reaching the requirement unlocks adventure in the same step
			addStatExp: () => {
				level++;
				adventureUnlocked = true;
				return { success: true, leveledUp: true, newLevel: level };
			},
			getCritChance: () => 0,
			getCurrentExp: () => 1e9,
			getRuminateMultiplierPercent: () => 1,
			getRuminateCritChance: () => 0,
			getRuminateCritDamage: () => 0.5,
			getStatGainBonus: () => 0,
			getStatGainMultiplierPercent: () => 1,
			getStudyingCritChance: () => 0,
			getStudyingCritDamage: () => 0.5,
			getMaxStatLevel: () => 100,
			getCurrentStatLevel: () => level,
			isAdventureUnlocked: () => adventureUnlocked,
			getStatGoal: () => ADVENTURE_STAT_REQUIREMENT,
			researchFollowsTraining: () => true
		});
		manager.startIdleAction('studying', 'study-athletics');
		vi.advanceTimersByTime(manager.getStudyingAction('study-athletics')!.duration + 100);

		const [result] = manager.updateIdleActions();

		expect(result.trainingPause).toEqual({ stat: 'strength', reason: 'goal' });
		expect(manager.getStudyingAction('study-athletics')!.isActive).toBe(true);
		expect(manager.getStudyingAction('study-research')!.isActive).toBe(false);
	});
});
