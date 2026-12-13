/**
 * What a retreat needs (design 0012 §27). Pure, so the view only renders the list.
 */

export type RetreatStat = 'strength' | 'agility' | 'willpower' | 'endurance';

export interface RetreatRequirement {
	label: string;
	current: number;
	required: number;
	met: boolean;
}

const STAT_LABELS: Record<RetreatStat, string> = {
	strength: 'Strength',
	agility: 'Agility',
	willpower: 'Willpower',
	endurance: 'Endurance'
};

export interface RetreatInput {
	level: number;
	levelCap: number;
	stats: Record<RetreatStat, number>;
	/** Stat cap for the current run; comes from Game.getMaxStatLevel */
	maxStatLevel: (stat: RetreatStat) => number;
}

/** Max level first, then each physical stat against its cap. */
export function getRetreatRequirements(input: RetreatInput): RetreatRequirement[] {
	const list: RetreatRequirement[] = [
		{
			label: 'Max level',
			current: input.level,
			required: input.levelCap,
			met: input.level >= input.levelCap
		}
	];
	for (const stat of Object.keys(STAT_LABELS) as RetreatStat[]) {
		const required = input.maxStatLevel(stat);
		const current = input.stats[stat];
		list.push({ label: STAT_LABELS[stat], current, required, met: current >= required });
	}
	return list;
}

export interface RetreatReward {
	label: string;
	/** e.g. "5 → 6", or "?" while the reward isn't built */
	value: string;
	/** Shown as a mock until the system exists (operator, 2026-12-13) */
	placeholder: boolean;
}

export interface RetreatRewardInput {
	levelCap: number;
	/** Max level a retreat adds (balance.yaml levels.retreatCapGain) */
	capGain: number;
	/** Stat cap at a given character level; comes from calculateMaxStatLevel */
	statCapAt: (level: number) => number;
}

/**
 * What the next run gains: a higher max level and stat cap, then knowledge
 * (not built yet). Lifetime KP drives the passive multiplier (0012), so it's
 * shown too, to point players at it.
 */
export function getRetreatRewards(input: RetreatRewardInput): RetreatReward[] {
	const nextCap = input.levelCap + input.capGain;
	return [
		{ label: 'Max level', value: `${input.levelCap} → ${nextCap}`, placeholder: false },
		{
			label: 'Stat cap',
			value: `${input.statCapAt(input.levelCap)} → ${input.statCapAt(nextCap)}`,
			placeholder: false
		},
		{ label: 'Knowledge points', value: '0 → 2', placeholder: true },
		{ label: 'Lifetime KP', value: '0 → 2', placeholder: true }
	];
}
