import { describe, expect, it } from 'vitest';
import { resolveRun, type PhysicalStats } from '#lib/adventure/combat.ts';
import {
	addItemCopy,
	gearBonuses,
	itemProgress,
	masteryCost,
	type ItemRecord
} from '#lib/adventure/gear.ts';
import { rollLoot } from '#lib/adventure/loot.ts';
import { slotBonus } from '#lib/adventure/slot-bonus.ts';
import { areaLineup, worldAreas } from '#lib/adventure/areas.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import gearYaml from '#lib/config/gear.yaml';
import { isCharm } from '#lib/config/jewelry.ts';
import { loadZones } from '#lib/config/zones.ts';
import { AdventureManager, emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { jewelryBonus, jewelryLevel } from '#lib/adventure/jewelry.ts';
import { Arsenal, combatPower } from '#lib/sim/adventure/arsenal.ts';
import {
	loadGearProgression,
	simGear,
	type GearProgressionConfig
} from '#lib/sim/adventure/gear-config.ts';
import {
	formatGearSummary,
	gearWorld,
	percentile,
	roundBlock,
	runGearProgression,
	summarizeAreas,
	summarizeMilestones
} from '#lib/sim/adventure/gear-progression.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import scenarioYaml from '../sim/adventure-scenarios.yaml';
import configYaml from '../sim/gear-progression.yaml';

const adventure = loadAdventure();
const world = loadZones();
const scenario = loadScenario(scenarioYaml);
const bundled = loadGearProgression(configYaml);

/** The bundled candidate file, edited: tests never depend on its tuning. */
function config(edit: (c: GearProgressionConfig) => void = () => {}): GearProgressionConfig {
	const copy = structuredClone(bundled);
	delete copy.gearOverrides;
	copy.jewelry.slots = { amulet: 1, ring: 2 };
	edit(copy);
	return copy;
}

function arsenalOf(c = config(), seed = 3) {
	return new Arsenal(simGear(gearYaml, c, scenario), c, adventure, createSeededRng(seed));
}

const stats = (level: number): PhysicalStats => ({
	strength: level,
	agility: level,
	willpower: level,
	endurance: level
});
const foe = { maxHp: 100, attack: 10, defense: 8, speed: 10 };
const lineupOf = (key: string, seed: number) => {
	const rng = createSeededRng(seed);
	const area = worldAreas(scenario, {
		gear: simGear(gearYaml, config(), scenario).config,
		adventure
	}).find((a) => a.key === key)!;
	return areaLineup(area, adventure.run.fights)(rng);
};

describe('gear progression sim: item rules', () => {
	it.each([
		['winning', 40],
		['dying', 9]
	])('keeps the same items as the adventure manager while %s', (_, level) => {
		const seeds = createSeededRng(11);
		const claims = createSeededRng(3);
		const manager = new AdventureManager(world, adventure, {
			getStats: () => stats(level),
			getCharacterExp: () => 1e12,
			spendCharacterExp: () => {},
			addCharacterExp: () => {},
			addStatExp: () => {},
			getCharExpMultiplier: () => 1,
			getStatExpMultiplier: () => 1,
			onStopped: () => {},
			shouldRepeat: () => false,
			// The sim's pickup picks come from seed 3's drops stream: give the manager the same
			rng: {
				next: (stream) => (stream === 'drops' ? claims.next(stream) : seeds.next(stream))
			}
		});
		manager.load(emptyAdventureState());
		// The manager has one ring slot, so the sim wears one too and the two can be compared
		const arsenal = arsenalOf(config((c) => (c.jewelry.slots.ring = 1)));
		let deaths = 0;

		for (let n = 0; n < 40; n++) {
			expect(manager.start('zone-1/area-1')).toBe(true);
			const run = manager.serialize().run!;
			const rng = createSeededRng(run.seed);
			const area = worldAreas(world, { gear: arsenal.gear.config, adventure })[0];
			const enemies = areaLineup(area, adventure.run.fights)(rng);
			const result = resolveRun(run.player, enemies, rng, adventure);
			for (let i = 0; i < 100_000 && manager.isRunning(); i++) manager.advance(1);
			deaths += Number(!result.won);

			arsenal.collect(run.seed, 'zone-1', enemies, result);
			for (const enemy of enemies.slice(0, result.fightsWon)) {
				manager.claimBestiaryGear(`zone-1/${enemy.id}`);
			}
			for (const { key } of manager.getOwnedGear()) manager.refineGear(key);
			// The arsenal's "new" mark is the manager's own
			for (const key of Object.keys(manager.serialize().items)) manager.markItemSeen(key);

			const saved = manager.serialize().items;
			expect(Object.fromEntries(arsenal.items)).toEqual(
				Object.fromEntries(Object.entries(saved).filter(([key]) => arsenal.items.has(key)))
			);
			expect(Object.fromEntries(arsenal.jewelry)).toEqual(
				Object.fromEntries(manager.getOwnedJewelry().map(({ key, drops }) => [key, drops]))
			);
			// Next run both wear what the sim chose
			arsenal.equip(stats(level), foe);
			for (const { item, slot } of arsenal.worn()) {
				expect(manager.equipGear(`${item.zone}/${item.id}`, slot)).toBe(true);
			}
			for (const { item } of arsenal.wornJewelry()) {
				expect(manager.equipGear(item.id)).toBe(!isCharm(item));
			}
			// Same combat block, slot bonuses included
			expect(arsenal.combatant(stats(level))).toEqual(manager.getPlayerCombatant());
		}
		expect(arsenal.items.size).toBeGreaterThan(0);
		expect(Math.max(...[...arsenal.items.values()].map((i) => i.itemExp))).toBeGreaterThan(0);
		expect(deaths > 0).toBe(level < 20);
	});

	it('counts pieces a retreat locked toward their type’s bonus', () => {
		// New York has one item of each hand type, so give two the same one
		const twoHeavy = structuredClone(gearYaml) as {
			items: Record<string, { hand: { kind?: string } }>;
		};
		twoHeavy.items['enemy-5'].hand.kind = twoHeavy.items['enemy-1'].hand.kind;
		const c = config();
		const arsenal = new Arsenal(simGear(twoHeavy, c, scenario), c, adventure, createSeededRng(3));
		const [first, second] = ['zone-1/enemy-1/hand', 'zone-1/enemy-5/hand'].map((key) =>
			arsenal.item(key)
		);
		for (let n = 0; n < 5; n++) arsenal.addCopy(second);
		arsenal.retreat();
		arsenal.addCopy(first);
		arsenal.equip(stats(20), foe);
		const [worn] = arsenal.worn();
		expect(worn.item).toBe(first);
		expect(worn.slotBonus).toBe(slotBonus(1 + 5, arsenal.gear.config));
	});

	it('pays a copy past the cap as mastery EXP at once, and banks past the refine', () => {
		const rules = arsenalOf().gear.config;
		let record: ItemRecord | undefined;
		for (let n = 0; n < rules.maxLevel; n++) record = addItemCopy(record, rules);
		expect(record).toMatchObject({ drops: rules.maxLevel, itemExp: 0 });
		expect(addItemCopy(record, rules).itemExp).toBe(
			rules.mastery.surplusCopyShare * rules.mastery.tierExp
		);
		const rich = itemProgress({ drops: 3, level: 1, itemExp: 1e9 }, rules);
		expect(rich).toMatchObject({ level: 1, held: 2, mastery: 1 });
		// All of it but what filled the new item's first level
		expect(rich.masteryInto).toBeCloseTo(1e9 - masteryCost(rules.mastery.startLevel, rules));
	});

	it('takes per-kill drop chances in place of the configured one', () => {
		const drops = { drops: { chancePerKill: 1, chestItems: 0 } };
		expect(rollLoot(1, [['a'], ['b'], ['c']], false, drops, [0, 1])).toEqual(['b', 'c']);
	});

	it('forfeits drops and jewelry on a defeat, keeping only the first-kill pickup', () => {
		const sure = config((c) => {
			c.gearOverrides = { drops: { chancePerKill: 1 } };
			for (const item of c.jewelry.items) item.chancePerKill = 1;
		});
		const arsenal = arsenalOf(sure);
		const enemies = lineupOf('zone-1/area-5', 1);
		arsenal.collect(1, 'zone-1', enemies, { won: false, fightsWon: enemies.length });
		const kinds = new Set(enemies.map((e) => e.id).filter((id) => id !== 'boss'));
		expect(arsenal.items.size).toBe(kinds.size);
		expect(Object.fromEntries(arsenal.jewelry)).toEqual({ 'zone-1/amulet': 1 });

		// Once a lifetime: a second defeat gives nothing
		const before = structuredClone(arsenal.items);
		arsenal.collect(2, 'zone-1', enemies, { won: false, fightsWon: enemies.length });
		expect([...arsenal.items.keys()]).toEqual([...before.keys()]);
		expect([...arsenal.items.values()].map((i) => i.drops)).toEqual(
			[...before.values()].map((i) => i.drops)
		);

		arsenal.collect(3, 'zone-1', enemies, { won: true, fightsWon: enemies.length });
		expect(arsenal.jewelry.get('zone-1/amulet')).toBeGreaterThan(1);
		expect([...arsenal.items.values()].every((i) => i.level === i.drops)).toBe(true);
	});

	it('runs jewelry main stats linearly and specials on the root curve', () => {
		const rules = { maxLevel: 1000, statScaleAtMax: 10, specialExponent: 0.5 };
		const ring = {
			id: 'zone-1/r',
			name: 'r',
			slot: 'ring' as const,
			zone: 'zone-1',
			source: 'zone-boss' as const,
			chancePerKill: 0,
			base: { attack: 0.02 },
			special: { all: 0.1, attack: 0.1, statExp: 0.4 }
		};
		const at = (level: number) => jewelryBonus({ item: ring, level }, rules);
		expect(at(1000)).toMatchObject({
			percent: { attack: 0.4, defense: 0.1 },
			economy: { statExp: 0.4, dropChance: 0 }
		});
		expect(at(1).percent.attack).toBeCloseTo(0.02 + 0.2 * Math.sqrt(0.001));
		expect(at(250).percent.attack).toBeCloseTo(0.02 * (1 + (9 * 249) / 999) + 0.1);
		expect(jewelryLevel(5000, rules)).toBe(1000);
	});

	it('wears pieces of both zones, each with its own set bonus and mastery tier', () => {
		const arsenal = arsenalOf();
		const { gear } = arsenal;
		expect(gear.byZone.get('zone-2')!.mastery.tierExp).toBeGreaterThan(
			gear.byZone.get('zone-1')!.mastery.tierExp
		);
		const armor = (zone: string) =>
			gear.config.items.filter((i) => i.zone === zone && i.id.endsWith('/armor'));
		const set = armor('zone-2').map((item) => ({ item, level: gear.config.maxLevel }));
		expect(gearBonuses(set, gear.config).percent.speed).toBeGreaterThan(
			gearBonuses(set, { ...gear.config, zoneSets: {} }).percent.speed
		);

		arsenal.addCopy(arsenal.item('zone-2/enemy-1/armor'));
		for (const item of armor('zone-1')) arsenal.addCopy(item);
		arsenal.equip(stats(20), foe);
		const zones = new Set(arsenal.worn().map((w) => w.item.zone));
		expect(zones).toEqual(new Set(['zone-1', 'zone-2']));
		expect(arsenal.worn()).toHaveLength(5);
		expect(arsenal.hasSet('zone-1', () => true)).toBe(false);
		arsenal.addCopy(arsenal.item('zone-1/enemy-1/hand'));
		arsenal.addCopy(arsenal.item('zone-1/enemy-5/hand'));
		// Two main-hand weapons can't be worn together
		expect(arsenal.hasSet('zone-1', () => true)).toBe(false);
		arsenal.addCopy(arsenal.item('zone-1/enemy-2/hand'));
		expect(arsenal.hasSet('zone-1', () => true)).toBe(true);
		arsenal.equip(stats(20), foe);
		expect(arsenal.worn()).toHaveLength(7);
		expect(() => arsenal.item('zone-9/enemy-1/hand')).toThrow(/unknown gear item/);
	});

	it('gives a first-kill piece once, and keeps drop chance and the chest off jewelry', () => {
		const amulet = {
			id: 'zone-1/a',
			name: 'a',
			slot: 'amulet' as const,
			zone: 'zone-1',
			source: 'zone-boss' as const,
			chancePerKill: 0,
			firstKill: true,
			chest: false,
			base: {},
			special: { dropChance: 1000 }
		};
		const arsenal = arsenalOf(
			config((c) => {
				c.gearOverrides = { drops: { chancePerKill: 0.001, chestItems: 50 } };
				c.jewelry.items = [
					amulet,
					{ ...amulet, id: 'zone-1/b', chancePerKill: 1e-9, firstKill: false }
				];
			})
		);
		const enemies = lineupOf('zone-1/area-5', 1);
		const win = { won: true, fightsWon: enemies.length };
		arsenal.collect(1, 'zone-1', enemies, win);
		expect(arsenal.jewelry.get('zone-1/a')).toBe(1);
		arsenal.equip(stats(20), foe);
		expect(arsenal.economy().dropChance).toBeGreaterThan(1);
		for (let seed = 2; seed < 40; seed++) arsenal.collect(seed, 'zone-1', enemies, win);
		expect(Object.fromEntries(arsenal.jewelry)).toEqual({ 'zone-1/a': 1 });
	});

	it('applies economy specials to drops and mastery, and drops charms from any enemy', () => {
		const rich = config((c) => {
			c.gearOverrides = { drops: { chancePerKill: 0, chestItems: 0 } };
			c.jewelry.maxLevel = 2;
			c.jewelry.items = [
				{
					id: 'zone-1/c',
					name: 'c',
					slot: 'charm',
					zone: 'zone-1',
					source: 'any',
					chancePerKill: 1,
					base: {},
					special: { masteryExp: 1, dropChance: 1, statExp: 1 }
				}
			];
		});
		const arsenal = arsenalOf(rich);
		const enemies = lineupOf('zone-1/area-1', 1);
		const win = { won: true, fightsWon: enemies.length };
		arsenal.collect(1, 'zone-1', enemies, win);
		expect(arsenal.jewelry.get('zone-1/c')).toBe(enemies.length);
		arsenal.equip(stats(20), foe);
		expect(arsenal.economy()).toEqual({ masteryExp: 1, dropChance: 1, statExp: 1 });

		const earned = () => [...arsenal.items.values()].reduce((sum, i) => sum + i.itemExp, 0);
		const base = enemies.reduce(
			(sum, e) => sum + Object.values(e.rewards.statExp).reduce((a, b) => a + b, 0),
			0
		);
		arsenal.collect(2, 'zone-1', enemies, win);
		expect(earned()).toBeCloseTo(base * 2 * arsenal.worn().length);
	});

	it('rates a shield and follow-ups as stronger than nothing', () => {
		const plain = { maxHp: 100, attack: 20, defense: 5, speed: 20 };
		const power = (offhand?: Parameters<typeof combatPower>[0]['offhand']) =>
			combatPower({ ...plain, offhand }, foe, adventure);
		expect(power({ type: 'shield', ...adventure.combat.offhand.shield })).toBeGreaterThan(power());
		const weapon = {
			type: 'weapon' as const,
			followUpBase: 0.3,
			followUpAttack: 10,
			parryChance: 0.2,
			parryShare: 0.3
		};
		expect(power(weapon)).toBeGreaterThan(power({ ...weapon, followUps: false }));
		expect(roundBlock({ ...plain, offhand: weapon, defense: 0 }, 2)).toMatchObject({
			maxHp: 128,
			defense: 0,
			offhand: { followUpAttack: 8 }
		});
	});

	it('rejects a bad candidate file, naming the path', () => {
		expect(() => loadGearProgression({ ...(configYaml as object), seeds: 0 })).toThrow(/seeds/);
		const twice = structuredClone(configYaml) as { jewelry: { items: { id: string }[] } };
		twice.jewelry.items[0].id = 'zone-1/amulet';
		expect(() => loadGearProgression(twice)).toThrow(/duplicate jewelry id/);
	});
});

describe('gear progression sim: runs', () => {
	const short = (farmOrder: 'stats' | 'copies' = 'copies') => {
		const c = config((c) => {
			c.maxHours = 5;
			c.baselineMaxHours = 1;
			c.policy.estimateRuns = 10;
			c.policy.farmOrder = farmOrder;
			c.zoneWins = 1;
			c.setSteps = { refine: [2], mastery: [2] };
		});
		return gearWorld(scenario, adventure, c, simGear(gearYaml, c, scenario));
	};

	it.each(['none', 'active'] as const)(
		'repeats exactly for a seed on the %s path, whatever ran before it',
		(path) => {
			const fresh = runGearProgression(short(), path, 1);
			const used = short();
			runGearProgression(used, path, 2);
			expect(runGearProgression(used, path, 1)).toEqual(fresh);
			const full = fresh.milestones.find((m) => m.id === 'item:first')!;
			expect(full.seconds).not.toBeNull();
			expect(full.gear!.worn).toBeGreaterThan(0);
		}
	);

	it('summarizes gear runs against a baseline with no items', () => {
		const w = short('stats');
		const gear = [1, 2].map((seed) => runGearProgression(w, 'none', seed));
		const bare = [runGearProgression(w, 'none', 1, false)];
		expect(bare[0].milestones.some((m) => m.id === 'item:first')).toBe(false);
		const first = summarizeMilestones(gear).find((m) => m.id === 'item:first')!;
		expect(first).toMatchObject({ reached: 2, seeds: 2 });
		const never = summarizeMilestones(gear).find((m) => m.id === 'set:zone-2')!;
		expect(never).toMatchObject({ reached: 0, median: null, gear: null });
		expect(summarizeAreas(gear)[0].killsPerHour).toBeGreaterThan(0);
		const table = formatGearSummary('none', gear, bare);
		expect(table).toContain('first item');
		expect(table).toContain('zone-1/area-1');
	});

	it('interpolates percentiles, with never-reached last', () => {
		expect(percentile([3, 1, 2], 0.5)).toBe(2);
		expect(percentile([0, 10], 0.9)).toBeCloseTo(9);
		expect(percentile([1, Infinity], 0.5)).toBe(Infinity);
		expect(percentile([Infinity, Infinity], 0.1)).toBe(Infinity);
	});

	it('refuses a gate zone the world lacks', () => {
		const w = short();
		w.config.gate.zone = 'zone-9';
		expect(() => runGearProgression(w, 'none', 1)).toThrow(/unknown gate zone/);
	});
});
