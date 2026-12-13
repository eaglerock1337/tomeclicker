import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';
import type { Milestone } from '#lib/sim/types.ts';

/**
 * Milestone registry (design 0014 §4). Each mechanic registers its own, so
 * adventure, retreat or KP milestones don't touch this file's existing entries.
 */
const registry = new Map<string, Milestone>();

export function registerMilestone(m: Milestone): void {
	if (registry.has(m.id)) throw new Error(`Milestone already registered: ${m.id}`);
	registry.set(m.id, m);
}

export function getMilestone(id: string): Milestone {
	const m = registry.get(id);
	if (!m) throw new Error(`Unknown milestone: ${id}`);
	return m;
}

const PHYSICAL_STATS = ['strength', 'agility', 'willpower', 'endurance'] as const;

for (const level of [2, 3, 4, 5]) {
	registerMilestone({
		id: `level:${level}`,
		label: `L${level}`,
		kind: 'pacing',
		check: (g) => g.level >= level
	});
}

registerMilestone({
	id: 'stat:all-at-5',
	label: 'Stats 5',
	kind: 'info',
	// Same goal the game uses for the adventure unlock
	check: (g) => PHYSICAL_STATS.every((s) => g.stats[s] >= ADVENTURE_STAT_REQUIREMENT)
});

registerMilestone({
	id: 'adventure:unlocked',
	label: 'Adventure',
	kind: 'pacing',
	check: (g) => g.adventureModeUnlocked
});

// Key upgrades: the one-off specials plus the two level-3/4 masteries.
const KEY_UPGRADES: [id: string, label: string][] = [
	['discipline', 'Discipline'],
	['breakthrough', 'Breakthru'],
	['settled-mind', 'Settled'],
	['click-mastery', 'Click Mas.'],
	['research-mastery', 'Res. Mas.']
];
for (const [id, label] of KEY_UPGRADES) {
	registerMilestone({
		id: `upgrade:${id}`,
		label,
		kind: 'info',
		check: (g) => (g.upgrades[id]?.currentLevel ?? 0) > 0
	});
}
