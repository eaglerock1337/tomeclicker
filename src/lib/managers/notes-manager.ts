/**
 * Notes Manager
 *
 * Which Notes topics are unlocked (design 0004). Unlocks are derived from the current
 * game state through the shared trigger evaluator and are never saved.
 */

import type { NoteAct, NoteTopic } from '#lib/data/notes-loader.ts';
import { evaluateTrigger, type TriggerDependencies } from './trigger-evaluator.ts';

export class NotesManager {
	constructor(
		private deps: TriggerDependencies,
		private acts: NoteAct[]
	) {}

	/**
	 * The acts to show, each with only its unlocked topics. An act with none is left out.
	 */
	getVisibleActs(): NoteAct[] {
		return this.acts
			.map((act) => ({
				...act,
				topics: act.topics.filter((t) => this.isUnlocked(t))
			}))
			.filter((act) => act.topics.length > 0);
	}

	private isUnlocked(topic: NoteTopic): boolean {
		return evaluateTrigger(topic.trigger, this.deps);
	}
}
