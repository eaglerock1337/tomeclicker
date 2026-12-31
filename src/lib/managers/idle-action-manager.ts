import type { Stats } from '../game';
import {
	STUDYING_BASE_COST,
	ADVENTURE_STAT_REQUIREMENT,
	RUMINATE_BASE_DURATION,
	STUDYING_BASE_DURATION,
	MEDITATION_DISASSOCIATE_DURATION,
	MEDITATION_DISASSOCIATE_COST
} from '../constants/game';
import { researchRewardBeforeCrit, statExpBeforeCrit } from '../utils/calculations';
import { loadAdventure } from '#lib/config/config-loader.ts';

/** The longest gap one tick plays through, shared with adventure (adventure.yaml) */
export const MAX_TICK_MS = loadAdventure().time.maxTickSeconds * 1000;

export type TrainableStat = keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>;

/**
 * Why the Library wants attention: training handed over to Research
 * ('unaffordable', 'cap'), or a stat just reached the adventure goal ('goal',
 * training keeps going)
 */
export type TrainingPauseReason = 'unaffordable' | 'cap' | 'goal';

/**
 * Represents a studying or meditation action
 */
export interface IdleAction {
	id: string;
	name: string;
	description: string;
	/** Progress from 0 to 1 */
	progress: number;
	/** Base duration in milliseconds */
	baseDuration: number;
	/** Current duration after upgrades */
	duration: number;
	/** EXP cost to start/continue this action */
	expCost: number;
	/** Whether this action is currently active */
	isActive: boolean;
	/** Last time progress was updated */
	lastUpdate: number;
	/** What stat this studies (if any) - only base stats, not EXP properties */
	trainsStat?: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>;
	/** Whether this is a one-time action */
	oneTime?: boolean;
	/** Whether this one-time action is completed */
	completed?: boolean;
}

/**
 * The part of an action that is progress, not definition. This is all a save
 * stores (0009 §7); everything else comes from the game's own config.
 */
export type SavedAction = Pick<IdleAction, 'progress' | 'isActive' | 'lastUpdate' | 'completed'>;

/**
 * Result of completing an idle action
 */
export interface ActionCompletionResult {
	/** EXP gained from completion */
	expGained: number;
	/** Stat that was leveled up (if any) */
	statGained?: {
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>;
		amount: number;
	};
	/** EXP cost for the stat level (if studying) */
	expCost?: number;
	/** Whether the action should continue running */
	shouldContinue: boolean;
	/** Set when stat training stopped (why, and for which stat) */
	trainingPause?: { stat: TrainableStat; reason: TrainingPauseReason };
	/** True for a Research (ruminate) completion */
	isResearch?: boolean;
}

/**
 * Dependencies required by IdleActionManager
 */
export interface IdleActionDependencies {
	/** Crit roll in [0, 1). Game passes its seedable Rng (0014); defaults to Math.random. */
	rollCrit?: () => number;
	/** Get studying speed multiplier from upgrades */
	getStudyingSpeedMultiplier: () => number;
	/** Get studying cost multiplier from upgrades */
	getStudyingCostMultiplier: () => number;
	/** Get ruminate EXP bonus from upgrades */
	getRuminateExpBonus: () => number;
	/** Get Discipline multiplier for character EXP gains (not stat EXP) */
	getDisciplineMultiplier: () => number;
	/** Get current character level */
	getCurrentLevel: () => number;
	/** Get global idle speed multiplier from upgrades */
	getGlobalIdleSpeedMultiplier: () => number;
	/** Get ruminate-specific speed multiplier */
	getRuminateSpeedMultiplier: () => number;
	/** Get character EXP cost to start studying a specific stat (v0.1.5+) */
	getStatStudyingCost: (
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	) => number;
	/** Add stat EXP and handle level ups (v0.1.5+) */
	addStatExp: (
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>,
		amount: number
	) => { success: boolean; leveledUp: boolean; newLevel: number };
	/** Get current crit chance (for studying rewards) */
	getCritChance: () => number;
	/** Get current EXP balance */
	getCurrentExp: () => number;
	/** Get ruminate percentage multiplier from upgrades */
	getRuminateMultiplierPercent: () => number;
	/** Get ruminate crit chance from upgrades */
	getRuminateCritChance: () => number;
	/** Get ruminate crit damage multiplier from upgrades */
	getRuminateCritDamage: () => number;
	/** Get stat gain bonus from upgrades */
	getStatGainBonus: () => number;
	/** Get stat gain percentage multiplier from upgrades */
	getStatGainMultiplierPercent: () => number;
	/** Get studying crit chance from upgrades */
	getStudyingCritChance: () => number;
	/** Get studying crit damage multiplier from upgrades */
	getStudyingCritDamage: () => number;
	/** Whether Adventure mode is already unlocked */
	isAdventureUnlocked: () => boolean;
	/** The stat level the player is asked to reach next (0003) */
	getStatGoal: () => number;
	/** Whether Research starts by itself when stat training ends (0034 §2) */
	researchFollowsTraining: () => boolean;
	/** Get max level for a specific stat */
	getMaxStatLevel: (
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	) => number;
	/** Get current level for a specific stat */
	getCurrentStatLevel: (
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	) => number;
}

