import { describe, expect, it } from 'vitest';
import {
	buildPlayerCombatant,
	gearBonuses,
	handsOf,
	type EquippedGear,
	levelScale
} from '#lib/adventure/gear.ts';
import { combatantFromStats, resolveFight, type Combatant } from '#lib/adventure/combat.ts';
import { enemyCombatTraits } from '#lib/adventure/traits.ts';
import { handDrop, worldAreas } from '#lib/adventure/areas.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { loadGear, loadGearFromData } from '#lib/config/gear.ts';
import rawGear from '#lib/config/gear.yaml';
import { loadZones, loadZonesFromData } from '#lib/config/zones.ts';
import rawZones from '#lib/config/zones.yaml';
import { createSeededRng } from '#lib/utils/rng.ts';

const adventure = loadAdventure();
const kinds = adventure.combat.weaponKinds;
const bands = adventure.combat.offhand;
const gear = loadGear();
const world = loadZones();
const item = (id: string) => gear.items.find((i) => i.id === id)!;
const stats = { strength: 10, agility: 10, willpower: 10, endurance: 10 };
const worn = (id: string, slot?: EquippedGear['slot'], level = 1): EquippedGear => ({
	item: item(id),
	level,
	slot
});
const unarmed = combatantFromStats(stats, adventure.combat);

