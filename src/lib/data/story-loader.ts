/**
 * Story Content Loader
 *
 * Loads and parses story entries from YAML configuration.
 * Converts YAML trigger definitions to TypeScript TriggerCondition types.
 */

import { z } from 'zod';
import type { StoryEntry, TriggerCondition } from '#lib/managers/story-manager.ts';
import storyContentYaml from './story-content.yaml';

/**
 * YAML structure for story content file
 */
interface StoryContentYaml {
	chapters: ChapterYaml[];
	interludes?: unknown;
}

interface ChapterYaml {
	id: number;
	title: string;
	description: string;
	entries: EntryYaml[];
}

interface EntryYaml {
	id: string;
	text: string;
	trigger: TriggerYaml;
	title?: string;
}

// Trigger fields vary by type; parseTrigger maps each type's fields explicitly
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TriggerYaml = Record<string, any>;

/**
 * An act interlude (0019): a journal page of its own before chapter `before`,
 * holding one entry whose lines play as a cutscene
 */
const InterludeSchema = z.object({
	id: z.string().min(1),
	title: z.string().min(1),
	before: z.number().int().positive(),
	/** Plays over a blank screen that fades out to the game (0026) */
	curtain: z.boolean().optional(),
	entry: z.object({
		id: z.string().min(1),
		lines: z.array(z.string().min(1)).min(1),
		trigger: z.looseObject({ type: z.string() })
	})
});

const InterludesSchema = z.array(InterludeSchema).default([]);

export type InterludeYaml = z.infer<typeof InterludeSchema>;

/**
 * Validates the `interludes` block of story-content.yaml
 * @throws {Error} naming each bad path if validation fails
 */