/**
 * Manages all idle action state and lifecycle
 * Handles studying, meditation, and ruminate actions
 */
export class IdleActionManager {
	private studyingActions: { [key: string]: IdleAction };
	private meditationActions: { [key: string]: IdleAction };
	/** When a save was loaded, until the next tick; 0 otherwise */
	private restoredAt = 0;

	private rollCrit(): number {
		return this.deps.rollCrit ? this.deps.rollCrit() : Math.random();
	}

	constructor(private deps: IdleActionDependencies) {
		this.studyingActions = this.initializeStudyingActions();
		this.meditationActions = this.initializeMeditationActions();
	}

	/**
	 * Initializes studying actions for stat development
	 */
	private initializeStudyingActions(): { [key: string]: IdleAction } {
		return {
			'study-research': {
				id: 'study-research',
				name: 'research',
				description: 'study academic texts to gain experience and insights',
				progress: 0,
				baseDuration: RUMINATE_BASE_DURATION,
				duration: RUMINATE_BASE_DURATION,
				expCost: 0, // Free to use!
				isActive: false,
				lastUpdate: Date.now()
			},
			'study-athletics': {
				id: 'study-athletics',
				name: 'study athletics',
				description: 'theoretical athletic performance techniques',
				progress: 0,
				baseDuration: STUDYING_BASE_DURATION,
				duration: STUDYING_BASE_DURATION,
				expCost: STUDYING_BASE_COST,
				isActive: false,
				lastUpdate: Date.now(),
				trainsStat: 'strength'
			},
			'study-kinetics': {
				id: 'study-kinetics',
				name: 'study kinetics',
				description: 'classical kinetic reflex methodologies',
				progress: 0,
				baseDuration: STUDYING_BASE_DURATION,
				duration: STUDYING_BASE_DURATION,
				expCost: STUDYING_BASE_COST,
				isActive: false,
				lastUpdate: Date.now(),
				trainsStat: 'agility'
			},
			'study-selfdefense': {
				id: 'study-selfdefense',
				name: 'study self-defense',
				description: 'academic principles of defensive tactics',
				progress: 0,
				baseDuration: STUDYING_BASE_DURATION,
				duration: STUDYING_BASE_DURATION,
				expCost: STUDYING_BASE_COST,
				isActive: false,
				lastUpdate: Date.now(),
				trainsStat: 'willpower'
			},
			'study-fitness': {
				id: 'study-fitness',
				name: 'study fitness',
				description: 'applications of physical fitness theory',
				progress: 0,
				baseDuration: STUDYING_BASE_DURATION,
				duration: STUDYING_BASE_DURATION,
				expCost: STUDYING_BASE_COST,
				isActive: false,
				lastUpdate: Date.now(),
				trainsStat: 'endurance'
			}
		};
	}

