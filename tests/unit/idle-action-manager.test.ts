import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	IdleActionManager,
	type IdleActionDependencies,
	type IdleAction
} from '../../src/lib/managers/idle-action-manager';
import { STUDYING_REWARD, LEVEL_POWER_MULTIPLIER } from '../../src/lib/constants/game';
import { ParametricIdleActionBuilder } from '../helpers/parametric-idle-action-builder';

/**
 * Test helper builder for creating IdleActionManager with mock dependencies
 */
class IdleActionManagerBuilder {
	private deps: IdleActionDependencies = {
		getStudyingSpeedMultiplier: () => 1.0,
		getStudyingCostMultiplier: () => 1.0,
		getRuminateExpBonus: () => 0,
		getDisciplineMultiplier: () => 1.0,
		getCurrentLevel: () => 1,
		getGlobalIdleSpeedMultiplier: () => 1.0,
		getRuminateSpeedMultiplier: () => 1.0,
		getStatStudyingCost: () => 100,
		addStatExp: () => ({ success: true, leveledUp: false, newLevel: 1 }),
		getCritChance: () => 0.0,
		getCurrentExp: () => 1000,
		getRuminateMultiplierPercent: () => 1.0,
		getRuminateCritChance: () => 0.0,
		getRuminateCritDamage: () => 0.5,
		getStatGainBonus: () => 0,
		getStatGainMultiplierPercent: () => 1.0,
		getStudyingCritChance: () => 0.0,
		getStudyingCritDamage: () => 0.5,
		getMaxStatLevel: () => 10,
		getCurrentStatLevel: () => 1,
		isAdventureUnlocked: () => false,
		getStatGoal: () => ADVENTURE_STAT_REQUIREMENT,
		researchFollowsTraining: () => true
	};

	withStudyingSpeed(multiplier: number): this {
		this.deps.getStudyingSpeedMultiplier = () => multiplier;
		return this;
	}

	withGlobalIdleSpeed(multiplier: number): this {
		this.deps.getGlobalIdleSpeedMultiplier = () => multiplier;
		return this;
	}

	withRuminateSpeed(multiplier: number): this {
		this.deps.getRuminateSpeedMultiplier = () => multiplier;
		return this;
	}

	withRuminateBonus(bonus: number): this {
		this.deps.getRuminateExpBonus = () => bonus;
		return this;
	}

	withCritChance(chance: number): this {
		this.deps.getCritChance = () => chance;
		return this;
	}

	withStudyingCritChance(chance: number): this {
		this.deps.getStudyingCritChance = () => chance;
		return this;
	}

	withAddStatExp(fn: IdleActionDependencies['addStatExp']): this {
		this.deps.addStatExp = fn;
		return this;
	}

	withLevel(level: number): this {
		this.deps.getCurrentLevel = () => level;
		return this;
	}

	withCurrentExp(exp: number): this {
		this.deps.getCurrentExp = () => exp;
		return this;
	}

	build(): IdleActionManager {
		return new IdleActionManager(this.deps);
	}
}