export function parseInterludes(data: unknown): InterludeYaml[] {
	const result = InterludesSchema.safeParse(data);
	if (!result.success) {
		throw new Error(
			`invalid story interludes: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Turns validated interludes into story entries, numbered on from `firstOrder` */
export function interludeEntries(interludes: InterludeYaml[], firstOrder: number): StoryEntry[] {
	return interludes.map((interlude, i) => ({
		id: interlude.entry.id,
		chapter: interlude.before,
		title: interlude.title,
		// Kept whole for anything that reads one text; the journal reads the lines
		text: interlude.entry.lines.join('\n\n'),
		lines: interlude.entry.lines,
		interlude: {
			id: interlude.id,
			before: interlude.before,
			...(interlude.curtain ? { curtain: true } : {})
		},
		trigger: parseTrigger(interlude.entry.trigger),
		unlocked: false,
		acknowledged: false,
		timestamp: undefined,
		order: firstOrder + i
	}));
}

/**
 * Parse YAML content into StoryEntry objects
 *
 * @returns Array of story entries with unlocked/acknowledged state initialized to false
 */
export function loadStoryEntries(): StoryEntry[] {
	// Use the already-parsed YAML data from @rollup/plugin-yaml
	const data = storyContentYaml as StoryContentYaml;

	if (!data?.chapters) {
		console.warn('No chapters found in story-content.yaml');
		return [];
	}

	// Flatten chapter entries into single array with chapter metadata
	const entries: StoryEntry[] = [];
	let orderCounter = 0;

	for (const chapter of data.chapters) {
		if (!chapter.entries || chapter.entries.length === 0) {
			continue;
		}

		for (const entry of chapter.entries) {
			entries.push({
				id: entry.id,
				chapter: chapter.id,
				title: entry.title || chapter.title, // Use entry title if provided, otherwise chapter title
				text: entry.text,
				trigger: parseTrigger(entry.trigger),
				unlocked: false, // Initialize as locked
				acknowledged: false, // Initialize as unread
				timestamp: undefined, // Will be set when unlocked
				order: orderCounter++ // Track order from YAML file
			});
		}
	}

	entries.push(...interludeEntries(parseInterludes(data.interludes), orderCounter));

	return entries;
}

/**
 * Convert YAML trigger object to TypeScript TriggerCondition union type
 */
export function parseTrigger(triggerYaml: TriggerYaml): TriggerCondition {
	const type = triggerYaml.type;

	switch (type) {
		// Simple thresholds
		case 'exp':
			return { type: 'exp', threshold: triggerYaml.threshold };
		case 'lifetimeExp':
			return { type: 'lifetimeExp', threshold: triggerYaml.threshold };
		case 'level':
			return {
				type: 'level',
				threshold: triggerYaml.threshold,
				operator: triggerYaml.operator || 'gte'
			};

		// Upgrades
		case 'upgradeOwned':
			return { type: 'upgradeOwned', upgradeId: triggerYaml.upgradeId };
		case 'upgradeLevel':
			return { type: 'upgradeLevel', upgradeId: triggerYaml.upgradeId, level: triggerYaml.level };

		// Stats
		case 'statLevel':
			return { type: 'statLevel', stat: triggerYaml.stat, level: triggerYaml.level };
		case 'allStatsLevel':
			return { type: 'allStatsLevel', level: triggerYaml.level };
		case 'anyStatLevel':
			return { type: 'anyStatLevel', level: triggerYaml.level };
		case 'totalStats':
			return { type: 'totalStats', total: triggerYaml.total };

		// Feature unlocks
		case 'adventureUnlocked':
			return { type: 'adventureUnlocked' };
		case 'adventureUnlockAttempted':
			return { type: 'adventureUnlockAttempted' };
		case 'questingUnlocked':
			return { type: 'questingUnlocked' };
		case 'tomesUnlocked':
			return { type: 'tomesUnlocked' };
		case 'nameSet':
			return { type: 'nameSet' };
		case 'storyUnlocked':
			return { type: 'storyUnlocked', entryId: triggerYaml.entryId };

		// Adventure system
		case 'adventureDeath':
			// The first death unless a count is given
			return { type: 'adventureDeath', count: triggerYaml.count ?? 1 };
		case 'bestiaryOpen':
			return { type: 'bestiaryOpen' };
		case 'retreatRevealed':
			return { type: 'retreatRevealed' };
		case 'apUnlocked':
			return { type: 'apUnlocked' };
		case 'arsenalOpen':
			return { type: 'arsenalOpen' };
		case 'adventureCompleted':
			return { type: 'adventureCompleted', count: triggerYaml.count };
		case 'chestOpened':
			return { type: 'chestOpened', count: triggerYaml.count };
		case 'itemDuplicate':
			return { type: 'itemDuplicate', count: triggerYaml.count };
		case 'itemFoundAgain':
			return { type: 'itemFoundAgain' };
		case 'gearMaxed':
			return { type: 'gearMaxed' };

		// Prestige/Retreat system
		case 'maxLevelReached':
			return { type: 'maxLevelReached', level: triggerYaml.level };
		case 'retreatAvailable':
			return { type: 'retreatAvailable' };
		case 'retreatCompleted':
			return { type: 'retreatCompleted', count: triggerYaml.count };
		case 'previousMaxReached':
			return { type: 'previousMaxReached' };

		// Quest system
		case 'questCompleted':
			return {
				type: 'questCompleted',
				count: triggerYaml.count,
				questLevel: triggerYaml.questLevel
			};

		// Tome system
		case 'tomeChapter':
			return { type: 'tomeChapter', tomeId: triggerYaml.tomeId, chapter: triggerYaml.chapter };
		case 'tomeCompleted':
			return { type: 'tomeCompleted', tomeId: triggerYaml.tomeId };

		// Composite conditions
		case 'all':
			return {
				type: 'all',
				conditions: triggerYaml.conditions.map((c: TriggerYaml) => parseTrigger(c))
			};
		case 'any':
			return {
				type: 'any',
				conditions: triggerYaml.conditions.map((c: TriggerYaml) => parseTrigger(c))
			};

		// Manual unlock
		case 'manual':
			return { type: 'manual', eventId: triggerYaml.eventId };

		default:
			console.warn(`Unknown trigger type: ${type}`);
			return { type: 'manual' }; // Default to manual unlock if unknown type
	}
}
