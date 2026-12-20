import { describe, expect, it } from 'vitest';
import { applyGear, gearBonuses } from '#lib/adventure/gear.ts';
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
import { areaLineup, loadScenario, simAreas } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import rawScenario from '../sim/adventure-scenarios.yaml';
import offhandYaml from '../sim/offhand-scenarios.yaml';

const rawOffhand = offhandYaml as Record<string, unknown>;

const scenario = loadScenario(rawScenario);
const offhand = loadOffhandScenario(rawOffhand);
const gear = loadGear(scenario);
const adventure = loadAdventure();
const areas = simAreas(scenario);
const areaFor = (id: string) => {
	const area = areas.find(({ key }) => key === id)!;
	return { area, areaCase: offhand.areas.find((a) => a.id === id)! };
};
const loadout = (id: string) => offhand.loadouts.find((l) => l.id === id)!;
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
		expect(() =>
			loadOffhandScenario({
				...rawOffhand,
				kinds: { heavy: loadOffhandScenario(rawOffhand).kinds.heavy }
			})
		).toThrow(/normal kind is required/);
		expect(() =>
			loadOffhandScenario({ ...rawOffhand, enemyTraits: { 'zone-1/enemy-1': { kind: 'huge' } } })
		).toThrow(/unknown kind huge/);
		expect(() => loadOffhandScenario({ ...rawOffhand, stray: 1 })).toThrow(
			/invalid offhand scenario/
		);
	});
});

describe('building combatants', () => {
	const { areaCase } = areaFor('zone-1/area-1');

	it('applies kind speed and damage and sets range and offhand under the new rules', () => {
		const plain = applyGear(
			combatantFromStats(
				{ strength: 10, agility: 10, willpower: 10, endurance: 10 },
				adventure.combat
			),
			gearBonuses(
				[
					{ item: gear.items.find((i) => i.id === 'enemy-5/hand')!, level: 1 },
					{ item: gear.items.find((i) => i.id === 'enemy-4/hand')!, level: 1 }
				],
				gear
			)
		);
		const player = buildPlayer(
			10,
			loadout('light+offhand'),
			areaCase,
			offhand,
			gear,
			adventure,
			rules
		);
		// enemy-4's attack is overridden to 0.5 in the sim, so only speed is comparable exactly
		expect(player.speed).toBeCloseTo(plain.speed * offhand.kinds.light.speed);
		expect(player.damageRange).toBe(offhand.kinds.light.range);
		expect(player.offhand).toMatchObject({ type: 'weapon', followUpBase: 0.25, parryChance: 0.2 });
		const heavy = buildPlayer(
			10,
			loadout('heavy+shield'),
			areaCase,
			offhand,
			gear,
			adventure,
			rules
		);
		expect(heavy.offhand).toMatchObject({ type: 'shield', deflectChance: 0.1, blockChance: 0.5 });
		expect(heavy.damageRange).toBe(offhand.kinds.heavy.range);
	});

	it('gives the unarmed player the normal kind and no offhand', () => {
		const none = buildPlayer(10, loadout('none'), areaCase, offhand, gear, adventure, rules);
		expect(none.damageRange).toBe(offhand.kinds.normal.range);
		expect(none.offhand).toBeUndefined();
	});

	it('zeroes follow-ups but keeps parry when follow-ups are off', () => {
		const player = buildPlayer(
			10,
			loadout('light+offhand'),
			areaCase,
			offhand,
			gear,
			adventure,
			offhand.rulesets['new-no-followups']
		);
		expect(player.offhand).toMatchObject({ type: 'weapon', followUps: false, parryChance: 0.2 });
	});

	it('leaves legacy players exactly as applyGear builds them', () => {
		const items = ['enemy-1/hand', 'enemy-2/hand'].map((id) => ({
			item: gear.items.find((i) => i.id === id)!,
			level: 1
		}));
		const expected = applyGear(
			combatantFromStats(
				{ strength: 10, agility: 10, willpower: 10, endurance: 10 },
				adventure.combat
			),
			gearBonuses(items, gear)
		);
		expect(
			buildPlayer(10, loadout('heavy+shield'), areaCase, offhand, gear, adventure, legacy)
		).toEqual(expected);
	});

	it('builds enemies from their drops only when traits are on', () => {
		const { area } = areaFor('zone-1/area-1');
		const rat = area.spawns.find(({ value }) => value.id === 'enemy-1')!.value;
		const influencer = area.spawns.find(({ value }) => value.id === 'enemy-2')!.value;
		const traits = offhand.rulesets['new-enemy-traits'];
		expect(buildEnemy(area.zoneId, rat, offhand, rules).damageRange).toBe(
			offhand.kinds.normal.range
		);
		const heavyRat = buildEnemy(area.zoneId, rat, offhand, traits);
		expect(heavyRat.damageRange).toBe(offhand.kinds.heavy.range);
		expect(heavyRat.attack).toBeCloseTo(rat.attack * offhand.kinds.heavy.damage);
		expect(heavyRat.speed).toBe(rat.speed);
		expect(buildEnemy(area.zoneId, influencer, offhand, traits).offhand?.type).toBe('shield');
		expect(buildEnemy(area.zoneId, influencer, offhand, rules).offhand).toBeUndefined();
		const jogger = { ...rat, id: 'enemy-4' };
		expect(buildEnemy(area.zoneId, jogger, offhand, traits).offhand).toMatchObject({
			type: 'weapon',
			followUpAttack: 0.5 * jogger.attack
		});
		expect(
			buildEnemy(area.zoneId, jogger, offhand, offhand.rulesets['new-no-followups']).offhand
		).toBeUndefined();
	});

	it('builds the boss too', () => {
		const { area } = areaFor('zone-1/area-5');
		expect(buildArea(area, offhand, rules).boss?.damageRange).toBe(offhand.kinds.normal.range);
	});

	it('rejects unknown gear and rulesets', () => {
		const { area } = areaFor('zone-1/area-1');
		expect(() =>
			buildPlayer(
				5,
				{ id: 'x', main: { item: 'nope', kind: 'heavy' } },
				areaCase,
				offhand,
				gear,
				adventure,
				rules
			)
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
		expect(area).toBeDefined();
	});
});

describe('comparing loadouts', () => {
	const { area, areaCase } = areaFor('zone-1/area-1');
	const run = (rulesName: string, level: number, runs: number, ids?: string[]) =>
		compareLoadouts(
			offhand,
			gear,
			adventure,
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
		const player = buildPlayer(
			7,
			loadout('heavy+shield'),
			areaCase,
			offhand,
			gear,
			adventure,
			legacy
		);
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
		const [a, b] = compareLoadouts(twin, gear, adventure, area, areaCase, rules, 7, 30);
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
		const result = boundaryThresholds(small, gear, adventure, area, areaCase, rules);
		const none = result.find(({ loadout }) => loadout === 'none')!;
		expect(none.levels['0.5']).not.toBeNull();
		expect(none.levels['0.5']!).toBeGreaterThanOrEqual(5);
		expect(none.levels['0.9']!).toBeGreaterThanOrEqual(none.levels['0.5']!);
		const never = boundaryThresholds(
			small,
			gear,
			adventure,
			area,
			{ ...areaCase, sweep: { from: 1, to: 2, step: 1 } },
			rules
		);
		expect(never[0].levels['0.5']).toBeNull();
		expect(
			boundaryThresholds(small, gear, adventure, area, { ...areaCase, sweep: undefined }, rules)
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
