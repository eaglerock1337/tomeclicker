/**
 * The bestiary (design 0007, 0021 §4): its records, what the player may see of
 * each, and what they pay. Pure: the adventure manager holds the saved kills and
 * records and passes them in.
 */

import {
	ROAMING_BOSS_ID,
	enemyAtLevel,
	enemyKey,
	handDrop,
	lowestLevel
} from '#lib/adventure/areas.ts';
import { damageRange, type Combatant } from '#lib/adventure/combat.ts';
import { enemyCombatant } from '#lib/adventure/traits.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { GearConfig } from '#lib/config/gear.ts';
import type { StatBlock, ZonesConfig } from '#lib/config/zones.ts';

/** The lowest and highest damage of one hit (0023). Equal for a fight with no damage range. */
export interface DamageSpan {
	low: number;
	high: number;
}

/** The 10-kill intel: resolved combat stats and expected damage against the current player. */
export interface BestiaryStats {
	maxHp: number;
	attack: number;
	defense: number;
	speed: number;
	/** Lowest and highest hit the player deals to it, from the combat resolver (0023) */
	damageDealt: DamageSpan;
	/** Lowest and highest hit it deals to the player; follows the player's current stats */
	damageTaken: DamageSpan;
}

/** What one kill of the enemy pays, the 100-kill sheet (stat EXP before the area's split). */
export interface BestiarySheet {
	statExp: number;
	charExp: number;
	ap: number;
}

/** A bestiary record's rank, which sets its tier thresholds (0007 §3). */
export type BestiaryRank = 'regular' | 'elite' | 'boss' | 'roamingBoss';

/** One bestiary record, in bestiary number order (0007 §1). */
export interface BestiaryEntry {
	/** `zone-1/enemy-2`, `zone-1/boss`, `zone-1/roaming-boss` */
	key: string;
	/** #001, #002… across zones: five regulars, the zone boss, then the roaming boss */
	number: number;
	zoneId: string;
	zoneName: string;
	/** `enemy-2`, `boss`, `roaming-boss` */
	id: string;
	/** The real name; empty until the enemy has a kill (0021 §4: undiscovered entries are hidden) */
	name: string;
	rank: BestiaryRank;
	/** The lowest level it is met at, which `stats` and `sheet` are read at (0006 §8c); null without levels */
	level: number | null;
	met: boolean;
	/** At least `bestiaryIntel.discover` lifetime kills: only then may a view list it at all */
	discovered: boolean;
	/** Intel reached by lifetime kills: 0 hidden, 1 name, 2 stats, 3 full sheet (0021 §4) */
	intel: 0 | 1 | 2 | 3;
	/** Combat stats and expected damage per hit, from `intel` 2; null before */
	stats: BestiaryStats | null;
	/** The reward half of the data sheet, from `intel` 3; null before */
	sheet: BestiarySheet | null;
	/** Its story may be read: it is written, it has a kill and the story order is met (0021 §4) */
	storyAvailable: boolean;
	/** This enemy has an unclaimed first-kill gear pickup. */
	gearPickupAvailable: boolean;
	/**
	 * For a discovered entry whose story is blocked: the number of the earliest
	 * main-sequence enemy still unkilled ("defeat enemy #001 to continue"), never its name.
	 */
	storyBlockedBy: number | null;
	/** Its first defeat has been brought home safe: the story and bonus count */
	unlocked: boolean;
	read: boolean;
	defeats: number;
	/** Tiers reached (0 to thresholds.length); 0 until unlocked */
	tier: number;
	thresholds: readonly number[];
	/** Defeats for the next tier, or null once every tier is reached */
	nextThreshold: number | null;
	/** The prose while the story is available, else null: blocked or unwritten prose is never handed out */
	story: string | null;
	/** What it adds to the bestiary multiplier now (0.005 = +0.5%) */
	bonus: number;
}

/** A story that can be read and hasn't been: the blue cue (0003) */
export function isStoryUnread(entry: Pick<BestiaryEntry, 'storyAvailable' | 'read'>): boolean {
	return entry.storyAvailable && !entry.read;
}

