import { LEVEL_CAP } from '#lib/constants/game.ts';
import type { Phase } from '#lib/sim/types.ts';

/** Act I: a fresh save through to the first-run level cap (0002: L5). */
export const ACT_1: Phase = {
	id: 'act-1',
	milestones: [
		'level:2',
		'level:3',
		'level:4',
		'stat:all-at-5',
		'adventure:unlocked',
		'level:5',
		'upgrade:discipline',
		'upgrade:breakthrough',
		'upgrade:settled-mind',
		'upgrade:click-mastery',
		'upgrade:research-mastery'
	],
	levelCap: LEVEL_CAP,
	// 24 h of game time. Slowest 0002 profile finishes in ~6.5 h.
	maxSeconds: 24 * 3600,
	isDone: (g) => g.level >= LEVEL_CAP
};

const PHASES: Phase[] = [ACT_1];

export function getPhase(id: string): Phase {
	const p = PHASES.find((x) => x.id === id);
	if (!p) throw new Error(`Unknown phase: ${id}`);
	return p;
}
