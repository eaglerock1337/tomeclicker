/**
 * Story Manager
 *
 * Manages story progression, entry unlocking, and journal state.
 * Follows manager pattern with dependency injection used throughout codebase.
 *
 * @see design/archive/sessions/story-journal-system.md for complete design documentation
 */

import {
	evaluateTrigger,
	type TriggerCondition,
	type TriggerDependencies
} from './trigger-evaluator.ts';

import type { StoryJourney } from './save-schema.ts';

export type { TriggerCondition };

/** The "story pop-ups" setting (0026): every story, only ones never seen, or none */
export const STORY_POPUPS = ['all', 'new', 'none'] as const;
export type StoryPopups = (typeof STORY_POPUPS)[number];

/**
 * Represents a single story entry (blurb)
 */
export interface StoryEntry {
	id: string; // Unique identifier (e.g., "ch1-awakening")
	chapter: number; // Chapter number (1-4 for main story, 5+ for tome notes)
	title?: string; // Optional entry title (usually chapter title)
	text: string; // The story blurb content
	trigger: TriggerCondition; // What unlocks this entry
	unlocked: boolean; // Whether player has met unlock criteria
	acknowledged: boolean; // Whether player has read the modal popup
	timestamp?: number; // When it was unlocked (for save versioning)
	order: number; // Order in which entry appears in YAML (for display ordering)
	/** An interlude's cutscene lines, played one after another (0019). `text` joins them */
	lines?: string[];
	/** Set on an interlude's entry: its own journal page, placed before chapter `before` (0019) */
	interlude?: { id: string; before: number; curtain?: boolean };
	/** Its moment came again after a retreat (0026). Set as it queues, never saved */
	repeat?: boolean;
}

/**
 * One page of the journal's carousel: a chapter of entries, or an act
 * interlude, which holds its single cutscene entry (0019)
 */
export type JournalPage =
	| { kind: 'chapter'; chapter: number; entries: StoryEntry[] }
	| { kind: 'interlude'; id: string; title: string; before: number; entries: StoryEntry[] };

/**
 * Result of checking for newly unlocked entries
 */
export interface StoryCheckResult {
	newlyUnlocked: StoryEntry[]; // Entries that just unlocked this check
	totalUnread: number; // Count of unlocked but unacknowledged entries
}

/**
 * Result of acknowledging a story entry
 */
export interface AcknowledgeResult {
	success: boolean;
	entryId: string;
	remainingUnread: number;
}

/**
 * Dependencies required by StoryManager (dependency injection pattern)
 */
export interface StoryManagerDependencies extends TriggerDependencies {
	/** Which stories pop up now. Absent: all */
	getPopups?: () => StoryPopups;
}

/**
 * Manages story progression, unlocking, and journal state
 * Follows manager pattern with dependency injection
 */
export class StoryManager {
	private entries: Map<string, StoryEntry>;
	private unlockedQueue: StoryEntry[] = []; // Queue of newly unlocked entries waiting to be shown
	/** The journey since the last retreat (0026); null while nothing repeats */
	private journey: StoryJourney | null = null;
	/** `journey.shown` as a set: the check runs on every EXP gain */
	private shown = new Set<string>();

	constructor(
		private deps: StoryManagerDependencies,
		initialEntries?: StoryEntry[]
	) {
		this.entries = new Map();

		// Initialize with provided entries (loaded from YAML)
		if (initialEntries) {
			for (const entry of initialEntries) {
				this.entries.set(entry.id, entry);
			}
		}
	}

	/**
	 * Check for newly unlocked story entries based on current game state
	 * Call this from Game.tick() or after major state changes
	 *
	 * NOTE: This method adds unlocked entries to a persistent queue but does NOT clear it.
	 * The queue persists until entries are shown to the player and acknowledged.
	 * This allows multiple calls to checkForNewUnlocks() without losing entries.
	 *
	 * After a retreat an entry comes round again when its moment does (0026). A repeat
	 * leaves the journal's read mark and first date alone.
	 */
	checkForNewUnlocks(): StoryCheckResult {
		const popups = this.deps.getPopups?.() ?? 'all';

		for (const entry of this.entries.values()) {
			if (this.hasHappened(entry.id) || !this.evaluateTrigger(entry.trigger)) continue;
			if (this.journey) this.shown.add(entry.id);
			entry.repeat = entry.unlocked;
			if (!entry.unlocked) {
				entry.unlocked = true;
				entry.timestamp = Date.now();
			}
			if (popups === 'none' || (popups === 'new' && entry.repeat)) continue;
			if (!this.isPending(entry.id)) this.unlockedQueue.push(entry);
		}

		const totalUnread = Array.from(this.entries.values()).filter(
			(e) => e.unlocked && !e.acknowledged
		).length;

		// Return queue WITHOUT clearing it
		// Queue will be managed by consumeQueuedEntry() when UI acknowledges entries
		return { newlyUnlocked: [...this.unlockedQueue], totalUnread };
	}

	/** A retreat: every story waits for its moment again (0026) */
	startJourney(deathsAtStart: number, killsAtStart: number): void {
		this.journey = { shown: [], deathsAtStart, killsAtStart };
		this.shown.clear();
		this.unlockedQueue = [];
	}

