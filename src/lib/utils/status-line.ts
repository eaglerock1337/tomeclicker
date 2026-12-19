import type { StatusLineSwitches } from '../config.ts';

export interface StatusLineContext {
	/** Adventure is unlocked and past its interlude (Game.adventureRevealed). */
	revealed: boolean;
	/** The page being shown (Game.menu). */
	menu: string;
	/** What holds the idle slot, or null when nothing runs. */
	running: 'adventure' | 'study' | null;
}

/** The page that already shows each kind of action, so the line can skip it (0021 §3). */
const ACTIVE_PAGE = { adventure: 'adventure', study: 'library' } as const;

/**
 * What the header's line shows: the running action, the idle text, or nothing.
 * Before Adventure is revealed there is one thing to do at a time and the nav
 * already says so, so the line stays out of the way.
 */
export function statusLineMode(
	switches: StatusLineSwitches,
	ctx: StatusLineContext
): 'action' | 'idle' | 'hidden' {
	if (!ctx.revealed || !switches.show) return 'hidden';
	if (ctx.running === null) return switches.showIdle ? 'idle' : 'hidden';
	if (switches.hideOnActivePage && ctx.menu === ACTIVE_PAGE[ctx.running]) return 'hidden';
	return 'action';
}