	/**
	 * Initializes meditation actions
	 */
	private initializeMeditationActions(): { [key: string]: IdleAction } {
		return {
			disassociate: {
				id: 'disassociate',
				name: 'disassociate',
				description: 'take a mental health day. increases offline progress time.',
				progress: 0,
				baseDuration: MEDITATION_DISASSOCIATE_DURATION,
				duration: MEDITATION_DISASSOCIATE_DURATION,
				expCost: MEDITATION_DISASSOCIATE_COST,
				isActive: false,
				lastUpdate: Date.now(),
				oneTime: false
			}
		};
	}

	/**
	 * Gets all studying actions
	 */
	getStudyingActions(): { [key: string]: IdleAction } {
		return this.studyingActions;
	}

	/**
	 * Gets all meditation actions
	 */
	getMeditationActions(): { [key: string]: IdleAction } {
		return this.meditationActions;
	}

	/**
	 * Gets a specific studying action
	 */
	getStudyingAction(actionId: string): IdleAction | undefined {
		return this.studyingActions[actionId];
	}

	/**
	 * Gets a specific meditation action
	 */
	getMeditationAction(actionId: string): IdleAction | undefined {
		return this.meditationActions[actionId];
	}

	/**
	 * Restores saved studying progress onto the latest definitions
	 * Preserves progress and active state while adding new actions. Legacy
	 * action ids were renamed once, by the 1.0 -> 2.0 save migration.
	 */
	migrateStudyingActions(savedActions: { [key: string]: SavedAction }): void {
		this.studyingActions = this.restore(this.initializeStudyingActions(), savedActions);
	}

	/**
	 * Restores saved meditation progress onto the latest definitions
	 * Preserves progress and active state while adding new actions
	 */
	migrateMeditationActions(savedActions: { [key: string]: SavedAction }): void {
		this.meditationActions = this.restore(this.initializeMeditationActions(), savedActions);
	}

	/** Progress only, as a save stores it (0009 §7) */
	serializeStudying(): { [key: string]: SavedAction } {
		return this.serialize(this.studyingActions);
	}

	/** Progress only, as a save stores it (0009 §7) */
	serializeMeditation(): { [key: string]: SavedAction } {
		return this.serialize(this.meditationActions);
	}

	private serialize(actions: { [key: string]: IdleAction }): { [key: string]: SavedAction } {
		const saved: { [key: string]: SavedAction } = {};
		for (const [id, action] of Object.entries(actions)) {
			saved[id] = {
				progress: action.progress,
				isActive: action.isActive,
				lastUpdate: action.lastUpdate,
				...(action.completed !== undefined ? { completed: action.completed } : {})
			};
		}
		return saved;
	}

	private restore(
		freshActions: { [key: string]: IdleAction },
		savedActions: { [key: string]: SavedAction }
	): { [key: string]: IdleAction } {
		this.restoredAt = Date.now();
		for (const actionId in freshActions) {
			const savedAction = savedActions[actionId];
			if (savedAction) {
				// Older builds could save negative progress after the clock moved back
				freshActions[actionId].progress = Math.max(0, savedAction.progress);
				freshActions[actionId].isActive = savedAction.isActive;
				freshActions[actionId].lastUpdate = savedAction.lastUpdate;
				if (savedAction.completed !== undefined) {
					freshActions[actionId].completed = savedAction.completed;
				}
			}
		}

		// Rebuilt actions start at base duration; bring them in line with upgrades
		for (const action of Object.values(freshActions)) this.applySpeed(action);
		return freshActions;
	}

	/**
	 * Duration of an action with current speed upgrades applied
	 */
	private speedAdjustedDuration(action: IdleAction): number {
		const globalSpeed = this.deps.getGlobalIdleSpeedMultiplier();
		let duration: number;
		if (action.id === 'study-research') {
			// Research gets both Research-specific and global idle speed
			duration = Math.floor(
				action.baseDuration / (this.deps.getRuminateSpeedMultiplier() * globalSpeed)
			);
		} else if (action.trainsStat) {
			// Stat studying gets studying speed and global idle speed
			duration = Math.floor(
				action.baseDuration / (this.deps.getStudyingSpeedMultiplier() * globalSpeed)
			);
		} else {
			// Other idle actions just get global speed
			duration = Math.floor(action.baseDuration / globalSpeed);
		}
		// A duration of 0 makes progress += elapsed / 0 infinite or NaN, and a NaN
		// would be written to the save as null and lock it on the next load.
		return Number.isFinite(duration) ? Math.max(1, duration) : action.baseDuration;
	}

