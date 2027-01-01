/** An area's win chance as the player sees it: a whole percent, and its word */

export type Odds = 'very unlikely' | 'risky' | 'fair' | 'good';

/** @param chance 0..1. The word follows the rounded percent, so the two never disagree */
export function winOdds(chance: number): { percent: number; odds: Odds } {
	const percent = Math.round(chance * 100);
	const odds =
		percent < 25 ? 'very unlikely' : percent < 50 ? 'risky' : percent < 75 ? 'fair' : 'good';
	return { percent, odds };
}
