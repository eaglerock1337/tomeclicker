// Pure helpers for the AP page and its nav cue, so the rules are testable without a DOM.

import type { ApCellView, ApScalerView } from '#lib/managers/adventure-manager.ts';

/** Something on the AP page can be bought now: the nav icon turns green (0003) */
export function hasAffordableAp(
	grid: readonly ApCellView[],
	scalers: readonly ApScalerView[]
): boolean {
	return grid.some((c) => c.affordable) || scalers.some((s) => s.affordable);
}

/** What the details panel tells a player about a cell that is not open */
export function cellStatusNote(status: ApCellView['status']): string | null {
	switch (status) {
		case 'locked':
			return 'locked: buy a level of the cell above it first.';
		case 'excluded':
			return 'excluded: you took the other side of this choice. it reopens at the retreat.';
		default:
			return null;
	}
}

/** The scaler's unlock condition, in a player's words */
export function scalerOpenNote(opensWith: ApScalerView['opensWith']): string {
	return opensWith === 'grid'
		? 'locked: complete the whole grid first.'
		: `locked: complete the ${opensWith} column first.`;
}
