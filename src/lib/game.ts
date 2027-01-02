import type { Area } from './adventure/areas';
import { emptyRecords, type GameRecords } from './managers/save-schema';
import {
	calculateLevelUpCost,
	calculateStudyingSpeedMultiplier,
	calculateStudyingCostMultiplier,
	calculateRuminateExpBonus,
	calculateGlobalIdleSpeedMultiplier,
	calculateRuminateSpeedMultiplier,
	calculateClickMultiplierPercent,
	calculateClickCritChance,
	calculateClickCritDamage,
	calculateRuminateMultiplierPercent,
	calculateRuminateCritChance,
	calculateRuminateCritDamage,
	calculateStatGainBonus,
	calculateStatGainMultiplierPercent,
	calculateStatGainBoost,
	calculateLevelPowerMultiplier,
	calculateStudyingCritChance,
	calculateStudyingCritDamage,
	calculateMaxStatLevel,
	researchRewardBeforeCrit,
	statExpBeforeCrit
} from './utils/calculations';
import {
	IdleActionManager,
	MAX_TICK_MS,
	type ActionCompletionResult,
	type IdleAction,
	type SavedAction,
	type TrainableStat,
	type TrainingPauseReason
} from './managers/idle-action-manager';
import { UpgradeManager, type Upgrade as UpgradeType } from './managers/upgrade-manager';
import { version as appVersion } from '$app/env';
import {
	SaveManager,
	type GameState,
	type FreshStart,
	type SaveInfo,
	type SaveProblem
} from './managers/save-manager';
import { StatsManager } from './managers/stats-manager';
import {
	PlayLog,
	emptyPlayLog,
	type GameTotals,
	type SlotUse,
	type Snapshot
} from './managers/play-log';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState,
	type AdventureStopReason
} from './managers/adventure-manager';
import { type LoadoutSlot } from '#lib/adventure/arsenal.ts';
import { loadAdventure } from './config/config-loader';
import { KnowledgeManager, emptyKnowledgeState } from './managers/knowledge-manager';
import { loadKnowledge } from './config/knowledge';
import { MILESTONES_PAGE_AT, milestoneEffects } from './config/milestones';
import {
	finishedJourneys,
	journeySplits,
	type JourneyRecord,
	type JourneySplits
} from './utils/journeys';
import { retreatGate } from './utils/knowledge';
import { loadZones } from './config/zones';
import {
	StoryManager,
	type StoryEntry,
	type StoryCheckResult,
	type StoryManagerDependencies,
	type StoryPopups,
	type AcknowledgeResult,
	type JournalPage
} from './managers/story-manager';
import { loadStoryEntries } from './data/story-loader';
import { NotesManager } from './managers/notes-manager';
import { loadNotes, type NoteAct } from './data/notes-loader';
import type { TriggerDependencies } from './managers/trigger-evaluator';

// Re-export Upgrade type for external use
export type { Upgrade } from './managers/upgrade-manager';
import type { MenuView } from './types';
import { mathRandomRng, type Rng } from './utils/rng';
import {
	HOLD_CLICK_INTERVAL_MS,
	PLAY_TIME_TICK_CAP_MS,
	BASE_CRIT_DAMAGE,
	HEADER_UNLOCK_THRESHOLD,
	MENU_UNLOCK_THRESHOLD,
	UPGRADES_UNLOCK_THRESHOLD,
	LEVEL_CAP,
	RETREAT_CAP_GAIN,
	RETREAT_REVEAL_RUNS,
	RETREAT_REVEAL_KILLS,
	LEVEL_POWER_MULTIPLIER,
	RUMINATE_BASE_REWARD,
	ADVENTURE_STAT_REQUIREMENT,
	ADVENTURE_GOAL_LEVEL,
	STAT_TRAINING_UNLOCK_LEVEL,
	STATS_UNLOCK_LEVEL,
	TRAINING_UNLOCK_LEVEL,
	STORY_REPEAT_BUTTON_DELAYS_MS,
	VERSION_NOTICE_LEVEL
} from './constants/game';

/**
 * Represents RPG-style player stats with EXP-based leveling
 * v0.1.5: Physical stats (Strength, Agility, Willpower, Endurance) available now
 * Magic stats (Intelligence, Wisdom) will unlock later with meditation/magic system
 */
export interface Stats {
	// Physical stat levels (available now)
	strength: number;
	agility: number;
	willpower: number;
	endurance: number;

	// Magic stat levels (locked - future meditation/magic unlock)
	intelligence: number;
	wisdom: number;

	// Physical stat EXP tracking (v0.1.5+ EXP-based progression)
	strengthExp: number;
	agilityExp: number;
	willpowerExp: number;
	enduranceExp: number;
	// Magic stat EXP tracking (locked - future)
	intelligenceExp: number;
	wisdomExp: number;
}

type UnknownSaved = {
	upgrades: GameState['upgrades'];
	studyingActions: GameState['studyingActions'];
	meditationActions: GameState['meditationActions'];
	storyEntries: GameState['story']['entryStates'];
};

function emptyUnknownSaved(): UnknownSaved {
	return { upgrades: {}, studyingActions: {}, meditationActions: {}, storyEntries: [] };
}

/** The adventure page's one goal (0029 §2); where-am-i.yaml words it */
export type AdventureGoal =
	// `area` is the key of the area to run; `have` and `need` count its wins
	| { kind: 'first-run' | 'marathon'; area: string }
	| { kind: 'boss'; area: string; met: boolean }
	| { kind: 'open-area' | 'open-marathon'; area: string; have: number; need: number };

/**
 * Main game state and logic controller
 * Manages player progression, upgrades, level system, and save/load functionality
 */
/** The header's running-action line (0020 §2): what holds the idle slot and how far along it is. */
export interface RunningActionSummary {
	kind: 'adventure' | 'study';
	/** The area, or the studying action's name */
	label: string;
	/** A run's step: "fight n of m", "heading out", "returning" or "recovering"; null for study */
	detail: string | null;
	/** While fighting: the same step as "n of m", for narrow screens */
	shortDetail?: string;
	training?: { stat: string; level: number; cap: number; exp: number; required: number };
	researchPayout?: number;
	/** 0..1 */
	progress: number;
	/** A run only: the player's name and HP */
	hp?: { name: string; current: number; max: number };
	/** A run only, while fighting: the enemy's name (??? until met), level and HP */
	enemy?: { name: string; short?: string; level?: number; current: number; max: number } | null;
}

/** What one stretch away paid (0025) */
export interface AwayReport {
	awayMs: number;
	/** The part of it that counted, before `rate` */
	paidMs: number;
	/** The most that could have counted */
	allowedMs: number;
	/** From research */
	exp: number;
	statExp: number;
}

export class Game {
	public name: string;
	public exp = 0;
	public lifetimeExp = 0;
	/** EXP earned this journey; a retreat resets it (0012 §28) */
	public journeyExp = 0;
	public level = 1;
	public menu = 'practice';
	public clickMultiplier = 1;
	public critChance = 0; // Character EXP crit chance (clicking)
	public critDamage = BASE_CRIT_DAMAGE; // Character EXP crit damage multiplier (+50%)
	public studyingCritChance = 0; // Stat EXP studying crit chance

	// New RPG and idle systems
	public idleExpRate = 0;
	public adventureModeUnlocked = false;
	public adventureUnlockAttempted = false; // Tracks if player has clicked unlock button (for story)
	public meditationUnlocked = false;
	public nameChangeUnlocked = false;
	public nameChanged = false;
	/** Retreats so far (0012): sets this run's level cap and the next gate */
	public retreatCount = 0;
	/** KP still owed for having played an early version (0028); the first retreat pays it */
	public earlyCredit = 0;
	/** Active play time in ms. Not offline time: see updateIdleActions (0010 §3). */
	public playTimeMs = 0;
	/** `playTimeMs` when the current character level began (0018) */
	private levelStartMs = 0;
	/** Lifetime records for the Statistics page (0020 §10). Outlast a journey */
	public records: GameRecords = emptyRecords();
	/** What happened when, for reading a playtest or a speedrun from the save (0036) */
	private playLog = new PlayLog(emptyPlayLog(), appVersion ?? '', true);
	private nextObserveMs = 0;
	/** Ids of Notes topics the player has opened. Drives the Notes unread badge (0004). */
	public seenNotes: string[] = [];
	/**
	 * Ids of upgrades the player has seen unlocked (2.4), for the deferred "new"
	 * badges. Persisted only: nothing reads it yet.
	 */
	public seenUpgrades: string[] = [];

	// Managers
	private idleActionManager: IdleActionManager;
	private upgradeManager: UpgradeManager;
	private saveManager: SaveManager;
	private statsManager: StatsManager;
	private storyManager: StoryManager;
	private notesManager: NotesManager;
	private adventureManager: AdventureManager;
	private readonly knowledgeConfig = loadKnowledge();
	private readonly knowledgeManager = new KnowledgeManager(
		() => this.recalculateClickMultiplier(),
		this.knowledgeConfig
	);
	private sessionLevels = 0;
	private sessionPurchases = 0;

	getSessionLog() {
		const totals = this.adventureManager.getSessionTotals();
		return {
			...totals,
			ap: this.adventureManager.getSessionAp(),
			runs: totals.won + totals.died + totals.stopped,
			levels: this.sessionLevels,
			statLevels: this.statsManager.sessionLevels,
			purchases: this.sessionPurchases
		};
	}
	/** Why adventure runs last stopped on their own, for the view; null once seen or restarted */
	public adventureStop: AdventureStopReason | null = null;
	/**
	 * Repeat the area after a won run. Mirrors Config.autoRetry (the root keeps
	 * them in step); not saved, like adventureStop, so no migration.
	 */
	public autoRetry = false;
	/** Switch for research after training (0034 §2). Mirrors Config.autoResearch like autoRetry */
	public autoResearch = true;
	/** The color theme list has been opened (0035). Mirrors Config.hints.themeSeen like autoRetry */
	public themeSeen = false;
	/**
	 * Auto-farm's preferred area, null for research only. Mirrors Config.farmArea
	 * like autoRetry; not saved, so no migration.
	 */
	public farmArea: string | null = null;
	/** The "story pop-ups" setting (0026). Mirrors Config.storyPopups */
	public storyPopups: StoryPopups = 'new';
	/** Why auto-farm is holding off; memory only, so a reload tries again */
	public farmPause: 'defeats' | 'returned' | null = null;
	private farmDefeats = 0;
	/** Auto-farm started research after the run `adventureStop` describes */
	public researchTookOver = false;
	/** Fields of the saved `adventure` section this build doesn't know, written back (0009) */
	private unknownAdventure: Record<string, unknown> = {};
	private lastAdventureTickAt: number | null = null;

	// Settled Mind (idleFocus) bookkeeping. Transient on purpose: never in
	// GameState, so no save migration. Worst case after a reload is one cycle
	// of top-up the player would otherwise have lost to clicking.
	/**
	 * Why stat training last stopped, for the Library hint and
	 * navbar badge. Transient on purpose: never in GameState, so no migration.
	 */
	public trainingPause: { stat: TrainableStat; reason: TrainingPauseReason } | null = null;

	/** All game randomness goes through here; the simulator swaps in a seeded one (0014). */
	public rng: Rng = mathRandomRng;

	/**
	 * Ids a save holds that this build doesn't know (a newer minor added them).
	 * Ignored in play and written back verbatim, so playing on an older build
	 * never deletes them. A major migration is what clears unknowns (0009).
	 * Known ids always win: an id is never in both places.
	 */
	private unknownSaved: UnknownSaved = emptyUnknownSaved();

	/** When the last tick ran, for play time. Transient: a load never counts the gap before it. */
	private lastTickAt: number | null = null;

	/** What the last time away paid, until the player dismisses it. Memory only (0025) */
	public awayReport: AwayReport | null = null;
	/** Time away is being paid: auto-farm waits, and stat EXP is counted */
	private payingAway: { statExp: number } | null = null;

	private clickExpSinceResearch = 0;
	private lastResearchCycleClean = false;
	/** Actual payout of the last completed Research cycle in this game session. */
	private lastResearchPayout?: number;

