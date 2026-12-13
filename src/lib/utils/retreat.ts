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
