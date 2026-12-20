import { expect, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import { gearSizing } from '#lib/sim/adventure/gear.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import rawScenario from '../sim/adventure-scenarios.yaml';

it('replays all singles and compatible pairs deterministically, with the cap in zone 2', () => {
	const scenario = loadScenario(rawScenario);
	const gear = loadGear(scenario);
	const adventure = loadAdventure();
	const options = {
		runs: 12,
		openingProfile: 'unlock',
		zone1EnemyScale: 1,
		partialLoadout: gear.items
			.filter((item) => item.id.endsWith('/armor'))
			.map((item) => ({ item, level: 5 }))
	};
	const allBuilds = gearSizing(scenario, gear, adventure, options);
	expect(allBuilds).toEqual(gearSizing(scenario, gear, adventure, options));
	const { opening, zone2 } = allBuilds;
	expect(opening.area).toBe('zone-1/area-1');
	expect(opening.builds[0].id).toBe('none');
	expect(opening.builds.filter((build) => build.loadout.length === 1)).toHaveLength(10);
	// Two main-hand items and two off-hand items create the only two conflicts.
	expect(opening.builds.filter((build) => build.loadout.length === 2)).toHaveLength(43);
	expect(opening.builds.some(({ id }) => id === 'enemy-1/hand + enemy-5/hand')).toBe(false);
	const rewardCase = (id: string) => opening.builds.find((build) => build.id === id)?.rewardCase;
	expect(opening.builds[0].firstKillsByEnemy).toHaveProperty('enemy-1');
	expect(opening.builds[0].firstKillsByEnemy).toHaveProperty('enemy-2');
	expect(rewardCase('enemy-1/hand')).toBe('pickup candidate');
	expect(rewardCase('enemy-1/hand + enemy-2/hand')).toBe('pickup candidate');
	expect(rewardCase('enemy-1/hand + enemy-1/armor')).toBe('hypothetical');
	expect(rewardCase('enemy-5/armor')).toBe('hypothetical');
	expect(zone2.area).toBe('zone-2/area-1');
	expect(Object.values(zone2.stats)).toEqual([25, 25, 25, 25]);
	expect(zone2.builds.map(({ id }) => id)).toEqual(['none', 'fresh', 'partly levelled']);
	expect(zone2.builds[2].player.maxHp).toBeGreaterThan(zone2.builds[1].player.maxHp);

	// Zero-effect gear must produce an identical result on every paired run.
	const noEffect = {
		...gear,
		items: gear.items.map((item) => ({ ...item, base: {}, special: {} })),
		armorSetPercentPerStat: 0
	};
	const { opening: paired } = gearSizing(scenario, noEffect, adventure, options);
	for (const build of paired.builds) {
		expect(build.moreKillsThanBaseline).toBe(0);
		expect(build.fewerKillsThanBaseline).toBe(0);
		expect(build.firstKillsByEnemy).toEqual(paired.builds[0].firstKillsByEnemy);
		expect(build.meanRounds).toBe(paired.builds[0].meanRounds);
	}
});