	/**
	 * Creates a new game instance with default values
	 * @param name - Player name, defaults to 'A Stranger' if not provided
	 */
	constructor(name?: string) {
		this.name = name || 'A Stranger';
		this.statsManager = this.createStatsManager();
		this.upgradeManager = this.createUpgradeManager();
		this.idleActionManager = this.createIdleActionManager();

		// Initialize save manager with dependencies
		this.saveManager = new SaveManager({
			getGameState: () => this.toGameState(),
			loadGameState: (state) => this.loadFromGameState(state),
			appVersion
		});

		// Initialize story manager with dependencies
		this.storyManager = new StoryManager(
			this.storyDeps(),
			loadStoryEntries() // Load story entries from YAML
		);

		this.notesManager = new NotesManager(this.noteDeps(), loadNotes());

		const adventure = loadAdventure();
		this.adventureMaxTickMs = adventure.time.maxTickSeconds * 1000;
		this.adventureManager = new AdventureManager(loadZones(), adventure, {
			getStats: () => {
				const { strength, agility, willpower, endurance } = this.stats;
				return { strength, agility, willpower, endurance };
			},
			getCharacterExp: () => this.exp,
			spendCharacterExp: (amount) => {
				this.exp -= amount;
			},
			addCharacterExp: (amount) => {
				this.records.adventureExp += amount;
				this.addExp(amount);
			},
			addStatExp: (stat, amount) => {
				if (this.statsManager.addStatExp(stat, amount).leveledUp) this.adventureStatLevelUp = true;
			},
			getCharExpMultiplier: () =>
				calculateLevelPowerMultiplier(this.level) * this.getDisciplineMultiplier(),
			getStatExpMultiplier: () => this.getStatGainBoost(),
			getKnowledgeEffects: () => this.knowledgeManager.effects(),
			getRegen: () => milestoneEffects(this.retreatCount).regen,
			// A boss's KP, like its record, lands on the safe return (0012 §29)
			onRecordUnlocked: (key) => this.knowledgeManager.awardBoss(key),
			getDisciplineFactor: () => this.getDisciplineFactor(),
			getLevelHours: () => (this.playTimeMs - this.levelStartMs) / 3_600_000,
			refundCharacterExp: (amount) => {
				this.exp += amount;
			},
			onStopped: (reason) => this.onAdventureStopped(reason),
			// The preference counts only while auto-retry is bought this journey (0018 A1)
			// Auto-farm repeats its own area whatever the auto-retry switch says
			shouldRepeat: (area) =>
				(this.autoRetry && this.adventureManager.hasAutoRetry()) || this.isFarming(area),
			onWon: (area) => {
				if (area === this.farmArea) this.farmDefeats = 0;
			},
			rng: { next: (stream) => this.rng.next(stream) }
		});

		this.recalculateClickMultiplier();
	}

	private readonly adventureMaxTickMs: number;
	private adventureStatLevelUp = false;

	/** Adventure: areas, runs and AP (0005, 0006). Views read it; actions go through Game. */
	get adventure(): AdventureManager {
		return this.adventureManager;
	}

	/** Knowledge: KP and its nodes (0012). Buying takes effect at once. */
	get knowledge(): KnowledgeManager {
		return this.knowledgeManager;
	}

	/**
	 * Starts adventure runs in an area. Adventure takes the idle slot, so the
	 * running Library action stops (0006 §8a). Written so a second idle slot
	 * later only changes this method and onAdventureStopped.
	 * @returns false if the area is locked or its entry cost unaffordable
	 */
	startAdventure(areaKey: string): boolean {
		if (!this.setOut(areaKey)) return false;
		// Starting any run by hand lifts a pause
		this.resumeFarm();
		return true;
	}

	/** Starts a run, by hand or by auto-farm */
	private setOut(areaKey: string): boolean {
		if (!this.canStartAdventure(areaKey)) return false;
		for (const [id, action] of Object.entries(this.studyingActions)) {
			if (action.isActive) this.idleActionManager.stopIdleAction('studying', id);
		}
		this.adventureStop = null;
		this.researchTookOver = false;
		this.lastAdventureTickAt = null;
		return this.adventureManager.start(areaKey);
	}

	/** Picks what auto-farm goes back to (an area, or null for research); lifts a pause */
	setFarmArea(areaKey: string | null): void {
		this.farmArea = areaKey;
		this.resumeFarm();
	}

	resumeFarm(): void {
		this.farmPause = null;
		this.farmDefeats = 0;
	}

	/** Whether auto-farm is currently working this area */
	private isFarming(areaKey: string): boolean {
		return (
			this.adventureManager.getAutoFarm().level >= 2 &&
			this.farmPause === null &&
			this.farmArea === areaKey
		);
	}

	/**
	 * Called when a research cycle pays: sets out once EXP covers several entries,
	 * so a trip is worth making. An area not open in this journey just waits.
	 */
	private maybeFarm(): void {
		const area = this.farmArea;
		if (this.payingAway || area === null || !this.isFarming(area) || this.isAdventuring()) return;
		const { entries } = this.adventureManager.getAutoFarm();
		if (this.exp < entries * this.adventureManager.getEntryCost(area)) return;
		// Unattended, so start the clock now: a hidden tab's next tick can be a while off
		if (this.setOut(area)) this.lastAdventureTickAt = Date.now();
	}

	/** The upgrade that starts research when stat training ends (0034 §2) */
	getAutoResearchUpgrade(): UpgradeType | undefined {
		return Object.values(this.upgrades).find((u) => u.effectType === 'autoResearch');
	}

	/** Bought this journey, or included with auto-farm, which only sets out when research pays */
	ownsAutoResearch(): boolean {
		return (
			(this.getAutoResearchUpgrade()?.currentLevel ?? 0) > 0 ||
			this.adventureManager.getAutoFarm().level > 0
		);
	}

	/** From its milestone on, every journey starts with it (0034 §3) */
	private giveAutoResearch(): void {
		const upgrade = this.getAutoResearchUpgrade();
		if (upgrade && milestoneEffects(this.retreatCount).autoResearch) {
			upgrade.currentLevel = upgrade.maxLevel;
		}
	}

	/** Auto-farm level 1: research takes an empty idle slot */
	private fillIdleSlot(): void {
		if (this.adventureManager.getAutoFarm().level < 1 || !this.showTraining()) return;
		if (this.isAdventuring() || Object.values(this.studyingActions).some((a) => a.isActive)) {
			return;
		}
		// Not through startIdleAction, which would clear the last death's combat log
		this.idleActionManager.startIdleAction('studying', 'study-research');
		this.researchTookOver = this.adventureStop !== null;
	}

	/** Whether startAdventure(areaKey) would succeed now: mode unlocked, area open, entry affordable */
	canStartAdventure(areaKey: string): boolean {
		// A defeat holds the slot until its recovery ends: no restarting past it (0021 §2)
		return (
			this.adventureModeUnlocked &&
			!this.adventureManager.isRecovering() &&
			this.adventureManager.canStart(areaKey)
		);
	}

	/**
	 * Stops adventure runs (0006 §15). Only mid-fight: the player turns for
	 * home and keeps what the run has paid so far; in any other phase it does
	 * nothing. See AdventureManager.stop.
	 */
	stopAdventure(): void {
		// Going home by hand overrules auto-farm until the player says otherwise
		const stopped = this.adventureManager.stop();
		if (stopped && this.farmArea !== null && this.adventureManager.getAutoFarm().level >= 2) {
			this.farmPause = 'returned';
		}
	}

	/**
	 * Runs stopped repeating on their own. A death, or getting home from a
	 * stopped run, just stops: nothing takes the idle slot, and the player
	 * picks an area or a Library action again (operator, 2026-12-14, 0006 §8a,
	 * §15). A finished run (auto-retry off) leaves the slot empty too, for the
	 * orange cue. An unaffordable entry hands the slot back to Research.
	 * With auto-farm, Research takes the slot in every case (0018).
	 * `adventureStop` says why, for the view.
	 */
	private onAdventureStopped(reason: AdventureStopReason): void {
		this.adventureStop = reason;
		this.researchTookOver = false;
		if (reason === 'death') this.countFarmDefeat();
		if (reason === 'unaffordable')
			this.idleActionManager.startIdleAction('studying', 'study-research');
		else this.fillIdleSlot();
	}

	private countFarmDefeat(): void {
		// selectedArea is the area of the run that just ended
		const area = this.adventureManager.getSelectedArea();
		if (area === null || !this.isFarming(area)) return;
		this.farmDefeats++;
		if (this.farmDefeats >= this.adventureManager.getAutoFarm().defeatLimit) {
			this.farmPause = 'defeats';
		}
	}

	/** Plays adventure for the real time since the last tick, capped (no offline in v1, 0006 §9a) */
	private updateAdventure(): void {
		const now = Date.now();
		const last = this.lastAdventureTickAt;
		this.lastAdventureTickAt = now;
		if (last === null || !this.adventureManager.isRunning()) return;
		const ms = Math.min(Math.max(now - last, 0), this.adventureMaxTickMs);
		this.adventureStatLevelUp = false;
		const bestiaryWasOpen = this.showBestiary();
		const apWasOpen = this.showApUpgrades();
		this.adventureManager.advance(ms / 1000);
		// Each page opening has its own journal entry (ch2-journal-bestiary, ch2-journal-ap-bestiary)
		if (
			this.adventureStatLevelUp ||
			bestiaryWasOpen !== this.showBestiary() ||
			apWasOpen !== this.showApUpgrades()
		) {
			this.recalculateClickMultiplier();
			this.storyManager.checkForNewUnlocks();
		}
	}

	/**
	 * Whether the AP upgrades page shows: the first AP has been earned, and it
	 * stays open through retreats (0018)
	 */
	showApUpgrades(): boolean {
		return this.adventureManager.isApUnlocked();
	}

	/** Whether the Bestiary tab shows: the first lifetime kill opens it (0017). */
	showBestiary(): boolean {
		return this.adventureManager.isBestiaryUnlocked();
	}

	/**
	 * Whether the Adventure view may show the playable page: unlocked, and the
	 * act II interlude has been dismissed (0021 §1), so no zone or enemy name
	 * shows behind its modal. A loaded save that already saw it counts: the
	 * modal queue isn't saved, so an unlocked entry that isn't queued was seen.
	 */
	adventureRevealed(): boolean {
		const interlude = this.storyManager.getEntry('act2-interlude');
		return (
			this.adventureModeUnlocked &&
			!!interlude?.unlocked &&
			!this.storyManager.isPending(interlude.id)
		);
	}

	/**
	 * Buys the next level of an AP cell or scaler (0018). See
	 * AdventureManager.buyApUpgrade.
	 * @returns false if it can't be bought now
	 */
	buyApUpgrade(id: string): boolean {
		// Effects are read when they pay (a kill, a click, a Research completion);
		// only the displayed idle rate is cached, and it includes the research cells
		const farmLevel = this.adventureManager.getAutoFarm().level;
		const bought = this.adventureManager.buyApUpgrade(id);
		if (bought) {
			this.sessionPurchases++;
			if (this.adventureManager.getAutoFarm().level > farmLevel) this.fillIdleSlot();
			this.recalculateIdleExpRate();
		}
		return bought;
	}

	/** Marks a bestiary record read (the unread badge) */
	markBestiaryRead(key: string): void {
		this.adventureManager.markBestiaryRead(key);
	}

	showGear(): boolean {
		const { adventureManager } = this;
		return (
			adventureManager.getOwnedGear().length > 0 || adventureManager.getOwnedJewelry().length > 0
		);
	}

	claimBestiaryGear(enemy: string) {
		const reward = this.adventureManager.claimBestiaryGear(enemy);
		if (reward) this.saveToLocalStorage();
		return reward;
	}

	refineGear(item: string): boolean {
		const refined = this.adventureManager.refineGear(item);
		if (refined) this.saveToLocalStorage();
		return refined;
	}

	equipGear(item: string, slot?: LoadoutSlot): boolean {
		const equipped = this.adventureManager.equipGear(item, slot);
		if (equipped) this.saveToLocalStorage();
		return equipped;
	}

	/** The player opened an item in the arsenal: its "new" cue goes */
	markItemSeen(key: string): boolean {
		const marked = this.adventureManager.markItemSeen(key);
		if (marked) this.saveToLocalStorage();
		return marked;
	}

	/** The player tapped a newly opened slot in the arsenal: its "new" cue goes */
	markSlotSeen(slot: LoadoutSlot): boolean {
		const marked = this.adventureManager.markSlotSeen(slot);
		if (marked) this.saveToLocalStorage();
		return marked;
	}

	unequipGear(slot: LoadoutSlot): boolean {
		const unequipped = this.adventureManager.unequipGear(slot);
		if (unequipped) this.saveToLocalStorage();
		return unequipped;
	}

	/**
	 * Milliseconds between hold clicks on Practice: the base rate plus steady
	 * hand's clicks a second (0018 C2). The hold clicker reads it.
	 */
	getHoldClickIntervalMs(): number {
		return 1000 / (1000 / HOLD_CLICK_INTERVAL_MS + this.adventureManager.getHoldRateBonus());
	}

	/** Discipline's own factor, effectValue^level, without Breakthrough (Discipline's echo, 0018) */
	getDisciplineFactor(): number {
		const discipline = this.upgrades['discipline'];
		return discipline ? discipline.effectValue ** discipline.currentLevel : 1;
	}

