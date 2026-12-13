import { describe, it, expect } from 'vitest';
import { getRetreatRequirements, getRetreatRewards } from '#lib/utils/retreat.ts';
import { calculateMaxStatLevel } from '#lib/utils/calculations.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { LEVEL_CAP } from '#lib/constants/game.ts';

const input = (level: number, stats: Record<string, number>, max = 25) => ({
	level,
	levelCap: LEVEL_CAP,
	stats: { strength: 0, agility: 0, willpower: 0, endurance: 0, ...stats },
	maxStatLevel: () => max
});

describe('getRetreatRequirements', () => {
	it('lists max level then the four stats', () => {
		const list = getRetreatRequirements(input(1, {}));
		expect(list.map((r) => r.label)).toEqual([
			'Max level',
			'Strength',
			'Agility',
			'Willpower',
			'Endurance'
		]);
		expect(list[0]).toMatchObject({ current: 1, required: LEVEL_CAP, met: false });
	});

	it('marks only the satisfied items as met', () => {
		const list = getRetreatRequirements(input(LEVEL_CAP, { strength: 25, agility: 24 }));
		expect(list.map((r) => r.met)).toEqual([true, true, false, false, false]);
	});

	it('treats going past a requirement as met', () => {
		const list = getRetreatRequirements(input(LEVEL_CAP + 1, { strength: 30 }));
		expect(list[0].met).toBe(true);
		expect(list[1].met).toBe(true);
	});
});

describe('Game.showRetreat', () => {
	it('is false below the level cap and true at it', () => {
		expect(
			new GameBuilder()
				.withLevel(LEVEL_CAP - 1)
				.build()
				.showRetreat()
		).toBe(false);
		expect(new GameBuilder().withLevel(LEVEL_CAP).build().showRetreat()).toBe(true);
	});
});

describe('getRetreatRewards', () => {
	it("shows the next run's max level and stat cap, then knowledge as a placeholder", () => {
		const rewards = getRetreatRewards({
			levelCap: 5,
			capGain: 1,
			statCapAt: calculateMaxStatLevel
		});
		expect(rewards).toEqual([
			{ label: 'Max level', value: '5 → 6', placeholder: false },
			{ label: 'Stat cap', value: '25 → 30', placeholder: false },
			{ label: 'Knowledge points', value: '0 → 2', placeholder: true },
			{ label: 'All-time KP', value: '0 → 2', placeholder: true }
		]);
	});
});
