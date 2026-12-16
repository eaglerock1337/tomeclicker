// Pure helpers for the bestiary page, so the wording is testable without a DOM.

import type { BestiaryEntry } from '#lib/managers/adventure-manager.ts';

/** `#003`: bestiary numbers are zero-padded to three digits */
export function entryNumber(n: number): string {
	return `#${String(n).padStart(3, '0')}`;
}

/** The running bonus as a multiplier, trimmed: 1.025 -> "×1.025", 1.1 -> "×1.1", 1 -> "×1" */
export function formatBonusMultiplier(multiplier: number): string {
	return `×${Number(multiplier.toFixed(3))}`;
}

/** One entry's own share of the bonus, in percent: 0.005 -> "+0.5%" */
export function formatEntryBonus(bonus: number): string {
	return `+${Number((bonus * 100).toFixed(2))}%`;
}

/** Where the entry stands on its tiers, as a line and a 0..1 fill for the bar */
export function tierProgress(e: BestiaryEntry): { label: string; fill: number } {
	const total = e.thresholds.length;
	if (!e.unlocked) return { label: `tier 0/${total}. brought home safe, it unlocks.`, fill: 0 };
	if (e.nextThreshold === null)
		return { label: `tier ${e.tier}/${total}. every tier reached.`, fill: 1 };
	const previous = e.tier > 0 ? e.thresholds[e.tier - 1] : 0;
	const span = e.nextThreshold - previous;
	return {
		label: `tier ${e.tier}/${total}. ${e.defeats}/${e.nextThreshold} defeats to the next.`,
		fill: span > 0 ? Math.min(Math.max((e.defeats - previous) / span, 0), 1) : 0
	};
}

/** The rank, spelled for a player: roamingBoss -> "roaming boss" */
export function rankLabel(rank: BestiaryEntry['rank']): string {
	return rank === 'roamingBoss' ? 'roaming boss' : rank;
}