	/**
	 * Gets all stats (delegates to StatsManager)
	 */
	get stats(): Stats {
		return this.statsManager.getStats();
	}

	/**
	 * Sets stats (for testing and save/load operations)
	 * @internal - Use for testing or deserialization only
	 */
	setStats(stats: Stats): void {
		this.statsManager.setStats(stats);
	}

	/**
	 * Gets all studying actions (delegates to IdleActionManager)
	 */
	get studyingActions(): { [key: string]: IdleAction } {
		return this.idleActionManager.getStudyingActions();
	}

	/**
	 * Gets all meditation actions (delegates to IdleActionManager)
	 */
	get meditationActions(): { [key: string]: IdleAction } {
		return this.idleActionManager.getMeditationActions();
	}

	/**
	 * Gets all upgrades (delegates to UpgradeManager)
	 */
	get upgrades(): { [key: string]: UpgradeType } {
		return this.upgradeManager.getUpgrades();
	}

	/**
	 * Changes the player's name (used by UI)
	 * Marks nameChanged as true on first use and triggers story event
	 * @param name - New name for the player
	 */
	changePlayerName(name: string): void {
		const trimmedName = name.trim();
		if (!trimmedName || trimmedName === this.name) {
			return; // No change
		}

		// Set the name
		this.name = trimmedName;

		// Mark as changed (dismisses badge and highlighting)
		if (!this.nameChanged) {
			this.nameChanged = true;
		}

		// Trigger story check (will unlock ch1-name-set story event)
		this.storyManager.checkForNewUnlocks();
	}

	/**
	 * Checks for newly unlocked story entries
	 * @returns Result with newly unlocked entries and total unread count
	 */
	checkStoryUnlocks(): StoryCheckResult {
		return this.storyManager.checkForNewUnlocks();
	}

	/**
	 * Dismisses a story modal (removes from queue without acknowledging)
	 * Entry stays unread in journal until viewed there
	 * @param entryId - ID of the story entry to dismiss
	 * @returns True if dismissed successfully
	 */
	dismissStoryModal(entryId: string): boolean {
		return this.storyManager.dismissModal(entryId);
	}

	/**
	 * Acknowledges a story entry (marks as read in journal)
	 * @param entryId - ID of the story entry to acknowledge
	 * @returns Result with remaining unread count
	 */
	acknowledgeStoryEntry(entryId: string): AcknowledgeResult {
		return this.storyManager.acknowledge(entryId);
	}

	/**
	 * Gets the journal carousel's pages: unlocked chapters plus act interludes (0019)
	 */
	getStoryJournalPages(): JournalPage[] {
		return this.storyManager.getJournalPages();
	}

	/**
	 * Gets count of unread story entries
	 * @returns Number of unlocked but unacknowledged entries
	 */
	getUnreadStoryCount(): number {
		return this.storyManager.getUnreadCount();
	}

	/**
	 * The game state that unlock triggers read (story entries and Notes topics)
	 */
	private triggerDeps() {
		return {
			getCurrentExp: () => this.exp,
			getLifetimeExp: () => this.lifetimeExp,
			getCurrentLevel: () => this.level,
			getStats: () => this.stats,
			getUpgrades: () => this.upgrades,
			getPlayerName: () => this.name,
			areAllStatsUnlocked: () => this.areAllStatsUnlocked(),
			isAdventureModeUnlocked: () => this.adventureModeUnlocked,
			isAdventureUnlockAttempted: () => this.adventureUnlockAttempted,
			getAdventureDeaths: () => this.adventureManager.getDeaths(),
			isBestiaryOpen: () => this.showBestiary(),
			isRetreatRevealed: () => this.showRetreatStats(),
			isApUnlocked: () => this.showApUpgrades()
		} satisfies TriggerDependencies;
	}

	/**
	 * After a retreat the stories happen again (0026), so what a retreat keeps is counted
	 * from its start. Before one, and on a save from before 2.15, the plain totals apply.
	 */
	private storyDeps(): StoryManagerDependencies {
		const base = this.triggerDeps();
		const journey = () => this.storyManager.getJourney();
		return {
			...base,
			getPopups: () => (this.showStorySetting() ? this.storyPopups : 'all'),
			getRetreatCount: () => (journey() ? this.retreatCount : 0),
			getLifetimeExp: () => (journey() ? this.journeyExp : base.getLifetimeExp()),
			getAdventureDeaths: () => base.getAdventureDeaths() - (journey()?.deathsAtStart ?? 0),
			isBestiaryOpen: () => {
				const start = journey()?.killsAtStart;
				if (start === undefined) return base.isBestiaryOpen();
				return this.adventureManager.getTotalDefeats() > start;
			},
			isApUnlocked: () =>
				journey() ? this.adventureManager.getJourneyAp() > 0 : base.isApUnlocked(),
			// Only a retreat locks items, so any fewer means one was found again
			isItemFoundAgain: () =>
				this.adventureManager.getLockedItems() < (journey()?.lockedAtStart ?? 0)
		};
	}

	/** Whether the "story pop-ups" setting shows and applies (0026) */
	showStorySetting(): boolean {
		return milestoneEffects(this.retreatCount).storySetting;
	}

	/** How long a repeated story's button waits on this journey (0026) */
	getStoryRepeatDelay(): number {
		const delays = STORY_REPEAT_BUTTON_DELAYS_MS;
		return delays[Math.min(Math.max(this.retreatCount, 1), delays.length) - 1];
	}

	/** An earlier journey's journal entry, until its moment comes again (0026) */
	isStoryFaded(entryId: string): boolean {
		return this.storyManager.isFaded(entryId);
	}

	/**
	 * Notes are derived, so a retreat would hide them. It proves last run's level
	 * cap and stat target were reached: what those opened stays open (0012 §2).
	 */
	private noteDeps(): TriggerDependencies {
		const lastCap = () => this.getLevelCap() - RETREAT_CAP_GAIN;
		return {
			...this.triggerDeps(),
			getCurrentLevel: () => (this.retreatCount > 0 ? Math.max(this.level, lastCap()) : this.level),
			getStats: () => {
				const stats = { ...this.stats };
				if (this.retreatCount === 0) return stats;
				for (const stat of ['strength', 'agility', 'willpower', 'endurance'] as const) {
					stats[stat] = Math.max(stats[stat], calculateMaxStatLevel(lastCap()));
				}
				return stats;
			}
		};
	}

	/**
	 * Gets the Notes acts with only their unlocked topics (derived, never saved)
	 */
	getNotesActs(): NoteAct[] {
		return this.notesManager.getVisibleActs();
	}

	/** Unlocked Notes topics the player hasn't opened yet: the Notes badge, like the Journal's */
	getUnreadNotesCount(): number {
		const seen = new Set(this.seenNotes);
		let count = 0;
		for (const act of this.getNotesActs()) {
			for (const topic of act.topics) if (!seen.has(topic.id)) count++;
		}
		return count;
	}

	isNoteSeen(topicId: string): boolean {
		return this.seenNotes.includes(topicId);
	}

	/** Marks a topic as read when the player opens it */
	markNoteSeen(topicId: string): void {
		if (this.seenNotes.includes(topicId)) return;
		this.seenNotes.push(topicId);
		this.autoSave();
	}

	/**
	 * Gets a specific story entry by ID
	 * @param entryId - ID of the story entry
	 * @returns Story entry or undefined if not found
	 */
	getStoryEntry(entryId: string): StoryEntry | undefined {
		return this.storyManager.getEntry(entryId);
	}

	/**
	 * Gets upgrades by category (v0.1.5+ categorized system)
	 */
	getUpgradesByCategory(category: 'click' | 'research' | 'studying' | 'special'): UpgradeType[] {
		return this.upgradeManager.getUpgradesByCategory(category);
	}

	/**
	 * Gets all visible upgrade categories for the current level
	 */
	getVisibleUpgradeCategories(): ('click' | 'research' | 'studying' | 'special')[] {
		return this.upgradeManager.getVisibleCategories(this.level);
	}

	/**
	 * Recalculates the click multiplier based on current upgrades and level (v0.1.5+)
	 * Hybrid system:
	 * 1. Flat bonuses: Click Power (+1 per level)
	 * 2. Percentage bonuses: Click Mastery (+5% per level)
	 * 3. Level multipliers: LEVEL_POWER_MULTIPLIER^(level-1)
	 * 4. Discipline-type multipliers: product of effectValue^level
	 */
	recalculateClickMultiplier(): void {
		// Start with base 1.0
		this.clickMultiplier = 1.0;

		// Add flat bonuses from Click Power
		for (const upgrade of Object.values(this.upgrades)) {
			if (upgrade.effectType === 'clickMultiplier') {
				this.clickMultiplier += upgrade.effectValue * upgrade.currentLevel;
			}
		}

		// Apply percentage multipliers (Click Mastery)
		const percentMultiplier = calculateClickMultiplierPercent(this.upgrades);
		this.clickMultiplier *= percentMultiplier;

		// Apply level multipliers
		if (this.level > 1) {
			this.clickMultiplier *= Math.pow(LEVEL_POWER_MULTIPLIER, this.level - 1);
		}

		// Apply all-EXP multipliers (Discipline, Breakthrough, ...)
		this.clickMultiplier *= this.getDisciplineMultiplier();

		// Recalculate idle EXP rate
		this.recalculateIdleExpRate();
	}

	/**
	 * Recalculates the idle EXP rate based on current upgrades (v0.1.5+)
	 * Pure multiplicative system:
	 * Base RUMINATE_BASE_REWARD EXP/tick × percentage bonuses × level mult × discipline mult
	 */
	recalculateIdleExpRate(): void {
		const baseReward = RUMINATE_BASE_REWARD;

		// Ruminate Power + Ruminate Mastery, and the AP research cells: the same
		// multiplier the Research reward uses, so the shown rate matches the pay
		const percentMultiplier = this.getRuminateMultiplierPercent();
		this.idleExpRate = baseReward * percentMultiplier;

		// Apply level multipliers
		if (this.level > 1) {
			this.idleExpRate *= Math.pow(LEVEL_POWER_MULTIPLIER, this.level - 1);
		}

		// Apply all-EXP multipliers (Discipline, Breakthrough, ...)
		this.idleExpRate *= this.getDisciplineMultiplier();

		// Recalculate crit stats
		this.recalculateCritStats();
	}

	/**
	 * Recalculates crit chance and crit damage based on upgrades
	 */
	recalculateCritStats(): void {
		// Calculate click crit stats from upgrades
		this.critChance = calculateClickCritChance(this.upgrades);
		this.critDamage = calculateClickCritDamage(this.upgrades);

		// Calculate studying crit chance from upgrades
		this.studyingCritChance = calculateStudyingCritChance(this.upgrades);
	}

	/**
	 * Gets the studying speed multiplier from upgrades
	 * @returns Multiplier for studying duration (lower is faster)
	 */
	getStudyingSpeedMultiplier(): number {
		return calculateStudyingSpeedMultiplier(this.upgrades);
	}

	/**
	 * Gets the studying cost multiplier from upgrades
	 * @returns Multiplier for studying EXP cost (lower is cheaper)
	 */
	getStudyingCostMultiplier(): number {
		return calculateStudyingCostMultiplier(this.upgrades);
	}

	/**
	 * Gets the all-EXP multiplier: the product over every upgrade with
	 * effectType 'discipline' (Discipline, Breakthrough, ...) of
	 * effectValue^currentLevel, times knowledge's character EXP (0012)
	 * @returns Multiplier applied to character EXP gains, not stat EXP (1 when none owned)
	 */
	getDisciplineMultiplier(): number {
		let multiplier = 1.0;
		for (const upgrade of Object.values(this.upgrades)) {
			if (upgrade.effectType === 'discipline' && upgrade.currentLevel > 0) {
				multiplier *= Math.pow(upgrade.effectValue, upgrade.currentLevel);
			}
		}
		return multiplier * this.knowledgeManager.effects().charExp;
	}

	/**
	 * Gets the ruminate EXP bonus from upgrades
	 * @returns Additional EXP gained per ruminate completion
	 */
	getRuminateExpBonus(): number {
		return calculateRuminateExpBonus(this.upgrades);
	}

	/**
	 * Gets the full Ruminate reward with all multipliers applied
	 * Formula: (base + bonus) × percent × LEVEL_POWER_MULTIPLIER^(level-1) × discipline,
	 * the same helper completion uses, so the shown value is the paid value (before crit)
	 * @returns Total EXP that will be gained from completing Ruminate
	 */
	getRuminateReward(): number {
		return researchRewardBeforeCrit(
			this.getRuminateExpBonus(),
			this.getRuminateMultiplierPercent(),
			this.level,
			this.getDisciplineMultiplier()
		);
	}

