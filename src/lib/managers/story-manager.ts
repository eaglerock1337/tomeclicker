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

export type { TriggerCondition };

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
}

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
export type StoryManagerDependencies = TriggerDependencies;

/**
 * Manages story progression, unlocking, and journal state
 * Follows manager pattern with dependency injection
 */
export class StoryManager {
	private entries: Map<string, StoryEntry>;
	private unlockedQueue: StoryEntry[] = []; // Queue of newly unlocked entries waiting to be shown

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
	 */
	checkForNewUnlocks(): StoryCheckResult {
		const newlyUnlocked: StoryEntry[] = [];

		for (const entry of this.entries.values()) {
			if (!entry.unlocked) {
				const shouldUnlock = this.evaluateTrigger(entry.trigger);

				if (shouldUnlock) {
					entry.unlocked = true;
					entry.timestamp = Date.now();
					newlyUnlocked.push(entry);
					// Add to queue only if not already in queue
					if (!this.unlockedQueue.find((e) => e.id === entry.id)) {
						this.unlockedQueue.push(entry);
					}
				}
			}
		}

		const totalUnread = Array.from(this.entries.values()).filter(
			(e) => e.unlocked && !e.acknowledged
		).length;

		// Return queue WITHOUT clearing it
		// Queue will be managed by consumeQueuedEntry() when UI acknowledges entries
		return { newlyUnlocked: [...this.unlockedQueue], totalUnread };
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
			.filter((e) => e.chapter === chapter)
			.sort((a, b) => a.order - b.order);
	}

	/**
	 * Get all unlocked chapters (for navigation)
	 */
	getUnlockedChapters(): number[] {
		const chapters = new Set<number>();
		for (const entry of this.entries.values()) {
			if (entry.unlocked) {
				chapters.add(entry.chapter);
			}
		}
		return Array.from(chapters).sort((a, b) => a - b);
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
	} {
		return {
			entryStates: Array.from(this.entries.values()).map((e) => ({
				id: e.id,
				unlocked: e.unlocked,
				acknowledged: e.acknowledged,
				timestamp: e.timestamp
			}))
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
	}): void {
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

	private evaluateTrigger(trigger: TriggerCondition): boolean {
		return evaluateTrigger(trigger, this.deps, (id) => this.entries.get(id)?.unlocked ?? false);
	}
}