describe('the player under the 0023 rules', () => {
	it('fights unarmed with the default kind and no offhand', () => {
		const player = buildPlayerCombatant(stats, [], gear, adventure);
		const kind = kinds[adventure.combat.defaultKind];
		expect(player).toEqual({ ...unarmed, damageRange: kind.range });
	});

	it('takes the main hand kind: speed, attack and range', () => {
		const heavy = buildPlayerCombatant(stats, [worn('enemy-1/hand', 'main-hand')], gear, adventure);
		const bonuses = gearBonuses([worn('enemy-1/hand', 'main-hand')], gear);
		expect(heavy.damageRange).toBe(kinds.heavy.range);
		expect(heavy.attack).toBeCloseTo((unarmed.attack + bonuses.flat.attack) * kinds.heavy.damage);
		expect(heavy.speed).toBeCloseTo(
			unarmed.speed * (1 + bonuses.percent.speed) * kinds.heavy.speed
		);
		const light = buildPlayerCombatant(stats, [worn('enemy-5/hand', 'main-hand')], gear, adventure);
		expect(light.damageRange).toBe(kinds.light.range);
		expect(light.speed).toBeGreaterThan(heavy.speed);
	});

	it('makes a light main hand faster still with a weapon in the off hand, not with a shield', () => {
		const speedWith = (main: string, ...off: string[]) => {
			const loadout = [worn(main, 'main-hand'), ...off.map((id) => worn(id, 'off-hand'))];
			const { flat, percent } = gearBonuses(loadout, gear);
			const player = buildPlayerCombatant(stats, loadout, gear, adventure);
			return player.speed / ((unarmed.speed + flat.speed) * (1 + percent.speed));
		};
		expect(speedWith('enemy-5/hand')).toBeCloseTo(kinds.light.speed);
		expect(speedWith('enemy-5/hand', 'enemy-2/hand')).toBeCloseTo(kinds.light.speed);
		expect(speedWith('enemy-5/hand', 'enemy-4/hand')).toBeCloseTo(kinds.light.pairedSpeed!);
		// A switch in the off hand counts as a weapon
		expect(speedWith('enemy-5/hand', 'enemy-3/hand')).toBeCloseTo(kinds.light.pairedSpeed!);
		// The other kinds have no paired speed
		expect(speedWith('enemy-1/hand', 'enemy-4/hand')).toBeCloseTo(kinds.heavy.speed);
	});

	it('gives a shield its bands from adventure.yaml', () => {
		const player = buildPlayerCombatant(
			stats,
			[worn('enemy-1/hand', 'main-hand'), worn('enemy-2/hand', 'off-hand')],
			gear,
			adventure
		);
		expect(player.offhand).toEqual({ type: 'shield', ...bands.shield });
	});

	it('adds chance specials from any worn piece, by expertise, to the off hand that uses them', () => {
		const armor = item('enemy-1/armor');
		const helm = (mastery: number): EquippedGear => ({
			item: { ...armor, special: { blockChance: 0.2, followUpChance: 0.1 } },
			level: gear.maxLevel,
			mastery,
			slot: 'helm'
		});
		const offhand = (id: string, mastery: number) =>
			buildPlayerCombatant(stats, [helm(mastery), worn(id, 'off-hand')], gear, adventure).offhand!;
		const shield = (mastery: number) => offhand('enemy-2/hand', mastery);
		expect(shield(0)).toEqual({ type: 'shield', ...bands.shield });
		expect(shield(gear.maxLevel / 2)).toMatchObject({
			blockChance: bands.shield.blockChance + 0.1
		});
		expect(offhand('enemy-4/hand', gear.maxLevel)).toMatchObject({
			followUpBase: item('enemy-4/hand').followUpBase! + 0.1
		});
	});

	it('adds a dodge special to the jewelry, by expertise, whatever is in the off hand', () => {
		const dodge = (mastery: number, extra?: number) =>
			buildPlayerCombatant(
				stats,
				[
					{
						item: { ...item('enemy-1/armor'), special: { dodgeChance: 0.2 } },
						level: gear.maxLevel,
						mastery,
						slot: 'helm'
					}
				],
				gear,
				adventure,
				extra === undefined ? undefined : { ...gearBonuses([], gear), dodge: extra }
			).dodge;
		expect(dodge(0)).toBeUndefined();
		expect(dodge(gear.maxLevel / 2)).toBeCloseTo(0.1);
		expect(dodge(gear.maxLevel, 0.1)).toBeCloseTo(0.3);
	});

	it('keeps an offhand weapon attack out of main hits but its percent bonus in', () => {
		const loadout = [worn('enemy-5/hand', 'main-hand'), worn('enemy-4/hand', 'off-hand')];
		const bonuses = gearBonuses(loadout, gear);
		// Neither the Jogger's 0.5 attack nor anything flat reaches the main hit
		expect(bonuses.flat.attack).toBe(0);
		// Its defense special still applies, at a new item's mastery (0024)
		expect(bonuses.percent.defense).toBeCloseTo(
			(item('enemy-4/hand').special.percent!.defense! * gear.mastery.startLevel) / gear.maxLevel,
			9
		);
	});

	it('builds follow-ups from half of Strength attack plus the item, scaled by level, percent and kind', () => {
		const level = 3;
		const loadout = [
			worn('enemy-5/hand', 'main-hand', level),
			worn('enemy-4/hand', 'off-hand', level)
		];
		const bonuses = gearBonuses(loadout, gear);
		const player = buildPlayerCombatant(stats, loadout, gear, adventure);
		const itemAttack = 0.5 * levelScale(level, gear);
		const expected =
			(bands.weapon.followUpStrengthShare * unarmed.attack + itemAttack) *
			(1 + bonuses.percent.attack) *
			kinds.light.damage;
		expect(player.offhand).toMatchObject({
			type: 'weapon',
			followUpBase: 0.25,
			parryChance: bands.weapon.parryChance,
			parryShare: bands.weapon.parryShare
		});
		expect(player.offhand?.type === 'weapon' && player.offhand.followUpAttack).toBeCloseTo(
			expected
		);
	});

	it('counts an either-hand weapon in the off hand at its offhandShare, with its own base chance', () => {
		const cat = item('enemy-3/hand');
		const off = buildPlayerCombatant(
			stats,
			[worn('enemy-1/hand', 'main-hand'), worn('enemy-3/hand', 'off-hand')],
			gear,
			adventure
		);
		expect(off.offhand).toMatchObject({ type: 'weapon', followUpBase: cat.followUpBase });
		const half =
			(bands.weapon.followUpStrengthShare * unarmed.attack + 0.8 * gear.offhandShare) *
			kinds.heavy.damage;
		expect(off.offhand?.type === 'weapon' && off.offhand.followUpAttack).toBeCloseTo(
			half *
				(1 +
					gearBonuses([worn('enemy-1/hand', 'main-hand'), worn('enemy-3/hand', 'off-hand')], gear)
						.percent.attack)
		);
		// Its attack is not in the main hit either
		expect(off.attack).toBeCloseTo(
			(unarmed.attack + gearBonuses([worn('enemy-1/hand', 'main-hand')], gear).flat.attack) *
				kinds.heavy.damage
		);
		// In the main hand it keeps its full attack and sets the normal kind
		const main = buildPlayerCombatant(stats, [worn('enemy-3/hand', 'main-hand')], gear, adventure);
		expect(main.attack).toBeCloseTo(unarmed.attack + 0.8);
		expect(main.damageRange).toBe(kinds.normal.range);
		expect(main.offhand).toBeUndefined();
	});

	it('uses the slot the loadout gives, not fitGear order', () => {
		// Either-hand alone in the off hand: the main hand is empty, so the default kind
		const lone = buildPlayerCombatant(stats, [worn('enemy-3/hand', 'off-hand')], gear, adventure);
		expect(lone.damageRange).toBe(kinds[adventure.combat.defaultKind].range);
		expect(lone.offhand?.type).toBe('weapon');
		// fitGear would put it in the main hand
		const guessed = handsOf([worn('enemy-3/hand')]);
		expect(guessed.main?.item.id).toBe('enemy-3/hand');
		expect(handsOf([worn('enemy-3/hand', 'off-hand')]).off?.item.id).toBe('enemy-3/hand');
		expect(handsOf([worn('enemy-1/hand'), worn('enemy-3/hand')])).toMatchObject({
			main: { item: { id: 'enemy-1/hand' } },
			off: { item: { id: 'enemy-3/hand' } }
		});
	});
});