	/**
	 * Gets the global idle speed multiplier from upgrades
	 * @returns Speed multiplier (higher is faster)
	 */
	getGlobalIdleSpeedMultiplier(): number {
		return calculateGlobalIdleSpeedMultiplier(this.upgrades);
	}

	/**
	 * Gets the ruminate-specific speed multiplier
	 * @returns Speed multiplier for ruminate actions (higher is faster)
	 */
	getRuminateSpeedMultiplier(): number {
		return calculateRuminateSpeedMultiplier(this.upgrades);
	}

	/**
	 * Gets the ruminate percentage multiplier from upgrades
	 * @returns Multiplier for ruminate EXP (higher is more EXP)
	 */
	getRuminateMultiplierPercent(): number {
		// AP upgrades (quiet study, deep study) multiply across sources (0018)
		const ap = this.adventureManager?.getResearchMultiplier() ?? 1;
		return calculateRuminateMultiplierPercent(this.upgrades) * ap;
	}

	/**
	 * Gets the ruminate crit chance from upgrades
	 * @returns Crit chance for ruminate (0.0 to 0.25)
	 */
	getRuminateCritChance(): number {
		return calculateRuminateCritChance(this.upgrades);
	}

	/**
	 * Gets the ruminate crit damage multiplier from upgrades
	 * @returns Crit damage multiplier (0.5 to 1.5)
	 */
	getRuminateCritDamage(): number {
		return calculateRuminateCritDamage(this.upgrades);
	}

	/**
	 * Gets the stat gain bonus from upgrades
	 * @returns Additional stat EXP per studying completion
	 */
	getStatGainBonus(): number {
		return calculateStatGainBonus(this.upgrades);
	}

	/**
	 * Gets the stat gain percentage multiplier from upgrades
	 * @returns Multiplier for stat EXP (higher is more stat EXP)
	 */
	getStatGainMultiplierPercent(): number {
		return (
			calculateStatGainMultiplierPercent(this.upgrades) * this.knowledgeManager.effects().statExp
		);
	}

	/**
	 * The multipliers on stat EXP from every source (0012 §27): Second Wind and
	 * knowledge. Adventure's kills use this, not the studying % upgrades
	 */
	getStatGainBoost(): number {
		return calculateStatGainBoost(this.upgrades) * this.knowledgeManager.effects().statExp;
	}

	/**
	 * Gets the studying crit chance from upgrades
	 * @returns Crit chance percentage (0.0 to 1.0)
	 */
	getStudyingCritChance(): number {
		return this.studyingCritChance;
	}

	/**
	 * Gets the studying crit damage multiplier from upgrades
	 * @returns Crit damage multiplier (0.5 to 1.5)
	 */
	getStudyingCritDamage(): number {
		return calculateStudyingCritDamage(this.upgrades);
	}

	/**
	 * Gets the stat EXP gain per studying completion (v0.1.5+)
	 * Includes bonuses from all stat gain upgrades (before crit)
	 * @returns Stat EXP gained per studying (before crit)
	 */
	getStatExpGainPerStudying(): number {
		return statExpBeforeCrit(this.getStatGainBonus(), this.getStatGainMultiplierPercent());
	}

	/**
	 * Gets the actual training duration for a specific action with all bonuses applied
	 * This calculates what the duration would be if you started the action now
	 * @param actionId - ID of the training action
	 * @returns Duration in milliseconds with all bonuses applied
	 */
	getStudyingDuration(actionId: string): number {
		const action = this.studyingActions[actionId];
		if (!action) return 0;

		return this.idleActionManager.getSpeedAdjustedDuration(actionId);
	}

	/**
	 * Gets the current stat EXP for a specific stat (v0.1.5+)
	 * @param stat - The stat to check
	 * @returns Current stat EXP
	 */
	getStatExp(stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>): number {
		return this.statsManager.getStatExp(stat);
	}

	/**
	 * Gets the stat EXP required for the next level (v0.1.5+)
	 * @param stat - The stat to check
	 * @returns Stat EXP required for next level
	 */
	getStatExpRequired(
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	): number {
		return this.statsManager.getStatExpRequired(stat);
	}

	/**
	 * Gets the character EXP cost to start training a specific stat (v0.1.5+)
	 * Applies training cost multiplier from upgrades
	 * @param stat - The stat to check
	 * @returns Character EXP cost to start training (with multipliers applied)
	 */
	getStatStudyingCost(
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	): number {
		const baseCost = this.statsManager.getStatStudyingCost(stat);
		const multiplier = this.getStudyingCostMultiplier();
		return Math.floor(baseCost * multiplier);
	}

	/**
	 * Gets the maximum allowed level for a stat based on character level (v0.1.5+)
	 * @param stat - The stat to check
	 * @returns Maximum stat level allowed
	 */
	getMaxStatLevel(
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	): number {
		return this.statsManager.getMaxStatLevel(stat);
	}

	/**
	 * Checks if a stat is locked (level 0)
	 * @param stat - The stat to check
	 * @returns True if stat is at level 0 (locked/hidden)
	 */
	isStatLocked(
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	): boolean {
		return this.statsManager.isStatLocked(stat);
	}

	/**
	 * Checks if all physical stats are unlocked (level 1+)
	 * @returns True if all 4 physical stats are at level 1 or higher
	 */
	areAllStatsUnlocked(): boolean {
		return this.statsManager.areAllPhysicalStatsUnlocked();
	}

	/**
	 * How many physical stats are unlocked (level 1+): progress toward the
	 * Studying upgrades gate shown on the Upgrades page
	 */
	getUnlockedStatCount(): number {
		const physical = ['strength', 'agility', 'willpower', 'endurance'] as const;
		return physical.filter((stat) => !this.isStatLocked(stat)).length;
	}

	/**
	 * Gets the display name for a stat (??? if locked, stat name if unlocked)
	 * @param stat - The stat to get display name for
	 * @returns Display name for the stat
	 */
	getStatDisplayName(
		stat: keyof Pick<Stats, 'strength' | 'agility' | 'willpower' | 'endurance'>
	): string {
		return this.statsManager.getStatDisplayName(stat);
	}

	/**
	 * Checks if a training action can be started (has enough character EXP)
	 * @param actionId - ID of the training action
	 * @returns True if the action can be started
	 */
	canStartStudying(actionId: string): boolean {
		return this.idleActionManager.canStartStudying(actionId);
	}

	/**
	 * Whether a study action cannot be started right now: the character EXP
	 * cost is unaffordable or the trained stat is at its cap. Research is free.
	 * @param actionId - ID of the study action
	 * @returns True if starting it is not possible
	 */
	isStudyUnstartable(actionId: string): boolean {
		const action = this.studyingActions[actionId];
		if (!action?.trainsStat) return false;
		const stat = action.trainsStat;
		return (
			this.exp < this.getStatStudyingCost(stat) || this.stats[stat] >= this.getMaxStatLevel(stat)
		);
	}

	/**
	 * Whether a study action is running but stalled at the end of its bar
	 * because it cannot be paid for or is capped (Library "blocked-active" card).
	 * @param actionId - ID of the study action
	 * @returns True if active, (nearly) full, and unstartable
	 */
	isStudyBlocked(actionId: string): boolean {
		const action = this.studyingActions[actionId];
		return (
			!!action && action.isActive && action.progress >= 0.99 && this.isStudyUnstartable(actionId)
		);
	}

	/**
	 * Whether the Library has an unacknowledged notice (see trainingPause):
	 * training handed over to Research, or a stat reached the adventure goal
	 * Used for navbar notification
	 * @returns True while a notice is unacknowledged
	 */
	hasBlockedStudying(): boolean {
		return this.trainingPause !== null;
	}

	/**
	 * Generates contextual help text for the practice page click button
	 * @returns Text hint for the player based on current game state
	 */
	updateClickText(): string {
		// Check if ready to level up
		if (this.canLevelUp()) {
			return 'level up available';
		}

		// Show "click me" until the header bar appears
		if (!this.showHeader()) {
			return 'click me';
		}

		// Show the EXP amount (whole number)
		const expAmount = Math.floor(this.clickMultiplier);
		return `+${expAmount.toLocaleString()} EXP`;
	}

	/**
	 * Migrates saved upgrade data to current upgrade definitions
	 * Preserves progress while allowing upgrade balance changes
	 * @param savedUpgrades - Upgrade id to level, from a saved game
	 */
	migrateUpgrades(savedUpgrades: { [key: string]: number }): void {
		this.upgradeManager.migrateUpgrades(savedUpgrades);
	}

	/**
	 * Migrates saved training actions to the latest definitions
	 * Preserves progress and active state while adding new actions
	 * @param savedActions - Training action data from a saved game
	 */
	migrateStudyingActions(savedActions: { [key: string]: SavedAction }): void {
		this.idleActionManager.migrateStudyingActions(savedActions);
	}

	/**
	 * Migrates saved meditation actions to the latest definitions
	 * Preserves progress and active state while adding new actions
	 * @param savedActions - Meditation action data from a saved game
	 */
	migrateMeditationActions(savedActions: { [key: string]: SavedAction }): void {
		this.idleActionManager.migrateMeditationActions(savedActions);
	}

	/** Idle Action Management */

	/**
	 * Starts an idle action (Progress Knight style - keeps running until switched)
	 * @param actionMap - The action map ('studying' or 'meditation')
	 * @param actionId - ID of the action to start
	 * @returns True if action started successfully
	 */
	startIdleAction(actionMap: 'studying' | 'meditation', actionId: string): boolean {
		// A Library action waits until the player is home: it never drops a run
		// (operator, 2026-12-15). A spare idle slot (multitasking) lifts this later.
		if (actionMap === 'studying' && this.isAdventuring()) return false;

		// For stat training, check and deduct character EXP cost upfront (v0.1.5+)
		if (actionMap === 'studying') {
			const trainingCost = this.idleActionManager.getStudyingCost(actionId);
			if (trainingCost > 0) {
				// Check if we can afford the training
				if (this.exp < trainingCost) {
					return false; // Cannot afford training
				}

				// Attempt to start the action
				const started = this.idleActionManager.startIdleAction(actionMap, actionId);
				if (started) {
					// The Library has the idle slot now: clear what the last run left
					this.adventureManager.abandon();
					// Deduct the character EXP cost
					this.exp -= trainingCost;
					this.trainingPause = null;
					return true;
				}
				return false;
			}
		}

		// For meditation actions or free training (ruminate), no cost
		const started = this.idleActionManager.startIdleAction(actionMap, actionId);
		if (started && actionMap === 'studying') this.adventureManager.abandon();
		return started;
	}

	/**
	 * Whether a run holds the idle slot, in any phase (out, fighting, or on the
	 * way home), so the Library can't take it (operator, 2026-12-15).
	 */
	isAdventuring(): boolean {
		return this.adventureManager.isRunning();
	}

	/**
	 * Updates progress for all active idle actions
	 * Should be called regularly (e.g., from game loop)
	 */
	updateIdleActions(): void {
		// A phone freezes a page in the background instead of closing it, and a
		// computer sleeps: past what one tick plays, that is time away too
		const gap = this.lastTickAt === null ? 0 : Date.now() - this.lastTickAt;
		const playedBefore = this.playTimeMs;
		this.accumulatePlayTime();
		const playedMs = this.playTimeMs - playedBefore;
		const use = this.slotUse();
		this.updateAdventure();
		this.updateLibrary();
		this.payTimeAway(gap - MAX_TICK_MS);

		const hidden = typeof document !== 'undefined' && document.hidden;
		this.playLog.tick(gap, playedMs, hidden, use, this.playTimeMs);
		if (Date.now() >= this.nextObserveMs) this.observePlay();
	}

	/** Any input at all: the play log tells playing from leaving the game open (0036) */
	noteInput(): void {
		this.playLog.noteInput();
	}

	private slotUse(): SlotUse {
		if (this.isAdventuring()) return 'adventure';
		const active = Object.values(this.studyingActions).find((a) => a.isActive);
		if (!active) return 'nothing';
		return active.trainsStat ? 'training' : 'research';
	}

	private observePlay(): void {
		this.nextObserveMs = Date.now() + 1000;
		this.playLog.observe(this.playTimeMs, this.playSnapshot(), this.playTotals());
	}

