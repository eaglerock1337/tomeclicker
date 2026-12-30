/**
 * Playable areas built from zones.yaml (design 0006 §8a, §10).
 *
 * Pure. Turns the zone content into what combat and rewards need: each area's
 * weighted spawn table of enemies, with stat EXP already split by the area's
 * favoured stats, and the zone boss at the end of area 5's run. The game and
 * the balance sim both build their areas here.
 */

import { enemyCombatTraits } from '#lib/adventure/traits.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { GearConfig, GearItem } from '#lib/config/gear.ts';
import type { EnemyTraits, StatBlock, Zone, ZonesConfig } from '#lib/config/zones.ts';
import { AREAS_PER_ZONE } from '#lib/config/zones.ts';
import { PHYSICAL_STATS, type Enemy, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { drawLineup, placeRoamingBoss, type Weighted } from '#lib/adventure/spawns.ts';
import { meanEnemySpeed } from '#lib/adventure/time.ts';
import type { Rng } from '#lib/utils/rng.ts';

/** The roaming boss's structural id: a bestiary key, like `boss` (zones.yaml). */
export const ROAMING_BOSS_ID = 'roaming-boss';
/** A zone's marathon, as an area id: `zone-1/marathon` is its save key (0027). */
export const MARATHON_ID = 'marathon';

/** The key an enemy is saved under: enemy ids repeat between zones. */
export function enemyKey(zoneId: string, enemyId: string): string {
	return `${zoneId}/${enemyId}`;
}

/** An enemy in a run: its zone id (`enemy-2`, `boss`, `roaming-boss`) and name, a stat block and its rewards. */
export interface AreaEnemy extends Enemy {
	/** A shorter name for tight spots (zones.yaml) */
	short?: string;
	id: string;
	name: string;
	/** Absent where the area has no level: nothing to show */
	level?: number;
}

export type EnemyLevels = ZonesConfig['rules']['enemyLevels'];

/**
 * A level 1 enemy at a level (0006 §8c): each level past 1 multiplies its four
 * combat stats and its stat EXP, compounding. No level leaves it as it is.
 * The one place this happens: combat, estimates, rewards, the bestiary and the
 * sims all read its result. Traits derive from attack, so scale before them.
 */
export function enemyAtLevel<T extends StatBlock & { rewards: { statExp: number } }>(
	enemy: T,
	level: number | undefined,
	growth: EnemyLevels
): T {
	if (level === undefined) return enemy;
	const stats = growth.statGrowth ** (level - 1);
	return {
		...enemy,
		maxHp: enemy.maxHp * stats,
		attack: enemy.attack * stats,
		defense: enemy.defense * stats,
		speed: enemy.speed * stats,
		rewards: {
			...enemy.rewards,
			statExp: enemy.rewards.statExp * growth.statExpGrowth ** (level - 1)
		}
	};
}

/**
 * The lowest level a zone's enemy is met at: what the bestiary shows. The zone
 * boss fights only in the last area; the roaming boss can turn up in any.
 * Undefined in a zone without levels.
 */
export function lowestLevel(zone: Zone, id: string): number | undefined {
	const areas =
		id === 'boss'
			? zone.areas.slice(-1)
			: zone.areas.filter((area) => id === ROAMING_BOSS_ID || id in area.spawns);
	const levels = areas.flatMap((area) => area.level ?? []);
	return levels.length > 0 ? Math.min(...levels) : undefined;
}

/** What toEnemy needs from a zone enemy or boss. */
export interface EnemySource extends StatBlock {
	name: string;
	short?: string;
	/** zones.yaml override of the traits the drop implies (0023) */
	traits?: EnemyTraits;
	/** The hand drop zones.yaml labels it with: what it implies when gear.yaml has no entry */
	items?: { hand: { kind: 'weapon' | 'shield' } };
	rewards: { statExp: number; charExp: number; ap: number };
}

/** An area ready to play: its place, its spawn table and its boss. */
export interface Area {
	/** `zone-1/area-3`: the save key */
	key: string;
	zoneId: string;
	areaId: string;
	zoneIndex: number;
	areaIndex: number;
	name: string;
	/** Shown under the area's name in the picker */
	description?: string;
	/** The level its enemies fight at (0006 §8c) */
	level?: number;
	favouredStats: readonly PhysicalStat[];
	entryCharExp: number;
	/** Entry growth with the area's victories: the zones' rule, with the area's override applied */
	entryScaling: { perVictory: number; exponent: number };
	spawns: readonly Weighted<AreaEnemy>[];
	/** Spawn-weighted mean enemy speed (the boss is not a spawn), what the prepare and recover phases divide by */
	meanEnemySpeed: number;
	boss?: AreaEnemy;
	/** Can take one fight of a run here once it roams (0006 §8a, 0027) */
	roamingBoss: AreaEnemy;
	/** Set on a marathon only (0027): its length, and the areas it goes through in order */
	marathon?: { fights: number; speedClimb?: number; legs: readonly Area[] };
}

/** Fights in one run here: a marathon has its own length. */
export function runFights(area: Area, adventure: AdventureConfig): number {
	return area.marathon?.fights ?? adventure.run.fights;
}

/**
 * The areas, then a marathon for each zone that has one (0027). A marathon
 * reads as one more area: its spawns are its legs', each leg weighing the same,
 * and its kills pay all four stats evenly. It has no zone boss; the roaming
 * boss ends it. `rules` are the ones the areas were built with.
 */
export function withMarathons(
	world: ZonesConfig,
	areas: readonly Area[],
	rules?: EnemyRules
): Area[] {
	const marathons = world.zones.flatMap((zone) => {
		if (!zone.marathon) return [];
		const { speedClimb } = zone.marathon;
		const [{ level }] = zone.areas;
		const oneLevel = { ...zone, areas: zone.areas.map((a) => ({ ...a, level })) };
		const legs = speedClimb
			? worldAreas(
					{ ...world, zones: world.zones.map((z) => (z === zone ? oneLevel : z)) },
					rules
				).filter((a) => a.zoneId === zone.id)
			: areas.filter((a) => a.zoneId === zone.id);
		const last = legs.at(-1)!;
		const { name, fights, entryCharExp } = zone.marathon;
		const spawns = legs.flatMap((leg) => {
			const total = leg.spawns.reduce((sum, s) => sum + s.weight, 0);
			return leg.spawns.map(({ value, weight }) => ({ value, weight: weight / total }));
		});
		const marathon: Area = {
			key: `${zone.id}/${MARATHON_ID}`,
			zoneId: zone.id,
			areaId: MARATHON_ID,
			zoneIndex: last.zoneIndex,
			areaIndex: AREAS_PER_ZONE,
			name,
			level: last.level,
			favouredStats: PHYSICAL_STATS,
			entryCharExp,
			entryScaling: { perVictory: 0, exponent: 1 },
			spawns,
			meanEnemySpeed: meanEnemySpeed(spawns),
			roamingBoss: last.roamingBoss,
			marathon: { fights, speedClimb, legs }
		};
		return [marathon];
	});
	return [...areas, ...marathons];
}

/**
 * A zone enemy as a run enemy. Its stat EXP goes `favouredShare` to the area's
 * favoured stats, split evenly, and the rest evenly to the others. All of it
 * goes to the favoured stats by default, and when all four are favoured they
 * take it evenly.
 */
export function toEnemy(
	id: string,
	enemy: EnemySource,
	favoured: readonly PhysicalStat[],
	favouredShare = 1,
	/** The 0023 rules: set, the enemy carries its drop's kind and offhand; unset, the legacy block */
	rules?: { drop: GearItem | undefined; adventure: AdventureConfig }
): AreaEnemy {
	const { rewards } = enemy;
	const statExp = splitStatExp(rewards.statExp, favoured, favouredShare);
	const traits =
		rules &&
		enemyCombatTraits(enemy, rules.drop, enemy.traits, rules.adventure, enemy.items?.hand.kind);
	return {
		id,
		name: enemy.name,
		...(enemy.short && { short: enemy.short }),
		maxHp: enemy.maxHp,
		attack: enemy.attack,
		defense: enemy.defense,
		speed: enemy.speed,
		...traits,
		rewards: { statExp, charExp: rewards.charExp, ap: rewards.ap }
	};
}

/**
 * Splits a kill's stat EXP: `favouredShare` evenly over the favoured stats and
 * the rest evenly over the others; all of it to the favoured when all four are.
 * The adventure manager re-splits at each kill, since an AP upgrade (well
 * rounded) can lower the share.
 */
export function splitStatExp(
	total: number,
	favoured: readonly PhysicalStat[],
	favouredShare = 1
): Partial<Record<PhysicalStat, number>> {
	const others = PHYSICAL_STATS.filter((s) => !favoured.includes(s));
	const split = others.length === 0 ? 1 : favouredShare;
	const statExp: Partial<Record<PhysicalStat, number>> = Object.fromEntries(
		favoured.map((s) => [s, (total * split) / favoured.length])
	);
	if (split < 1) {
		for (const s of others) statExp[s] = (total * (1 - split)) / others.length;
	}
	return statExp;
}

/** The rules a world's enemies are built under: 0023's, from the gear and adventure config. */
export interface EnemyRules {
	gear: GearConfig;
	adventure: AdventureConfig;
}

/** The hand item a regular enemy drops, if gear.yaml has one for it. */
export function handDrop(gear: GearConfig, zoneId: string, enemyId: string): GearItem | undefined {
	return gear.items.find(
		(item) => item.zone === zoneId && item.enemyId === enemyId && item.id.endsWith('/hand')
	);
}

/**
 * Every area of the world, in progression order (zone by zone). With `rules`
 * the enemies carry their 0023 traits (kind range and damage, shield or
 * offhand weapon); without, they are the plain legacy stat blocks.
 */
export function worldAreas(world: ZonesConfig, rules?: EnemyRules): Area[] {
	const share = world.rules.favouredShare;
	const build = (
		zoneId: string,
		id: string,
		enemy: EnemySource,
		stats: readonly PhysicalStat[],
		level: number | undefined
	): AreaEnemy => {
		const built = toEnemy(
			id,
			enemyAtLevel(enemy, level, world.rules.enemyLevels),
			stats,
			share,
			rules && { drop: handDrop(rules.gear, zoneId, id), adventure: rules.adventure }
		);
		return level === undefined ? built : { ...built, level };
	};
	return world.zones.flatMap((zone, zoneIndex) =>
		zone.areas.map((area, areaIndex) => {
			const favouredStats = PHYSICAL_STATS.filter((s) => area.favouredStats.includes(s));
			const isBossArea = areaIndex === AREAS_PER_ZONE - 1;
			const spawns = Object.entries(area.spawns).map(([id, weight]) => ({
				value: build(zone.id, id, zone.enemies[id], favouredStats, area.level),
				weight
			}));
			return {
				key: `${zone.id}/${area.id}`,
				zoneId: zone.id,
				areaId: area.id,
				zoneIndex,
				areaIndex,
				name: area.name,
				description: area.description,
				level: area.level,
				favouredStats,
				entryCharExp: area.entryCharExp,
				entryScaling: { ...world.rules.entryScaling, ...area.entryScaling },
				spawns,
				meanEnemySpeed: meanEnemySpeed(spawns),
				boss: isBossArea ? build(zone.id, 'boss', zone.boss, favouredStats, area.level) : undefined,
				roamingBoss: build(zone.id, ROAMING_BOSS_ID, zone.roamingBoss, favouredStats, area.level)
			};
		})
	);
}

/**
 * The area's lineup drawer: `fights` spawn draws, the last one the boss in area 5.
 * With a `roamingChance` the roaming boss may take one of the ordinary fights.
 * A marathon instead gives each leg an equal share of `fights`, in order, and
 * ends with the roaming boss. Its enemies may get faster on the way (speedClimb).
 */
export function areaLineup(
	area: Area,
	fights: number,
	roamingChance = 0
): (rng: Rng) => AreaEnemy[] {
	if (area.marathon) {
		const { legs, speedClimb = 1 } = area.marathon;
		return (rng) => {
			const lineup = legs.flatMap((leg, i) => {
				// Whole fights that add up to `fights`, however it divides
				const share =
					Math.floor(((i + 1) * fights) / legs.length) - Math.floor((i * fights) / legs.length);
				const last = i === legs.length - 1 ? area.roamingBoss : undefined;
				return drawLineup(leg.spawns, share, rng, last);
			});
			if (speedClimb === 1) return lineup;
			const step = (speedClimb - 1) / (lineup.length - 1);
			return lineup.map((enemy, i) => ({ ...enemy, speed: enemy.speed * (1 + step * i) }));
		};
	}
	return (rng) =>
		placeRoamingBoss(
			drawLineup(area.spawns, fights, rng, area.boss),
			area.roamingBoss,
			roamingChance,
			rng,
			area.boss !== undefined
		);
}