describe('enemies from their drops', () => {
	const enemies = world.zones[0].enemies;
	const traits = (id: string) => {
		const enemy = world.zones[0].enemies[id];
		return enemyCombatTraits(enemy, handDrop(gear, 'zone-1', id), enemy.traits, adventure);
	};

	it('gives a main-hand weapon its kind range and damage, not its speed', () => {
		expect(traits('enemy-1')).toEqual({
			attack: enemies['enemy-1'].attack * kinds.light.damage,
			damageRange: kinds.light.range
		});
		expect(traits('enemy-2')).toEqual({
			attack: enemies['enemy-2'].attack * kinds.heavy.damage,
			damageRange: kinds.heavy.range
		});
	});

	it('gives a shield drop the shield bands and the default range', () => {
		expect(traits('enemy-4')).toEqual({
			attack: enemies['enemy-4'].attack,
			damageRange: kinds[adventure.combat.defaultKind].range,
			offhand: { type: 'shield', ...bands.shield }
		});
	});

	it('gives an offhand weapon parry and follow-ups at half the enemy attack', () => {
		// enemy-4/hand is the umbrella's save id; the commuter, enemy 5, drops it (0024 §6)
		expect(traits('enemy-5').offhand).toEqual({
			type: 'weapon',
			followUpBase: item('enemy-4/hand').followUpBase,
			followUpAttack: bands.weapon.followUpStrengthShare * enemies['enemy-5'].attack,
			parryChance: bands.weapon.parryChance,
			parryShare: bands.weapon.parryShare
		});
	});

	it('gives the either-hand weapon follow-ups only, with its kind range', () => {
		const cat = traits('enemy-3');
		expect(cat.damageRange).toBe(kinds.normal.range);
		expect(cat.offhand).toMatchObject({ type: 'weapon', parryChance: 0 });
	});

	it('gives bosses and unknown drops the default kind and no traits', () => {
		const boss = world.zones[0].boss;
		const result = enemyCombatTraits(boss, undefined, undefined, adventure);
		expect(result).toEqual({
			attack: boss.attack,
			damageRange: kinds[adventure.combat.defaultKind].range
		});
	});

	it('lets a zones.yaml override win', () => {
		const stat = { maxHp: 10, attack: 4, defense: 1, speed: 2 };
		const drop = handDrop(gear, 'zone-1', 'enemy-4');
		const shield = enemyCombatTraits(
			stat,
			drop,
			{ kind: 'light', offhand: { type: 'shield', blockChance: 0.7 } },
			adventure
		);
		expect(shield.damageRange).toBe(kinds.light.range);
		expect(shield.attack).toBeCloseTo(4 * kinds.light.damage);
		expect(shield.offhand).toEqual({ type: 'shield', ...bands.shield, blockChance: 0.7 });
		expect(enemyCombatTraits(stat, drop, { offhand: { type: 'none' } }, adventure).offhand).toBe(
			undefined
		);
		const weapon = enemyCombatTraits(
			stat,
			undefined,
			{ offhand: { type: 'weapon', followUpBase: 0.3, followUps: false } },
			adventure
		);
		expect(weapon.offhand).toMatchObject({
			type: 'weapon',
			followUpBase: 0.3,
			followUps: false,
			parryChance: bands.weapon.parryChance
		});
		expect(() =>
			enemyCombatTraits(stat, undefined, { offhand: { type: 'weapon' } }, adventure)
		).toThrow(/followUpBase/);
	});

	it('falls back to the zones.yaml hand label where gear.yaml has no entry', () => {
		const noZone2 = loadGearFromData({ ...(rawGear as object), zones: {} });
		const zone2 = worldAreas(world, { gear: noZone2, adventure })
			.filter((area) => area.zoneId === 'zone-2')
			.flatMap((area) => area.spawns.map(({ value }) => value));
		const shields = new Set(
			zone2.filter(({ offhand }) => offhand?.type === 'shield').map(({ id }) => id)
		);
		const labelled = Object.entries(world.zones[1].enemies)
			.filter(([, enemy]) => enemy.items.hand.kind === 'shield')
			.map(([id]) => id);
		expect(labelled.length).toBeGreaterThan(0);
		for (const id of zone2.map((e) => e.id)) {
			expect(shields.has(id)).toBe(labelled.includes(id));
		}
		// Zone 1's enemy 5 is labelled a shield too, but its gear.yaml item is an offhand weapon
		const commuter = worldAreas(world, { gear, adventure })
			.flatMap((area) => area.spawns.map(({ value }) => value))
			.find((e) => e.id === 'enemy-5');
		expect(world.zones[0].enemies['enemy-5'].items.hand.kind).toBe('shield');
		expect(commuter?.offhand?.type).toBe('weapon');
	});

	it('builds area enemies with traits only when given the rules', () => {
		const withRules = worldAreas(world, { gear, adventure })[0].spawns.map((s) => s.value);
		const plain = worldAreas(world)[0].spawns.map((s) => s.value);
		expect(plain.every((e) => e.damageRange === undefined && e.offhand === undefined)).toBe(true);
		expect(withRules.find((e) => e.id === 'enemy-3')?.offhand?.type).toBe('weapon');
		expect(withRules.every((e) => e.damageRange !== undefined)).toBe(true);
	});
});