	/** Everything the play log records a change of. Retreats first: the rest starts over with one */
	private playSnapshot(): Snapshot {
		const adventure = this.adventureManager.getProgress();
		const active = Object.entries(this.studyingActions).find(([, a]) => a.isActive);
		const snapshot: Snapshot = {
			retreats: this.retreatCount,
			doing: this.isAdventuring()
				? (adventure.runningArea ?? 'adventure')
				: (active?.[0] ?? 'nothing'),
			level: this.level,
			named: Number(this.nameChanged),
			adventure: Number(this.adventureModeUnlocked),
			deaths: this.adventureManager.getDeaths(),
			'set.autoRetry': String(this.autoRetry),
			'set.autoResearch': String(this.autoResearch),
			'set.farmArea': this.farmArea ?? ''
		};
		for (const stat of ['strength', 'agility', 'willpower', 'endurance'] as const) {
			snapshot[`stat.${stat}`] = this.stats[stat];
		}
		for (const [id, upgrade] of Object.entries(this.upgrades)) {
			snapshot[`up.${id}`] = upgrade.currentLevel;
		}
		for (const [id, level] of Object.entries(adventure.apUpgrades)) snapshot[`ap.${id}`] = level;
		for (const [id, level] of Object.entries(this.knowledgeManager.serialize().nodes)) {
			snapshot[`kp.${id}`] = level;
		}
		// The first time only: the counts are in the samples
		for (const area of Object.keys(adventure.areaCompletions)) snapshot[`win.${area}`] = 1;
		for (const enemy of Object.keys(adventure.defeats)) snapshot[`kill.${enemy}`] = 1;
		for (const zone of adventure.marathonsWon) snapshot[`marathon.${zone}`] = 1;
		for (const [key, item] of Object.entries(adventure.items)) {
			// Found counts too, before its first level
			snapshot[`item.${key}`] = item.locked ? 0 : item.level + 1;
		}
		for (const [slot, key] of Object.entries(adventure.loadout)) snapshot[`worn.${slot}`] = key;
		return snapshot;
	}

	private playTotals(): GameTotals {
		return {
			level: this.level,
			retreats: this.retreatCount,
			exp: this.exp,
			lifetimeExp: this.lifetimeExp,
			clickExp: this.records.clickExp,
			researchExp: this.records.researchExp,
			adventureExp: this.records.adventureExp,
			taps: this.records.taps,
			holdClicks: this.records.holdClicks,
			deaths: this.adventureManager.getDeaths(),
			kills: this.adventureManager.getTotalDefeats(),
			kp: this.knowledgeManager.getEarned(),
			ap: this.adventureManager.getJourneyAp()
		};
	}

	/** The finished journeys the play log knows, oldest first (0020 §10) */
	getFinishedJourneys(): JourneyRecord[] {
		return finishedJourneys(this.playLog.getJourneys(), this.retreatCount);
	}

	/** When each journey the play log saw begin reached its levels and wins, oldest first */
	getJourneySplits(): JourneySplits[] {
		return journeySplits(this.playLog.getEvents(), this.retreatCount);
	}

	/**
	 * Pays the Library for time away: up to the minutes bought with KP, at
	 * `away.rate` (0025). Adventure stays paused; a run in progress pays Research
	 * instead, so closing the game mid-run isn't worth nothing.
	 */
	private payTimeAway(awayMs: number): void {
		const allowedMs = this.knowledgeManager.effects().awayMinutes * 60_000;
		const paidMs = Math.min(awayMs, allowedMs);
		if (paidMs <= 0) return;
		const standIn = this.isAdventuring();
		if (standIn) this.idleActionManager.startIdleAction('studying', 'study-research');
		else if (!Object.values(this.studyingActions).some((a) => a.isActive)) return;

		const researchBefore = this.records.researchExp;
		const paying = (this.payingAway = { statExp: 0 });
		// In ticks of the usual size, so cycles, costs and handovers work as they do in play
		const { rate } = this.knowledgeConfig.away;
		let left = paidMs * rate;
		for (; left > 0; left -= MAX_TICK_MS) {
			this.idleActionManager.creditStudying(Math.min(left, MAX_TICK_MS));
			this.updateLibrary();
		}
		this.payingAway = null;
		if (standIn) this.idleActionManager.stopIdleAction('studying', 'study-research');

		// A blink away isn't news
		if (awayMs < 60_000) return;
		const exp = this.records.researchExp - researchBefore;
		this.awayReport = { awayMs, paidMs, allowedMs, exp, statExp: paying.statExp };
	}

	/** Plays Library actions for the time since their last update */
	private updateLibrary(): void {
		let anyStatLeveledUp = false;
		// A slow tick (hidden tab) can hold several cycles. Each is applied before
		// the next, so a restart is only paid for with EXP the player still has.
		let results;
		while ((results = this.idleActionManager.updateIdleActions()).length > 0) {
			if (this.applyIdleResults(results)) anyStatLeveledUp = true;
		}

		// Recalculate click multiplier if any stats leveled up (stats affect click power)
		if (anyStatLeveledUp) {
			this.recalculateClickMultiplier();

			// Check for story entries that may have unlocked (e.g., first stat level)
			this.storyManager.checkForNewUnlocks();
		}
	}

	/** Applies finished idle cycles. @returns whether a stat levelled up */
	private applyIdleResults(results: ActionCompletionResult[]): boolean {
		let anyStatLeveledUp = false;

		// Apply completion results
		for (const result of results) {
			// Add EXP gained (mainly from ruminate)
			if (result.expGained > 0) {
				this.records.researchExp += result.expGained;
				this.addExp(result.expGained);
			}

			if (result.isResearch) {
				this.lastResearchPayout = result.expGained + this.applyIdleFocusTopUp(result.expGained);
			}

			// Deduct character EXP cost for training restart (v0.1.5+)
			if (result.expCost !== undefined && result.expCost > 0) {
				this.exp -= result.expCost;
			}

			// Note: stat gains are now handled internally by StatsManager.addStatExp()
			// called directly from the IdleActionManager during training completion

			// Track if any stats leveled up to recalculate multipliers
			if (result.statGained) {
				anyStatLeveledUp = true;
			}

			// A real stop ('cap'/'unaffordable') outranks a goal notice in the single slot
			const goalOverStop =
				result.trainingPause?.reason === 'goal' &&
				this.trainingPause !== null &&
				this.trainingPause.reason !== 'goal';
			if (result.trainingPause && !goalOverStop) {
				this.trainingPause = result.trainingPause;
			}
		}

		if (results.some((r) => r.isResearch)) this.maybeFarm();

		return anyStatLeveledUp;
	}

	/**
	 * Adds the time since the last tick to play time. Active play only:
	 * - a hidden tab adds nothing (document.hidden), though its timers may still fire
	 * - the gap is capped per tick, so a throttled timer or a sleeping machine
	 *   counts for at most one cap, not the whole gap
	 * Offline progress is a separate thing and doesn't count (0010 §3).
	 */
	private accumulatePlayTime(): void {
		const now = Date.now();
		const hidden = typeof document !== 'undefined' && document.hidden;
		if (this.lastTickAt !== null && !hidden) {
			this.playTimeMs += Math.min(Math.max(now - this.lastTickAt, 0), PLAY_TIME_TICK_CAP_MS);
		}
		this.lastTickAt = now;
	}

	/**
	 * Stops an active idle action without completion
	 * @param actionMap - The action map ('studying' or 'meditation')
	 * @param actionId - ID of the action to stop
	 */
	stopIdleAction(actionMap: 'studying' | 'meditation', actionId: string): void {
		this.idleActionManager.stopIdleAction(actionMap, actionId);
	}

	/**
	 * Clears the training pause marker (the Library calls this when it opens)
	 */
	clearTrainingPause(): void {
		this.trainingPause = null;
	}

	/**
	 * First special upgrade the player can buy right now: category 'special',
	 * unlocked at the current level, affordable and not maxed
	 * @returns The upgrade, or null if none
	 */
	getAffordableSpecialUpgrade(): UpgradeType | null {
		return (
			Object.values(this.upgrades).find(
				(u) =>
					u.category === 'special' &&
					(u.minLevel ?? 0) <= this.level &&
					this.canPurchaseUpgrade(u.id)
			) ?? null
		);
	}

	/**
	 * Whether the Upgrades page has anything to buy right now (the sim's lit time).
	 * Mirrors the page's visibility rules: level gate, and the Studying category stays
	 * hidden until all stats are unlocked. Maxed upgrades never count.
	 */
	hasAvailableUpgrades(): boolean {
		if (this.canLevelUp()) return true;
		const studyingVisible = this.areAllStatsUnlocked();
		return Object.values(this.upgrades).some(
			(u) =>
				(u.minLevel ?? 0) <= this.level &&
				(u.category !== 'studying' || studyingVisible) &&
				this.canPurchaseUpgrade(u.id)
		);
	}

	/**
	 * Affordable (purchasable, not maxed) upgrade count per category, for the collapsed
	 * accordion headers on the Upgrades page. Same visibility rules as hasAvailableUpgrades.
	 * Categories with nothing affordable are omitted.
	 */
	getAffordableCountByCategory(): Partial<Record<UpgradeType['category'], number>> {
		const studyingVisible = this.areAllStatsUnlocked();
		const counts: Partial<Record<UpgradeType['category'], number>> = {};
		for (const u of Object.values(this.upgrades)) {
			if ((u.minLevel ?? 0) > this.level) continue;
			if (u.category === 'studying' && !studyingVisible) continue;
			if (!this.canPurchaseUpgrade(u.id)) continue;
			counts[u.category] = (counts[u.category] ?? 0) + 1;
		}
		return counts;
	}

	/** Everything the Upgrades page can sell now, a level up included: the nav icon's count */
	getAvailableUpgradeCount(): number {
		const counts = Object.values(this.getAffordableCountByCategory());
		return counts.reduce((sum, n) => sum + n, this.canLevelUp() ? 1 : 0);
	}

	/** Progression Unlock Conditions */

	/**
	 * Determines if Training page should be accessible
	 * @returns True if player is Level 2+ (for ruminate and stat training)
	 */
	showTraining(): boolean {
		return this.level >= TRAINING_UNLOCK_LEVEL;
	}

	/**
	 * Determines if the Notes page should be accessible
	 * @returns True from the same level as the Library, and for good after a retreat
	 */
	showNotes(): boolean {
		return this.retreatCount > 0 || this.level >= TRAINING_UNLOCK_LEVEL;
	}

	/**
	 * Determines if Stats page should be accessible
	 * @returns True if player is Level 3+
	 */
	showStats(): boolean {
		return this.level >= STATS_UNLOCK_LEVEL;
	}

	/**
	 * Determines if stat-training actions are listed in the Library
	 * @returns True if player is Level 3+
	 */
	showStatTraining(): boolean {
		return this.level >= STAT_TRAINING_UNLOCK_LEVEL;
	}

	/**
	 * Meditation stays hidden until its retreat unlock exists (0013 §8). The
	 * page is due a redesign, and the old dev-only stat unlock is gone.
	 */
	showMeditation(): boolean {
		return false;
	}

	/**
	 * Determines if the Retreat page should be accessible
	 * @returns True once the character reaches this run's level cap, and for good
	 * after the first retreat (0012 §32)
	 */
	showRetreat(): boolean {
		return this.retreatCount > 0 || this.isAtLevelCap();
	}

	getRetreatGoals() {
		const { wins, kills } = this.adventure.getRetreatProgress();
		return [
			{
				label: 'journeys completed',
				current: wins,
				required: RETREAT_REVEAL_RUNS,
				met: wins >= RETREAT_REVEAL_RUNS
			},
			{
				label: 'enemies defeated',
				current: kills,
				required: RETREAT_REVEAL_KILLS,
				met: kills >= RETREAT_REVEAL_KILLS
			}
		];
	}

	showRetreatStats(): boolean {
		if (this.retreatCount > 0) return true;
		return this.showRetreat() && this.getRetreatGoals().every((goal) => goal.met);
	}

	/** The journey totals the next retreat needs (0012 §28) */
	getRetreatGate(): { ap: number; exp: number } {
		return retreatGate(this.knowledgeConfig, this.retreatCount);
	}

	/**
	 * Whether this journey has earned a retreat (0012 §26, §28): the level cap,
	 * the four physical stats at their cap, and the journey AP and EXP gate
	 */
	meetsRetreatGate(): boolean {
		const gate = this.getRetreatGate();
		return (
			this.isAtLevelCap() &&
			this.statsManager.areAllPhysicalStatsAtLevel(this.getRunStatCap()) &&
			this.adventureManager.getJourneyAp() >= gate.ap &&
			this.journeyExp >= gate.exp
		);
	}

	/** Whether the "bigger progress line" setting shows and applies (0034 §7) */
	showProgressLineSetting(): boolean {
		return milestoneEffects(this.retreatCount).bigProgressLine;
	}

	/** Whether Settings can hide the tutorial bar: not on the first journey (0033 §3) */
	showTutorialSetting(): boolean {
		return milestoneEffects(this.retreatCount).tutorialSetting;
	}