/** A record as the zones define it, read at its lowest enemy level. */
export interface BestiaryRecord {
	key: string;
	zoneId: string;
	zoneName: string;
	id: string;
	name: string;
	rank: BestiaryRank;
	/** A roaming boss that later stories wait for: its zone has a marathon (0027) */
	mainStory: boolean;
	/** Null until the operator has written it */
	story: string | null;
	combat: StatBlock;
	/** The level `combat`, `fighter` and `rewards` are read at */
	level: number | undefined;
	/** The enemy as it fights now, kind and offhand traits applied (0023) */
	fighter: Combatant;
	rewards: BestiarySheet;
}

/** What the player has done, as the save keeps it, plus what only the manager knows. */
export interface BestiaryProgress {
	defeats: Readonly<Record<string, number>>;
	bestiary: Readonly<Record<string, { read: boolean }>>;
	readStories: readonly string[];
	/** Killed before marathons: their stories don't wait for a roaming boss (2.14) */
	keptStories?: readonly string[];
	met: ReadonlySet<string>;
	/** Whether an enemy's first-kill item is waiting to be picked up */
	canClaimGear: (key: string) => boolean;
}

/**
 * Damage range of one ordinary hit of `attacker` on `defender` under the given
 * rules: before the defender's offhand (block, parry, deflect) and round buffs,
 * so a shielded target takes less than this on the hits it defends.
 */
export function damageSpan(
	attacker: Combatant,
	defender: Combatant,
	adventure: AdventureConfig
): DamageSpan {
	const { min, max } = damageRange(attacker, defender, adventure.combat);
	return { low: min, high: max };
}

/** A placeholder is a note to the operator, so it counts as no story: never shown, never unread */
function writtenStory(text: string): string | null {
	return text.startsWith('TODO(operator)') ? null : text;
}

/** Every record in number order, at the enemy levels `world` has now (0006 §8c). */
export function bestiaryRecords(
	world: ZonesConfig,
	gear: GearConfig,
	adventure: AdventureConfig
): BestiaryRecord[] {
	return world.zones.flatMap((zone) =>
		[
			...Object.entries(zone.enemies).map(([id, e]) => ({
				id,
				name: e.name,
				story: writtenStory(e.story),
				rank: 'regular' as const,
				source: e,
				drop: handDrop(gear, zone.id, id)
			})),
			{
				id: 'boss',
				name: zone.boss.name,
				story: writtenStory(zone.boss.story),
				rank: 'boss' as const,
				source: zone.boss,
				drop: undefined
			},
			{
				id: ROAMING_BOSS_ID,
				name: zone.roamingBoss.name,
				story: writtenStory(zone.roamingBoss.story),
				rank: 'roamingBoss' as const,
				source: zone.roamingBoss,
				drop: undefined
			}
		].map(({ source: levelOne, drop, ...r }) => {
			const level = lowestLevel(zone, r.id);
			const source = enemyAtLevel(levelOne, level, world.rules.enemyLevels);
			return {
				...r,
				level,
				mainStory: r.rank === 'roamingBoss' && zone.marathon !== undefined,
				key: enemyKey(zone.id, r.id),
				zoneId: zone.id,
				zoneName: zone.name,
				combat: {
					maxHp: source.maxHp,
					attack: source.attack,
					defense: source.defense,
					speed: source.speed
				},
				fighter: enemyCombatant(
					source,
					drop,
					levelOne.traits,
					adventure,
					'items' in levelOne ? levelOne.items.hand.kind : undefined
				),
				rewards: {
					statExp: source.rewards.statExp,
					charExp: source.rewards.charExp,
					ap: source.rewards.ap
				}
			};
		})
	);
}

/**
 * Story availability by catalog position (0021 §4). A main story opens with
 * its own kill and a kill of every earlier main enemy; reading is never
 * required. A roaming boss is a side story, unless its zone has a marathon
 * (0027): it opens with its own kill and the story unlock of the entry just
 * before it, and no main story waits on it. A story in `kept` still opens as if
 * every roaming boss were a side story. `blockedBy` is the earliest main number
 * before this one with no kill.
 */
