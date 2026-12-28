import { enemyKey } from '#lib/adventure/areas.ts';
import { describe, expect, it } from 'vitest';
import { ROAMING_BOSS_ID, areaLineup, worldAreas } from '#lib/adventure/areas.ts';
import { placeRoamingBoss, roamingRunChance } from '#lib/adventure/spawns.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones, type ZonesConfig } from '#lib/config/zones.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState
} from '#lib/managers/adventure-manager.ts';
import { GameStateSchema } from '#lib/managers/save-schema.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// The roaming boss (0006 §8a, 0024 slice 3)
const adventure = loadAdventure();
const { fights } = adventure.run;
/** Through JSON and the save schema, as a reload would */
const throughSave = (state: AdventureState): AdventureState =>
	GameStateSchema.parse({ adventure: JSON.parse(JSON.stringify(state)) }).adventure;
const A1 = 'zone-1/area-1';
const BOSS = enemyKey('zone-1', 'boss');
const ROAMING = enemyKey('zone-1', ROAMING_BOSS_ID);
const certain = (): ZonesConfig => {
	const world = loadZones();
	return { ...world, rules: { ...world.rules, roamingBossChance: 1 } };
};

function harness(world: ZonesConfig, state: Partial<AdventureState> = {}, level = 80) {
	const manager = new AdventureManager(world, adventure, {
		getStats: () => ({ strength: level, agility: level, willpower: level, endurance: level }),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => {},
		shouldRepeat: () => false,
		rng: createSeededRng(7)
	});
	manager.load({ ...emptyAdventureState(), ...state });
	return manager;
}

const fought = (manager: AdventureManager) => {
	manager.advance(manager.getRunEndSeconds()! - manager.getRunStatus()!.elapsedSeconds - 0.001);
	return manager.getRunLog().map((fight) => fight.enemy.id);
};

describe('placing the roaming boss', () => {
	const lineup = Array.from({ length: fights }, (_, i) => `enemy ${i}`);

	it('takes one fight at most, and never the zone boss’s', () => {
		const placed = placeRoamingBoss(lineup, 'roaming', 1, createSeededRng(1));
		expect(placed.filter((e) => e === 'roaming')).toHaveLength(1);
		expect(placed).toHaveLength(fights);
		for (let seed = 0; seed < 300; seed++) {
			const run = placeRoamingBoss(lineup, 'roaming', 0.5, createSeededRng(seed), true);
			expect(run.at(-1)).toBe(lineup.at(-1));
		}
		expect(placeRoamingBoss(['boss'], 'roaming', 1, createSeededRng(1), true)).toEqual(['boss']);
	});

	it('appears as often as the per-fight chance says', () => {
		const rng = createSeededRng(3);
		const runs = 20_000;
		let met = 0;
		for (let i = 0; i < runs; i++) {
			met += Number(placeRoamingBoss(lineup, 'roaming', 0.03, rng).includes('roaming'));
		}
		expect(met / runs).toBeCloseTo(roamingRunChance(0.03, fights), 1);
	});

	it('leaves the other fights of a lineup as they were', () => {
		const [area] = worldAreas(loadZones());
		const plain = areaLineup(area, fights)(createSeededRng(5));
		const roamed = areaLineup(area, fights, 1)(createSeededRng(5));
		expect(roamed[0].id).toBe(ROAMING_BOSS_ID);
		expect(roamed.slice(1)).toEqual(plain.slice(1));
	});
});

/** The zone boss beaten this journey */
const FELLED = { areaCompletions: { 'zone-1/area-5': 1 } };

describe('the roaming boss in runs', () => {
	it('stays away until the zone boss has been beaten this journey', () => {
		const before = harness(certain());
		before.start(A1);
		expect(before.serialize().run).not.toHaveProperty('roamingBossChance');
		expect(fought(before)).not.toContain(ROAMING_BOSS_ID);

		// Beaten before a retreat doesn't count (0012 §31)
		const retreated = harness(certain(), { defeats: { [BOSS]: 1 } });
		retreated.start(A1);
		expect(retreated.serialize().run).not.toHaveProperty('roamingBossChance');

		const after = harness(certain(), FELLED);
		after.start(A1);
		expect(fought(after)).toContain(ROAMING_BOSS_ID);
	});

	it('does not start roaming in another zone', () => {
		const world = certain();
		const manager = harness(
			{ ...world, rules: { ...world.rules, openZones: undefined } },
			{ defeats: { [BOSS]: 1 }, areaCompletions: { 'zone-1/area-5': 1 } }
		);
		expect(manager.start('zone-2/area-1')).toBe(true);
		expect(manager.serialize().run).not.toHaveProperty('roamingBossChance');
	});

	it('counts for the bestiary and is remembered as met', () => {
		const manager = harness(certain(), {
			...FELLED,
			defeats: { [BOSS]: 1 },
			bestiary: { [BOSS]: { read: true } }
		});
		manager.start(A1);
		for (let i = 0; i < 100_000 && manager.isRunning(); i++) manager.advance(1);
		expect(manager.getDefeats(ROAMING)).toBe(1);
		expect(manager.isEnemyMet('zone-1', ROAMING_BOSS_ID)).toBe(true);
		expect(manager.serialize().bestiary).toHaveProperty([ROAMING]);
	});

	it('shows in the win chance and the expected AP once it roams', () => {
		const weak = (state: Partial<AdventureState> = {}) => harness(certain(), state, 12);
		expect(weak().getWinChance(A1)).toBeGreaterThan(0.9);
		expect(weak(FELLED).getWinChance(A1)).toBe(0);
		expect(weak(FELLED).getExpectedRunAp(A1)).toBeGreaterThan(weak().getExpectedRunAp(A1));
	});
});

describe('saves with a roaming boss (2.8)', () => {
	it('replays the same lineup after a reload', () => {
		const manager = harness(certain(), FELLED);
		manager.start(A1);
		manager.advance(20);
		const saved = throughSave(manager.serialize());
		expect(saved.run!.roamingBossChance).toBe(1);
		// The balance number changed since: the run keeps its own
		const reloaded = harness(loadZones(), saved);
		expect(fought(reloaded)).toEqual(fought(manager));
	});

	it('resumes a 2.7 run with the lineup it had, though the zone boss is beaten', () => {
		const old = harness(certain());
		old.start(A1);
		old.advance(20);
		const saved = throughSave({ ...old.serialize(), defeats: { [BOSS]: 3 } });
		expect(saved.run!.roamingBossChance).toBeUndefined();
		const resumed = harness(certain(), saved);
		expect(fought(resumed)).toEqual(fought(old));
		expect(resumed.serialize().run).not.toHaveProperty('roamingBossChance');
	});
});
