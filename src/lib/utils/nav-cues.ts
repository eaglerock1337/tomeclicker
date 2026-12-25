// Which navbar cue to flag at each edge for buttons scrolled out of view (design 0003).
// Pure so the choice is testable without a DOM; navbar.svelte feeds it IntersectionObserver
// results.

export type NavCue = 'yellow' | 'red' | 'green' | 'blue' | 'accent';
export type NavSide = 'left' | 'right';

/** Highest first. Stalled progress beats an empty idle slot (red, 0003), which beats an available action, which beats something to
 * read, which beats the next-goal hint. Follows 0003's pulse priority order, with the
 * accent last because it is only a "head this way" hint. */
export const NAV_CUE_PRIORITY: readonly NavCue[] = ['yellow', 'red', 'green', 'blue', 'accent'];

export interface EdgeCue {
	id: string;
	cue: NavCue;
}

export interface EdgeCues {
	left: EdgeCue | null;
	right: EdgeCue | null;
}

/**
 * @param order  button ids in DOM order (left to right)
 * @param cues   each id's current cue, if it has one
 * @param hidden each id that is scrolled out of view, and past which edge
 * Ties on priority go to the button nearest the visible area, so a tap reveals the
 * first cue the player would reach by scrolling.
 */
export function pickEdgeCues(
	order: readonly string[],
	cues: Readonly<Record<string, NavCue | undefined>>,
	hidden: Readonly<Record<string, NavSide | undefined>>
): EdgeCues {
	const result: EdgeCues = { left: null, right: null };
	// Walk outward from the visible area on each side, so the first of a rank wins ties
	const walk = (side: NavSide, ids: readonly string[]) => {
		let best: EdgeCue | null = null;
		let bestRank = Infinity;
		for (const id of ids) {
			const cue = cues[id];
			if (!cue || hidden[id] !== side) continue;
			const rank = NAV_CUE_PRIORITY.indexOf(cue);
			if (rank < bestRank) {
				bestRank = rank;
				best = { id, cue };
			}
		}
		result[side] = best;
	};
	walk('left', [...order].reverse());
	walk('right', order);
	return result;
}

export interface CountBadge {
	tone: 'green' | 'blue';
	count: number;
	/** What is counted, for screen readers */
	label: string;
}

/**
 * The one badge an icon shows (0003, operator 2026-12-25). Green counts what is worth
 * doing right now, and hides the blue count of anything less pressing until it is done.
 */
export function pickBadge(
	green: { count: number; label: string },
	blue?: { count: number; label: string }
): CountBadge | undefined {
	if (green.count > 0) return { tone: 'green', ...green };
	return blue && blue.count > 0 ? { tone: 'blue', ...blue } : undefined;
}
