/** Retreat milestones (design 0034 §3): milestones.yaml, validated. */

import { z } from 'zod';
import type { Regen } from '#lib/adventure/combat.ts';
import milestonesYaml from './milestones.yaml';

const share = z.number().gt(0).max(1);

const EffectSchema = z
	.object({
		/** The "tutorial bar" setting shows (0033 §3) */
		tutorialSetting: z.literal(true),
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
		/** Lifetime retreats that open the page */
		pageAt: z.number().int().positive(),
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

type MilestonesConfig = z.infer<typeof MilestonesSchema>;
export type Milestone = MilestonesConfig['retreats'][number];

export interface MilestoneEffects {
	tutorialSetting: boolean;
	autoResearch: boolean;
	storySetting: boolean;
	regen?: Regen;
	startLevel: number;
	bigProgressLine: boolean;
}

/** @throws {Error} if the data is invalid */
export function loadMilestonesFromData(data: unknown): MilestonesConfig {
	return MilestonesSchema.parse(data);
}

const config = loadMilestonesFromData(milestonesYaml);

/** The ladder, in order */
export const MILESTONES: readonly Milestone[] = config.retreats;
export const MILESTONES_PAGE_AT = config.pageAt;

/** Reached since the page was last opened. What came before the page opened isn't new. */
export function isNewMilestone(
	at: number,
	retreats: number,
	seen = MILESTONES_PAGE_AT - 1
): boolean {
	return at <= retreats && at > seen;
}

/** Everything this many lifetime retreats have unlocked. */
export function milestoneEffects(retreats: number): MilestoneEffects {
	const reached = MILESTONES.filter((m) => m.at <= retreats).map((m) => m.effect);
	const none = {
		tutorialSetting: false,
		autoResearch: false,
		storySetting: false,
		startLevel: 1,
		bigProgressLine: false
	};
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
