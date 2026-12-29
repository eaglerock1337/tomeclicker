import { describe, it, expect } from 'vitest';
import {
	ARMOR_SLOTS,
	AREAS_PER_ZONE,
	ENEMIES_PER_ZONE,
	loadZones,
	loadZonesFromData
} from '#lib/config/zones.ts';
import { worldAreas } from '#lib/adventure/areas.ts';
import zonesYaml from '#lib/config/zones.yaml';

/** A mutable copy of the bundled YAML, for breaking one thing at a time. */
type RawZone = {
	id: string;
	name: string;
	enemies: Record<string, Record<string, unknown> & { items: { hand: { kind: string } } }>;
	boss: Record<string, unknown> & { jewelry: { slot: string } };
	roamingBoss: Record<string, unknown> & { jewelry: { slot: string } };
	areas: {
		id: string;
		favouredStats: string[];
		spawns: Record<string, number>;
		entryScaling?: Record<string, number>;
	}[];
};
function raw(): { rules: Record<string, number>; zones: RawZone[] } {
	return structuredClone(zonesYaml) as never;
}

describe('zones.yaml (design 0005 §3, 0006 §8a)', () => {
	const world = loadZones();

	it('loads zones 1 and 2 with the settled structure', () => {
		expect(world.zones.map((z) => z.id)).toEqual(['zone-1', 'zone-2']);
		for (const zone of world.zones) {
			expect(Object.keys(zone.enemies)).toHaveLength(ENEMIES_PER_ZONE);
			expect(zone.areas).toHaveLength(AREAS_PER_ZONE);
			expect(zone.boss.jewelry.slot).toBe('amulet');
			expect(zone.roamingBoss.jewelry.slot).toBe('ring');
			const armor = Object.values(zone.enemies).map((e) => e.items.armor.slot);
			expect([...armor].sort()).toEqual([...ARMOR_SLOTS].sort());
		}
		// Names on their own are lowercase, abbreviations aside (0016 rule 5)
		const names = world.zones.flatMap((zone) => [
			zone.name,
			...[...Object.values(zone.enemies), zone.boss, zone.roamingBoss, ...zone.areas].map(
				({ name }) => name
			),
			...Object.values(zone.enemies).flatMap(({ items }) => [items.hand.name, items.armor.name]),
			...[zone.boss.jewelry, zone.roamingBoss.jewelry, zone.rareJewelry].map(({ name }) => name)
		]);
		for (const name of names)
			expect(name.replace(/\bNJ\b/, 'nj')).toBe(name.replace(/\bNJ\b/, 'nj').toLowerCase());
	});

	it('resolves λ blocks against the templates (draft §3)', () => {
		const e1 = world.zones[0].enemies['enemy-1'];
		// λ 3.68 regular: 14 λ HP, 0.75 λ attack, 0.8 λ defense, 0.9 λ speed
		expect(e1.maxHp).toBeCloseTo(51.52, 10);
		expect(e1.attack).toBeCloseTo(2.76, 10);
		expect(e1.defense).toBeCloseTo(2.944, 10);
		expect(e1.speed).toBeCloseTo(3.312, 10);
		expect(e1).not.toHaveProperty('lambda');
		expect(e1).not.toHaveProperty('template');
		// λ 24.5 boss: 28 λ HP = 686 and 0.85 λ attack = 20.825
		expect(world.zones[1].boss.maxHp).toBeCloseTo(686, 10);
		expect(world.zones[1].boss.attack).toBeCloseTo(20.825, 10);
		// The roaming boss uses the boss template too
		const { lambda } = raw().zones[0].roamingBoss as unknown as { lambda: number };
		expect(world.zones[0].roamingBoss.maxHp).toBeCloseTo(28 * lambda, 10);
	});

	it('takes explicit stat blocks as they are', () => {
		const data = raw();
		const { lambda: _l, template: _t, ...rest } = data.zones[0].enemies['enemy-1'];
		data.zones[0].enemies['enemy-1'] = {
			...rest,
			maxHp: 8,
			attack: 4,
			defense: 1,
			speed: 2
		} as never;
		expect(loadZonesFromData(data).zones[0].enemies['enemy-1']).toMatchObject({
			maxHp: 8,
			speed: 2,
			name: world.zones[0].enemies['enemy-1'].name
		});
	});

	it('rejects a block that mixes λ and explicit stats, or has neither', () => {
		const mixed = raw();
		mixed.zones[0].enemies['enemy-1'].maxHp = 10;
		expect(() => loadZonesFromData(mixed)).toThrow(/zones\.0\.enemies\.enemy-1/);

		const none = raw();
		delete none.zones[0].boss.lambda;
		expect(() => loadZonesFromData(none)).toThrow(/zones\.0\.boss/);
	});

	it('keeps ids structural and in order, naming the path', () => {
		const named = raw();
		named.zones[0].id = 'subway';
		expect(() => loadZonesFromData(named)).toThrow(/zones\.0\.id/);

		const outOfOrder = raw();
		outOfOrder.zones[1].id = 'zone-3';
		expect(() => loadZonesFromData(outOfOrder)).toThrow(/expected zone-2/);

		const swapped = raw();
		swapped.zones[0].areas[0].id = 'area-2';
		expect(() => loadZonesFromData(swapped)).toThrow(/expected area-1/);

		const enemies = raw();
		const { 'enemy-1': e1, ...rest } = enemies.zones[0].enemies;
		enemies.zones[0].enemies = { ...rest, 'enemy-1': e1 };
		expect(() => loadZonesFromData(enemies)).toThrow(/expected enemy-1/);
	});

	it('enforces the area rules (0006 §10)', () => {
		const bossArea = raw();
		bossArea.zones[0].areas[4].favouredStats = ['strength'];
		expect(() => loadZonesFromData(bossArea)).toThrow(/area 5 favours all four/);

		const wide = raw();
		wide.zones[0].areas[0].favouredStats = ['strength', 'agility', 'willpower'];
		expect(() => loadZonesFromData(wide)).toThrow(/one or two stats/);

		const dup = raw();
		dup.zones[0].areas[0].favouredStats = ['strength', 'strength'];
		expect(() => loadZonesFromData(dup)).toThrow(/duplicate stat/);

		const unknown = raw();
		unknown.zones[0].areas[0].spawns = { 'enemy-9': 1 };
		expect(() => loadZonesFromData(unknown)).toThrow(/unknown enemy enemy-9/);

		const short = raw();
		short.zones[0].areas.pop();
		expect(() => loadZonesFromData(short)).toThrow(/zones\.0\.areas/);
	});

	it('enforces one gear set per zone (0006 §8a)', () => {
		const sixth = raw();
		sixth.zones[0].enemies['enemy-6'] = structuredClone(sixth.zones[0].enemies['enemy-5']);
		expect(() => loadZonesFromData(sixth)).toThrow(/5 regular enemies, got 6/);

		const weapons = raw();
		weapons.zones[0].enemies['enemy-4'].items.hand.kind = 'weapon';
		expect(() => loadZonesFromData(weapons)).toThrow(/3 weapons, got 4/);

		const helms = raw();
		(helms.zones[0].enemies['enemy-2'].items as unknown as { armor: { slot: string } }).armor.slot =
			'helm';
		expect(() => loadZonesFromData(helms)).toThrow(/one helm, got 2.*one gauntlets, got 0/);

		const amulet = raw();
		amulet.zones[0].roamingBoss.jewelry.slot = 'amulet';
		expect(() => loadZonesFromData(amulet)).toThrow(/zones\.0\.roamingBoss/);

		const ring = raw();
		ring.zones[0].boss.jewelry.slot = 'ring';
		expect(() => loadZonesFromData(ring)).toThrow(/zones\.0\.boss/);
	});

	it('rejects unknown keys and bad rules', () => {
		const typo = raw();
		(typo.zones[0] as unknown as Record<string, unknown>).bos = {};
		expect(() => loadZonesFromData(typo)).toThrow(/zones\.0/);

		const share = raw();
		share.rules.favouredShare = 1.5;
		expect(() => loadZonesFromData(share)).toThrow(/rules\.favouredShare/);
	});
});

