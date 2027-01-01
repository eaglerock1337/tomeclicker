/** Retreat milestones (design 0034 §3): milestones.yaml, validated. */

import { z } from 'zod';
import type { Regen } from '#lib/adventure/combat.ts';
import milestonesYaml from './milestones.yaml';

const share = z.number().gt(0).max(1);

const EffectSchema = z
	.object({
		/** Research after studying a stat is owned from the start of every journey */
		autoResearch: z.literal(true),
		/** The "story pop-ups" setting shows and applies (0026) */
		storySetting: z.literal(true),
		/** The player's chance to heal each round, in every fight */
		regen: z.object({ chance: share, share }).strict(),
		/** The character level a journey starts at */
		startLevel: z.number().int().min(2),
		/** The "bigger progress line" setting shows and applies (0034 §7) */
		bigProgressLine: z.literal(true)
	})
	.partial()
	.strict();

const MilestonesSchema = z
	.object({
		retreats: z
			.array(
				z
					.object({
						id: z.string().min(1),
						/** Lifetime retreats that unlock it */
						at: z.number().int().positive(),
						text: z.string().min(1),
						effect: EffectSchema
					})
					.strict()
			)
			.min(1)
			.refine((list) => list.every((m, i) => i === 0 || m.at > list[i - 1].at), {
				message: 'milestones must rise'
			})
	})
	.strict();

export type Milestone = z.infer<typeof MilestonesSchema>['retreats'][number];

export interface MilestoneEffects {
	autoResearch: boolean;
	storySetting: boolean;
	regen?: Regen;
	startLevel: number;
	bigProgressLine: boolean;
}

/** @throws {Error} if the data is invalid */
export function loadMilestonesFromData(data: unknown): Milestone[] {
	return MilestonesSchema.parse(data).retreats;
}

/** The ladder, in order */
export const MILESTONES: readonly Milestone[] = loadMilestonesFromData(milestonesYaml);

/** Everything this many lifetime retreats have unlocked. */
export function milestoneEffects(retreats: number): MilestoneEffects {
	const reached = MILESTONES.filter((m) => m.at <= retreats).map((m) => m.effect);
	const none = { autoResearch: false, storySetting: false, startLevel: 1, bigProgressLine: false };
	return Object.assign(none, ...reached);
}

/** What the page says a milestone gives, its numbers filled in. */
export function milestoneText({ text, effect }: Milestone): string {
	const percent = (n = 0) => `${Number((n * 100).toFixed(1))}%`;
	return text
		.replace('{chance}', percent(effect.regen?.chance))
		.replace('{share}', percent(effect.regen?.share))
		.replace('{level}', String(effect.startLevel));
}