function storyOrder(
	records: readonly BestiaryRecord[],
	defeats: Readonly<Record<string, number>>,
	discover: number,
	kept: ReadonlySet<string>
): { available: boolean; blockedBy: number | null }[] {
	const out: { available: boolean; blockedBy: number | null }[] = [];
	let firstMissingMain: number | null = null;
	/** The same, counting no roaming boss: the order before marathons */
	let firstMissingBefore: number | null = null;
	records.forEach((record, i) => {
		const killed = (defeats[record.key] ?? 0) >= discover;
		const roaming = record.rank === 'roamingBoss';
		const side = roaming && !record.mainStory;
		const blockedBy = kept.has(record.key) ? firstMissingBefore : firstMissingMain;
		const available = killed && blockedBy === null && (!side || (out[i - 1]?.available ?? false));
		out.push({ available, blockedBy });
		if (!side && !killed) firstMissingMain ??= i + 1;
		if (!roaming && !killed) firstMissingBefore ??= i + 1;
	});
	return out;
}

/** Every record in number order, with what the player may know of it. */
export function bestiaryEntries(
	records: readonly BestiaryRecord[],
	adventure: AdventureConfig,
	player: Combatant,
	progress: BestiaryProgress
): BestiaryEntry[] {
	const { perRecordBonus, tierShares, thresholds } = adventure.bestiary;
	const at = adventure.bestiaryIntel;
	const order = storyOrder(records, progress.defeats, at.discover, new Set(progress.keptStories));
	return records.map((record, i) => {
		const defeats = progress.defeats[record.key] ?? 0;
		const saved = progress.bestiary[record.key];
		const unlocked = saved !== undefined;
		const list = thresholds[record.rank];
		const tier = unlocked ? list.filter((n) => defeats >= n).length : 0;
		const intel =
			defeats >= at.sheet ? 3 : defeats >= at.stats ? 2 : defeats >= at.discover ? 1 : 0;
		const { available, blockedBy } = order[i];
		return {
			key: record.key,
			level: record.level ?? null,
			number: i + 1,
			zoneId: record.zoneId,
			zoneName: record.zoneName,
			id: record.id,
			name: intel > 0 ? record.name : '',
			rank: record.rank,
			met: progress.met.has(record.key),
			discovered: intel > 0,
			intel,
			stats:
				intel >= 2
					? {
							...record.combat,
							damageDealt: damageSpan(player, record.fighter, adventure),
							damageTaken: damageSpan(record.fighter, player, adventure)
						}
					: null,
			sheet: intel >= 3 ? { ...record.rewards } : null,
			storyAvailable: available && record.story !== null,
			gearPickupAvailable: progress.canClaimGear(record.key),
			storyBlockedBy: intel > 0 && !available ? blockedBy : null,
			unlocked,
			read: (saved?.read ?? false) || progress.readStories.includes(record.key),
			defeats,
			tier,
			thresholds: list,
			nextThreshold: tier < list.length ? list[tier] : null,
			story: available ? record.story : null,
			bonus: perRecordBonus * tierShares.slice(0, tier).reduce((a, b) => a + b, 0)
		};
	});
}

/**
 * The bonus on adventure stat EXP and AP: (1 + the records' bonuses) ×
 * zoneCompleteFactor^(zones with every record at its last tier).
 */
export function bestiaryMultiplier(
	entries: readonly BestiaryEntry[],
	{ zoneCompleteFactor }: AdventureConfig['bestiary']
): number {
	const sum = entries.reduce((total, e) => total + e.bonus, 0);
	const zones = new Set(entries.map((e) => e.zoneId));
	for (const e of entries) if (e.tier < e.thresholds.length) zones.delete(e.zoneId);
	return (1 + sum) * zoneCompleteFactor ** zones.size;
}