	/**
	 * Sets action.duration from current upgrades. The one place durations are
	 * computed: call on start, on auto-restart and on load. Progress is a 0-1
	 * fraction, so it carries over to the new duration unchanged.
	 */
	private applySpeed(action: IdleAction): void {
		action.duration = this.speedAdjustedDuration(action);
	}

	/**
	 * The duration an action would have if started now (for display)
	 */
	getSpeedAdjustedDuration(actionId: string): number {
		const action = this.studyingActions[actionId] ?? this.meditationActions[actionId];
		return action ? this.speedAdjustedDuration(action) : 0;
	}

	/**
	 * Re-applies speed to every running action, so a speed upgrade bought
	 * mid-cycle reaches the cycle in progress
	 */
	refreshActiveDurations(): void {
		for (const action of [
			...Object.values(this.studyingActions),
			...Object.values(this.meditationActions)
		]) {
			if (action.isActive) this.applySpeed(action);
		}
	}

	/**
	 * Starts an idle action (Progress Knight style - keeps running until switched)
	 * @param actionMap - The action map (trainingActions or meditationActions)
	 * @param actionId - ID of the action to start
	 * @returns True if action started successfully
	 */
	startIdleAction(actionMap: 'studying' | 'meditation', actionId: string): boolean {
		const actions = actionMap === 'studying' ? this.studyingActions : this.meditationActions;
		const action = actions[actionId];
		if (!action) return false;

		// Check if already completed (for one-time actions)
		if (action.oneTime && action.completed) return false;

		// For stat studying (v0.1.5+): Check character EXP cost and charge upfront
		if (action.trainsStat && actionId !== 'study-research') {
			const stat = action.trainsStat;
			const cost = this.deps.getStatStudyingCost(stat);
			const currentExp = this.deps.getCurrentExp();

			// Check if player can afford the training
			if (currentExp < cost) {
				return false; // Cannot start training - insufficient character EXP
			}

			// Note: The actual EXP deduction is handled in the Game class
			// when this method returns true, similar to how upgrade purchases work
		}

		// Stop any currently active actions in this map
		for (const a of Object.values(actions)) {
			if (a.isActive) {
				a.isActive = false;
				a.progress = 0;
			}
		}

		// Start the action
		action.isActive = true;
		action.progress = 0;
		action.lastUpdate = Date.now();

		this.applySpeed(action);

		return true;
	}

	/**
	 * Stops an active idle action without completion
	 * @param actionMap - The action map (trainingActions or meditationActions)
	 * @param actionId - ID of the action to stop
	 */
	stopIdleAction(actionMap: 'studying' | 'meditation', actionId: string): void {
		const actions = actionMap === 'studying' ? this.studyingActions : this.meditationActions;
		const action = actions[actionId];
		if (!action) return;

		action.isActive = false;
		action.progress = 0;
		action.lastUpdate = Date.now();
	}

	/**
	 * Hands the running study `ms` (at most MAX_TICK_MS) to play on the next
	 * update, for time away (0025). Meditation gets none.
	 */
	creditStudying(ms: number): void {
		const now = Date.now();
		this.restoredAt = 0;
		for (const a of Object.values(this.studyingActions)) if (a.isActive) a.lastUpdate = now - ms;
		for (const a of Object.values(this.meditationActions)) if (a.isActive) a.lastUpdate = now;
	}

	/**
	 * Adds the time since the action's last update. Never negative (the clock can
	 * move back), at most MAX_TICK_MS, and nothing from before a load: time away is
	 * paid apart, by Game.payTimeAway (0025).
	 */
	private addElapsed(action: IdleAction, now: number): void {
		const since = Math.max(action.lastUpdate, this.restoredAt);
		const elapsed = Math.min(Math.max(now - since, 0), MAX_TICK_MS);
		action.progress += elapsed / action.duration;
		action.lastUpdate = now;
	}

