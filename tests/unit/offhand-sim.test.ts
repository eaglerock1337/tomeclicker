import { describe, expect, it } from 'vitest';
import { applyGear, buildPlayerCombatant, gearBonuses } from '#lib/adventure/gear.ts';
import { combatantFromStats, resolveRun } from '#lib/adventure/combat.ts';
import { runSeconds } from '#lib/adventure/time.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import {
	boundaryThresholds,
	buildArea,
	buildEnemy,
	buildPlayer,
	checkRoles,
	compareLoadouts,
	formatOffhandReport,
	loadOffhandScenario,
	offhandComparison
} from '#lib/sim/adventure/offhand.ts';
import { areaLineup, loadScenario, plainAreas } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import rawScenario from '../sim/adventure-scenarios.yaml';
import offhandYaml from '../sim/offhand-scenarios.yaml';

const rawOffhand = offhandYaml as Record<string, unknown>;

const scenario = loadScenario(rawScenario);
const offhand = loadOffhandScenario(rawOffhand);
const gear = loadGear(scenario);
const adventure = loadAdventure();
const areas = plainAreas(scenario);
const areaFor = (id: string) => {
	const area = areas.find(({ key }) => key === id)!;
	return { area, areaCase: offhand.areas.find((a) => a.id === id)! };
};
const loadout = (id: string) => offhand.loadouts.find((l) => l.id === id)!;
const kinds = adventure.combat.weaponKinds;
const legacy = offhand.rulesets.legacy;
const rules = offhand.rulesets.new;

describe('offhand sim scenario', () => {
	it('loads the committed scenario', () => {
		expect(offhand.loadouts.map(({ id }) => id)).toContain(offhand.roles.survival);
	});

	it('names every bad path', () => {
		expect(() =>
			loadOffhandScenario({ ...rawOffhand, roles: { survival: 'x', speed: 'y' } })
		).toThrow(/roles\.survival: unknown loadout x/);
		expect(() => loadOffhandScenario({ ...rawOffhand, tables: ['nope'] })).toThrow(
			/unknown ruleset/
		);
		// The rules are the game's: the scenario no longer carries its own copy
		for (const key of ['kinds', 'offhand', 'gearOverrides', 'enemyTraits']) {
			expect(() => loadOffhandScenario({ ...rawOffhand, [key]: {} })).toThrow(
				/invalid offhand scenario/
			);
		}
		expect(() => loadOffhandScenario({ ...rawOffhand, stray: 1 })).toThrow(
			/invalid offhand scenario/
		);
	});
});

