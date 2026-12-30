import { enemyKey } from '#lib/adventure/areas.ts';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import {
	AdventureManager,
	emptyAdventureState,
	type SavedRun
} from '#lib/managers/adventure-manager.ts';
import { enemyAtLevel, worldAreas, type Area } from '#lib/adventure/areas.ts';
import { COMBAT_RULES, type PhysicalStats } from '#lib/adventure/combat.ts';
import { combatantFromStats } from '#lib/adventure/combat.ts';
import { masteryGain } from '#lib/adventure/gear.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import { loadZones, loadZonesFromData, worldAtRetreat } from '#lib/config/zones.ts';
import zonesYaml from '#lib/config/zones.yaml';
import { Game } from '#lib/game.ts';
import { simAreas, loadScenario } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { levelNote } from '#lib/utils/bestiary-display.ts';
import Bestiary from '#lib/views/bestiary.svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import scenarioYaml from '../sim/adventure-scenarios.yaml';

// Enemy levels (0006 §8c)
const adventure = loadAdventure();
const world = loadZones();
const rules = { gear: loadGear(world), adventure };
const growth = world.rules.enemyLevels;
const areas = worldAreas(world, rules);
const area = (key: string, from: Area[] = areas) => from.find((a) => a.key === key)!;
const COMBAT = ['maxHp', 'attack', 'defense', 'speed'] as const;
const ZONE1 = world.zones[0];

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(stats: PhysicalStats, seed = 7) {
	const paid = { statExp: 0, charExp: 0 };
	const manager = new AdventureManager(world, adventure, {
		getStats: () => stats,
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: (n) => {
			paid.charExp += n;
		},
		addStatExp: (_stat, n) => {
			paid.statExp += n;
		},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => {},
		shouldRepeat: () => false,
		rng: createSeededRng(seed)
	});
	return { manager, paid };
}

const rawZones = () => structuredClone(zonesYaml) as any; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('levels in zones.yaml', () => {
	it('counts levels up through the zones: 1 to 5, then 6 to 10', () => {
		expect(areas.map((a) => a.level)).toEqual(areas.map((_, i) => i + 1));
	});

	// Before zone 2 was rescaled, its first area paid less than New York's last (0024, slice 4)
	it('pays more stat EXP a kill in each area than in the one before', () => {
		const paid = areas.map(({ spawns }) => {
			const weight = spawns.reduce((sum, s) => sum + s.weight, 0);
			return spawns.reduce((sum, s) => {
				const exp = Object.values(s.value.rewards.statExp).reduce((a, b) => a + b, 0);
				return sum + (exp * s.weight) / weight;
			}, 0);
		});
		for (let i = 1; i < paid.length; i++) expect(paid[i]).toBeGreaterThan(paid[i - 1]);
	});

	it('puts every enemy of a run at the area’s level, both bosses included', () => {
		for (const a of areas.filter((a) => a.zoneId === 'zone-1')) {
			for (const { value } of a.spawns) expect(value.level).toBe(a.level);
			expect(a.roamingBoss.level).toBe(a.level);
		}
		expect(area('zone-1/area-5').boss!.level).toBe(5);
	});

	it('grows the four combat stats and stat EXP, not AP or character EXP', () => {
		const a3 = area('zone-1/area-3');
		const e3 = a3.spawns.find((s) => s.value.id === 'enemy-3')!.value;
		const base = ZONE1.enemies['enemy-3'];
		for (const stat of ['maxHp', 'defense', 'speed'] as const) {
			expect(e3[stat]).toBeCloseTo(base[stat] * growth.statGrowth ** 2, 8);
		}
		const statExp = Object.values(e3.rewards.statExp).reduce((sum, n) => sum + n, 0);
		expect(statExp).toBeCloseTo(base.rewards.statExp * growth.statExpGrowth ** 2, 8);
		expect(e3.rewards.ap).toBe(base.rewards.ap);
		expect(e3.rewards.charExp).toBe(base.rewards.charExp);
		// Entry costs stay
		expect(a3.entryCharExp).toBe(ZONE1.areas[2].entryCharExp);
	});

	it('leaves a level 1 enemy and an unlevelled one as they are', () => {
		const base = ZONE1.enemies['enemy-1'];
		expect(enemyAtLevel(base, 1, growth)).toEqual(base);
		expect(enemyAtLevel(base, undefined, growth)).toBe(base);
		const at = enemyAtLevel(base, 4, growth);
		for (const stat of COMBAT) {
			expect(at[stat]).toBeCloseTo(base[stat] * growth.statGrowth ** 3, 8);
		}
	});

	it('leaves area 1’s regular enemies as they are without levels', () => {
		const key = 'zone-1/area-1';
		const unlevelled = {
			...world,
			zones: world.zones.map((zone) => ({
				...zone,
				areas: zone.areas.map(({ level: _, ...rest }) => rest)
			}))
		};
		const plain = area(key, worldAreas(unlevelled, rules));
		const regulars = area(key).spawns.map(({ value: { level, ...enemy }, weight }) => {
			expect(level).toBe(1);
			return { value: enemy, weight };
		});
		expect(regulars).toEqual(plain.spawns);
	});

	it('rejects a half-levelled zone', () => {
		const half = rawZones();
		delete half.zones[0].areas[2].level;
		expect(() => loadZonesFromData(half)).toThrow(/every area of a zone a level, or none/);
	});

	it('scales a later zone from level 1, so its first area is 5 levels up', () => {
		expect(area('zone-2/area-1').spawns[0].value.maxHp).toBeCloseTo(
			world.zones[1].enemies['enemy-1'].maxHp * growth.statGrowth ** 5,
			8
		);
	});

	it('gives the sim the game’s enemies', () => {
		const game = harness(uniform(5)).manager;
		expect(simAreas(loadScenario(scenarioYaml), adventure)).toEqual(game.getAreas());
	});
});