	/**
	 * Updates progress for all active idle actions. Pays at most one studying
	 * cycle per call and keeps the time left over, so the caller repeats it until
	 * nothing completes.
	 * @returns completion results for any actions that finished
	 */
	updateIdleActions(): ActionCompletionResult[] {
		const now = Date.now();
		const results: ActionCompletionResult[] = [];

		// Update studying actions
		for (const action of Object.values(this.studyingActions)) {
			if (action.isActive) {
				// A stat action already at 1.0 on entry is a leftover from before
				// training could hand over to Research (an old stuck save). Resolve
				// it now: restart if possible, otherwise end it.
				if (action.trainsStat && action.progress >= 1.0) {
					results.push(this.resolveFinishedStatAction(action));
					continue;
				}

				this.addElapsed(action, now);

				if (action.progress >= 1.0) {
					// Time past the end of the cycle goes to whatever runs next: the
					// restarted action, or Research after a handover
					const leftoverMs = (action.progress - 1) * action.duration;
					const result = this.completeStudyingAction(action.id);
					if (result) results.push(result);
					const next = action.isActive ? action : this.studyingActions['study-research'];
					next.lastUpdate = now - leftoverMs;
					// One cycle per call: Game applies its costs before the next starts
					break;
				}
			}
		}

		// Update meditation actions
		for (const action of Object.values(this.meditationActions)) {
			if (action.isActive) {
				this.addElapsed(action, now);

				if (action.progress >= 1.0) {
					const result = this.completeMeditationAction(action.id);
					if (result) results.push(result);
				}
			}
		}

		// Only the first tick after a load skips the time away
		this.restoredAt = 0;
		return results;
	}

	/**
	 * Get the character EXP cost to start a studying action (v0.1.5+)
	 * @param actionId - ID of the studying action
	 * @returns Character EXP cost, or 0 if not a stat studying action
	 */
	getStudyingCost(actionId: string): number {
		const action = this.studyingActions[actionId];
		if (!action || !action.trainsStat) {
			return 0; // Ruminate is free, non-studying actions have no cost
		}

		return this.deps.getStatStudyingCost(action.trainsStat);
	}

	/**
	 * Check if a training action can be started (has enough character EXP)
	 * @param actionId - ID of the training action
	 * @returns True if the action can be started
	 */
	canStartStudying(actionId: string): boolean {
		const action = this.studyingActions[actionId];
		if (!action || !action.trainsStat) {
			return true; // Ruminate and non-training actions can always be started
		}

		const cost = this.getStudyingCost(actionId);
		return this.deps.getCurrentExp() >= cost;
	}

