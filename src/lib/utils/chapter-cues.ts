/**
 * Cues for the journal's chapter arrows (0003: blue = something new to read).
 * An arrow glows while any chapter in its direction has an unread entry, and
 * pulses only if one of those entries unlocked while the page was open (pulses
 * are edge-triggered, 0003 rule 2), matching the entry cards.
 */
export interface ChapterUnread {
	/** The chapter has at least one unread entry */
	unread: boolean;
	/** One of its unread entries unlocked after the page mounted */
	fresh: boolean;
}

export interface ArrowCue {
	glow: boolean;
	pulse: boolean;
}

export function chapterArrowCues(
	chapters: ChapterUnread[],
	current: number
): { prev: ArrowCue; next: ArrowCue } {
	const cue = (side: ChapterUnread[]): ArrowCue => ({
		glow: side.some((c) => c.unread),
		pulse: side.some((c) => c.unread && c.fresh)
	});
	return {
		prev: cue(chapters.slice(0, Math.max(current, 0))),
		next: cue(chapters.slice(current + 1))
	};
}
