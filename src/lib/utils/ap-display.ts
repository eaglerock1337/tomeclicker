// Pure helpers for the AP page and its nav cue, so the rules are testable without a DOM.

import type { ApCellView, ApScalerView } from '#lib/managers/adventure-manager.ts';
import { loadApUpgrades } from '#lib/config/config-loader.ts';

const apConfig = loadApUpgrades();

/** Something on the AP page can be bought now: the nav icon turns green (0003) */
export function countAffordableAp(
	grid: readonly ApCellView[],
	scalers: readonly ApScalerView[]
): number {
	return [...grid, ...scalers].filter((upgrade) => upgrade.affordable).length;
}

/** What the details panel tells a player about a cell that is not open */
export function cellStatusNote(status: ApCellView['status'], retreatNamed = false): string | null {
	switch (status) {
		case 'locked':
			return 'locked: buy a level of the cell above it first.';
		case 'excluded':
			// The retreat stays unnamed until its teaser reveals (0021 §1)
			return `excluded: you took the other side of this choice. it reopens ${retreatNamed ? 'at the retreat' : 'later'}.`;
		default:
			return null;
	}
}

/** The scaler's unlock condition, in a player's words */
export function scalerOpenNote(opens: ApScalerView['opens']): string {
	if ('cell' in opens)
		return `locked: buy ${apConfig.cells[opens.cell]?.name ?? opens.cell} first.`;
	if ('anyColumn' in opens) {
		return `locked: buy a level in any ${opens.anyColumn.join(' or ')} cell first.`;
	}
	return opens.defeats === 1
		? 'locked: lose a fight first.'
		: `locked: lose ${opens.defeats} fights first.`;
}

/** Rounds away float fuzz for display: 1.1 rather than 1.1000000000000001 */
const tidy = (n: number, digits = 2) => String(Number(n.toFixed(digits)));

/**
 * What the next level of a scaler does, from its YAML effect, so the card shows it from
 * the start and the numbers stay in data. Null for an effect it has no wording for.
 */
export function scalerNextEffect(id: string, level: number): string | null {
	const e = apConfig.scalers[id]?.effect;
	if (!e) return null;
	const next = level + 1;
	if (e.entryDivisorAdd !== undefined) {
		return `next level: entry costs ÷${tidy(1 + e.entryDivisorAdd * next)} in total.`;
	}
	if (e.shareCap !== undefined && e.shareDecay !== undefined) {
		const share = e.shareCap * (1 - e.shareDecay ** next) * 100;
		return `next level: a ${tidy(share, 1)}% share of discipline.`;
	}
	if (e.defeatExtraDecay !== undefined) {
		// The extra recovery time that is left, as a share of the penalty at level 0
		return `next level: ${tidy(e.defeatExtraDecay ** next * 100, 1)}% of the extra recovery time is left.`;
	}
	if (e.apAdd !== undefined) return `next level: +${tidy(e.apAdd * next * 100, 0)}% AP in total.`;
	if (e.ownExpFactor !== undefined) {
		return `next level: research and practice EXP ×${tidy(e.ownExpFactor ** next)} in total.`;
	}
	return null;
}

/** The rows and columns of the active/passive choice, for its frame and markers (0018) */
export function choiceRows(): { rows: readonly number[]; columns: readonly string[] } {
	return apConfig.grid.exclusive;
}