describe('building combatants', () => {
	const { areaCase } = areaFor('zone-1/area-1');
	const build = (name: string, ruleset = rules, level = 10) =>
		buildPlayer(level, loadout(name), areaCase, gear, adventure, ruleset);

	it('is the live builder: kind, range and offhand from the items under the new rules', () => {
		const stats = { strength: 10, agility: 10, willpower: 10, endurance: 10 };
		const worn = [
			{
				item: gear.items.find((i) => i.id === 'enemy-5/hand')!,
				level: 1,
				mastery: 1,
				slot: 'main-hand' as const
			},
			{
				item: gear.items.find((i) => i.id === 'enemy-4/hand')!,
				level: 1,
				mastery: 1,
				slot: 'off-hand' as const
			}
		];
		expect(build('light+offhand')).toEqual(buildPlayerCombatant(stats, worn, gear, adventure));
		const player = build('light+offhand');
		expect(player.damageRange).toBe(kinds.light.range);
		expect(player.offhand).toMatchObject({ type: 'weapon', followUpBase: 0.25, parryChance: 0.2 });
		const heavy = build('heavy+shield');
		expect(heavy.offhand).toMatchObject({ type: 'shield', deflectChance: 0.1, blockChance: 0.5 });
		expect(heavy.damageRange).toBe(kinds.heavy.range);
	});

	it('gives the unarmed player the default kind and no offhand', () => {
		const none = build('none');
		expect(none.damageRange).toBe(kinds[adventure.combat.defaultKind].range);
		expect(none.offhand).toBeUndefined();
	});

	it('zeroes follow-ups but keeps parry when follow-ups are off', () => {
		expect(build('light+offhand', offhand.rulesets['new-no-followups']).offhand).toMatchObject({
			type: 'weapon',
			followUps: false,
			parryChance: 0.2
		});
	});

	it('leaves legacy players exactly as applyGear builds them, offhand attack on the main hit', () => {
		const items = ['enemy-1/hand', 'enemy-2/hand'].map((id) => ({
			item: gear.items.find((i) => i.id === id)!,
			level: 1,
			mastery: 1
		}));
		const stats = { strength: 10, agility: 10, willpower: 10, endurance: 10 };
		const expected = applyGear(
			combatantFromStats(stats, adventure.combat),
			gearBonuses(items, gear)
		);
		expect(build('heavy+shield', legacy)).toEqual(expected);
		// The Jogger's attack feeds main hits again under legacy, and not under the new rules
		const plain = build('light+offhand', legacy);
		expect(plain.attack).toBeGreaterThan(build('light+offhand').attack / kinds.light.damage);
		expect(plain.damageRange).toBeUndefined();
		expect(plain.offhand).toBeUndefined();
	});

	it('builds enemies from their drops only when traits are on', () => {
		const { area } = areaFor('zone-1/area-1');
		const enemy = (id: string) => area.spawns.find(({ value }) => value.id === id)!.value;
		const rat = enemy('enemy-1');
		const influencer = enemy('enemy-2');
		const noTraits = offhand.rulesets['new-no-enemy-traits'];
		const make = (e: typeof rat, ruleset: typeof rules) =>
			buildEnemy(area.zoneId, e, scenario, gear, adventure, ruleset);
		expect(make(rat, noTraits).damageRange).toBe(kinds.normal.range);
		expect(make(rat, noTraits).attack).toBe(rat.attack);
		const lightRat = make(rat, rules);
		expect(lightRat.damageRange).toBe(kinds.light.range);
		expect(lightRat.attack).toBeCloseTo(rat.attack * kinds.light.damage);
		expect(lightRat.speed).toBe(rat.speed);
		expect(make(influencer, rules).damageRange).toBe(kinds.heavy.range);
		const jogger = { ...rat, id: 'enemy-4' };
		expect(make(jogger, rules).offhand?.type).toBe('shield');
		expect(make(jogger, noTraits).offhand).toBeUndefined();
		const commuter = { ...rat, id: 'enemy-5' };
		expect(make(commuter, rules).offhand).toMatchObject({
			type: 'weapon',
			followUpAttack: 0.5 * commuter.attack
		});
		expect(make(commuter, offhand.rulesets['new-no-followups']).offhand).toMatchObject({
			type: 'weapon',
			followUps: false
		});
		// Every effect off: the plain stat block
		expect(make(commuter, legacy)).toEqual(commuter);
	});

	it('builds the boss too', () => {
		const { area } = areaFor('zone-1/area-5');
		expect(buildArea(area, scenario, gear, adventure, rules).boss?.damageRange).toBe(
			kinds.normal.range
		);
	});

	it('rejects unknown gear and rulesets', () => {
		expect(() =>
			buildPlayer(5, { id: 'x', main: 'nope' }, areaCase, gear, adventure, rules)
		).toThrow(/unknown gear item/);
		expect(() => offhandComparison(scenario, offhand, gear, adventure, ['nope'])).toThrow(
			/unknown ruleset/
		);
		expect(() =>
			offhandComparison(
				scenario,
				{ ...offhand, areas: [{ ...areaCase, id: 'zone-9/area-1' }] },
				gear,
				adventure,
				['new']
			)
		).toThrow(/unknown area/);
	});
});

describe('comparing loadouts', () => {
	const { area, areaCase } = areaFor('zone-1/area-1');
	const run = (rulesName: string, level: number, runs: number, ids?: string[]) =>
		compareLoadouts(
			offhand,
			gear,
			adventure,
			scenario,
			area,
			areaCase,
			offhand.rulesets[rulesName],
			level,
			runs,
			ids?.map(loadout)
		);

	it('is deterministic', () => {
		expect(run('new', 7, 20)).toEqual(run('new', 7, 20));
	});

	it('with every knob at 0 gives the legacy fights, run for run', () => {
		const [cell] = run('legacy', 7, 25, ['heavy+shield']);
		const player = buildPlayer(7, loadout('heavy+shield'), areaCase, gear, adventure, legacy);
		const lineup = areaLineup(area, adventure.run.fights);
		let clears = 0;
		let seconds = 0;
		for (let i = 0; i < 25; i++) {
			const seed = offhand.seed + i;
			const result = resolveRun(
				player,
				lineup(createSeededRng(seed)),
				createSeededRng(seed),
				adventure,
				{
					log: false
				}
			);
			clears += Number(result.won);
			seconds += runSeconds(
				result,
				{ player: player.speed, enemyMean: area.meanEnemySpeed },
				adventure.time
			);
		}
		expect(cell.clears).toBe(clears);
		expect(cell.meanSeconds).toBeCloseTo(seconds / 25, 9);
	});

	it('pairs loadouts on the same seeds', () => {
		const alone = run('new', 7, 30, ['light+shield']);
		const together = run('new', 7, 30);
		expect(together.find(({ loadout }) => loadout === 'light+shield')).toEqual(alone[0]);
		const twin = {
			...offhand,
			loadouts: [loadout('heavy+shield'), { ...loadout('heavy+shield'), id: 'twin' }]
		};
		const [a, b] = compareLoadouts(twin, gear, adventure, scenario, area, areaCase, rules, 7, 30);
		expect({ ...a, loadout: '' }).toEqual({ ...b, loadout: '' });
	});

	it('reports time per clear including failures, and null with no clear', () => {
		const [weak] = run('new', 1, 10, ['none']);
		expect(weak.clears).toBe(0);
		expect(weak.secondsPerClear).toBeNull();
		expect(weak.secondsForClears).toBeNull();
		const [strong] = run('new', 12, 10, ['none']);
		expect(strong.clearRate).toBe(1);
		expect(strong.secondsPerClear).toBeCloseTo(strong.meanSeconds);
		expect(strong.secondsForClears).toBeCloseTo(strong.meanSeconds * offhand.clearsNeeded);
		const [mixed] = run('new', 6.5, 40, ['none']);
		expect(mixed.clearRate).toBeGreaterThan(0);
		expect(mixed.clearRate).toBeLessThan(1);
		expect(mixed.secondsPerClear).toBeCloseTo(mixed.meanSeconds / mixed.clearRate);
	});
});