describe('follow-ups take round attack buffs', () => {
	it('multiplies a follow-up by the player attack buff, like a main hit', () => {
		const player: Combatant = {
			maxHp: 100,
			attack: 5,
			defense: 0,
			speed: 100,
			offhand: {
				type: 'weapon',
				followUpBase: 1,
				followUpAttack: 4,
				parryChance: 0,
				parryShare: 0
			}
		};
		const enemy: Combatant = { maxHp: 1e6, attack: 0, defense: 0, speed: 1 };
		const fight = (attackMultiplier: number) =>
			resolveFight(player, enemy, createSeededRng(3), adventure.combat, {
				onRound: () => ({ attackMultiplier })
			}).log.filter((e) => e.followUp)[0];
		const plain = fight(1);
		const buffed = fight(3);
		expect(plain.damage).toBeCloseTo(4, 1);
		expect(buffed.damage).toBeCloseTo(12, 1);
	});
});

describe('configuration', () => {
	it('rejects a bad weapon kind table, shield bands or default kind', () => {
		const bad = (edit: (c: ReturnType<typeof structuredClone<typeof adventure>>) => void) => {
			const copy = structuredClone(adventure);
			edit(copy);
			return () => loadAdventureFromData(copy);
		};
		expect(bad((c) => (c.combat.weaponKinds.heavy.range = 1))).toThrow(/weaponKinds/);
		expect(bad((c) => (c.combat.weaponKinds.light.speed = 0))).toThrow(/weaponKinds/);
		expect(bad((c) => ((c.combat.weaponKinds.light as { reach: string }).reach = 'far'))).toThrow(
			/reach/
		);
		expect(bad((c) => ((c.combat as { defaultKind: string }).defaultKind = 'huge'))).toThrow(
			/defaultKind/
		);
		expect(
			bad((c) => {
				c.combat.offhand.shield.deflectChance = 0.6;
				c.combat.offhand.shield.blockChance = 0.6;
			})
		).toThrow(/must not exceed 1/);
	});

	it('rejects hand items without the kind or follow-up base their slot needs', () => {
		const edit = (id: string, change: Record<string, unknown>) => {
			const file = structuredClone(rawGear) as { items: Record<string, { hand: object }> };
			Object.assign(file.items[id].hand, change);
			return () => loadGearFromData(file);
		};
		expect(edit('enemy-1', { kind: undefined })).toThrow(/needs a kind/);
		expect(edit('enemy-2', { kind: 'heavy' })).toThrow(/no kind/);
		expect(edit('enemy-3', { followUpBase: undefined })).toThrow(/needs a followUpBase/);
		expect(edit('enemy-1', { followUpBase: 0.2 })).toThrow(/only an off-hand or either-hand/);
		expect(edit('enemy-1', { kind: 'huge' })).toThrow(/kind/);
	});

	it('takes an optional per-enemy traits override and rejects a bad one', () => {
		const file = structuredClone(rawZones) as {
			zones: { enemies: Record<string, Record<string, unknown>> }[];
		};
		file.zones[0].enemies['enemy-1'].traits = {
			kind: 'light',
			offhand: { type: 'shield', blockChance: 0.2 }
		};
		expect(loadZonesFromData(file).zones[0].enemies['enemy-1'].traits?.kind).toBe('light');
		file.zones[0].enemies['enemy-1'].traits = { kind: 'huge' };
		expect(() => loadZonesFromData(file)).toThrow(/zones\.0\.enemies\.enemy-1/);
		file.zones[0].enemies['enemy-1'].traits = { offhand: { type: 'shield', stray: 1 } };
		expect(() => loadZonesFromData(file)).toThrow(/zones\.0\.enemies\.enemy-1/);
	});

	it('ships the 0023 gear data', () => {
		expect(item('enemy-1/hand').kind).toBe('heavy');
		expect(item('enemy-3/hand')).toMatchObject({ kind: 'normal', followUpBase: 0.2 });
		expect(item('enemy-5/hand').kind).toBe('light');
		expect(item('enemy-4/hand')).toMatchObject({ followUpBase: 0.25, base: { attack: 0.5 } });
		expect(item('enemy-3/hand').base.attack).toBe(0.8);
		expect(gear.offhandShare).toBe(0.5);
	});
});