	/** The milestones page appears with the second retreat (0034 §4) */
	showMilestones(): boolean {
		return this.retreatCount >= MILESTONES_PAGE_AT;
	}

	/** The knowledge page appears with the first KP (0012 §30) */
	showKnowledge(): boolean {
		return this.knowledgeManager.getEarned() > 0;
	}

	/**
	 * The retreat (0012 §2, §29): any run ends with no loot, the retreat and its KP
	 * are counted, a planned respec applies and the journey starts over.
	 * @returns false, changing nothing, unless the gate is met
	 */
	retreat(): boolean {
		if (!this.meetsRetreatGate()) return false;
		// What happened since the last look belongs to the journey that ends here
		this.observePlay();
		const totals = this.playTotals();
		this.adventureManager.resetJourney();
		this.retreatCount++;
		this.adventureManager.setRetreatCount(this.retreatCount);
		this.knowledgeManager.awardRetreat(this.retreatCount - 1, this.earlyCredit);
		this.playLog.endJourney(this.playTimeMs, {
			...totals,
			kp: this.knowledgeManager.getEarned()
		});
		this.earlyCredit = 0;
		this.knowledgeManager.applyPlanned();
		this.startJourney();
		// Asked for again, so the stories on the way to adventure repeat (0026)
		this.adventureUnlockAttempted = false;
		this.storyManager.startJourney({
			deathsAtStart: this.adventureManager.getDeaths(),
			killsAtStart: this.adventureManager.getTotalDefeats(),
			lockedAtStart: this.adventureManager.getLockedItems()
		});
		this.observePlay();
		// At once, so closing the tab can't undo it
		this.saveToLocalStorage();
		return true;
	}

	/**
	 * Whether the Adventure page shows under its own name: level 4 and one level in
	 * each stat (0003). After a retreat its name is no secret, so level 4 is enough.
	 */
	showAdventure(): boolean {
		if (this.adventureModeUnlocked) return true;
		if (this.level < ADVENTURE_GOAL_LEVEL) return false;
		return this.retreatCount > 0 || this.areAllStatsUnlocked();
	}

	/**
	 * Whether Adventure's nav slot is the unnamed "?" page: from when stat training
	 * opens until showAdventure(), on the first journey only (0003)
	 */
	showAdventureTeaser(): boolean {
		return this.retreatCount === 0 && this.showStatTraining() && !this.showAdventure();
	}

	/** The stat level the player is asked to reach next: one on the "?" page, then adventure's */
	getStatGoal(): number {
		return this.showAdventureTeaser() ? 1 : ADVENTURE_STAT_REQUIREMENT;
	}

	/**
	 * Whether the "?" page's next step is this Library action: an untrained stat that can
	 * start now. Not while another stat is being studied, since switching loses that session.
	 */
	isFirstTrainingReady(actionId: string): boolean {
		const stat = this.studyingActions[actionId]?.trainsStat;
		if (!stat || !this.showAdventureTeaser() || !this.isStatLocked(stat)) return false;
		if (Object.values(this.studyingActions).some((a) => a.isActive && a.trainsStat)) return false;
		return this.canStartStudying(actionId);
	}

	/**
	 * Whether all four physical stats meet the adventure requirement
	 */
	private adventureStatsMet(): boolean {
		return (
			this.stats.strength >= ADVENTURE_STAT_REQUIREMENT &&
			this.stats.agility >= ADVENTURE_STAT_REQUIREMENT &&
			this.stats.willpower >= ADVENTURE_STAT_REQUIREMENT &&
			this.stats.endurance >= ADVENTURE_STAT_REQUIREMENT
		);
	}

	/**
	 * The adventure unlock's cue (design 0003): green when it can be unlocked now,
	 * yellow once clicked and waiting on a name or a theme, else null
	 */
	adventureUnlockCue(): 'green' | 'yellow' | null {
		if (this.adventureModeUnlocked) return null;
		if (this.adventureWaitsOn()) return 'yellow';
		return this.showAdventure() && this.adventureStatsMet() ? 'green' : null;
	}

	/** What the first unlock click asked for and still lacks, the name first */
	adventureWaitsOn(): 'name' | 'theme' | null {
		if (this.adventureModeUnlocked || !this.adventureUnlockAttempted) return null;
		if (!this.nameChanged) return 'name';
		return this.themeWanted() ? 'theme' : null;
	}

	/**
	 * Whether adventure waits for the player to look at the color themes (0035): from
	 * the first unlock click, on the first journey only
	 */
	themeWanted(): boolean {
		return this.asksForTheme() && !this.themeSeen;
	}

	/** Whether the theme step is on adventure's checklist, done or not */
	asksForTheme(): boolean {
		return this.retreatCount === 0 && this.adventureUnlockAttempted && !this.adventureModeUnlocked;
	}

	/**
	 * The name change's cue (design 0003): green while it is on offer, yellow once a
	 * missing name blocks the story, else null
	 */
	nameChangeCue(): 'green' | 'yellow' | null {
		if (this.nameChanged) return null;
		if (this.adventureModeUnlocked) return 'yellow';
		return this.nameChangeUnlocked ? 'green' : null;
	}

	/**
	 * Adventure's nav state (design 0003): 'running' while a run is going (calm,
	 * no colour), else null. A death or stop leaves the slot empty, which is
	 * idleSlotEmpty's cue, not a state of its own.
	 */
	adventureNavState(): 'running' | null {
		return this.adventureManager.isRunning() ? 'running' : null;
	}

	/**
	 * How many areas of the farthest open zone EXP covers, its waiting marathon
	 * included: the count on the Adventure icon (0003). 0 while a run holds the slot.
	 */
	getAffordableAreaCount(): number {
		if (!this.adventureRevealed() || this.adventureManager.isRunning()) return 0;
		const areas = [...this.adventureManager.getAreas(), ...this.adventureManager.getMarathons()];
		const open = areas.filter((a) => this.adventureManager.isUnlocked(a.key));
		const farthest = Math.max(...open.map((a) => a.zoneIndex));
		return open.filter((a) => a.zoneIndex === farthest && this.canStartAdventure(a.key)).length;
	}

	/**
	 * What the idle slot is doing, for the header's running-action line (0020 §2):
	 * the adventure run (area, phase and fight) or the active studying action, with
	 * progress 0..1. Null when the slot is empty: the orange nav cue (0003) already
	 * says so, so the line collapses instead of repeating it. Derived, nothing saved.
	 *
	 * `progress` is per phase, not monotonic across a run: prepare fills to 1, each
	 * fight restarts the bar (fight n sits in its own 1/fights slice), and recover
	 * (heading home or returning) empties it. That is intended; don't "fix" it.
	 */
	runningActionSummary(): RunningActionSummary | null {
		const status = this.adventureManager.getRunStatus();
		if (status) {
			const fights = Math.max(status.fights, 1);
			let detail: string;
			let shortDetail: string | undefined;
			let progress: number;
			let enemy: RunningActionSummary['enemy'] = null;
			if (status.phase === 'fight') {
				if (status.enemy) {
					enemy = {
						name: this.adventureManager.getEnemyName(status.area.zoneId, status.enemy),
						short: this.adventureManager.isEnemyMet(status.area.zoneId, status.enemy.id)
							? status.enemy.short
							: undefined,
						level: status.enemy.level,
						current: status.enemyHp,
						max: status.enemyMaxHp
					};
				}
				const step = Math.min(status.fightIndex + 1, status.fights);
				detail = `fight ${step} of ${status.fights}`;
				shortDetail = `${step} of ${status.fights}`;
				const foe = status.enemyMaxHp > 0 ? 1 - status.enemyHp / status.enemyMaxHp : 0;
				progress = (status.fightIndex + Math.min(1, Math.max(0, foe))) / fights;
			} else {
				// Travel: the prepare bar fills on the way out, the recover bar empties on the way home
				detail =
					status.phase === 'prepare' ? 'heading out' : status.defeated ? 'recovering' : 'returning';
				const left =
					status.phaseSecondsLeft !== null && status.phaseSecondsTotal
						? Math.min(1, Math.max(0, status.phaseSecondsLeft / status.phaseSecondsTotal))
						: 0;
				progress = status.phase === 'prepare' ? 1 - left : left;
			}
			return {
				kind: 'adventure',
				label: status.area.name,
				detail,
				shortDetail,
				progress,
				hp: { name: this.name, current: status.hp, max: status.maxHp },
				enemy
			};
		}
		const action = Object.values(this.studyingActions).find((a) => a.isActive);
		if (action) {
			const stat = action.trainsStat;
			return {
				kind: 'study',
				training: stat
					? {
							stat,
							level: this.stats[stat],
							cap: this.getMaxStatLevel(stat),
							exp: this.getStatExp(stat),
							required: this.getStatExpRequired(stat)
						}
					: undefined,
				researchPayout: action.id === 'study-research' ? this.lastResearchPayout : undefined,
				label: action.name,
				detail: null,
				progress: Math.min(1, Math.max(0, action.progress))
			};
		}
		return null;
	}

	/**
	 * The idle slot holds nothing but something could fill it (0003, operator
	 * 2026-12-16): the Library is shown, no studying action is active, no run
	 * holds the slot, and a studying action or an open area could start now.
	 * Derived from state, so nothing is saved.
	 */
	idleSlotEmpty(): boolean {
		if (!this.showTraining()) return false;
		const actions = Object.values(this.studyingActions);
		if (actions.some((a) => a.isActive)) return false;
		if (this.isAdventuring()) return false;
		return (
			actions.some((a) => this.canStartStudying(a.id)) ||
			(this.adventureRevealed() &&
				[...this.adventureManager.getAreas(), ...this.adventureManager.getMarathons()].some(
					(area) => this.canStartAdventure(area.key)
				))
		);
	}

	/**
	 * The one page the UI should nudge toward ("next goal" cue, design 0003).
	 * Derived purely from game state, so nothing extra is saved.
	 * Adventure is the goal from its "?" page on, until the stat requirement is
	 * met (then it is actionable/green) or Adventure Mode is unlocked.
	 * @returns A menu id, or null when there is no goal
	 */
	nextGoal(): MenuView | null {
		if (this.showAdventureTeaser()) return 'adventure';
		if (this.showAdventure() && !this.adventureModeUnlocked && !this.adventureStatsMet()) {
			return 'adventure';
		}
		return null;
	}

	/** Upgrades glows from the first affordable upgrade until one is bought (0029 §1) */
	showUpgradesGoal(): boolean {
		return (
			this.retreatCount === 0 &&
			this.level === 1 &&
			this.showUpgrades() &&
			Object.values(this.upgrades).every((u) => u.currentLevel === 0) &&
			this.getAvailableUpgradeCount() > 0
		);
	}

	/**
	 * The Library glows from when it opens until the view has seen it opened (0029 §1), or
	 * until the "???" page takes over: one goal at a time (0003)
	 */
	showLibraryGoal(): boolean {
		return (
			this.retreatCount === 0 && this.showTraining() && this.level < STAT_TRAINING_UNLOCK_LEVEL
		);
	}

	/** The early version banner is offered from here; the view remembers who has read it (0029 §7) */
	showVersionNotice(): boolean {
		return this.retreatCount > 0 || this.level >= VERSION_NOTICE_LEVEL;
	}

	/**
	 * The adventure page's one goal (0029 §2). A marathon (0027) follows its boss
	 * until won, unless this journey has the next zone open anyway (an older save).
	 */
	getAdventureGoal(): AdventureGoal | null {
		const adventure = this.adventureManager;
		const zones = adventure.getZones();
		const won = (key: string) => adventure.getCompletions(key) > 0;
		if (this.retreatCount === 0 && !zones.some((z) => z.areas.some((a) => won(a.key)))) {
			return { kind: 'first-run', area: zones[0].areas[0].key };
		}
		const opening = (area: Area): AdventureGoal => {
			const { previous, wins } = adventure.getUnlockRequirement(area.key)!;
			const have = adventure.getCompletions(previous.key);
			return { kind: 'open-area', area: previous.key, have, need: wins };
		};
		for (const [i, zone] of zones.entries()) {
			if (!adventure.isZoneOpen(zone.id)) return null;
			const locked = zone.areas.find((a) => !adventure.isUnlocked(a.key));
			if (locked) return opening(locked);
			const area = zone.areas.find((a) => a.boss && !won(a.key));
			if (area?.boss) {
				// Not named before the player has met it (operator, 2026-12-30)
				const met = adventure.isEnemyMet(zone.id, area.boss.id);
				return { kind: 'boss', area: area.key, met };
			}
			const marathon = adventure.getMarathon(zone.id);
			const next = zones[i + 1];
			if (marathon && !marathon.won && !(next && adventure.isZoneOpen(next.id))) {
				const last = zone.areas.at(-1)!;
				if (marathon.available) return { kind: 'marathon', area: last.key };
				const have = adventure.getCompletions(last.key);
				const need = adventure.getUnlockCompletions();
				return { kind: 'open-marathon', area: last.key, have, need };
			}
			// Won on an earlier journey: the boss area's wins alone open the next zone
			const need = marathon && next && adventure.getUnlockRequirement(next.areas[0].key);
			if (need && adventure.getCompletions(need.previous.key) < need.wins) {
				return opening(next.areas[0]);
			}
		}
		return null;
	}

