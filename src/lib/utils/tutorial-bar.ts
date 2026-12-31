import type { Game } from '#lib/game.ts';
import type { MenuView } from '#lib/types/index.ts';
import { ADVENTURE_GOAL_LEVEL } from '#lib/constants/game.ts';

const STATS = [
	{ id: 'strength', short: 'STR', color: 'var(--stat-str)' },
	{ id: 'agility', short: 'AGI', color: 'var(--stat-agi)' },
	{ id: 'willpower', short: 'WIL', color: 'var(--stat-wil)' },
	{ id: 'endurance', short: 'END', color: 'var(--stat-end)' }
] as const;

export interface TutorialStat {
	/** "???" until the stat's first level */
	name: string;
	color: string;
	level: number;
	goal: number;
	done: boolean;
	training: boolean;
	/** Toward the goal, 0 to 1, the current level's stat EXP included */
	progress: number;
}

/** What the bar shows, and the page a tap opens */
export type TutorialBar = { menu: MenuView } & (
	| { kind: 'say'; cue: 'green' | 'yellow'; text: string }
	| { kind: 'level'; level: number; cost: number; progress: number }
	| { kind: 'stats'; stats: TutorialStat[] }
);

/**
 * The header's guide until adventure opens (0033): progress, or an instruction when there
 * is something to do. Null before level 2 and once adventure is unlocked.
 */
export function tutorialBar(game: Game): TutorialBar | null {
	if (!game.showTraining() || game.adventureModeUnlocked) return null;

	const unlock = game.adventureUnlockCue();
	if (unlock === 'yellow') {
		const text = game.adventureWaitsOn() === 'theme' ? 'choose a theme' : 'choose a name';
		return { kind: 'say', cue: 'yellow', text, menu: 'settings' };
	}
	// Not on the page itself, where its button already says so
	if (unlock === 'green' && game.menu !== 'adventure') {
		return { kind: 'say', cue: 'green', text: 'go to adventure', menu: 'adventure' };
	}
	if (game.canLevelUp()) {
		return { kind: 'say', cue: 'green', text: 'level up', menu: 'upgrades' };
	}

	// After a first stat, so its worth is clear: the slot has just gone empty (0034 §2)
	const autoResearch = game.getAutoResearchUpgrade();
	if (
		autoResearch &&
		!game.ownsAutoResearch() &&
		game.level >= (autoResearch.minLevel ?? 0) &&
		STATS.some((s) => game.stats[s.id] > 0) &&
		game.canPurchaseUpgrade(autoResearch.id)
	) {
		return { kind: 'say', cue: 'green', text: 'new upgrade', menu: 'upgrades' };
	}

	const goal = game.getStatGoal();
	const actions = Object.values(game.studyingActions);
	const active = actions.find((a) => a.isActive);
	const statsDone = STATS.filter((s) => game.stats[s.id] >= goal).length;
	const canTrain =
		game.showStatTraining() &&
		actions.some(
			(a) => a.trainsStat && game.stats[a.trainsStat] < goal && game.canStartStudying(a.id)
		);
	// Research someone chose isn't interrupted, except on the "???" page's goal: there it takes
	// over by itself when a stat gets its first level (0003)
	const wantsStat = active?.trainsStat
		? game.stats[active.trainsStat] >= goal
		: !active || game.showAdventureTeaser();
	if (canTrain && wantsStat) {
		const text = statsDone > 0 ? 'train another stat' : 'train a stat';
		return { kind: 'say', cue: 'green', text, menu: 'library' };
	}
	if (!active) return { kind: 'say', cue: 'green', text: 'start research', menu: 'library' };

	const statsWait = statsDone === STATS.length && game.level < ADVENTURE_GOAL_LEVEL;
	if (!game.showStatTraining() || statsWait) {
		const cost = game.getLevelUpCost();
		const progress = Math.min(1, game.exp / cost);
		return { kind: 'level', level: game.level + 1, cost, progress, menu: 'upgrades' };
	}
	return {
		kind: 'stats',
		menu: 'library',
		stats: STATS.map(({ id, short, color }) => {
			const level = game.stats[id];
			const partial = level + game.getStatExp(id) / game.getStatExpRequired(id);
			return {
				name: game.isStatLocked(id) ? '???' : short,
				color,
				level,
				goal,
				done: level >= goal,
				training: active.trainsStat === id,
				progress: Math.min(1, partial / goal)
			};
		})
	};
}