	/** The journey the stories repeat on, or null while nothing repeats */
	getJourney(): Readonly<StoryJourney> | null {
		return this.journey;
	}

	/** An entry from an earlier journey whose moment hasn't come again yet (0026) */
	isFaded(entryId: string): boolean {
		return (this.entries.get(entryId)?.unlocked ?? false) && !this.hasHappened(entryId);
	}

	/**
	 * Dismiss a modal (remove from queue) without acknowledging
	 * Entry stays unread in journal until viewed there
	 */
	dismissModal(entryId: string): boolean {
		const queueIndex = this.unlockedQueue.findIndex((e) => e.id === entryId);
		if (queueIndex !== -1) {
			this.unlockedQueue.splice(queueIndex, 1);
			return true;
		}
		return false;
	}

	/** Whether an entry has unlocked but its modal hasn't been dismissed yet */
	isPending(entryId: string): boolean {
		return this.unlockedQueue.some((e) => e.id === entryId);
	}

	/**
	 * Mark a story entry as acknowledged (player read it in journal)
	 * Does NOT remove from queue (dismissModal handles that)
	 */
	acknowledge(entryId: string): AcknowledgeResult {
		const entry = this.entries.get(entryId);
		if (!entry) {
			return { success: false, entryId, remainingUnread: 0 };
		}

		entry.acknowledged = true;

		const remainingUnread = Array.from(this.entries.values()).filter(
			(e) => e.unlocked && !e.acknowledged
		).length;

		return { success: true, entryId, remainingUnread };
	}

	/**
	 * Get all entries for a specific chapter
	 */
	getChapterEntries(chapter: number): StoryEntry[] {
		return Array.from(this.entries.values())
			.filter((e) => e.chapter === chapter && !e.interlude)
			.sort((a, b) => a.order - b.order);
	}

	/**
	 * Get all unlocked chapters (for navigation). Interludes aren't chapters
	 */
	getUnlockedChapters(): number[] {
		const chapters = new Set<number>();
		for (const entry of this.entries.values()) {
			if (entry.unlocked && !entry.interlude) {
				chapters.add(entry.chapter);
			}
		}
		return Array.from(chapters).sort((a, b) => a - b);
	}

	/**
	 * The journal carousel's pages with something unlocked, in reading order:
	 * each interlude sits just before the chapter it opens, whether or not that
	 * chapter has anything unlocked yet (0019)
	 */
	getJournalPages(): JournalPage[] {
		const pages: { at: number; page: JournalPage }[] = this.getUnlockedChapters().map(
			(chapter) => ({
				at: chapter,
				page: { kind: 'chapter', chapter, entries: this.getChapterEntries(chapter) }
			})
		);
		for (const entry of this.entries.values()) {
			if (!entry.interlude || !entry.unlocked) continue;
			const { id, before } = entry.interlude;
			pages.push({
				// Half a step earlier sorts it between chapters before-1 and before
				at: before - 0.5,
				page: { kind: 'interlude', id, title: entry.title ?? id, before, entries: [entry] }
			});
		}
		return pages.sort((a, b) => a.at - b.at).map((p) => p.page);
	}

	/**
	 * Get count of unread entries
	 */
	getUnreadCount(): number {
		return Array.from(this.entries.values()).filter((e) => e.unlocked && !e.acknowledged).length;
	}

	/**
	 * Get a specific entry by ID
	 */
	getEntry(entryId: string): StoryEntry | undefined {
		return this.entries.get(entryId);
	}

	/**
	 * Serialize for save/load
	 */
	serialize(): {
		entryStates: Array<{
			id: string;
			unlocked: boolean;
			acknowledged: boolean;
			timestamp?: number;
		}>;
		journey: StoryJourney | null;
	} {
		return {
			entryStates: Array.from(this.entries.values()).map((e) => ({
				id: e.id,
				unlocked: e.unlocked,
				acknowledged: e.acknowledged,
				timestamp: e.timestamp
			})),
			journey: this.journey && { ...this.journey, shown: [...this.shown] }
		};
	}

	/**
	 * Deserialize from save data
	 */
	loadState(data: {
		entryStates: Array<{
			id: string;
			unlocked: boolean;
			acknowledged: boolean;
			timestamp?: number;
		}>;
		journey?: StoryJourney | null;
	}): void {
		this.journey = data.journey ?? null;
		this.shown = new Set(this.journey?.shown);
		for (const state of data.entryStates) {
			const entry = this.entries.get(state.id);
			if (entry) {
				entry.unlocked = state.unlocked;
				entry.acknowledged = state.acknowledged;
				entry.timestamp = state.timestamp;
			}
		}
	}

	// Private helper methods

	/** Its moment has come: on this journey after a retreat, else ever */
	private hasHappened(entryId: string): boolean {
		if (this.journey) return this.shown.has(entryId);
		return this.entries.get(entryId)?.unlocked ?? false;
	}

	private evaluateTrigger(trigger: TriggerCondition): boolean {
		return evaluateTrigger(trigger, this.deps, (id) => this.hasHappened(id));
	}
}