describe('IdleActionManager', () => {
	let manager: IdleActionManager;

	beforeEach(() => {
		manager = new IdleActionManagerBuilder().build();
	});

	describe('Initialization', () => {
		it('should initialize training actions with correct defaults', () => {
			const actions = manager.getStudyingActions();

			expect(actions['study-research']).toBeDefined();
			expect(actions['study-research'].name).toBe('research');
			expect(actions['study-research'].expCost).toBe(0); // Free!
			expect(actions['study-research'].isActive).toBe(false);
			expect(actions['study-research'].progress).toBe(0);

			expect(actions['study-athletics']).toBeDefined();
			expect(actions['study-athletics'].trainsStat).toBe('strength');
			expect(actions['study-athletics'].expCost).toBe(10);

			expect(actions['study-kinetics']).toBeDefined();
			expect(actions['study-kinetics'].trainsStat).toBe('agility');

			expect(actions['study-selfdefense']).toBeDefined();
			expect(actions['study-selfdefense'].trainsStat).toBe('willpower');

			expect(actions['study-fitness']).toBeDefined();
			expect(actions['study-fitness'].trainsStat).toBe('endurance');
		});

		it('should initialize meditation actions with correct defaults', () => {
			const actions = manager.getMeditationActions();

			expect(actions['disassociate']).toBeDefined();
			expect(actions['disassociate'].oneTime).toBe(false);
			expect(actions['disassociate'].expCost).toBe(100);
		});

		it('should allow getting individual actions', () => {
			const ruminate = manager.getStudyingAction('study-research');
			expect(ruminate).toBeDefined();
			expect(ruminate?.name).toBe('research');

			const meditation = manager.getMeditationAction('disassociate');
			expect(meditation).toBeDefined();
			expect(meditation?.name).toBe('disassociate');
		});

		it('should return undefined for non-existent actions', () => {
			expect(manager.getStudyingAction('nonexistent')).toBeUndefined();
			expect(manager.getMeditationAction('nonexistent')).toBeUndefined();
		});
	});

	describe('Action Lifecycle', () => {
		it('should start an action and set it as active', () => {
			const result = manager.startIdleAction('studying', 'study-research');

			expect(result).toBe(true);
			const action = manager.getStudyingAction('study-research');
			expect(action?.isActive).toBe(true);
			expect(action?.progress).toBe(0);
		});

		it('should stop other actions when starting a new one', () => {
			// Start first action
			manager.startIdleAction('studying', 'study-research');
			expect(manager.getStudyingAction('study-research')?.isActive).toBe(true);

			// Start second action
			manager.startIdleAction('studying', 'study-athletics');

			// First action should be stopped
			expect(manager.getStudyingAction('study-research')?.isActive).toBe(false);
			expect(manager.getStudyingAction('study-athletics')?.isActive).toBe(true);
		});

		it('should allow stopping an active action', () => {
			manager.startIdleAction('studying', 'study-research');
			expect(manager.getStudyingAction('study-research')?.isActive).toBe(true);

			manager.stopIdleAction('studying', 'study-research');

			const action = manager.getStudyingAction('study-research');
			expect(action?.isActive).toBe(false);
			expect(action?.progress).toBe(0);
		});

		it('should return false when starting non-existent action', () => {
			const result = manager.startIdleAction('studying', 'nonexistent');
			expect(result).toBe(false);
		});

		it('should apply training speed multiplier', () => {
			const manager = new IdleActionManagerBuilder().withStudyingSpeed(2).build();

			manager.startIdleAction('studying', 'study-athletics');

			const action = manager.getStudyingAction('study-athletics');
			// Studying speed is a speed multiplier (above 1 = faster): 15000 / 2
			expect(action?.duration).toBe(15000 / 2);
		});

		it('should apply global idle speed multiplier', () => {
			const manager = new IdleActionManagerBuilder().withGlobalIdleSpeed(2.0).build();

			manager.startIdleAction('studying', 'study-athletics');

			const action = manager.getStudyingAction('study-athletics');
			// Base 15000ms, global speed 2.0 means 2x faster (duration / 2.0)
			expect(action?.duration).toBe(15000 / 2.0);
		});

		it('should apply combined training and global speed multipliers', () => {
			const manager = new IdleActionManagerBuilder()
				.withStudyingSpeed(1.25) // 25% faster
				.withGlobalIdleSpeed(2.0) // 2x faster (divide)
				.build();

			manager.startIdleAction('studying', 'study-athletics');

			const action = manager.getStudyingAction('study-athletics');
			// 15000 / (1.25 * 2.0) = 6000
			expect(action?.duration).toBe(6000);
		});

		it('should apply ruminate-specific and global speed multipliers', () => {
			const manager = new IdleActionManagerBuilder()
				.withRuminateSpeed(1.5) // 1.5x faster
				.withGlobalIdleSpeed(2.0) // 2x faster
				.build();

			manager.startIdleAction('studying', 'study-research');

			const action = manager.getStudyingAction('study-research');
			// 15000 / (1.5 * 2.0) = 15000 / 3.0 = 5000
			expect(action?.duration).toBe(5000);
		});
	});

	describe('Progress Calculation', () => {
		it('should update progress based on elapsed time', () => {
			vi.useFakeTimers();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			// Advance time by half the duration
			vi.advanceTimersByTime(action!.duration / 2);

			manager.updateIdleActions();

			expect(action?.progress).toBeCloseTo(0.5, 1);

			vi.useRealTimers();
		});

		it('should complete action when progress >= 1.0', () => {
			vi.useFakeTimers();

			const manager = new IdleActionManagerBuilder().withRuminateBonus(5).build();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			// Advance time to complete the action
			vi.advanceTimersByTime(action!.duration + 100);

			const results = manager.updateIdleActions();

			expect(results).toHaveLength(1);
			expect(results[0].expGained).toBe(15); // 10 base + 5 bonus
			expect(results[0].shouldContinue).toBe(true);

			// Ruminate should restart
			expect(action?.isActive).toBe(true);
			expect(action?.progress).toBe(0);

			vi.useRealTimers();
		});

		it('should handle multiple completions in one update', () => {
			vi.useFakeTimers();

			manager.startIdleAction('studying', 'study-research');
			manager.startIdleAction('meditation', 'disassociate');

			const trainingAction = manager.getStudyingAction('study-research');
			const meditationAction = manager.getMeditationAction('disassociate');

			// Advance time to complete both
			const maxDuration = Math.max(trainingAction!.duration, meditationAction!.duration);
			vi.advanceTimersByTime(maxDuration + 100);

			const results = manager.updateIdleActions();

			// Should have results from both completions
			expect(results.length).toBeGreaterThanOrEqual(1);

			vi.useRealTimers();
		});
	});

	describe('Studying speed (Speed Reading)', () => {
		it('shortens studying duration when the speed multiplier is above 1', () => {
			const base = new IdleActionManagerBuilder().build();
			const fast = new IdleActionManagerBuilder().withStudyingSpeed(2).build();

			base.startIdleAction('studying', 'study-athletics');
			fast.startIdleAction('studying', 'study-athletics');

			const baseDuration = base.getStudyingAction('study-athletics')!.duration;
			const fastDuration = fast.getStudyingAction('study-athletics')!.duration;
			expect(fastDuration).toBeLessThan(baseDuration);
			expect(fastDuration).toBe(Math.floor(baseDuration / 2));
		});
	});

	describe('Studying reward', () => {
		it('grants STUDYING_REWARD stat EXP per completion before bonuses', () => {
			vi.useFakeTimers();
			const addStatExp = vi.fn(() => ({ success: true, leveledUp: false, newLevel: 1 }));
			const m = new IdleActionManagerBuilder().withAddStatExp(addStatExp).build();

			m.startIdleAction('studying', 'study-athletics');
			vi.advanceTimersByTime(m.getStudyingAction('study-athletics')!.duration + 100);
			m.updateIdleActions();

			expect(addStatExp).toHaveBeenCalledWith('strength', STUDYING_REWARD);
			vi.useRealTimers();
		});
	});

	describe('Research level multiplier', () => {
		it('uses LEVEL_POWER_MULTIPLIER per level above 1', () => {
			vi.useFakeTimers();
			const m = new IdleActionManagerBuilder().withLevel(3).build();

			m.startIdleAction('studying', 'study-research');
			vi.advanceTimersByTime(m.getStudyingAction('study-research')!.duration + 100);
			const results = m.updateIdleActions();

			expect(results[0].expGained).toBe(10 * Math.pow(LEVEL_POWER_MULTIPLIER, 2));
			vi.useRealTimers();
		});
	});

	describe('Ruminate Completion', () => {
		it('should award base EXP on ruminate completion', () => {
			vi.useFakeTimers();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			vi.advanceTimersByTime(action!.duration + 100);

			const results = manager.updateIdleActions();

			expect(results[0].expGained).toBe(10); // Base reward
			expect(results[0].shouldContinue).toBe(true);
			expect(results[0].statGained).toBeUndefined();

			vi.useRealTimers();
		});

		it('should add ruminate bonus to EXP reward', () => {
			vi.useFakeTimers();

			const manager = new IdleActionManagerBuilder().withRuminateBonus(25).build();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			vi.advanceTimersByTime(action!.duration + 100);

			const results = manager.updateIdleActions();

			expect(results[0].expGained).toBe(35); // 10 base + 25 bonus

			vi.useRealTimers();
		});

		it('should automatically restart ruminate after completion', () => {
			vi.useFakeTimers();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			vi.advanceTimersByTime(action!.duration + 100);
			manager.updateIdleActions();

			// Should still be active and reset to 0 progress
			expect(action?.isActive).toBe(true);
			expect(action?.progress).toBe(0);

			vi.useRealTimers();
		});
	});

	describe('Training Completion', () => {
		it('should level up stat after accumulating training EXP', () => {
			vi.useFakeTimers();

			const manager = new ParametricIdleActionBuilder()
				.withStudyingRewardOf(STUDYING_REWARD)
				.withStatLevelCostOf(1, 5 * STUDYING_REWARD) // 5 trainings to level 1→2
				.withCurrentExp(500) // Sufficient character EXP for training costs
				.build();

			// Complete 5 trainings = 50 stat EXP = level up
			for (let i = 0; i < 5; i++) {
				manager.startIdleAction('studying', 'study-athletics');
				const action = manager.getStudyingAction('study-athletics');
				vi.advanceTimersByTime(action!.duration + 100);
				const results = manager.updateIdleActions();

				// v0.1.5+: Training no longer awards character EXP
				expect(results[0].expGained).toBe(0);
				expect(results[0].shouldContinue).toBe(true);

				// On final training, should level up
				if (i === 4) {
					expect(results[0].statGained).toBeDefined();
					expect(results[0].statGained?.stat).toBe('strength');
					expect(results[0].statGained?.amount).toBe(1);
				}
			}

			// Training should still be active (Progress Knight style - never stops)
			const action = manager.getStudyingAction('study-athletics');
			expect(action?.isActive).toBe(true);

			vi.useRealTimers();
		});

		it('should continue training indefinitely without level-up', () => {
			vi.useFakeTimers();

			const manager = new ParametricIdleActionBuilder()
				.withStudyingRewardOf(STUDYING_REWARD)
				.withStatLevelCostOf(1, 10 * STUDYING_REWARD) // 10 trainings to level (won't reach it)
				.withCurrentExp(500)
				.build();

			// Complete 5 trainings (half the cost - not enough to level up)
			for (let i = 0; i < 5; i++) {
				manager.startIdleAction('studying', 'study-athletics');
				const action = manager.getStudyingAction('study-athletics');
				vi.advanceTimersByTime(action!.duration + 100);
				const results = manager.updateIdleActions();

				// v0.1.5+: Training continues indefinitely (Progress Knight style)
				expect(results[0].expGained).toBe(0);
				expect(results[0].shouldContinue).toBe(true);
				expect(results[0].statGained).toBeUndefined(); // No level-up yet

				// Training should continue
				expect(action?.isActive).toBe(true);
				expect(action?.progress).toBe(0);
			}

			vi.useRealTimers();
		});

		it('should level up faster with crits (2x stat EXP)', () => {
			vi.useFakeTimers();

			// Mock Math.random to always crit
			const originalRandom = Math.random;
			Math.random = () => 0.01; // Always less than crit chance

			const manager = new ParametricIdleActionBuilder()
				.withStudyingRewardOf(STUDYING_REWARD)
				.withStudyingCritDamage(1.0) // +100% damage = 2x total on crit
				.withStatLevelCostOf(1, 6 * STUDYING_REWARD) // 6 plain trainings, 3 with crits
				.withStudyingCritChance(1.0) // 100% training crit chance
				.withCurrentExp(500)
				.build();

			// With crits (2x each) only 3 trainings are needed; without, 6
			for (let i = 0; i < 3; i++) {
				manager.startIdleAction('studying', 'study-athletics');
				const action = manager.getStudyingAction('study-athletics');
				vi.advanceTimersByTime(action!.duration + 100);
				const results = manager.updateIdleActions();

				// On final training, should level up
				if (i === 2) {
					expect(results[0].statGained).toBeDefined();
					expect(results[0].statGained?.stat).toBe('strength');
				}
			}

			Math.random = originalRandom;
			vi.useRealTimers();
		});

		it('should train different stats correctly', () => {
			vi.useFakeTimers();

			const manager = new ParametricIdleActionBuilder()
				.withStudyingRewardOf(STUDYING_REWARD)
				.withStatLevelCostOf(1, 5 * STUDYING_REWARD) // Each stat needs 5 trainings
				.withCurrentExp(500)
				.build();

			// Train each stat 5 times (50 stat EXP each = level up)
			const stats = [
				{ action: 'study-kinetics', stat: 'agility' },
				{ action: 'study-selfdefense', stat: 'willpower' },
				{ action: 'study-fitness', stat: 'endurance' }
			];

			for (const { action: actionName, stat } of stats) {
				for (let i = 0; i < 5; i++) {
					manager.startIdleAction('studying', actionName);
					const action = manager.getStudyingAction(actionName);
					vi.advanceTimersByTime(action!.duration + 100);
					const results = manager.updateIdleActions();

					// On final training, should level up the correct stat
					if (i === 4) {
						expect(results[0].statGained?.stat).toBe(stat);
					}
				}
			}

			vi.useRealTimers();
		});
	});

	describe('Meditation Completion', () => {
		it('should complete disassociate meditation', () => {
			vi.useFakeTimers();

			manager.startIdleAction('meditation', 'disassociate');
			const action = manager.getMeditationAction('disassociate');

			vi.advanceTimersByTime(action!.duration + 100);

			const results = manager.updateIdleActions();

			expect(results[0].expGained).toBe(0); // No EXP from meditation
			expect(action?.isActive).toBe(false);
			expect(action?.completed).toBeUndefined(); // Not a one-time action

			vi.useRealTimers();
		});
	});

	describe('Migration', () => {
		it('should migrate training actions and preserve progress', () => {
			const savedActions: { [key: string]: IdleAction } = {
				'study-research': {
					id: 'study-research',
					name: 'Old Name',
					description: 'Old description',
					progress: 0.75,
					baseDuration: 15000,
					duration: 15000,
					expCost: 0,
					isActive: true,
					lastUpdate: 12345
				}
			};

			manager.migrateStudyingActions(savedActions);

			const action = manager.getStudyingAction('study-research');
			expect(action?.progress).toBe(0.75); // Preserved
			expect(action?.isActive).toBe(true); // Preserved
			expect(action?.lastUpdate).toBe(12345); // Preserved
			expect(action?.name).toBe('research'); // Updated to new definition
		});

		it('should add new actions during migration', () => {
			const savedActions: { [key: string]: IdleAction } = {
				'study-research': {
					id: 'study-research',
					name: 'Research',
					description: 'Learn through observation',
					progress: 0,
					baseDuration: 15000,
					duration: 15000,
					expCost: 0,
					isActive: false,
					lastUpdate: Date.now()
				}
			};

			manager.migrateStudyingActions(savedActions);

			// Should have all actions, including new ones
			const actions = manager.getStudyingActions();
			expect(actions['study-research']).toBeDefined();
			expect(actions['study-athletics']).toBeDefined();
			expect(actions['study-kinetics']).toBeDefined();
			expect(actions['study-selfdefense']).toBeDefined();
			expect(actions['study-fitness']).toBeDefined();
		});
	});

	describe('Saving progress only (0009 §7)', () => {
		it('serializes progress, active state and lastUpdate, not definitions', () => {
			manager.migrateStudyingActions({
				'study-research': { progress: 0.25, isActive: true, lastUpdate: 777 }
			});
			const saved = manager.serializeStudying();
			expect(saved['study-research']).toEqual({ progress: 0.25, isActive: true, lastUpdate: 777 });
			expect(Object.keys(saved['study-research']).sort()).toEqual([
				'isActive',
				'lastUpdate',
				'progress'
			]);
		});

		it('writes completed only once it is set', () => {
			manager.migrateMeditationActions({
				disassociate: { progress: 0, isActive: false, lastUpdate: 1, completed: true }
			});
			expect(manager.serializeMeditation().disassociate.completed).toBe(true);
			expect(manager.serializeStudying()['study-research']).not.toHaveProperty('completed');
		});

		it('round-trips through migrate', () => {
			manager.migrateStudyingActions({
				'study-kinetics': { progress: 0.6, isActive: false, lastUpdate: 42 }
			});
			const saved = manager.serializeStudying();
			manager.migrateStudyingActions(saved);
			expect(manager.serializeStudying()).toEqual(saved);
		});

		it('no longer remaps pre-rebrand ids: the 2.0 migration does that once', () => {
			manager.migrateStudyingActions({
				'practice-ruminate': { progress: 0.9, isActive: true, lastUpdate: 1 }
			});
			expect(manager.getStudyingAction('study-research')?.progress).toBe(0);
		});
	});

	describe('Edge Cases', () => {
		it('should handle zero duration gracefully', () => {
			const manager = new IdleActionManagerBuilder()
				.withStudyingSpeed(0) // Would cause division by zero
				.build();

			// Should not throw
			expect(() => manager.startIdleAction('studying', 'study-athletics')).not.toThrow();
		});

		it('never lets a duration reach 0, which would make progress NaN and lock the save', () => {
			const manager = new IdleActionManagerBuilder().withGlobalIdleSpeed(1e9).build();
			manager.startIdleAction('studying', 'study-research');
			const duration = manager.getStudyingAction('study-research')!.duration;
			expect(duration).toBeGreaterThanOrEqual(1);
			expect(Number.isFinite(duration)).toBe(true);
		});

		it('keeps a finite duration when a speed multiplier is 0', () => {
			const manager = new IdleActionManagerBuilder().withStudyingSpeed(0).build();
			manager.startIdleAction('studying', 'study-athletics');
			expect(Number.isFinite(manager.getStudyingAction('study-athletics')!.duration)).toBe(true);
		});

		it('should handle very high speed multipliers', () => {
			const manager = new IdleActionManagerBuilder().withGlobalIdleSpeed(1000).build();

			manager.startIdleAction('studying', 'study-research');
			const action = manager.getStudyingAction('study-research');

			// Should result in very short duration
			expect(action?.duration).toBe(15);
		});

		it('should not update inactive actions', () => {
			vi.useFakeTimers();

			manager.startIdleAction('studying', 'study-research');
			manager.stopIdleAction('studying', 'study-research');

			vi.advanceTimersByTime(100000); // Long time

			const results = manager.updateIdleActions();

			expect(results).toHaveLength(0); // No completions

			vi.useRealTimers();
		});

		it('should handle calling updateIdleActions with no active actions', () => {
			const results = manager.updateIdleActions();
			expect(results).toHaveLength(0);
		});
	});
});