describe('boundary thresholds and the role check', () => {
	const small = {
		...offhand,
		runs: { farm: 12, sweep: 12 },
		loadouts: [loadout('none'), loadout('heavy+shield'), loadout('light+offhand')],
		areas: [
			{ ...offhand.areas[0], farm: [10], sweep: { from: 5, to: 10, step: 1 } },
			{ ...offhand.areas[1], farm: [], sweep: undefined }
		],
		tables: ['legacy', 'new']
	};

	it('finds the first level on the grid, or null', () => {
		const { area, areaCase } = areaFor('zone-1/area-1');
		const result = boundaryThresholds(small, gear, adventure, scenario, area, areaCase, rules);
		const none = result.find(({ loadout }) => loadout === 'none')!;
		expect(none.levels['0.5']).not.toBeNull();
		expect(none.levels['0.5']!).toBeGreaterThanOrEqual(5);
		expect(none.levels['0.9']!).toBeGreaterThanOrEqual(none.levels['0.5']!);
		const never = boundaryThresholds(
			small,
			gear,
			adventure,
			scenario,
			area,
			{ ...areaCase, sweep: { from: 1, to: 2, step: 1 } },
			rules
		);
		expect(never[0].levels['0.5']).toBeNull();
		expect(
			boundaryThresholds(
				small,
				gear,
				adventure,
				scenario,
				area,
				{ ...areaCase, sweep: undefined },
				rules
			)
		).toEqual([]);
	});

	it('builds, checks and formats the report', () => {
		const report = offhandComparison(scenario, small, gear, adventure);
		expect(Object.keys(report.rulesets)).toEqual(['legacy', 'new']);
		expect(report).toEqual(offhandComparison(scenario, small, gear, adventure));
		const check = checkRoles(small, report, 'new');
		expect(check.survivalLead).toHaveLength(1);
		expect(check.speedLead).toHaveLength(1);
		expect(typeof check.survivalHolds).toBe('boolean');
		expect(typeof check.speedHolds).toBe('boolean');
		const text = formatOffhandReport(small, report);
		expect(text).toContain('ruleset new');
		expect(text).toContain('heavy+shield');
		expect(text).toContain('zone-1/area-1 L10');
	});

	it('handles a survival loadout that never reaches the boundary, and absent farms', () => {
		const loadouts = small.loadouts;
		const report = offhandComparison(scenario, small, gear, adventure, ['new']);
		const set = report.rulesets.new;
		const levels = set.boundaries[0].thresholds;
		levels.find(({ loadout }) => loadout === 'heavy+shield')!.levels['0.5'] = null;
		expect(checkRoles(small, report, 'new').survivalLead[0].levels).toBeNull();
		expect(checkRoles(small, report, 'new').survivalHolds).toBe(false);
		levels.find(({ loadout }) => loadout === 'heavy+shield')!.levels['0.5'] = 6;
		levels.find(({ loadout }) => loadout === 'light+offhand')!.levels['0.5'] = null;
		expect(checkRoles(small, report, 'new').survivalLead[0].levels).toBe(Infinity);
		set.farm.length = 0;
		expect(checkRoles(small, report, 'new').speedHolds).toBe(false);
		expect(loadouts).toHaveLength(3);
	});
});