describe('levels rise with each retreat', () => {
	it('changes nothing before the first retreat', () => {
		expect(worldAtRetreat(world, 0)).toBe(world);
	});

	it('raises every area, its bosses and their stat EXP', () => {
		const before = structuredClone(world);
		for (const count of [1, 3]) {
			const added = growth.perRetreat * count;
			expect(added).toBeGreaterThan(0);
			const later = worldAreas(worldAtRetreat(world, count), rules);
			for (const a of later) {
				const first = area(a.key);
				expect(a.level).toBe(first.level! + added);
				expect(a.entryCharExp).toBe(first.entryCharExp);
				const pairs = [
					...a.spawns.map((s, i) => [s.value, first.spawns[i].value]),
					[a.roamingBoss, first.roamingBoss],
					...(a.boss ? [[a.boss, first.boss!]] : [])
				];
				for (const [now, then] of pairs) {
					expect(now.level).toBe(a.level);
					expect(now.maxHp).toBeCloseTo(then.maxHp * growth.statGrowth ** added, 6);
					expect(now.rewards.statExp.strength).toBeCloseTo(
						then.rewards.statExp.strength! * growth.statExpGrowth ** added,
						6
					);
					expect(now.rewards.ap).toBe(then.rewards.ap);
				}
			}
		}
		// The first run's world is shared, so it must stay as it was
		expect(world).toEqual(before);
	});

	it.each([-1, 0.5, undefined])('rejects %s levels a retreat', (perRetreat) => {
		const data = rawZones();
		data.rules.enemyLevels.perRetreat = perRetreat;
		expect(() => loadZonesFromData(data)).toThrow(/rules\.enemyLevels\.perRetreat/);
	});
});

describe('the estimate and the live run', () => {
	it('quotes the win chance live runs then show', () => {
		// Strong enough to beat area 4 sometimes, so the estimate is neither 0 nor 1
		const stats = uniform(23);
		const { manager } = harness(stats);
		const key = 'zone-1/area-4';
		const state = {
			...emptyAdventureState(),
			areaCompletions: {
				'zone-1/area-1': 10,
				'zone-1/area-2': 10,
				'zone-1/area-3': 10
			}
		};
		manager.load(state);
		const chance = manager.getWinChance(key);
		const RUNS = 300;
		let won = 0;
		for (let i = 0; i < RUNS; i++) {
			manager.load(structuredClone(state));
			expect(manager.start(key)).toBe(true);
			while (manager.isRunning()) manager.advance(30);
			won += manager.getCompletions(key);
		}
		expect(chance).toBeGreaterThan(0.1);
		expect(chance).toBeLessThan(0.9);
		expect(Math.abs(won / RUNS - chance)).toBeLessThan(0.08);
	});
});