	/** Whether this area's card says losing still helps: the first area, until the first win */
	showFirstWinHint(areaKey: string): boolean {
		return (
			this.retreatCount === 0 &&
			areaKey === this.adventureManager.getZones()[0]?.areas[0]?.key &&
			this.adventureManager.getCompletions(areaKey) === 0
		);
	}

	/**
	 * Unlocks Adventure Mode when stat requirements are met
	 * Requires the page itself to be open (character level 4) and all four stats
	 * (Strength, Agility, Willpower, Endurance) at level 5+
	 * @returns True if unlock succeeded, false if requirements not met
	 */
	unlockAdventureMode(): boolean {
		if (!this.showAdventure() || !this.adventureStatsMet()) return false;

		// Actually unlock adventure mode
		this.adventureModeUnlocked = true;

		// Check for story entries that may have unlocked
		this.storyManager.checkForNewUnlocks();

		return true;
	}

	/**
	 * One manual click: rolls the crit and adds the EXP. Views and the balance
	 * simulator both call this, so click logic lives in one place (0014).
	 * @param held - An automatic click from holding, not a tap (records only)
	 * @returns The EXP gained and whether it critted
	 */
	click(held = false): { value: number; isCrit: boolean } {
		let value = this.getClickValue();
		const isCrit = this.rng.next('crit') < this.critChance;
		if (isCrit) {
			value *= 1 + this.critDamage;
			this.records.criticalClicks++;
		}
		if (held) this.records.holdClicks++;
		else this.records.taps++;
		this.playLog.noteClick();
		this.addClickExp(value);
		// Quick march (0018 C4): a click while preparing or recovering hurries it
		this.adventureManager.hurryPhase();
		return { value, isCrit };
	}

	/**
	 * Adds EXP earned from a manual click (crits included) and records it for
	 * the Settled Mind top-up. click() calls this; prefer click() from views.
	 * @param amount - Final click EXP, after crit
	 */
	addClickExp(amount: number): void {
		this.clickExpSinceResearch += amount;
		this.records.clickExp += amount;
		this.addExp(amount);
	}

	/**
	 * Settled Mind: each Research completion pays at least effectValue x the
	 * Research reward. Click EXP earned during the cycle counts toward that
	 * floor, so clicking is never a net loss. The accumulator resets on every
	 * completion, owned or not.
	 */
	private applyIdleFocusTopUp(researchReward: number): number {
		const clicked = this.clickExpSinceResearch;
		this.clickExpSinceResearch = 0;
		this.lastResearchCycleClean = clicked === 0;

		const focus = this.getIdleFocusUpgrade();
		if (!focus) return 0;
		const bonus = Math.max(0, (focus.effectValue - 1) * researchReward - clicked);
		if (bonus > 0) {
			this.records.researchExp += bonus;
			this.addExp(bonus);
		}
		return bonus;
	}

	/** The owned idleFocus upgrade (Settled Mind), if any */
	getIdleFocusUpgrade(): UpgradeType | undefined {
		return Object.values(this.upgrades).find(
			(u) => u.effectType === 'idleFocus' && u.currentLevel > 0
		);
	}

	/**
	 * True while Settled Mind is owned, the last full Research cycle had no
	 * click EXP, and none has been earned since. For UI feedback only.
	 */
	isFocused(): boolean {
		return (
			this.getIdleFocusUpgrade() !== undefined &&
			this.lastResearchCycleClean &&
			this.clickExpSinceResearch === 0
		);
	}

	/**
	 * Adds experience points to the current, lifetime and journey totals
	 * @param amount - Amount of EXP to add
	 */
	addExp(amount: number): void {
		this.exp += amount;
		this.lifetimeExp += amount;
		this.journeyExp += amount;

		// Check for story entries that may have unlocked
		this.storyManager.checkForNewUnlocks();
	}

	/** Level System */

	/**
	 * Calculates the EXP cost to reach the next level
	 * Uses exponential scaling: 10,000 * 100^(level-1)
	 * @returns EXP required for next level
	 */
	getLevelUpCost(): number {
		return calculateLevelUpCost(this.level);
	}

	/** This run's hard level cap: one more for each retreat (0012 §2) */
	getLevelCap(): number {
		return LEVEL_CAP + this.retreatCount * RETREAT_CAP_GAIN;
	}

	/** Every stat's cap once at this run's level cap: the retreat's stat target */
	getRunStatCap(): number {
		return calculateMaxStatLevel(this.getLevelCap());
	}

	/**
	 * Whether the character is at this run's level cap.
	 * A save loaded above the cap stays at its level and reads as capped.
	 */
	isAtLevelCap(): boolean {
		return this.level >= this.getLevelCap();
	}

	/**
	 * Checks if player has enough EXP to level up. Never true at the level cap.
	 * @returns True if level up is affordable
	 */
	canLevelUp(): boolean {
		return !this.isAtLevelCap() && this.exp >= this.getLevelUpCost();
	}

	/**
	 * Attempts to level up by spending EXP
	 * @returns True if level up succeeded, false otherwise
	 */
	levelUp(): boolean {
		if (!this.canLevelUp()) return false;
		this.exp -= this.getLevelUpCost();
		this.adventureManager.learnLessons();
		this.level++;
		this.levelStartMs = this.playTimeMs;
		this.records.levelTimes[this.level] ??= this.playTimeMs;
		this.sessionLevels++;
		// Click value includes the level power, so it must follow the new level
		// at once, not at the next upgrade purchase or load.
		this.recalculateClickMultiplier();

		// Check for story entries that may have unlocked
		this.storyManager.checkForNewUnlocks();

		return true;
	}

	/** Upgrade Methods */

	/**
	 * Calculates the current cost to purchase the next level of an upgrade
	 * @param upgradeId - ID of the upgrade to check
	 * @returns EXP cost for next level, or 0 if upgrade doesn't exist
	 */
	getUpgradeCost(upgradeId: string): number {
		return this.upgradeManager.getUpgradeCost(upgradeId);
	}

	/**
	 * Checks if player has enough EXP to afford an upgrade
	 * @param upgradeId - ID of the upgrade to check
	 * @returns True if affordable, false otherwise
	 */
	canAffordUpgrade(upgradeId: string): boolean {
		return this.upgradeManager.canAffordUpgrade(upgradeId);
	}

	/**
	 * Checks if an upgrade can be purchased (affordable AND not maxed)
	 * @param upgradeId - ID of the upgrade to check
	 * @returns True if purchaseable, false otherwise
	 */
	canPurchaseUpgrade(upgradeId: string): boolean {
		return this.upgradeManager.canPurchaseUpgrade(upgradeId);
	}

	/**
	 * Attempts to purchase the next level of an upgrade
	 * Spends EXP and recalculates click multiplier on success
	 * @param upgradeId - ID of the upgrade to purchase
	 * @returns True if purchase succeeded, false otherwise
	 */
	purchaseUpgrade(upgradeId: string): boolean {
		const result = this.upgradeManager.purchaseUpgrade(upgradeId);

		if (result.success && result.expCost) {
			this.sessionPurchases++;
			// Deduct EXP cost
			this.exp -= result.expCost;

			// Recalculate click multiplier after purchase
			this.recalculateClickMultiplier();

			// Speed upgrades reach the cycle already running
			this.idleActionManager.refreshActiveDurations();

			// Check for story entries that may have unlocked (e.g., discipline)
			this.storyManager.checkForNewUnlocks();

			return true;
		}

		return false;
	}

	/**
	 * Gets the current EXP value per click
	 * @returns Current click multiplier value
	 */
	getClickValue(): number {
		// Elbow grease and in the zone (0018): Practice pays more while a run is going
		const inRun = this.adventureManager.isRunning()
			? this.adventureManager.getPracticeInRunMultiplier()
			: 1;
		return this.clickMultiplier * this.adventureManager.getPracticeMultiplier() * inRun;
	}

	/**
	 * Progression Conditionals
	 *
	 * These methods control when UI features unlock based on player progression.
	 * Progression thresholds:
	 * - HEADER_UNLOCK_THRESHOLD lifetime EXP: Header appears
	 * - MENU_UNLOCK_THRESHOLD lifetime EXP: Menu navigation and upgrades unlock
	 * - Level 2: Training page unlocks
	 * - Level 3: Stats page unlocks
	 */

	/**
	 * Determines if the header should be displayed
	 * Unlock threshold: HEADER_UNLOCK_THRESHOLD journey EXP, so a retreat hides it again (0026)
	 * @returns True if player has earned enough EXP this journey
	 */
	showHeader(): boolean {
		return this.journeyExp >= HEADER_UNLOCK_THRESHOLD;
	}

	/**
	 * Determines if the navigation menu should be displayed
	 * Unlock threshold: MENU_UNLOCK_THRESHOLD journey EXP, so a retreat hides it again (0026)
	 * @returns True if player has earned enough EXP this journey
	 */
	showMenu(): boolean {
		return this.journeyExp >= MENU_UNLOCK_THRESHOLD;
	}

	/**
	 * Determines if Upgrades page should be accessible
	 * Unlock threshold: UPGRADES_UNLOCK_THRESHOLD journey EXP
	 * @returns True if player has earned enough EXP this journey
	 */
	showUpgrades(): boolean {
		return this.journeyExp >= UPGRADES_UNLOCK_THRESHOLD;
	}

	/** Save/Load System */

	/**
	 * Convert current game state to serializable GameState object
	 */
	private toGameState(): GameState {
		const story = this.storyManager.serialize();
		return {
			name: this.name,
			exp: this.exp,
			lifetimeExp: this.lifetimeExp,
			journeyExp: this.journeyExp,
			level: this.level,
			upgrades: { ...this.unknownSaved.upgrades, ...this.upgradeManager.serialize() },
			stats: { ...this.stats },
			studyingActions: {
				...this.unknownSaved.studyingActions,
				...this.idleActionManager.serializeStudying()
			},
			meditationActions: {
				...this.unknownSaved.meditationActions,
				...this.idleActionManager.serializeMeditation()
			},
			adventureModeUnlocked: this.adventureModeUnlocked,
			adventureUnlockAttempted: this.adventureUnlockAttempted,
			meditationUnlocked: this.meditationUnlocked,
			nameChangeUnlocked: this.nameChangeUnlocked,
			nameChanged: this.nameChanged,
			story: {
				...story,
				entryStates: [...story.entryStates, ...this.unknownSaved.storyEntries]
			},
			playTimeMs: this.playTimeMs,
			levelStartMs: this.levelStartMs,
			seenNotes: [...this.seenNotes],
			adventure: { ...this.unknownAdventure, ...this.adventureManager.serialize() },
			seenUpgrades: [...this.seenUpgrades],
			records: structuredClone(this.records),
			retreatCount: this.retreatCount,
			knowledge: this.knowledgeManager.serialize(),
			earlyCredit: this.earlyCredit,
			playLog: this.playLog.serialize()
		};
	}

	/** Remembers the ids in `state` that this build doesn't have, to write back */
	private keepUnknownSaved(state: GameState): void {
		const unknownIn = <T>(saved: Record<string, T>, known: Record<string, unknown>) =>
			Object.fromEntries(Object.entries(saved).filter(([id]) => !(id in known)));
		const knownStory = new Set(this.storyManager.serialize().entryStates.map((e) => e.id));
		this.unknownSaved = {
			upgrades: unknownIn(state.upgrades, this.upgrades),
			studyingActions: unknownIn(state.studyingActions, this.studyingActions),
			meditationActions: unknownIn(state.meditationActions, this.meditationActions),
			storyEntries: state.story.entryStates.filter((e) => !knownStory.has(e.id))
		};
	}