	/**
	 * Completes a training action and returns the result
	 * @param actionId - ID of the training action to complete
	 */
	private completeStudyingAction(actionId: string): ActionCompletionResult | null {
		const action = this.studyingActions[actionId];
		if (!action || !action.isActive) return null;

		// Handle ruminate completion
		if (actionId === 'study-research') {
			const critChance = this.deps.getRuminateCritChance();
			const critDamage = this.deps.getRuminateCritDamage();

			let expGained = researchRewardBeforeCrit(
				this.deps.getRuminateExpBonus(),
				this.deps.getRuminateMultiplierPercent(),
				this.deps.getCurrentLevel(),
				this.deps.getDisciplineMultiplier()
			);

			if (this.rollCrit() < critChance) {
				expGained *= 1 + critDamage; // e.g. 0.5 crit damage = 1.5x
			}

			// Research always restarts
			action.progress = 0;
			action.lastUpdate = Date.now();
			this.applySpeed(action);

			return {
				expGained,
				shouldContinue: true,
				isResearch: true
			};
		}

		// Handle stat training completion (v0.1.5+ stat EXP system)
		if (action.trainsStat) {
			const stat = action.trainsStat;
			const critChance = this.deps.getStudyingCritChance();
			const critDamage = this.deps.getStudyingCritDamage();

			let statExpGained = statExpBeforeCrit(
				this.deps.getStatGainBonus(),
				this.deps.getStatGainMultiplierPercent()
			);

			if (this.rollCrit() < critChance) {
				statExpGained *= 1 + critDamage; // e.g. 0.5 crit damage = 1.5x
			}

			// Add the stat EXP and check for level up
			// Read before addStatExp: the final crossing can itself unlock adventure
			const adventureLockedBefore = !this.deps.isAdventureUnlocked();
			const goal = this.deps.getStatGoal();
			const levelBefore = this.deps.getCurrentStatLevel(stat);
			const statResult = this.deps.addStatExp(stat, statExpGained);
			const levelAfter = this.deps.getCurrentStatLevel(stat);
			const statGained = statResult.leveledUp ? { stat, amount: 1 } : undefined;

			// Goal notice: only the crossing triggers it, so it fires once per goal. Past adventure's
			// own requirement training keeps going (operator, 2026-12-11) and only the nav is flagged.
			const goalReached = adventureLockedBefore && levelBefore < goal && levelAfter >= goal;

			// The first level of a stat ends its study while the "?" page still waits (0003): more
			// is dearer before the study upgrades, and Research earns the level up. The player can
			// start it again, and then it repeats as usual.
			if (goalReached && this.deps.getStatGoal() < ADVENTURE_STAT_REQUIREMENT) {
				return this.endTraining(action, stat, 'goal', statGained);
			}

			// Check if player can afford AND stat not at cap to RESTART training
			const cost = this.deps.getStatStudyingCost(stat);
			const atCap = levelAfter >= this.deps.getMaxStatLevel(stat);
			const canAfford = this.deps.getCurrentExp() >= cost;

			if (canAfford && !atCap) {
				// Can restart - reset progress and signal to deduct cost
				action.progress = 0;
				action.lastUpdate = Date.now();
				this.applySpeed(action);

				return {
					expGained: 0,
					statGained,
					expCost: cost, // Signal to game.ts to deduct this cost for restart
					shouldContinue: true,
					// Training continues past the goal; this only flags it in the nav
					trainingPause: goalReached ? { stat, reason: 'goal' } : undefined
				};
			}

			return this.endTraining(action, stat, atCap ? 'cap' : 'unaffordable', statGained);
		}

		return null;
	}

	/**
	 * Resolves a stat action found at progress >= 1.0 at the start of a tick
	 * (old stuck saves): restart it if possible, else end it
	 */
	private resolveFinishedStatAction(action: IdleAction): ActionCompletionResult {
		const stat = action.trainsStat as TrainableStat;
		const cost = this.deps.getStatStudyingCost(stat);
		const atCap = this.deps.getCurrentStatLevel(stat) >= this.deps.getMaxStatLevel(stat);
		const canAfford = this.deps.getCurrentExp() >= cost;

		if (canAfford && !atCap) {
			action.progress = 0;
			action.lastUpdate = Date.now();
			this.applySpeed(action);
			return { expGained: 0, expCost: cost, shouldContinue: true };
		}
		return this.endTraining(action, stat, atCap ? 'cap' : 'unaffordable');
	}

	/**
	 * Stops a stat action, so the idle slot never freezes at 100%. Research starts
	 * in its place if the player owns that (0034 §2); otherwise the slot is empty.
	 */
	private endTraining(
		action: IdleAction,
		stat: TrainableStat,
		reason: TrainingPauseReason,
		statGained?: { stat: TrainableStat; amount: number }
	): ActionCompletionResult {
		action.isActive = false;
		action.progress = 0;
		action.lastUpdate = Date.now();

		if (this.deps.researchFollowsTraining()) {
			const research = this.studyingActions['study-research'];
			research.isActive = true;
			research.progress = 0;
			research.lastUpdate = Date.now();
			this.applySpeed(research);
		}

		return {
			expGained: 0,
			statGained,
			shouldContinue: false,
			trainingPause: { stat, reason }
		};
	}

	/**
	 * Completes a meditation action and returns the result
	 * @param actionId - ID of the meditation action to complete
	 */
	private completeMeditationAction(actionId: string): ActionCompletionResult | null {
		const action = this.meditationActions[actionId];
		if (!action || !action.isActive) return null;

		const result: ActionCompletionResult = {
			expGained: 0,
			shouldContinue: false
		};

		// Handle specific meditation rewards
		// (Adventure mode unlock removed - unlocked through stats instead)

		// Reset action
		action.isActive = false;
		action.progress = 0;
		action.lastUpdate = Date.now();

		return result;
	}
}
