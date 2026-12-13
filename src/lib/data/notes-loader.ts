/**
 * Notes Loader
 *
 * Loads the Notes text (design 0004) from notes.yaml and validates it with zod.
 * Triggers reuse the story trigger types, parsed by the story loader.
 */

import { z } from 'zod';
import { HOLD_CLICK_INTERVAL_MS } from '#lib/constants/game.ts';
import type { TriggerCondition } from '#lib/managers/trigger-evaluator.ts';
import { parseTrigger } from './story-loader.ts';
import notesYaml from './notes.yaml';

export interface NoteTopic {
	id: string;
	title: string;
	text: string; // May hold {placeholders}; render with renderNoteText()
	trigger: TriggerCondition;
}

export interface NoteAct {
	id: string;
	title: string; // e.g. "Act I"
	topics: NoteTopic[]; // The act's introduction is its first topic
}

// parseTrigger falls back to 'manual' for a type it doesn't know: that is a typo here
const TriggerSchema = z
	.object({ type: z.string() })
	.loose()
	.transform((raw, ctx) => {
		const trigger = parseTrigger(raw);
		if (trigger.type !== raw.type) {
			ctx.addIssue({ code: 'custom', message: `Unknown trigger type "${raw.type}"` });
			return z.NEVER;
		}
		return trigger;
	});

const NoteTopicSchema = z.object({
	id: z.string().min(1),
	title: z.string().min(1),
	text: z.string().min(1),
	trigger: TriggerSchema
});

const NoteActSchema = z.object({
	id: z.string().min(1),
	title: z.string().min(1),
	topics: z.array(NoteTopicSchema).min(1)
});

const NotesFileSchema = z.object({ acts: z.array(NoteActSchema) }).refine(
	({ acts }) => {
		const ids = [...acts.map((a) => a.id), ...acts.flatMap((a) => a.topics.map((t) => t.id))];
		return new Set(ids).size === ids.length;
	},
	{ message: 'Act and topic ids must be unique' }
);

/**
 * Validates parsed notes data
 * @throws {Error} If validation fails
 */
export function parseNotes(data: unknown): NoteAct[] {
	return NotesFileSchema.parse(data).acts;
}

export function loadNotes(): NoteAct[] {
	return parseNotes(notesYaml);
}

/**
 * Values for {placeholders} in note text. Computed from config so a balance change
 * can't leave a stale number in the help (hard rule 3).
 */
export const NOTE_PLACEHOLDERS: Record<string, string> = {
	holdRate: String(Math.round(1000 / HOLD_CLICK_INTERVAL_MS))
};

/** The placeholder names a text uses */
export function findPlaceholders(text: string): string[] {
	return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
}

/**
 * Fills {placeholders}. An unknown one is left as written, not thrown at runtime: the
 * notes test checks every shipped text for unknown keys.
 */
export function renderNoteText(
	text: string,
	values: Record<string, string> = NOTE_PLACEHOLDERS
): string {
	return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
		Object.hasOwn(values, key) ? values[key] : whole
	);
}