	/**
	 * Load game state from GameState object
	 */
	private loadFromGameState(state: GameState): void {
		// The schema has already filled in every missing field (0009 §3)
		this.name = state.name;
		this.exp = state.exp;
		this.lifetimeExp = state.lifetimeExp;
		this.journeyExp = state.journeyExp;
		this.level = state.level;

		this.statsManager.setStats({ ...state.stats });

		// Migrate upgrades: preserve levels but update definitions
		this.migrateUpgrades(state.upgrades);

		// Migrate training and meditation actions
		this.migrateStudyingActions(state.studyingActions);
		this.migrateMeditationActions(state.meditationActions);

		this.adventureModeUnlocked = state.adventureModeUnlocked;
		this.adventureUnlockAttempted = state.adventureUnlockAttempted;
		this.meditationUnlocked = state.meditationUnlocked;

		// Load name change state
		this.nameChangeUnlocked = state.nameChangeUnlocked;
		this.nameChanged = state.nameChanged;
		this.trainingPause = null;
		this.awayReport = null;
		this.playTimeMs = state.playTimeMs;
		this.levelStartMs = state.levelStartMs ?? state.playTimeMs;
		this.records = structuredClone(state.records);
		this.playLog = new PlayLog(
			structuredClone(state.playLog) ?? emptyPlayLog(state.playTimeMs),
			appVersion ?? ''
		);
		this.nextObserveMs = 0;
		this.seenNotes = [...state.seenNotes];
		this.lastTickAt = null;
		this.lastResearchPayout = undefined;
		// Before the adventure load: replaying a run reads knowledge, and finishing
		// one there may award KP
		this.retreatCount = state.retreatCount;
		// A save from before the milestone, on a journey it already covers
		this.giveAutoResearch();
		this.knowledgeManager.load(state.knowledge);
		this.playLog.fillKp(this.knowledgeManager.getEarned());
		this.earlyCredit = state.earlyCredit;

		this.storyManager.loadState(state.story);
		this.keepUnknownSaved(state);

		const {
			areaCompletions,
			selectedArea,
			run,
			ap,
			metEnemies,
			deaths,
			items,
			loadout,
			journeyAp,
			apUnlocked,
			apUpgrades,
			learned,
			defeats,
			bestiary,
			gearPickupClaims,
			seenSlots,
			readStories,
			marathonsWon,
			...unknownAdventure
		} = state.adventure;
		this.unknownAdventure = unknownAdventure;
		this.adventureStop = null;
		this.researchTookOver = false;
		this.resumeFarm();
		this.lastAdventureTickAt = null;
		// Before load: it replays a saved run at this journey's enemy levels
		this.adventureManager.setRetreatCount(this.retreatCount);
		this.adventureManager.load({
			areaCompletions,
			selectedArea,
			run,
			ap,
			metEnemies,
			deaths,
			items,
			loadout,
			journeyAp,
			apUnlocked,
			apUpgrades,
			learned,
			defeats,
			bestiary,
			gearPickupClaims,
			seenSlots,
			readStories,
			marathonsWon
		} as AdventureState);

		this.seenUpgrades = [...state.seenUpgrades];

		// Recalculate derived values: clickMultiplier, idleExpRate and the crit stats
		// are never saved or read from a save
		this.recalculateClickMultiplier();

		this.fillIdleSlot();
	}

	/**
	 * Exports the current game state as a save string
	 * @returns JSON string containing save data and metadata
	 */
	exportSave(): string {
		return this.saveManager.exportSave();
	}

	/**
	 * Imports a save string and restores game state
	 * @param saveString - JSON save data from exportSave()
	 * @returns Result object with success status and optional warning/error messages
	 */
	importSave(saveString: string): {
		success: boolean;
		warning?: string;
		error?: string;
		freshStart?: boolean;
	} {
		const result = this.saveManager.importSave(saveString);

		// If successful, apply the loaded state. If that throws the game may be
		// half-loaded, so pause saving rather than let it autosave over the real save.
		if (result.success && result.state) {
			try {
				this.loadFromGameState(result.state);
			} catch (error) {
				this.saveManager.pauseAfterFailedLoad(saveString, error);
				return { success: false, error: `the save could not be loaded: ${error}` };
			}
		}

		return {
			success: result.success,
			warning: result.warning,
			error: result.error,
			...(result.freshStart && { freshStart: true })
		};
	}

	/** The old save the fresh start notice asks about (0028), or null. Nothing is saved while it is up */
	get freshStart(): FreshStart | null {
		return this.saveManager.getFreshStart();
	}

	/** Leaves the old save behind and starts a new game, which owes the player its early credit */
	startOver(): void {
		const credit = this.freshStart?.credit;
		if (credit === undefined || this.saveManager.paused) return;
		this.saveManager.answerFreshStart(true);
		this.clearProgress('A Stranger');
		this.earlyCredit = credit;
		this.menu = 'practice';
		this.lastSavedAt = null;
		// At once, so the notice doesn't come back
		this.saveToLocalStorage();
	}

	/** Goes back to the game that importing an old save interrupted */
	keepCurrentGame(): void {
		if (this.freshStart?.imported) this.saveManager.answerFreshStart(false);
	}

	/** The save from before the fresh start, to export from Settings; null if there is none */
	getOldSave(): string | null {
		return this.saveManager.getOldSave();
	}

	/**
	 * Saves current game state to browser localStorage
	 */
	saveToLocalStorage(): void {
		const result = this.saveManager.saveToStorage();
		this.recordSaveResult(result);
		if (!result.success && !result.skipped) {
			console.error('Failed to save to localStorage:', result.error);
		}
	}

	/**
	 * Attempts to load game state from browser localStorage
	 * @returns True if load succeeded, false otherwise
	 */
	loadFromLocalStorage(): boolean {
		const result = this.saveManager.loadFromStorage();
		if (!result.success) {
			if (result.error && !result.error.includes('no save data found')) {
				console.error('Failed to load save from localStorage:', result.error);
			}
			// Land on Settings, where the error and Export save live. The nav may
			// not be unlocked yet in a blank game, so the player can't walk there.
			if (this.saveManager.getProblem()) this.menu = 'settings';
			return false;
		}
		if (result.warning) {
			console.warn(result.warning);
		}
		if (result.savedAt !== undefined) {
			this.lastSavedAt = result.savedAt;
			// Only here, never on an import, which would pay for one old save again and
			// again. A blocked tab only shows the save: the tab that plays it pays
			if (!this.saveManager.paused) this.payTimeAway(Date.now() - result.savedAt);
		}
		return true;
	}

	/**
	 * Set when the stored save could not be loaded and was left untouched.
	 * Saving stays paused until a successful import or a hard reset.
	 */
	get saveProblem(): SaveProblem | null {
		return this.saveManager.getProblem();
	}

	/** Save version, migration history and pre-migration copies, for Settings */
	getSaveInfo(): SaveInfo {
		return this.saveManager.getSaveInfo();
	}

	/**
	 * Automatically saves to localStorage
	 * Called periodically by the game loop
	 */
	autoSave(): void {
		this.recordSaveResult(this.saveManager.autoSave());
	}

	/**
	 * Why the last write to storage failed (a full quota, say), or null. Cleared
	 * by the next successful write. A paused save is reported by saveProblem, not here.
	 */
	public lastSaveError: string | null = null;

	/** When the save was last written (ms epoch): the loaded save's timestamp, then each write. Null for a new game. */
	public lastSavedAt: number | null = null;

	/**
	 * Pauses or resumes every write to storage while another tab owns the save
	 * (utils/tab-lock.ts). The caller reloads the save before resuming.
	 */
	setSavePaused(paused: boolean): void {
		this.saveManager.setWritesPaused(paused);
	}

	private recordSaveResult(result: { success: boolean; error?: string; skipped?: boolean }): void {
		if (result.skipped) return;
		if (result.success) {
			this.lastSaveError = null;
			this.lastSavedAt = Date.now();
		} else if (!this.saveManager.getProblem())
			this.lastSaveError = result.error ?? 'failed to save';
	}

	private createStatsManager(): StatsManager {
		return new StatsManager(undefined, { getCharacterLevel: () => this.level });
	}

	private createUpgradeManager(): UpgradeManager {
		return new UpgradeManager({ getCurrentExp: () => this.exp });
	}

	private createIdleActionManager(): IdleActionManager {
		return new IdleActionManager({
			rollCrit: () => this.rng.next('crit'),
			getStudyingSpeedMultiplier: () => this.getStudyingSpeedMultiplier(),
			getStudyingCostMultiplier: () => this.getStudyingCostMultiplier(),
			getRuminateExpBonus: () => this.getRuminateExpBonus(),
			getDisciplineMultiplier: () => this.getDisciplineMultiplier(),
			getCurrentLevel: () => this.level,
			getGlobalIdleSpeedMultiplier: () => this.getGlobalIdleSpeedMultiplier(),
			getRuminateSpeedMultiplier: () => this.getRuminateSpeedMultiplier(),
			getStatStudyingCost: (stat) => this.getStatStudyingCost(stat), // includes cost-reduction upgrades, same as the UI
			addStatExp: (stat, amount) => {
				if (this.payingAway) this.payingAway.statExp += amount;
				return this.statsManager.addStatExp(stat, amount);
			},
			getCritChance: () => this.critChance,
			getCurrentExp: () => this.exp,
			getRuminateMultiplierPercent: () => this.getRuminateMultiplierPercent(),
			getRuminateCritChance: () => this.getRuminateCritChance(),
			getRuminateCritDamage: () => this.getRuminateCritDamage(),
			getStatGainBonus: () => this.getStatGainBonus(),
			getStatGainMultiplierPercent: () => this.getStatGainMultiplierPercent(),
			getStudyingCritChance: () => this.getStudyingCritChance(),
			getStudyingCritDamage: () => this.getStudyingCritDamage(),
			getMaxStatLevel: (stat) => this.getMaxStatLevel(stat),
			getCurrentStatLevel: (stat) => this.stats[stat],
			isAdventureUnlocked: () => this.adventureModeUnlocked,
			getStatGoal: () => this.getStatGoal(),
			researchFollowsTraining: () => this.autoResearch && this.ownsAutoResearch()
		});
	}

	/**
	 * Puts everything a journey builds up back to its start: EXP, level, stats,
	 * upgrades and idle actions. What outlasts a journey (name, lifetime EXP,
	 * play time, story, the adventure manager's state) is the caller's business,
	 * so a hard reset and a retreat (0012 §2) can share this.
	 */
	private startJourney(): void {
		this.exp = 0;
		this.journeyExp = 0;
		this.level = milestoneEffects(this.retreatCount).startLevel;
		this.levelStartMs = this.playTimeMs;
		this.menu = 'practice';
		this.critChance = 0;
		this.critDamage = BASE_CRIT_DAMAGE;
		this.studyingCritChance = 0;
		this.idleExpRate = 0;
		this.adventureModeUnlocked = false;
		this.meditationUnlocked = false;
		this.trainingPause = null;
		this.clickExpSinceResearch = 0;
		this.lastResearchCycleClean = false;
		this.lastResearchPayout = undefined;
		this.adventureStop = null;
		this.researchTookOver = false;
		this.resumeFarm();
		this.adventureStatLevelUp = false;
		this.lastAdventureTickAt = null;
		this.statsManager = this.createStatsManager();
		this.upgradeManager = this.createUpgradeManager();
		this.giveAutoResearch();
		this.idleActionManager = this.createIdleActionManager();
		this.recalculateClickMultiplier();
	}

	/**
	 * Performs a hard reset of the game state
	 * Clears all progress and saves, optionally preserving player name
	 * @param preserveName - If true, keeps the current player name (default: true)
	 */
	hardReset(preserveName: boolean = true): void {
		// Also forgets the old save's versions and unknown fields
		this.saveManager.clearSave();
		this.clearProgress(preserveName ? this.name : 'A Stranger');
	}

	/** Everything back to a new game's, in memory only */
	private clearProgress(name: string): void {
		this.name = name;
		// Before startJourney, whose rates would otherwise keep the old bonuses
		this.retreatCount = 0;
		this.knowledgeManager.load(emptyKnowledgeState());
		this.earlyCredit = 0;
		this.startJourney();
		this.lifetimeExp = 0;
		this.adventureUnlockAttempted = false;
		this.nameChangeUnlocked = false;
		this.nameChanged = false;
		this.playTimeMs = 0;
		this.levelStartMs = 0;
		this.records = emptyRecords();
		this.playLog = new PlayLog(emptyPlayLog(), appVersion ?? '', true);
		this.nextObserveMs = 0;
		this.seenNotes = [];
		this.seenUpgrades = [];
		this.sessionLevels = 0;
		this.sessionPurchases = 0;
		this.lastTickAt = null;
		this.awayReport = null;
		this.lastSaveError = null;
		this.unknownSaved = emptyUnknownSaved();
		this.adventureManager.setRetreatCount(0);
		this.adventureManager.load(emptyAdventureState());
		this.adventureManager.clearSession();
		this.unknownAdventure = {};

		this.storyManager = new StoryManager(
			this.storyDeps(),
			loadStoryEntries() // Reload fresh story entries
		);

		this.recalculateClickMultiplier();
	}
}