describe('worldAreas (design 0006 §8a, §10)', () => {
	const areas = worldAreas(loadZones());

	it('builds every area in progression order, keyed for the save', () => {
		expect(areas.map((a) => a.key)).toEqual([
			...[1, 2, 3, 4, 5].map((i) => `zone-1/area-${i}`),
			...[1, 2, 3, 4, 5].map((i) => `zone-2/area-${i}`)
		]);
		expect(areas[0]).toMatchObject({
			zoneId: 'zone-1',
			areaId: 'area-1',
			name: loadZones().zones[0].areas[0].name
		});
	});

	it('carries each area’s description for the picker', () => {
		const areas = worldAreas(loadZones());
		for (const area of areas) expect(area.description).toEqual(expect.any(String));
	});

	it('carries each enemy’s id and name into its runs', () => {
		const first = areas[0].spawns[0].value;
		expect(first).toMatchObject({
			id: 'enemy-1',
			name: loadZones().zones[0].enemies['enemy-1'].name
		});
		expect(first).not.toHaveProperty('items');
		expect(areas[4].boss).toMatchObject({ id: 'boss', name: loadZones().zones[0].boss.name });
	});
});

describe('entry scaling per area (0018 round 4)', () => {
	it('takes the rule, with an area’s keys over it: zone 1’s area 5 grows more slowly', () => {
		const world = loadZones();
		const scaling = (key: string) => worldAreas(world).find((a) => a.key === key)!.entryScaling;
		const rule = world.rules.entryScaling;
		expect(scaling('zone-1/area-4')).toEqual(rule);
		const penn = scaling('zone-1/area-5');
		expect(penn.exponent).toBe(rule.exponent);
		expect(penn.perVictory).toBeLessThan(rule.perVictory);
	});

	it('rejects a negative or unknown override key', () => {
		const negative = raw();
		negative.zones[0].areas[0].entryScaling = { perVictory: -1 };
		expect(() => loadZonesFromData(negative)).toThrow(/areas\.0\.entryScaling\.perVictory/);
		const typo = raw();
		typo.zones[0].areas[0].entryScaling = { perVictry: 0.1 };
		expect(() => loadZonesFromData(typo)).toThrow(/areas\.0\.entryScaling/);
	});
});