describe('the rules field', () => {
	it('a new run is saved with the current rules', () => {
		const { manager } = harness(uniform(60));
		manager.start('zone-1/area-1');
		expect(manager.serialize().run!.rules).toBe(COMBAT_RULES);
	});
});

describe('item mastery', () => {
	it('earns the kill’s base stat EXP at its level (0024 §1)', () => {
		const run: SavedRun = {
			area: 'zone-1/area-3',
			seed: 5,
			elapsedSeconds: 0,
			player: combatantFromStats(uniform(1000), adventure.combat),
			rules: COMBAT_RULES,
			secondsPerRound: 1
		};
		const { manager, paid } = harness(uniform(1000));
		const key = 'zone-1/enemy-1/hand';
		manager.load({
			...emptyAdventureState(),
			items: { [key]: { drops: 100, level: 100, itemExp: 0 } },
			loadout: { 'main-hand': key },
			run
		});
		while (manager.getRunLog().length === 0) manager.advance(1);
		// The first kill's stat EXP, before any multiplier, as this item level earns it
		expect(manager.serialize().items[key].itemExp).toBeCloseTo(
			masteryGain(paid.statExp, 100, rules.gear),
			6
		);
	});
});

describe('the bestiary', () => {
	const keys = [
		...[1, 2, 3, 4, 5].map((n) => enemyKey('zone-1', `enemy-${n}`)),
		enemyKey('zone-1', 'boss'),
		enemyKey('zone-1', 'roaming-boss'),
		enemyKey('zone-2', 'enemy-1')
	];
	const sheetKills = adventure.bestiaryIntel.sheet;

	function entries() {
		const { manager } = harness(uniform(10));
		manager.load({
			...emptyAdventureState(),
			defeats: Object.fromEntries(keys.map((k) => [k, sheetKills]))
		});
		return manager.getBestiary();
	}

	it('shows each enemy at the lowest level it is met at', () => {
		const got = entries();
		expect(got.slice(0, 7).map((e) => e.level)).toEqual([1, 1, 1, 2, 3, 5, 1]);
		expect(got[7].level).toBe(6);
	});

	it('reads stats, stat EXP and damage at that level', () => {
		const boss = entries()[5];
		const fought = area('zone-1/area-5').boss!;
		for (const stat of ['maxHp', 'defense', 'speed'] as const) {
			expect(boss.stats![stat]).toBeCloseTo(fought[stat], 8);
		}
		const statExp = Object.values(fought.rewards.statExp).reduce((a, b) => a + b, 0);
		expect(boss.sheet!.statExp).toBeCloseTo(statExp, 6);
		// A harder hitter than the same boss at level 1
		const unlevelled = enemyAtLevel(ZONE1.boss, 1, growth);
		expect(boss.stats!.attack).toBeCloseTo(unlevelled.attack * growth.statGrowth ** 4, 8);
	});

	it('words the level and what each one adds, from the config', () => {
		const g = { statGrowth: 1.05, statExpGrowth: 1.3 };
		expect(levelNote(2, g, false)).toBe('shown at level 2. each level adds 5% to its stats.');
		expect(levelNote(3, g, true)).toBe(
			'shown at level 3. each level adds 5% to its stats and 30% to stat EXP.'
		);
	});

	it.each([
		['zone-1', 'enemy-4', 2],
		['zone-2', 'enemy-1', 6]
	] as const)('puts the note on the page for %s %s', (zone, id, level) => {
		const key = enemyKey(zone, id);
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({
			...emptyAdventureState(),
			defeats: { [key]: adventure.bestiaryIntel.stats },
			bestiary: { [key]: { read: true } }
		});
		const { container } = render(PageHarness, { props: { page: Bestiary, game } });
		const note = container.querySelector('.level-note');
		expect(note!.textContent).toBe(levelNote(level, growth, false));
	});
});

describe('the fight pane', () => {
	it('names the enemy’s level once it is in the ring', () => {
		const game: Game = new GameBuilder().withLevel(5).withExp(1e15).build();
		game.setStats({ ...game.stats, ...uniform(60) });
		game.adventureModeUnlocked = true;
		game.rng = createSeededRng(1);
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');
		expect(game.startAdventure('zone-1/area-1')).toBe(true);
		while (game.adventure.getRunStatus()!.phase === 'prepare') game.adventure.advance(1);
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.run-bars .level')!.textContent).toBe('L.1');
	});
});
