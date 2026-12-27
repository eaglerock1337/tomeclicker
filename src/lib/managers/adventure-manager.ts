/**
 * Adventure runs (design 0005, 0006 §8a, §8b, §10; v1 scope in 0005 Rollout).
 *
 * One concern: which areas are open, the run in progress, and what runs pay.
 * What runs pay includes the adventure's own economy: AP upgrades (0018), which
 * the manager prices and applies, and the bestiary (0007), whose defeat counts
 * and tiers come from kills and multiply stat EXP and AP.
 * The Game wires it to the rest (character EXP, stats, the idle slot).
 *
 * A run is resolved in full when it starts, from a seed and the player's
 * combat block at that moment, with the pure combat core. It is then played
 * out over game time (0006 §14): a prepare phase, the fights (each ends at a
 * known second, and its rounds land `secondsPerRound` apart so a view can
 * show the blows as they come), then a recover phase: a return after a win or
 * a stop, a longer recovery after a defeat (0021 §2). A kill
 * pays stat EXP when its fight ends; a won run pays character EXP and AP when
 * it recovers. A lost run counts its defeat when its fatal fight ends, then holds
 * the idle slot for a longer recovery (0021 §6), paying nothing more and never
 * repeating. Stopping a run mid-fight turns for home
 * (0006 §15): the fight in progress is dropped and the recover phase starts
 * from there; once it ends the player is home, with the stat EXP already paid
 * and no chest, character EXP or AP. The save keeps only the seed, the
 * player's block and the elapsed seconds, so a reload replays the same run and resumes where it was
 * (operator, 2026-12-14). Closing the game pauses it: v1 has no offline
 * (0006 §9a), so the tick gap is capped.
 */

import {
	loadApUpgrades,
	type AdventureConfig,
	type ApCellConfig,
	type ApColumn,
	type ApScalerConfig,
	type ApUpgradesConfig
} from '#lib/config/config-loader.ts';
import {
	ARMOR_SLOTS,
	preLevelWorld,
	worldAtRetreat,
	type StatBlock,
	type ZonesConfig
} from '#lib/config/zones.ts';
import {
	loadGear,
	preThemeGear,
	type EquipmentSlot,
	type GearConfig,
	type GearItem
} from '#lib/config/gear.ts';
import {
	JEWELRY_SLOTS,
	isJewelry,
	loadJewelry,
	type JewelryConfig,
	type JewelryItem,
	type JewelrySlot
} from '#lib/config/jewelry.ts';
import {
	ALL_RULES,
	addItemCopy,
	buildPlayerCombatant,
	catchUpGain,
	retreatMastery,
	scaleCombatant,
	gearBonuses,
	itemProgress,
	masteryGain,
	trainMastery,
	type EquippedGear,
	type GearBonuses
} from '#lib/adventure/gear.ts';
import { jewelryLevel, jewelryTotals } from '#lib/adventure/jewelry.ts';
import {
	bonusType,
	slotBonus,
	slotTotals,
	type BonusType,
	type SlotTotals
} from '#lib/adventure/slot-bonus.ts';
import { rollRunLoot } from '#lib/adventure/loot.ts';
import { enemyCombatant } from '#lib/adventure/traits.ts';
import {
	COMBAT_RULES,
	ENEMY_LEVEL_RULES,
	ITEM_THEME_RULES,
	damageRange,
	expectedRun,
	resolveRun,
	type Combatant,
	type LogEntry,
	type PhysicalStats,
	type RunResult
} from '#lib/adventure/combat.ts';
import {
	ROAMING_BOSS_ID,
	areaLineup,
	enemyAtLevel,
	handDrop,
	lowestLevel,
	splitStatExp,
	worldAreas,
	type Area,
	type AreaEnemy
} from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { roamingRunChance } from '#lib/adventure/spawns.ts';
import { prepareSeconds, recoverSeconds, roundSeconds } from '#lib/adventure/time.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

/** The run in progress as the save keeps it. */
export interface SavedRun {
	/** Area key, `zone-1/area-3` */
	area: string;
	/** Seeds the run's spawns and combat rolls */
	seed: number;
	/** Game seconds played so far, prepare and recover included */
	elapsedSeconds: number;
	/** Fixed at entry so a balance change cannot replay paid fights (2.6). */
	secondsPerRound: number;
	/** The player's combat block when the run started; the replay fights with it */
	player: Combatant;
	/**
	 * The combat rules the run started under (0023): COMBAT_RULES for a new run.
	 * Absent means legacy: the player as saved, enemies without traits and no
	 * damage range, which replays bit-identically. Written at entry only.
	 */
	rules?: number;
	/**
	 * The elapsed second the player stopped the run and turned for home (2.4,
	 * 0006 §15), or absent: no fight after it counts, and the run ends one
	 * recover phase later. Left out of the save while the run isn't stopped.
	 */
	stoppedAt?: number | null;
	/**
	 * The phase multiplier the run started with (2.5): AP upgrades that shorten
	 * the prepare and recover phases snapshot it here, so buying one mid-run
	 * can't move a replayed run's timeline. Absent: the deps' value (1 in play).
	 */
	phaseMultiplier?: number;
	/**
	 * The per-fight chance of the roaming boss the run started with (2.8, 0006
	 * §8a). Fixed at entry: the zone boss falling mid-run, or a balance change,
	 * would otherwise redraw a replayed lineup. Absent: no roaming boss.
	 */
	roamingBossChance?: number;
	/**
	 * The drop chance special worn at entry (2.9, 0024 §5), like the combat block:
	 * swapping a charm in before the run ends must not pay. Absent: none.
	 */
	dropBonus?: number;
}

/** One item the player has found (2.4, 0017). */
export interface SavedItem {
	/** Copies found, ever. Those past `level` are held duplicates, up to maxLevel (0024 §1) */
	drops: number;
	/** Item level: the refine, +1 to maxLevel */
	level: number;
	/** Mastery EXP. Before 2.11 it could pass what the refine lets it pay */
	itemExp: number;
	/** Found on a run and not looked at yet (2.11). Absent: seen */
	unseen?: boolean;
	/** Owned, but not found again this run (2.13, 0024 §2). Absent: not locked */
	locked?: boolean;
	/** Best-ever mastery EXP (2.13, 0024 §2). Absent: itemExp is the best */
	bestMasteryExp?: number;
	/** Fields a newer build wrote: kept and written back (unknown-value policy) */
	[field: string]: unknown;
}

/** A bestiary record the player has unlocked (2.5, 0007). */
export interface BestiaryRecordState {
	/** Opened in the bestiary since it unlocked: the unread badge */
	read: boolean;
	/** Fields a newer build wrote: kept and written back (unknown-value policy) */
	[field: string]: unknown;
}

const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ['main-hand', 'off-hand', ...ARMOR_SLOTS];

export interface OwnedGear {
	key: string;
	item: GearItem;
	/** Item level: the refine, shown as +N */
	level: number;
	drops: number;
	/** Duplicates waiting to be refined */
	held: number;
	/** Item mastery as it counts now: what the EXP is worth, capped by the refine */
	mastery: number;
	/** Mastery EXP past `mastery`: progress to the next level, or left from before 2.11 at the cap */
	masteryInto: number;
	equippedSlot: EquipmentSlot | null;
	/** Found on a run and not looked at yet: the green "new" cue */
	unseen: boolean;
	/** Not found again since the retreat: it can't be worn (0024 §2) */
	locked: boolean;
}

export interface OwnedJewelry {
	key: string;
	item: JewelryItem;
	/** Its drop count, up to maxLevel (0024 §5) */
	level: number;
	drops: number;
	equippedSlot: JewelrySlot | null;
	unseen: boolean;
	locked: boolean;
}

/** Anything the arsenal holds. `isJewelry(owned.item)` tells the two apart. */
export type OwnedItem = OwnedGear | OwnedJewelry;

export function isOwnedJewelry(owned: OwnedItem): owned is OwnedJewelry {
	return isJewelry(owned.item);
}

/** Copies are waiting to be spent on a level. Jewelry levels up by dropping, so never */
export function canLevelUpItem(item: OwnedItem): boolean {
	return !isOwnedJewelry(item) && item.held > 0;
}

/** Something to do with this item now: the green cue on its zone in the arsenal (0003) */
export function isItemReady(item: OwnedItem): boolean {
	return item.unseen || canLevelUpItem(item);
}

/** A story that can be read and hasn't been: the blue cue (0003) */
export function isStoryUnread(entry: Pick<BestiaryEntry, 'storyAvailable' | 'read'>): boolean {
	return entry.storyAvailable && !entry.read;
}

/** Every slot of the loadout. */
export type LoadoutSlot = EquipmentSlot | JewelrySlot;

const isJewelrySlot = (slot: LoadoutSlot): slot is JewelrySlot =>
	(JEWELRY_SLOTS as readonly string[]).includes(slot);

/** Pieces a zone has: 1 amulet, 2 rings, 2 charms (0024 §3) */
const JEWELRY_PER_ZONE = 5;

/** One zone's row in the arsenal (0024 §3). */
export interface ArsenalZone {
	id: string;
	number: number;
	/** "???" until the zone opens */
	name: string;
	/** Each item that exists in the zone, in catalog order; null until it is found */
	armor: (OwnedGear | null)[];
	hands: (OwnedGear | null)[];
	jewelry: (OwnedJewelry | null)[];
}

function gearKey(item: GearItem): string {
	return `${item.zone}/${item.id}`;
}

/** Enemy key → the items it can drop. */
function gearPools(gear: GearConfig): Map<string, GearItem[]> {
	const pools = new Map<string, GearItem[]>();
	for (const item of gear.items) {
		const key = enemyKey(item.zone, item.enemyId);
		pools.set(key, [...(pools.get(key) ?? []), item]);
	}
	return pools;
}

function fitsSlot(item: GearItem, slot: LoadoutSlot): boolean {
	return (
		item.slot === slot ||
		(item.slot === 'either-hand' && (slot === 'main-hand' || slot === 'off-hand'))
	);
}

/** The adventure section of the save. */
export interface AdventureState {
	/** Area key → won runs */
	areaCompletions: Record<string, number>;
	/** The area last picked, shown when no run is going */
	selectedArea: string | null;
	run: SavedRun | null;
	/** Unspent adventure points */
	ap: number;
	/** Enemies met, as `zone-1/enemy-2` (zone id, enemy id): what the view may name (0006 §14) */
	metEnemies: string[];
	/** Runs that ended in a death, ever (2.4): the first-death journal entry, and Stats later */
	deaths: number;
	/** Item key → what the player has of it (2.4, 0017) */
	items: Record<string, SavedItem>;
	/** Slot → item key (2.4, 0017) */
	loadout: Record<string, string>;
	/** AP earned this journey, after the AP multipliers (2.5): the retreat's AP gate (0018) */
	journeyAp: number;
	/** The AP page is open: set by the first AP earned, kept through retreats (2.5, 0018) */
	apUnlocked: boolean;
	/** AP upgrade or scaler id → level (2.5, 0018). Reset at retreat; unknown ids round-trip */
	apUpgrades: Record<string, number>;
	/** Enemy key → kills, ever, deaths included (2.5, 0007): the bestiary's tiers */
	defeats: Record<string, number>;
	/** Enemy key → its unlocked bestiary record (2.5, 0007). Kept through retreats */
	bestiary: Record<string, BestiaryRecordState>;
	/** Enemy key → its guaranteed first-kill pickup has been claimed (2.7, 0017) */
	gearPickupClaims: Record<string, boolean>;
	/** Slots opened during play that the player has looked at (2.9, 0024 §3) */
	seenSlots: string[];
	/** Stories marked read before the safe return unlocked their record (2.10, 0007) */
	readStories: string[];
}

export function emptyAdventureState(): AdventureState {
	return {
		areaCompletions: {},
		selectedArea: null,
		run: null,
		ap: 0,
		metEnemies: [],
		deaths: 0,
		items: {},
		loadout: {},
		journeyAp: 0,
		apUnlocked: false,
		apUpgrades: {},
		defeats: {},
		bestiary: {},
		gearPickupClaims: {},
		seenSlots: [],
		readStories: []
	};
}

/** The key a met enemy is saved under: enemy ids repeat between zones. */
export function enemyKey(zoneId: string, enemyId: string): string {
	return `${zoneId}/${enemyId}`;
}

/** What a view shows for an enemy not met yet. */
export const UNMET_ENEMY_NAME = '???';

/**
 * Why runs stopped repeating: a death, an unaffordable entry, the player stopped
 * and got home, or a won run finished with auto-retry off.
 */
export type AdventureStopReason = 'death' | 'unaffordable' | 'stopped' | 'finished';

export interface AdventureDeps {
	getStats(): PhysicalStats;
	getCharacterExp(): number;
	/** Takes the entry cost (0006 §8b) */
	spendCharacterExp(amount: number): void;
	/** Pays a won run's character EXP: ordinary EXP (0006 §8b) */
	addCharacterExp(amount: number): void;
	addStatExp(stat: PhysicalStat, amount: number): void;
	/** Scales entry cost and character EXP: powerMultiplier^(level−1) × Discipline (0006 §8b, §12) */
	getCharExpMultiplier(): number;
	/** Scales kill stat EXP: Second Wind, not the studying % upgrades (0006 §10, §12) */
	getStatExpMultiplier(): number;
	/** Called when runs stop repeating, so the Game can hand the idle slot on */
	onStopped(reason: AdventureStopReason): void;
	/**
	 * Whether a won run starts again (the auto-retry preference, 0006 §17).
	 * Absent means repeat, which keeps the sim and older callers on the
	 * always-repeat behaviour.
	 */
	shouldRepeat?(areaKey: string): boolean;
	/** A run in this area was won and paid. */
	onWon?(areaKey: string): void;
	/**
	 * Scales the prepare and recover phases (0006 §14): the seam for the later
	 * upgrade that shortens or removes them. Defaults to 1; 0 removes them.
	 * Read when a run starts and again when a saved run is replayed, so the
	 * upgrade must snapshot it into SavedRun before it can change mid-run.
	 */
	getPhaseMultiplier?(): number;
	/**
	 * Discipline's own factor (2^level, no Breakthrough), for Discipline's echo
	 * (0018, draft §3). Absent means 1, so the echo does nothing.
	 */
	getDisciplineFactor?(): number;
	/**
	 * Gives back part of an entry cost (haggling, 0018). Absent: addCharacterExp.
	 * Separate because a refund is the player's own EXP back, not EXP earned.
	 */
	refundCharacterExp?(amount: number): void;
	/** Knowledge's AP, combat and unlock effects (0012 §30). Absent: none, as in the sim */
	getKnowledgeEffects?(): { ap: number; combat: number; unlockWins: number };
	/** A bestiary record unlocked: a first defeat is banked, once ever (0007 §1) */
	onRecordUnlocked?(key: string): void;
	/** Draws run seeds ('spawns'); a run's own rolls derive from its seed */
	rng: Rng;
}

/** Where an AP cell stands for the player (0018). */
export type ApCellStatus =
	/** Every level bought */
	| 'maxed'
	/** Its next level can be bought once the AP is there */
	| 'open'
	/** The cell above it has no level yet */
	| 'locked'
	/** The other side of the active/passive choice was taken this journey */
	| 'excluded';

/** One cell of the AP grid as a view shows it. */
export interface ApCellView {
	id: string;
	name: string;
	description: string;
	column: ApColumn;
	row: number;
	level: number;
	maxLevel: number;
	/** AP for the next level; null once maxed */
	nextCost: number | null;
	status: ApCellStatus;
	/** status is 'open' and the unspent AP covers nextCost */
	affordable: boolean;
}

/** One permanent scaler (no level cap) as a view shows it. */
export interface ApScalerView {
	id: string;
	name: string;
	description: string;
	/** What opens it (ap-upgrades.yaml) */
	opens: ApScalerConfig['opens'];
	level: number;
	nextCost: number;
	open: boolean;
	affordable: boolean;
}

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
	/** Its story may be read: it has a kill and the story order is met (0021 §4) */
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
	/** The prose while the story is available, else null: blocked prose never leaves the manager */
	story: string | null;
	/** What it adds to the bestiary multiplier now (0.005 = +0.5%) */
	bonus: number;
}

/** What the owned AP upgrades and scalers add up to (0018, draft §2 "Stacking"). */
interface ApEffects {
	autoRetry: boolean;
	/** Level of auto-farm, and its two numbers (both 0 while unowned) */
	autoFarmLevel: number;
	farmEntries: number;
	farmDefeatLimit: number;
	entry: number;
	refundChance: number;
	refundShare: number;
	phase: number;
	statExp: number;
	unlockCompletionsAdd: number;
	favouredShareAdd: number;
	practiceInRun: number;
	holdRateAdd: number;
	clickedPhaseSeconds: number;
	research: number;
	recoverCutAdd: number;
	ap: number;
	/** Defeat recovery's extra time share × this (the scaler's decay^level; 1 at level 0) */
	defeatDecay: number;
}

/** The one enemy a jewelry piece falls from, or undefined if several can drop it. */
function soleSource({ source }: JewelryItem): string | undefined {
	if (source === 'zone-boss') return 'boss';
	if (source === 'roaming-boss') return ROAMING_BOSS_ID;
}

/** A run being played out: the saved part plus everything replayed from it. */
interface ActiveRun {
	saved: SavedRun;
	area: Area;
	enemies: AreaEnemy[];
	result: RunResult;
	/** Seconds into the run at which each fought fight ends */
	fightEnds: number[];
	/** Prepare ends (the first fight starts) here */
	prepareSeconds: number;
	/**
	 * The run ends here: the last fight's end plus recover (a won run), or for a
	 * stopped run, the stop plus recover. A lost run's end depends on the live
	 * defeat-recovery level: read it through endOf. Internal: a view must not show it (§14).
	 */
	totalSeconds: number;
	/** Length of a normal recover phase, for a win or a stop (a loss: see defeatRecoverOf) */
	recoverSeconds: number;
	/** Fights whose outcome has been applied */
	settled: number;
	/** getRunStatus's items per enemy id, for the first `done` fights: rolled once, not every tick */
	itemCounts?: { done: number; byId: ReadonlyMap<string, number> };
}

/** Where a run is: before its fights, in them, or after them. */
export type RunPhase = 'prepare' | 'fight' | 'recover';

/** Kills of one enemy type in the run in progress. */
export interface RunKill {
	/** Enemy key, `zone-1/enemy-2`: what isEnemyMet takes apart */
	key: string;
	id: string;
	/** The real name; every enemy killed has been met, so a view may show it */
	name: string;
	count: number;
	/** AP these kills earn, paid only if the run is won (rewards.ts) */
	ap: number;
	/**
	 * Items this run's kills of this enemy dropped, its chest pick included once
	 * the run is won. They reach home only if the run does: a defeat loses them.
	 */
	items: number;
}

/**
 * What the view shows of the run in progress, at its current elapsed second.
 * There is no run total: a run is resolved when it starts, so a total would
 * read as a timer and give the outcome away (0006 §14).
 */
export interface RunStatus {
	area: Area;
	elapsedSeconds: number;
	phase: RunPhase;
	/** The player stopped the run and is on the way home (0006 §15): recover with no chest */
	returning: boolean;
	/** The run was lost and its recovery is running: the log is frozen, nothing is paid (0021 §2) */
	defeated: boolean;
	/** Seconds left in the prepare or recover phase; null while fighting */
	phaseSecondsLeft: number | null;
	/** Full length of the prepare or recover phase, so a view can draw progress; null while fighting */
	phaseSecondsTotal: number | null;
	/** The fight being played, from 0; in recover, the last fight played (or the one stopped) */
	fightIndex: number;
	fights: number;
	/** Fights won so far */
	fightsBeaten: number;
	/**
	 * The enemy in the ring, null while preparing (not met yet). In recover it
	 * is the last enemy fought: the one just beaten, or the one that won.
	 */
	enemy: AreaEnemy | null;
	/**
	 * The player's ordinary hit against the enemy in the ring, as this run fights it
	 * (a pre-0023 run reads its own rules); null while preparing.
	 */
	damageRange: DamageSpan | null;
	/** The enemy's HP mid-fight, 0 once it is down, its max before the first blow */
	enemyHp: number;
	enemyMaxHp: number;
	/** The player's HP mid-fight */
	hp: number;
	maxHp: number;
	/** The blows landed so far in the current fight (in recover, the last fight's), oldest first */
	hits: readonly LogEntry[];
	/** Kills this run, by enemy type, in order of first kill */
	kills: readonly RunKill[];
	/**
	 * What the run's beaten enemies would pay in AP, multipliers included. Potential:
	 * it is paid only at a safe end of a won run (0006 §18), never mid-run.
	 */
	potentialAp: number;
}

/** How a finished run ended, for the past-runs list (0006 §18). */
export type PastRunResult = 'won' | 'died' | 'stopped';

/** One finished run, kept in memory only (not saved). */
export interface PastRun {
	areaKey: string;
	areaName: string;
	result: PastRunResult;
	/** AP this run actually paid, multipliers included; 0 for a stop or a defeat */
	ap: number;
	/** Names of the gear it brought home; absent if none */
	loot?: string[];
}

/** How many past runs the manager remembers. */
export const PAST_RUNS_KEPT = 5;

/** One finished fight of the run in progress, for the fight log. */
export interface RunLogFight {
	/** Position in the run, from 0 */
	index: number;
	/** The zone the run was in, which names the enemy (enemy ids repeat between zones) */
	zoneId: string;
	enemy: AreaEnemy;
	/** 'none' when the round cap ended it (counts as a death for the run) */
	winner: 'player' | 'enemy' | 'none';
	rounds: number;
	/** Player HP after the fight */
	hp: number;
	/** The action by action record: who hit, for how much, the target's HP after */
	log: readonly LogEntry[];
}

export class AdventureManager {
	/** At this journey's enemy levels, like `byKey` and `records`: setRetreatCount builds all three */
	private areas: Area[] = [];
	private byKey = new Map<string, Area>();
	/** The same areas with the former droppers, for replaying runs saved under rules 2 */
	private readonly preThemeByKey: Map<string, Area>;
	/** Those before enemy levels too, for replaying runs saved under rules 1 */
	private readonly preLevelByKey: Map<string, Area>;
	/** Those, with plain stat blocks too, for replaying runs saved before 0023 */
	private readonly legacyByKey: Map<string, Area>;
	/** The adventure config with no damage range: the rules a legacy run replays under */
	private readonly legacyAdventure: AdventureConfig;
	private readonly gearByKey: ReadonlyMap<string, GearItem>;
	private readonly gearByEnemy: ReadonlyMap<string, GearItem[]>;
	/** Who dropped what before rules 3, for the loot of runs saved then */
	private readonly preThemeGearByEnemy: ReadonlyMap<string, GearItem[]>;
	private readonly jewelry: JewelryConfig;
	private readonly jewelryByKey: Map<string, JewelryItem>;
	/** Boss key → the piece its first kill gives */
	private readonly jewelryPickups = new Map<string, JewelryItem>();
	private state: Omit<AdventureState, 'run' | 'metEnemies'> = emptyAdventureState();
	private met = new Set<string>();
	private active: ActiveRun | null = null;
	/** A saved run in an area this build doesn't know: kept and written back untouched */
	private unknownRun: SavedRun | null = null;
	/** The fights of the last run, kept after it ended in a death so the view can show why */
	private deathLog: RunLogFight[] = [];
	/** Win chance per area, kept while the player's combat block is unchanged */
	private readonly winChances = new Map<string, { player: string; chance: number }>();
	/** The last few finished runs, newest first. Not saved: a reload forgets them */
	private pastRuns: PastRun[] = [];
	// Bounded counters survive view changes without keeping hours of events.
	private session = { won: 0, stopped: 0, died: 0, kills: 0 };

	/** Gross AP earned since the window opened. Memory only, and spending never lowers it. */
	private sessionAp = 0;

	/** Forgets the journey log and the session's totals (hard reset). */
	clearSession(): void {
		this.pastRuns = [];
		this.session = { won: 0, stopped: 0, died: 0, kills: 0 };
		this.sessionAp = 0;
	}

	getSessionTotals() {
		return { ...this.session };
	}

	getSessionAp(): number {
		return this.sessionAp;
	}
	/** effects() folded over the owned cells; null after purchases change */
	private effectsCache: { base: ApEffects; echoShare: number } | null = null;

	/** Every bestiary record in number order, with its rank and prose */
	private records: {
		key: string;
		zoneId: string;
		zoneName: string;
		id: string;
		name: string;
		rank: BestiaryRank;
		story: string;
		combat: StatBlock;
		/** The level `combat`, `fighter` and `rewards` are read at */
		level: number | undefined;
		/** The enemy as it fights now, kind and offhand traits applied (0023) */
		fighter: Combatant;
		rewards: BestiarySheet;
	}[] = [];

	constructor(
		private readonly world: ZonesConfig,
		private readonly adventure: AdventureConfig,
		private readonly deps: AdventureDeps,
		private readonly apConfig: ApUpgradesConfig = loadApUpgrades(),
		private readonly gear: GearConfig = loadGear()
	) {
		this.gearByKey = new Map(gear.items.map((item) => [gearKey(item), item]));
		this.gearByEnemy = gearPools(gear);
		const formerGear = preThemeGear(gear);
		this.preThemeGearByEnemy = gearPools(formerGear);
		this.jewelry = loadJewelry(world);
		this.jewelryByKey = new Map(this.jewelry.items.map((item) => [item.id, item]));
		for (const item of this.jewelry.items.filter((item) => item.firstKill)) {
			const boss = item.source === 'roaming-boss' ? ROAMING_BOSS_ID : 'boss';
			this.jewelryPickups.set(enemyKey(item.zone, boss), item);
		}
		const formerRules = { gear: formerGear, adventure };
		this.preThemeByKey = new Map(worldAreas(world, formerRules).map((a) => [a.key, a]));
		const preLevel = preLevelWorld(world);
		this.preLevelByKey = new Map(worldAreas(preLevel, formerRules).map((a) => [a.key, a]));
		this.legacyByKey = new Map(worldAreas(preLevel).map((a) => [a.key, a]));
		this.legacyAdventure = {
			...adventure,
			combat: { ...adventure.combat, damage: { ...adventure.combat.damage, range: 0 } }
		};
		this.setRetreatCount(0);
	}

	/**
	 * Builds the areas and bestiary records at the enemy levels of this many
	 * retreats (0006 §8c). Call it before `load`, which replays a saved run.
	 */
	setRetreatCount(retreatCount: number): void {
		const { adventure } = this;
		const world = worldAtRetreat(this.world, retreatCount);
		this.areas = worldAreas(world, { gear: this.gear, adventure });
		this.byKey = new Map(this.areas.map((a) => [a.key, a]));
		this.winChances.clear();
		this.records = world.zones.flatMap((zone) =>
			[
				...Object.entries(zone.enemies).map(([id, e]) => ({
					id,
					name: e.name,
					story: e.story,
					rank: 'regular' as BestiaryRank,
					source: e,
					drop: handDrop(this.gear, zone.id, id)
				})),
				{
					id: 'boss',
					name: zone.boss.name,
					story: zone.boss.story,
					rank: 'boss' as BestiaryRank,
					source: zone.boss,
					drop: undefined
				},
				{
					id: ROAMING_BOSS_ID,
					name: zone.roamingBoss.name,
					story: zone.roamingBoss.story,
					rank: 'roamingBoss' as BestiaryRank,
					source: zone.roamingBoss,
					drop: undefined
				}
			].map(({ source: levelOne, drop, ...r }) => {
				const level = lowestLevel(zone, r.id);
				const source = enemyAtLevel(levelOne, level, world.rules.enemyLevels);
				return {
					...r,
					level,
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

	getAreas(): readonly Area[] {
		return this.areas;
	}

	getArea(key: string): Area | undefined {
		return this.byKey.get(key);
	}

	/** The zones in order, each with its name, description and areas, for the area list */
	getZones(): { id: string; name: string; description?: string; areas: Area[] }[] {
		return this.world.zones.map((zone, i) => ({
			id: zone.id,
			name: zone.name,
			description: zone.description,
			areas: this.areas.filter((a) => a.zoneIndex === i)
		}));
	}

	/**
	 * What opens a locked area: wins of the area before it, or one win of the
	 * previous zone's boss area for a zone's first. Null for the first area
	 * of the world and for unknown keys.
	 */
	getUnlockRequirement(key: string): { previous: Area; wins: number } | null {
		const area = this.byKey.get(key);
		const index = area ? this.areas.indexOf(area) : -1;
		if (!area || index <= 0) return null;
		const wins = area.areaIndex === 0 ? 1 : this.getUnlockCompletions();
		return { previous: this.areas[index - 1], wins };
	}

	/**
	 * Whether a zone is open to the player: zone 1 always, a later zone once
	 * its area 1 is (0006 §14). A view shows a closed zone as "???".
	 */
	isZoneOpen(zoneId: string): boolean {
		const first = this.areas.find((a) => a.zoneId === zoneId && a.areaIndex === 0);
		return first !== undefined && this.isUnlocked(first.key);
	}

	/** The areas of a zone that are open, in order (empty for a closed or unknown zone). */
	getOpenAreas(zoneId: string): Area[] {
		return this.areas.filter((a) => a.zoneId === zoneId && this.isUnlocked(a.key));
	}

	/** Whether the player has met this enemy: its fight has started in a run (saved). */
	isEnemyMet(zoneId: string, enemyId: string): boolean {
		return this.met.has(enemyKey(zoneId, enemyId));
	}

	/** The enemy's name once met, else "???": views never hold the rule (0006 §14). */
	getEnemyName(zoneId: string, enemy: { id: string; name: string }): string {
		return this.isEnemyMet(zoneId, enemy.id) ? enemy.name : UNMET_ENEMY_NAME;
	}

	getCompletions(key: string): number {
		return this.state.areaCompletions[key] ?? 0;
	}

	/** Wins this journey and lifetime bestiary kills, including partial runs. */
	getRetreatProgress() {
		return {
			wins: Object.values(this.state.areaCompletions).reduce((sum, n) => sum + n, 0),
			kills: Object.values(this.state.defeats).reduce((sum, n) => sum + n, 0)
		};
	}

	getAp(): number {
		return this.state.ap;
	}

	getSelectedArea(): string | null {
		return this.state.selectedArea;
	}

	isRunning(): boolean {
		return this.active !== null;
	}

	/**
	 * Area 1 of zone 1 is always open. Each later area opens after
	 * areaUnlockCompletions wins of the one before it, and a zone's area 1
	 * after its previous zone's boss falls once: a won area-5 run (0006 §8a).
	 */
	isUnlocked(key: string): boolean {
		const area = this.byKey.get(key);
		if (!area) return false;
		const { openZones } = this.world.rules;
		if (openZones !== undefined && area.zoneIndex >= openZones) return false;
		const index = this.areas.indexOf(area);
		if (index === 0) return true;
		const req = this.getUnlockRequirement(key)!;
		return this.getCompletions(req.previous.key) >= req.wins;
	}

	/**
	 * Character EXP to set out for this area now (0006 §8b, 0018): the area's
	 * base × powerMultiplier^(level−1) × Discipline, grown by its victories this
	 * journey, (1 + perVictory × wins)^exponent (an area may override the rule),
	 * then discounted by AP upgrades.
	 */
	getEntryCost(key: string): number {
		return this.entryCostAt(key, this.getCompletions(key));
	}

	/** getEntryCost with this many victories in the area */
	private entryCostAt(key: string, completions: number): number {
		const area = this.byKey.get(key);
		if (!area) return Infinity;
		const { perVictory, exponent } = area.entryScaling;
		const victories = (1 + perVictory * completions) ** exponent;
		return area.entryCharExp * this.deps.getCharExpMultiplier() * victories * this.effects().entry;
	}

	canStart(key: string): boolean {
		// A defeat holds the slot until its recovery ends, for any caller (0021 §2)
		return (
			!this.isRecovering() &&
			this.isUnlocked(key) &&
			this.deps.getCharacterExp() >= this.getEntryCost(key)
		);
	}

	/**
	 * Pays the entry cost and starts a run, replacing any run in progress (its
	 * entry cost is gone, like a retreat from a fight).
	 * @returns false if the area is locked, unknown or unaffordable
	 */
	start(key: string): boolean {
		if (!this.canStart(key)) return false;
		const area = this.byKey.get(key)!;
		this.deps.spendCharacterExp(this.getEntryCost(key));
		this.state.selectedArea = key;
		this.unknownRun = null;
		this.deathLog = [];
		const player = this.getPlayerCombatant();
		const saved: SavedRun = {
			area: key,
			seed: Math.floor(this.deps.rng.next('spawns') * 2 ** 32),
			elapsedSeconds: 0,
			player,
			rules: COMBAT_RULES,
			secondsPerRound: roundSeconds(player.speed, this.adventure.time)
		};
		// Snapshot only when an upgrade changes it, so an unchanged run saves as before
		const phase = this.effects().phase;
		if (phase !== 1) saved.phaseMultiplier = (this.deps.getPhaseMultiplier?.() ?? 1) * phase;
		const roaming = this.roamingChanceIn(area);
		if (roaming > 0) saved.roamingBossChance = roaming;
		const { dropChance } = this.wornJewelry().economy;
		if (dropChance > 0) saved.dropBonus = dropChance;
		this.active = this.replay(area, saved);
		this.noteMet(this.active);
		return true;
	}

	/** Per-fight chance of the zone's roaming boss: 0 until its zone boss falls this journey. */
	private roamingChanceIn(area: Area): number {
		// The boss is the last fight of its area, so a win there is a boss beaten
		const beaten = this.areas.some(
			(a) => a.zoneId === area.zoneId && a.boss && this.getCompletions(a.key) > 0
		);
		return beaten ? this.world.rules.roamingBossChance : 0;
	}

	/**
	 * The player stops the run (0006 §15). Only mid-fight (operator,
	 * 2026-12-15): it turns for home, the fight in progress is dropped and the
	 * recover phase starts now; when it ends the player is home with the stat
	 * EXP already paid, and the chest, character EXP and AP are forfeit. Runs
	 * don't repeat after it. Outside the fights it does nothing: while
	 * preparing there is nothing to stop yet, and while recovering (a won run,
	 * or a stop) the player is already on the way home. With no run going it
	 * clears what the last one left (a death's log).
	 * @returns whether a run turned for home
	 */
	stop(): boolean {
		const run = this.active;
		if (!run) {
			this.abandon();
			return false;
		}
		if (this.isStopped(run)) return false;
		const elapsed = run.saved.elapsedSeconds;
		if (elapsed < run.prepareSeconds || elapsed >= run.fightEnds[run.fightEnds.length - 1]) {
			return false;
		}
		run.saved.stoppedAt = elapsed;
		this.applyStop(run);
		return true;
	}

	/**
	 * Drops the run in progress on the spot, with its entry cost and unpaid
	 * rewards, and what the last run left (a death's log, an unknown area's
	 * run). A Library action waits until the player is home (operator,
	 * 2026-12-15), so in play it only ever clears those leftovers.
	 */
	abandon(): void {
		this.active = null;
		this.deathLog = [];
		this.unknownRun = null;
	}

	/** Runs that ended in a death, ever */
	getDeaths(): number {
		return this.state.deaths;
	}

	/**
	 * Plays `seconds` of game time. A finished run pays out and the next one
	 * starts in the same area, carrying the leftover time; a death counts at its
	 * fatal fight and recovers for longer before the slot is released, an
	 * unaffordable entry stops the repeats, and
	 * with repeating off the run that just paid is the last.
	 */
	advance(seconds: number): void {
		let left = Math.max(0, seconds);
		while (this.active && left > 0) {
			const run = this.active;
			// Stop at the boundary so a large tick carries all its remaining
			// time through shortened recovery, just like many small ticks.
			const fightsEnd = run.fightEnds[run.fightEnds.length - 1];
			const cut = this.effects().recoverCutAdd;
			const split =
				cut > 0 && run.result.won && !this.isStopped(run) && run.saved.elapsedSeconds < fightsEnd;
			const total = this.endOf(run);
			const end = split ? fightsEnd : total;
			// Never negative: a defeat-recovery level bought mid-recovery can pull
			// the end below the time already spent
			const step = Math.max(0, Math.min(left, end - run.saved.elapsedSeconds));
			run.saved.elapsedSeconds += step;
			left -= step;
			this.noteMet(run);
			this.settle(run);
			if (cut && this.canShortenRecovery(run)) {
				run.saved.elapsedSeconds = Math.max(
					run.saved.elapsedSeconds,
					fightsEnd + cut * run.recoverSeconds
				);
			}
			if (run.saved.elapsedSeconds < this.endOf(run)) continue;
			this.finish(run);
		}
	}

	/**
	 * The run in progress as it stands at its elapsed second, or null. Fights
	 * play round by round, `secondsPerRound` apart, and a round's blows land
	 * evenly within it (see blowSeconds), so a fight's killing blow lands before
	 * the fight ends and the enemy stays down for the rest of that round.
	 */
	getRunStatus(): RunStatus | null {
		const run = this.active;
		if (!run) return null;
		const elapsed = run.saved.elapsedSeconds;
		// Fights stand still at the stop: the one in progress shows as it was
		const clock = this.clockOf(run);
		const returning = this.isStopped(run) && elapsed >= run.saved.stoppedAt!;
		const total = this.endOf(run);
		const played = run.result.fights.length;
		const done = run.fightEnds.filter((end) => end <= clock).length;
		const phase: RunPhase = returning
			? 'recover'
			: elapsed < run.prepareSeconds
				? 'prepare'
				: done < played
					? 'fight'
					: 'recover';
		const defeated = phase === 'recover' && !returning && !run.result.won;
		const index = phase === 'prepare' ? 0 : done < played ? done : played - 1;
		const fight = run.result.fights[index];
		const enemy = phase === 'prepare' ? null : run.enemies[index];
		const startHp = index > 0 ? run.result.fights[index - 1].playerHp : run.saved.player.maxHp;

		let hits: LogEntry[] = [];
		if (phase !== 'prepare') {
			const start = index > 0 ? run.fightEnds[index - 1] : run.prepareSeconds;
			hits = fight.log.filter(
				(entry) =>
					(phase === 'recover' && !returning) ||
					this.blowSeconds(fight.log, entry, start, run.saved.secondsPerRound) <= clock
			);
		}
		const lastHit = (actor: LogEntry['actor']) => hits.findLast((entry) => entry.actor === actor);

		const kills = new Map<string, RunKill>();
		for (let i = 0; i < done; i++) {
			if (run.result.fights[i].winner !== 'player') continue;
			const key = enemyKey(run.area.zoneId, run.enemies[i].id);
			const kill = kills.get(key) ?? {
				key,
				id: run.enemies[i].id,
				name: run.enemies[i].name,
				count: 0,
				ap: 0,
				items: 0
			};
			kill.count++;
			kill.ap += run.enemies[i].rewards.ap;
			kills.set(key, kill);
		}
		const items = this.itemsByEnemy(run, done);
		for (const kill of kills.values()) kill.items = items.get(kill.id) ?? 0;

		return {
			area: run.area,
			elapsedSeconds: elapsed,
			phase,
			returning,
			defeated,
			phaseSecondsLeft:
				phase === 'prepare'
					? run.prepareSeconds - elapsed
					: phase === 'recover'
						? Math.max(0, total - elapsed)
						: null,
			phaseSecondsTotal:
				phase === 'prepare'
					? run.prepareSeconds
					: phase === 'recover'
						? defeated
							? this.defeatRecoverOf(run)
							: run.recoverSeconds
						: null,
			fightIndex: index,
			fights: this.adventure.run.fights,
			fightsBeaten: run.result.fights.slice(0, done).filter((f) => f.winner === 'player').length,
			enemy,
			damageRange: enemy
				? this.spanOf(
						run.saved.player,
						enemy,
						run.saved.rules ? this.adventure : this.legacyAdventure
					)
				: null,
			enemyMaxHp: enemy ? enemy.maxHp : 0,
			enemyHp: enemy ? (lastHit('player')?.targetHp ?? enemy.maxHp) : 0,
			hp: phase === 'prepare' ? run.saved.player.maxHp : (lastHit('enemy')?.targetHp ?? startHp),
			maxHp: run.saved.player.maxHp,
			hits,
			kills: [...kills.values()],
			potentialAp: [...kills.values()].reduce((sum, k) => sum + k.ap, 0) * this.getApMultiplier()
		};
	}

	/**
	 * Damage range of one ordinary hit of `attacker` on `defender` under the given
	 * rules: before the defender's offhand (block, parry, deflect) and round buffs,
	 * so a shielded target takes less than this on the hits it defends.
	 */
	private spanOf(
		attacker: Combatant,
		defender: Combatant,
		adventure: AdventureConfig = this.adventure
	): DamageSpan {
		const { min, max } = damageRange(attacker, defender, adventure.combat);
		return { low: min, high: max };
	}

	/**
	 * Game seconds from the run's start to its end (recover included if won), or null
	 * with no run. For tests and the sim only: a view must not show it, since
	 * it reads as a fixed timer and gives the outcome away (0006 §14).
	 */
	getRunEndSeconds(): number | null {
		return this.active ? this.endOf(this.active) : null;
	}

	/**
	 * The fights of the run in progress that have finished, oldest first. Only
	 * fights whose end time has passed, so a view never shows the outcome of
	 * the fight still being played. With no run: the run that ended in a death,
	 * through the fatal fight, until the next start or stop (empty otherwise).
	 * Not saved: a reload forgets it.
	 */
	getRunLog(): RunLogFight[] {
		const run = this.active;
		if (!run) return this.deathLog;
		const clock = this.clockOf(run);
		const done = run.fightEnds.filter((end) => end <= clock).length;
		return this.logOf(run, done);
	}

	/** The last few finished runs, newest first, kept in memory only (0006 §18) */
	getPastRuns(): readonly PastRun[] {
		return this.pastRuns;
	}

	private recordRun(run: ActiveRun, result: PastRunResult, ap = 0, loot: string[] = []): void {
		this.session[result]++;
		this.sessionAp += ap;
		this.pastRuns = [
			{
				areaKey: run.area.key,
				areaName: run.area.name,
				result,
				ap,
				...(loot.length > 0 && { loot })
			},
			...this.pastRuns
		].slice(0, PAST_RUNS_KEPT);
	}

	/**
	 * A rough AP for one full run of an area (0006 §18): the lineup's mean AP per
	 * fight (spawn weights; the boss area's last fight is the boss; the roaming
	 * boss by its odds, once it roams) times the AP multiplier now. A guide, not a promise: it assumes the run is won. 0 for an
	 * unknown area.
	 */
	getExpectedRunAp(key: string): number {
		const area = this.byKey.get(key);
		if (!area) return 0;
		const weight = area.spawns.reduce((sum, s) => sum + s.weight, 0);
		const mean =
			weight > 0
				? area.spawns.reduce((sum, s) => sum + s.value.rewards.ap * s.weight, 0) / weight
				: 0;
		const { fights } = this.adventure.run;
		const ordinary = area.boss ? fights - 1 : fights;
		const roaming =
			roamingRunChance(this.roamingChanceIn(area), ordinary) * (area.roamingBoss.rewards.ap - mean);
		return (mean * ordinary + roaming + (area.boss?.rewards.ap ?? 0)) * this.getApMultiplier();
	}

	/**
	 * Seconds into the run at which a blow lands: the i-th of n blows of a round
	 * at the round's start + (i+1)/(n+1) of it, so a round's blows never wait for
	 * its end. Display only: fight ends, and so run length, don't depend on it.
	 */
	private blowSeconds(
		log: readonly LogEntry[],
		entry: LogEntry,
		fightStart: number,
		secondsPerRound: number
	): number {
		const inRound = log.filter((e) => e.round === entry.round);
		const i = inRound.indexOf(entry);

		return fightStart + (entry.round - 1 + (i + 1) / (inRound.length + 1)) * secondsPerRound;
	}

	private logOf(run: ActiveRun, fights: number): RunLogFight[] {
		return run.result.fights.slice(0, fights).map((fight, index) => ({
			index,
			zoneId: run.area.zoneId,
			enemy: run.enemies[index],
			winner: fight.winner,
			rounds: fight.rounds,
			hp: fight.playerHp,
			log: fight.log
		}));
	}

	/**
	 * Chance (0 to 1) that a run here is won with the player's current stats:
	 * a seeded Monte Carlo of adventure.estimate.winChanceRuns runs from the
	 * same combat code the simulator uses (0006 §9a). Memoized per area on the
	 * player's combat block, so a view may call it every tick and it only
	 * recomputes after a stat changes. 0 for an unknown area.
	 */
	getWinChance(key: string): number {
		const area = this.byKey.get(key);
		if (!area) return 0;
		const player = this.getPlayerCombatant();
		const roaming = this.roamingChanceIn(area);
		// The whole block (kind, range, offhand), the rules and the roaming boss: any change recomputes
		const id = JSON.stringify([COMBAT_RULES, roaming, player]);
		const cached = this.winChances.get(key);
		if (cached?.player === id) return cached.chance;
		// A fixed seed per area keeps the readout steady between recomputes
		const seed = this.areas.indexOf(area) + 1;
		const { winRate } = expectedRun(
			player,
			areaLineup(area, this.adventure.run.fights, roaming),
			seed,
			this.adventure,
			this.adventure.estimate.winChanceRuns
		);
		this.winChances.set(key, { player: id, chance: winRate });
		return winRate;
	}

	/**
	 * Pays the stat EXP of every won fight that has ended by now, which a death
	 * keeps (0006 §8a). A lost fight pays nothing but counts the defeat.
	 */
	private settle(run: ActiveRun): void {
		const clock = this.clockOf(run);
		while (run.settled < run.fightEnds.length && run.fightEnds[run.settled] <= clock) {
			if (run.result.fights[run.settled].winner === 'player') {
				this.session.kills++;
				this.payKill(run.area, run.enemies[run.settled]);
			} else if (!this.isStopped(run)) {
				// The fatal fight: the defeat counts once, here, and recovery runs on. A reload
				// replays with these fights already settled, so it never counts twice (0021 save contract)
				this.state.deaths++;
				this.recordRun(run, 'died');
			}
			run.settled++;
		}
	}

	/** Marks every enemy whose fight has started as met (0006 §14). */
	private noteMet(run: ActiveRun): void {
		for (let i = 0; i < run.result.fights.length; i++) {
			const start = i === 0 ? run.prepareSeconds : run.fightEnds[i - 1];
			if (start > this.clockOf(run)) return;
			this.met.add(enemyKey(run.area.zoneId, run.enemies[i].id));
		}
	}

	/**
	 * A kill: counts the defeat for the bestiary (deaths included, 0007) and pays
	 * its stat EXP, split by the area's favoured share (well rounded lowers it)
	 * and scaled by Second Wind, the AP upgrades and the bestiary bonus.
	 */
	private payKill(area: Area, enemy: AreaEnemy): void {
		const key = enemyKey(area.zoneId, enemy.id);
		this.state.defeats[key] = (this.state.defeats[key] ?? 0) + 1;
		const multiplier =
			this.deps.getStatExpMultiplier() *
			this.effects().statExp *
			this.getBestiaryMultiplier() *
			(1 + this.wornJewelry().economy.statExp);
		const total = PHYSICAL_STATS.reduce((sum, s) => sum + (enemy.rewards.statExp[s] ?? 0), 0);
		const split = splitStatExp(total, area.favouredStats, this.getFavouredShare());
		for (const stat of PHYSICAL_STATS) {
			const amount = split[stat] ?? 0;
			if (amount > 0) this.deps.addStatExp(stat, amount * multiplier);
		}
		this.trainEquipped(total);
	}

	/**
	 * The run is over (a win's recover phase, a defeat's recovery, or a stopped
	 * run's trip home): pay a win, or release the slot on a death or the stop.
	 */
	private finish(run: ActiveRun): void {
		if (this.isStopped(run)) {
			// Home safe with what the kills dropped; the chest, character EXP and AP stay behind
			this.recordRun(run, 'stopped', 0, this.collectLoot(run));
			this.active = null;
			this.unlockRecords();
			this.deps.onStopped('stopped');
			return;
		}
		if (run.result.won) {
			this.complete(run);
			return;
		}
		// Recovery is over. The defeat was counted at the fatal fight; the run's character EXP
		// and AP were never paid and the entry cost is forfeit
		this.deathLog = this.logOf(run, run.result.fights.length);
		this.active = null;
		this.deps.onStopped('death');
	}

	/**
	 * Pays a won run, then starts the next one if repeating is on: stops as
	 * 'unaffordable' if it can't be paid for, or as 'finished' if repeating is off.
	 */
	private complete(run: ActiveRun): void {
		this.deps.addCharacterExp(this.wonCharExp(run));
		const refund = this.refundOf(run);
		if (refund > 0) (this.deps.refundCharacterExp ?? this.deps.addCharacterExp)(refund);
		let ap = 0;
		for (const enemy of run.enemies) ap += enemy.rewards.ap;
		const earned = ap * this.getApMultiplier();
		this.earnAp(earned);
		this.state.areaCompletions[run.saved.area] = this.getCompletions(run.saved.area) + 1;
		this.recordRun(
			run,
			'won',
			Number.isFinite(earned) ? Math.max(0, earned) : 0,
			this.collectLoot(run)
		);
		this.active = null;
		this.unlockRecords();
		this.deps.onWon?.(run.saved.area);
		if (this.deps.shouldRepeat && !this.deps.shouldRepeat(run.saved.area)) {
			this.deps.onStopped('finished');
			return;
		}
		if (!this.start(run.saved.area)) this.deps.onStopped('unaffordable');
	}

	/** Rebuilds a run from its saved part: the same seed gives the same lineup and fights. */
	private replay(current: Area, saved: SavedRun): ActiveRun {
		// A run fights the enemies it was paid to fight. No rules field (before 0023): plain
		// enemies and no range. Before enemy levels: the retired strengths and stat EXP.
		// Before the item themes: enemies fighting with what they used to drop
		const legacy = !saved.rules;
		const older = legacy
			? this.legacyByKey
			: saved.rules! < ENEMY_LEVEL_RULES
				? this.preLevelByKey
				: saved.rules! < ITEM_THEME_RULES
					? this.preThemeByKey
					: null;
		const area = older?.get(current.key) ?? current;
		const adventure = legacy ? this.legacyAdventure : this.adventure;
		const rng = createSeededRng(saved.seed);
		const enemies = areaLineup(area, adventure.run.fights, saved.roamingBossChance)(rng);
		const result = resolveRun(saved.player, enemies, rng, adventure);
		const time = this.adventure.time;
		const speeds = { player: saved.player.speed, enemyMean: area.meanEnemySpeed };
		const multiplier = saved.phaseMultiplier ?? this.deps.getPhaseMultiplier?.() ?? 1;
		const prepare = prepareSeconds(speeds, time, multiplier);
		let t = prepare;
		const fightEnds = result.fights.map((fight) => {
			t += fight.rounds * saved.secondsPerRound;
			return t;
		});
		const recover = recoverSeconds(speeds, time, multiplier);
		const run: ActiveRun = {
			saved,
			area,
			enemies,
			result,
			fightEnds,
			prepareSeconds: prepare,
			// A lost run's end is live (endOf): the scaler may be bought mid-recovery
			totalSeconds: t + recover,
			recoverSeconds: recover,
			settled: 0
		};
		if (this.isStopped(run)) {
			// A fatal fight that ended before the stop (the timeline changed between
			// builds) is a death: the stop never happened
			if (!result.won && t <= saved.stoppedAt!) saved.stoppedAt = null;
			else this.applyStop(run);
		}
		// Fights that ended before the save (or the stop) were paid before it
		run.settled = fightEnds.filter((end) => end <= this.clockOf(run)).length;
		return run;
	}

	/** A lost run's recovery: a return stretched by the penalty, which the scaler decays (0021 §6) */
	private defeatRecoverOf(run: ActiveRun): number {
		return (
			run.recoverSeconds *
			(1 + this.adventure.time.defeatRecover.extraShare * this.effects().defeatDecay)
		);
	}

	/**
	 * Where the run ends. A lost, unstopped run ends one defeat recovery after its last
	 * fight, read live so the saved seed and elapsed seconds are all a reload needs.
	 */
	private endOf(run: ActiveRun): number {
		if (run.result.won || this.isStopped(run)) return run.totalSeconds;
		return run.fightEnds[run.fightEnds.length - 1] + this.defeatRecoverOf(run);
	}

	/** Whether a lost run is recovering: it holds the idle slot and can't be restarted or stopped */
	isRecovering(): boolean {
		const run = this.active;
		return (
			run !== null &&
			!run.result.won &&
			!this.isStopped(run) &&
			run.saved.elapsedSeconds >= run.fightEnds[run.fightEnds.length - 1]
		);
	}

	private isStopped(run: ActiveRun): boolean {
		return run.saved.stoppedAt !== undefined && run.saved.stoppedAt !== null;
	}

	/** The second the run's fights are at: the elapsed second, held at the stop once stopped. */
	private clockOf(run: ActiveRun): number {
		const { elapsedSeconds, stoppedAt } = run.saved;
		return this.isStopped(run) ? Math.min(elapsedSeconds, stoppedAt!) : elapsedSeconds;
	}

	/** The run now ends one recover phase after the stop. */
	private applyStop(run: ActiveRun): void {
		run.totalSeconds = run.saved.stoppedAt! + run.recoverSeconds;
	}

	// -------------------------------------------------------------------------
	// AP upgrades (design 0018, draft ap-upgrades-and-bestiary §2-§4)
	// -------------------------------------------------------------------------

	/** AP earned this journey, after the AP multipliers: the retreat's AP gate (0018) */
	getJourneyAp(): number {
		return this.state.journeyAp;
	}

	/** Whether the AP page is open: the first AP has been earned (kept through retreats) */
	isApUnlocked(): boolean {
		return this.state.apUnlocked;
	}

	/** Level of an AP cell or scaler this journey (0 if unknown) */
	getApUpgradeLevel(id: string): number {
		return this.state.apUpgrades[id] ?? 0;
	}

	/** Whether auto-retry is bought this journey (a supplies cell): the toggle shows only then (0018) */
	hasAutoRetry(): boolean {
		return this.effects().autoRetry;
	}

	/** Auto-farm this journey: its level, and the numbers its cell carries (0018) */
	getAutoFarm(): { level: number; entries: number; defeatLimit: number } {
		const { autoFarmLevel, farmEntries, farmDefeatLimit } = this.effects();
		return { level: autoFarmLevel, entries: farmEntries, defeatLimit: farmDefeatLimit };
	}

	/**
	 * The side of the active/passive choice taken this journey: the exclusive
	 * column with a level in its exclusive rows, or null before the choice.
	 */
	getExclusiveSide(): ApColumn | null {
		const { rows, columns } = this.apConfig.grid.exclusive;
		return (
			columns.find((column) =>
				Object.entries(this.apConfig.cells).some(
					([id, cell]) =>
						cell.column === column && rows.includes(cell.row) && this.getApUpgradeLevel(id) > 0
				)
			) ?? null
		);
	}

	/** The grid's cells in column order, then top to bottom, with what a view needs */
	getApGrid(): ApCellView[] {
		const order = this.apConfig.grid.columns;
		return Object.entries(this.apConfig.cells)
			.sort(([, a], [, b]) => order.indexOf(a.column) - order.indexOf(b.column) || a.row - b.row)
			.map(([id, cell]) => {
				const level = this.getApUpgradeLevel(id);
				const maxLevel = cell.costs.length;
				const nextCost = level < maxLevel ? cell.costs[level] : null;
				const status = this.cellStatus(id, cell);
				return {
					id,
					name: cell.name,
					description: cell.description,
					column: cell.column,
					row: cell.row,
					level,
					maxLevel,
					nextCost,
					status,
					affordable: status === 'open' && nextCost !== null && this.state.ap >= nextCost
				};
			});
	}

	/** The permanent scalers, in YAML order */
	getApScalers(): ApScalerView[] {
		return Object.entries(this.apConfig.scalers).map(([id, scaler]) => {
			const level = this.getApUpgradeLevel(id);
			const nextCost = this.scalerCost(scaler, level);
			const open = this.isScalerOpen(id, scaler);
			return {
				id,
				name: scaler.name,
				description: scaler.description,
				opens: scaler.opens,
				level,
				nextCost,
				open,
				affordable: open && this.state.ap >= nextCost
			};
		});
	}

	/**
	 * A column is complete when every cell in it that the active/passive choice
	 * hasn't locked out is at its maximum; `grid` when every column is (0018).
	 */
	isColumnComplete(column: ApColumn | 'grid'): boolean {
		if (column === 'grid') return this.apConfig.grid.columns.every((c) => this.isColumnComplete(c));
		return Object.entries(this.apConfig.cells).every(
			([id, cell]) =>
				cell.column !== column ||
				this.cellStatus(id, cell) === 'excluded' ||
				this.getApUpgradeLevel(id) >= cell.costs.length
		);
	}

	/** AP for the next level of a cell or scaler; null for an unknown or maxed cell */
	getApUpgradeCost(id: string): number | null {
		const cell = this.apConfig.cells[id];
		if (cell) {
			const level = this.getApUpgradeLevel(id);
			return level < cell.costs.length ? cell.costs[level] : null;
		}
		const scaler = this.apConfig.scalers[id];
		return scaler ? this.scalerCost(scaler, this.getApUpgradeLevel(id)) : null;
	}

	/** Whether the next level of a cell or scaler can be bought now */
	canBuyApUpgrade(id: string): boolean {
		const cost = this.getApUpgradeCost(id);
		if (cost === null || this.state.ap < cost) return false;
		const cell = this.apConfig.cells[id];
		if (cell) return this.cellStatus(id, cell) === 'open';
		return this.isScalerOpen(id, this.apConfig.scalers[id]);
	}

	/**
	 * Buys the next level of a cell or scaler with unspent AP.
	 * @returns false if it is unknown, maxed, not open yet or unaffordable
	 */
	buyApUpgrade(id: string): boolean {
		if (!this.canBuyApUpgrade(id)) return false;
		this.state.ap -= this.getApUpgradeCost(id)!;
		this.state.apUpgrades[id] = this.getApUpgradeLevel(id) + 1;
		this.invalidateEffects();
		return true;
	}

	/** Practice EXP multiplier while a run is going (elbow grease, in the zone) */
	getPracticeInRunMultiplier(): number {
		return this.effects().practiceInRun;
	}

	/** Research EXP multiplier (quiet study, deep study) */
	getResearchMultiplier(): number {
		return this.effects().research;
	}

	/** Extra hold clicks a second (steady hand) */
	getHoldRateBonus(): number {
		return this.effects().holdRateAdd;
	}

	/** Wins of an area that open the next one (shortcuts and knowledge lower it; at least 1) */
	getUnlockCompletions(): number {
		return Math.max(
			1,
			this.world.rules.areaUnlockCompletions +
				this.effects().unlockCompletionsAdd -
				(this.deps.getKnowledgeEffects?.().unlockWins ?? 0)
		);
	}

	/** The favoured stats' share of a kill's stat EXP (well rounded lowers it) */
	getFavouredShare(): number {
		return Math.min(
			1,
			Math.max(0, this.world.rules.favouredShare + this.effects().favouredShareAdd)
		);
	}

	/** Adventure stat EXP multiplier from AP upgrades and Discipline's echo (not the bestiary) */
	getApStatExpMultiplier(): number {
		return this.effects().statExp;
	}

	/** Multiplier on AP as it is earned: bounty × the bestiary bonus × knowledge */
	getApMultiplier(): number {
		return (
			this.effects().ap * this.getBestiaryMultiplier() * (this.deps.getKnowledgeEffects?.().ap ?? 1)
		);
	}

	/** AP travel modifiers for callers calculating a run without playing its timeline. */
	getApTravelEffects() {
		const { phase, clickedPhaseSeconds, recoverCutAdd, defeatDecay } = this.effects();
		return { phase, clickedPhaseSeconds, recoverCutAdd, defeatDecay };
	}

	/**
	 * Quick march (0018): a Practice click while preparing or returning home skips
	 * a fixed amount without spilling into the next phase. The run just plays
	 * on, so the timeline and the save are unchanged.
	 * @returns whether it skipped anything
	 */
	hurryPhase(): boolean {
		const run = this.active;
		const seconds = this.effects().clickedPhaseSeconds;
		if (!run || seconds <= 0) return false;
		const elapsed = run.saved.elapsedSeconds;
		const fightsEnd = this.isStopped(run)
			? run.saved.stoppedAt!
			: run.fightEnds[run.fightEnds.length - 1];
		// Quick march never shortens a defeat's recovery (0021 §6)
		const left =
			elapsed < run.prepareSeconds
				? run.prepareSeconds - elapsed
				: elapsed >= fightsEnd && (run.result.won || this.isStopped(run))
					? run.totalSeconds - elapsed
					: 0;
		if (left <= 0) return false;
		this.advance(Math.min(left, seconds));
		return true;
	}

	/**
	 * The retreat (0018, 0012 §2): unspent AP, every AP purchase, journey AP and
	 * each area's victories reset, any run is dropped and items lock (0024 §2).
	 * The bestiary, met enemies, deaths, items and the AP page's unlock are kept.
	 */
	resetJourney(): void {
		this.abandon();
		this.state.ap = 0;
		this.state.journeyAp = 0;
		this.state.apUpgrades = {};
		this.invalidateEffects();
		this.state.areaCompletions = {};
		this.state.selectedArea = null;
		this.lockItems();
	}

	/**
	 * Every owned item but a charm locks until it drops again, and is taken off;
	 * gear also loses part of its mastery (0024 §2, §6). Unknown items stay as they are.
	 */
	private lockItems(): void {
		for (const item of this.gear.items) {
			const saved = this.state.items[gearKey(item)];
			if (!saved?.drops) continue;
			saved.locked = true;
			const best = Math.max(saved.bestMasteryExp ?? 0, saved.itemExp);
			saved.itemExp = retreatMastery(saved.itemExp, this.gear);
			if (best > saved.itemExp) saved.bestMasteryExp = best;
		}
		for (const { id, slot } of this.jewelry.items) {
			const saved = this.state.items[id];
			if (slot !== 'charm' && saved?.drops) saved.locked = true;
		}
		for (const slot of [...EQUIPMENT_SLOTS, ...JEWELRY_SLOTS]) {
			if (slot !== 'charm') delete this.state.loadout[slot];
		}
	}

	private cellStatus(id: string, cell: ApCellConfig): ApCellStatus {
		const level = this.getApUpgradeLevel(id);
		if (level >= cell.costs.length) return 'maxed';
		const { rows, columns } = this.apConfig.grid.exclusive;
		const side = this.getExclusiveSide();
		if (side && side !== cell.column && columns.includes(cell.column) && rows.includes(cell.row)) {
			return 'excluded';
		}
		// The nearest cell above in the column (a column may skip a row) must have a level
		let above: string | null = null;
		let aboveRow = 0;
		for (const [otherId, other] of Object.entries(this.apConfig.cells)) {
			if (other.column === cell.column && other.row < cell.row && other.row > aboveRow) {
				above = otherId;
				aboveRow = other.row;
			}
		}
		return above === null || this.getApUpgradeLevel(above) > 0 ? 'open' : 'locked';
	}

	/** Open once its gate is met, and for good once a level is owned (0021 §6) */
	private isScalerOpen(id: string, scaler: ApScalerConfig): boolean {
		if (this.getApUpgradeLevel(id) > 0) return true;
		const { opens } = scaler;
		if ('cell' in opens) return this.getApUpgradeLevel(opens.cell) > 0;
		if ('anyColumn' in opens) {
			return Object.entries(this.apConfig.cells).some(
				([cellId, cell]) =>
					opens.anyColumn.includes(cell.column) && this.getApUpgradeLevel(cellId) > 0
			);
		}
		return this.state.deaths >= opens.defeats;
	}

	/** The (n+1)-th level costs round(baseCost × costGrowth^n), so prices read as whole AP */
	private scalerCost(scaler: ApScalerConfig, level: number): number {
		return Math.round(scaler.baseCost * scaler.costGrowth ** level);
	}

	/**
	 * Adds up the owned cells and scalers: a key ending in Add adds value × level,
	 * one ending in Factor multiplies by value^level (ap-upgrades.yaml). Ids the
	 * config doesn't know (a newer build's) are ignored.
	 */
	private effects(): ApEffects {
		// Read on every click and tick (stat EXP, research, practice), so the fold
		// over the grid runs only when purchases change; Discipline's echo stays
		// live because Discipline moves with level
		this.effectsCache ??= this.computeEffects();
		const { base, echoShare } = this.effectsCache;
		if (echoShare === 0) return base;
		const echo = (this.deps.getDisciplineFactor?.() ?? 1) ** echoShare;
		return { ...base, statExp: base.statExp * echo };
	}

	/** Purchases changed: the next effects() read folds the grid again */
	private invalidateEffects(): void {
		this.effectsCache = null;
	}

	private computeEffects(): { base: ApEffects; echoShare: number } {
		const add = (key: string) =>
			this.sumEffect(
				key,
				(value, level) => value * level,
				0,
				(a, b) => a + b
			);
		const factor = (key: string) =>
			this.sumEffect(
				key,
				(value, level) => value ** level,
				1,
				(a, b) => a * b
			);
		// Which feature a cell unlocks matters: any `unlock` must not turn on all of them
		let autoRetry = false;
		let autoFarmLevel = 0;
		let farmEntries = 0;
		let farmDefeatLimit = 0;
		let refundShare = 0;
		let entryDivisor = 1;
		let apFactor = 1;
		let echoShare = 0;
		let defeatDecay = 1;
		for (const [id, cell] of Object.entries(this.apConfig.cells)) {
			if (this.getApUpgradeLevel(id) > 0 && cell.effect.refundShare !== undefined) {
				refundShare = Math.max(refundShare, cell.effect.refundShare);
			}
			const level = Math.min(this.getApUpgradeLevel(id), cell.costs.length);
			if (level === 0) continue;
			if (cell.effect.unlock === 'autoRetry') autoRetry = true;
			if (cell.effect.unlock === 'autoFarm') {
				autoFarmLevel = level;
				farmEntries = cell.effect.farmEntries!;
				farmDefeatLimit = cell.effect.farmDefeatLimit!;
			}
		}
		for (const [id, scaler] of Object.entries(this.apConfig.scalers)) {
			const n = this.getApUpgradeLevel(id);
			if (n === 0) continue;
			const e = scaler.effect;
			if (e.entryDivisorAdd !== undefined) entryDivisor *= 1 + e.entryDivisorAdd * n;
			if (e.apAdd !== undefined) apFactor *= 1 + e.apAdd * n;
			if (e.defeatExtraDecay !== undefined) defeatDecay *= e.defeatExtraDecay ** n;
			if (e.shareCap !== undefined && e.shareDecay !== undefined) {
				echoShare += e.shareCap * (1 - e.shareDecay ** n);
			}
		}
		const base: ApEffects = {
			autoRetry,
			autoFarmLevel,
			farmEntries,
			farmDefeatLimit,
			entry: factor('entryFactor') / entryDivisor,
			refundChance: add('refundChanceAdd'),
			refundShare,
			phase: factor('phaseFactor'),
			statExp: (1 + add('statExpAdd')) * factor('statExpFactor'),
			unlockCompletionsAdd: add('unlockCompletionsAdd'),
			favouredShareAdd: add('favouredShareAdd'),
			practiceInRun: (1 + add('practiceInRunAdd')) * factor('practiceInRunFactor'),
			holdRateAdd: add('holdRateAdd'),
			clickedPhaseSeconds: add('clickedPhaseSeconds'),
			research: (1 + add('researchAdd')) * factor('researchFactor'),
			recoverCutAdd: add('recoverCutAdd'),
			ap: apFactor,
			defeatDecay
		};
		return { base, echoShare };
	}

	/** Folds one effect key over the owned cells */
	private sumEffect(
		key: string,
		term: (value: number, level: number) => number,
		start: number,
		fold: (a: number, b: number) => number
	): number {
		let total = start;
		for (const [id, cell] of Object.entries(this.apConfig.cells)) {
			const level = Math.min(this.getApUpgradeLevel(id), cell.costs.length);
			const value = (cell.effect as Record<string, unknown>)[key];
			if (level === 0 || value === undefined) continue;
			total = fold(total, term(typeof value === 'number' ? value : 1, level));
		}
		return total;
	}

	/** The character EXP a won run pays, multiplier included */
	private wonCharExp(run: ActiveRun): number {
		let charExp = 0;
		for (const enemy of run.enemies) charExp += enemy.rewards.charExp;
		return charExp * this.deps.getCharExpMultiplier();
	}

	/**
	 * Haggling (0018): what a won run refunds of its entry, or 0. The roll comes
	 * from the run's own seed on the 'refunds' stream, so a reload before the run
	 * ends rolls the same.
	 */
	private refundOf(run: ActiveRun): number {
		return this.getEntryRefund(run.saved.area, createSeededRng(run.saved.seed));
	}

	/** Refund a won run's entry using its independent refunds stream. */
	getEntryRefund(key: string, rng: Rng): number {
		const { refundChance, refundShare } = this.effects();
		if (refundChance <= 0 || refundShare <= 0) return 0;
		if (rng.next('refunds') >= refundChance) return 0;
		// The entry as it stands now, not as paid: its victories haven't changed yet,
		// but an AP purchase mid-run would move it. Accepted, to keep it out of the save.
		return this.getEntryCost(key) * refundShare;
	}

	/**
	 * Long haul: a won run that will repeat shortens its recover phase. Only if the
	 * next entry is affordable with this run's pay, or the run would stop as
	 * 'unaffordable' having shortened recovery for nothing.
	 */
	private canShortenRecovery(run: ActiveRun): boolean {
		if (!run.result.won || this.isStopped(run)) return false;
		if (run.saved.elapsedSeconds < run.fightEnds[run.fightEnds.length - 1]) return false;
		const key = run.saved.area;
		if (this.deps.shouldRepeat && !this.deps.shouldRepeat(key)) return false;
		const purse = this.deps.getCharacterExp() + this.wonCharExp(run) + this.refundOf(run);
		return this.isUnlocked(key) && purse >= this.entryCostAt(key, this.getCompletions(key) + 1);
	}

	private earnAp(amount: number): void {
		if (amount <= 0) return;
		this.state.ap += amount;
		this.state.journeyAp += amount;
		this.state.apUnlocked = true;
	}

	// -------------------------------------------------------------------------
	// Gear (design 0017)
	// -------------------------------------------------------------------------

	private canClaimBestiaryGear(key: string): boolean {
		return (
			(this.gearByEnemy.has(key) || this.jewelryPickups.has(key)) &&
			this.getDefeats(key) > 0 &&
			!this.state.gearPickupClaims[key]
		);
	}

	/** The header only needs pickup sources, not the full combat and story catalog. */
	getAvailableGearPickups(): { key: string; name: string }[] {
		return this.records
			.filter(({ key }) => this.canClaimBestiaryGear(key))
			.map(({ key, name }) => ({ key, name }));
	}

	getAvailableGearPickupCount(): number {
		let count = 0;
		for (const key of [...this.gearByEnemy.keys(), ...this.jewelryPickups.keys()]) {
			if (this.canClaimBestiaryGear(key)) count++;
		}
		return count;
	}

	claimBestiaryGear(enemy: string): OwnedItem | undefined {
		if (!this.canClaimBestiaryGear(enemy)) return;
		this.state.gearPickupClaims[enemy] = true;
		const piece = this.jewelryPickups.get(enemy);
		if (piece) {
			this.addJewelry(piece);
			return this.ownedJewelry(piece);
		}
		const pool = this.gearByEnemy.get(enemy)!;
		const item = pool[Math.floor(this.deps.rng.next('drops') * pool.length)];
		const key = gearKey(item);
		this.addCopy(key);
		return this.ownedGear(key);
	}

	/**
	 * One more copy of an item: the first is the item at +1, later ones are held to
	 * refine. The first since a retreat unlocks it and refines it at once (0024 §2).
	 */
	private addCopy(key: string): void {
		const item = addItemCopy(this.state.items[key], this.gear);
		if (item.locked) {
			delete item.locked;
			item.level = Math.min(this.gear.maxLevel, item.level + 1);
		}
		this.state.items[key] = item;
	}

	/** One more drop of a piece: its level is the count. */
	private addJewelry({ id }: JewelryItem): void {
		const drops = (this.state.items[id]?.drops ?? 0) + 1;
		const level = jewelryLevel(drops, this.jewelry);
		const itemExp = this.state.items[id]?.itemExp ?? 0;
		// The spread keeps a newer build's fields
		this.state.items[id] = { ...this.state.items[id], drops, level, itemExp };
		delete this.state.items[id].locked;
	}

	/** What the run's first `fights` fights dropped, with the chest if `chest`. */
	private lootOf(run: ActiveRun, fights: number, chest: boolean): (GearItem | JewelryItem)[] {
		const { zoneId } = run.area;
		const pools =
			(run.saved.rules ?? 0) < ITEM_THEME_RULES ? this.preThemeGearByEnemy : this.gearByEnemy;
		const kills = run.enemies
			.slice(0, fights)
			.map(({ id }) => ({ id, gear: pools.get(enemyKey(zoneId, id)) ?? [] }));
		return rollRunLoot(
			run.saved.seed,
			kills,
			chest,
			run.saved.dropBonus ?? 0,
			zoneId,
			this.gear,
			this.jewelry
		);
	}

	/**
	 * Items per enemy id over the run's first `done` fights. A kill's rolls don't
	 * depend on later kills, so what each one added to the loot is its own drop,
	 * the same one collectLoot will take home. A lost fight is the run's last and
	 * dropped nothing the player can see, so it is left out. The chest is only
	 * counted once every fight is won, and only for an item one enemy owns.
	 */
	private itemsByEnemy(run: ActiveRun, done: number): ReadonlyMap<string, number> {
		if (run.itemCounts?.done === done) return run.itemCounts.byId;
		const byId = new Map<string, number>();
		const add = (id: string, n: number) => byId.set(id, (byId.get(id) ?? 0) + n);
		let before = 0;
		for (let i = 0; i < done; i++) {
			if (run.result.fights[i].winner !== 'player') continue;
			const after = this.lootOf(run, i + 1, false).length;
			add(run.enemies[i].id, after - before);
			before = after;
		}
		if (done === run.result.fights.length && run.result.won && !this.isStopped(run)) {
			// The chest is what winning adds to the same kills' loot
			const chest = this.lootOf(run, done, true);
			for (const item of this.lootOf(run, done, false)) chest.splice(chest.indexOf(item), 1);
			for (const item of chest) {
				const id = isJewelry(item) ? soleSource(item) : item.enemyId;
				if (id) add(id, 1);
			}
		}
		run.itemCounts = { done, byId };
		return byId;
	}

	/** Takes home what a won or stopped run dropped; the names, for the journey log. */
	private collectLoot(run: ActiveRun): string[] {
		const loot = this.lootOf(run, run.settled, run.result.won && !this.isStopped(run));
		for (const item of loot) {
			const key = isJewelry(item) ? item.id : gearKey(item);
			const isNew = !this.state.items[key]?.drops;
			if (isJewelry(item)) this.addJewelry(item);
			else this.addCopy(key);
			// A bestiary pickup shows its item on the spot; one found on a run needs a cue
			if (isNew) this.state.items[key].unseen = true;
		}
		return loot.map((item) => item.name);
	}

	/**
	 * Every equipped item earns the kill's full base stat EXP as mastery EXP
	 * (0024 §1, §4), before the stat EXP multipliers, so those never double it.
	 * Only the mastery EXP special raises it. An item at the cap its level sets
	 * earns nothing until it levels up.
	 */
	private trainEquipped(baseStatExp: number): void {
		const exp = baseStatExp * (1 + this.wornJewelry().economy.masteryExp);
		for (const { key, level, equippedSlot } of this.getOwnedGear()) {
			if (!equippedSlot) continue;
			const saved = this.state.items[key];
			const gain = catchUpGain(
				saved.itemExp,
				masteryGain(exp, level, this.gear),
				saved.bestMasteryExp ?? 0,
				this.gear.mastery.catchUp
			);
			saved.itemExp = trainMastery(saved.itemExp, gain, level, this.gear);
		}
	}

	/** Refines an item with every duplicate held (0024 §1). False if there are none. */
	refineGear(key: string): boolean {
		const owned = this.ownedGear(key);
		if (!owned?.held) return false;
		this.state.items[key].level = owned.level + owned.held;
		return true;
	}

	private ownedGear(key: string): OwnedGear | undefined {
		const item = this.gearByKey.get(key);
		const saved = this.state.items[key];
		if (!item || !saved?.drops) return;
		// An older build can wear a locked item: it doesn't count here
		const locked = saved.locked === true;
		const equippedSlot = EQUIPMENT_SLOTS.find(
			(slot) => !locked && this.state.loadout[slot] === key && fitsSlot(item, slot)
		);
		return {
			key,
			item,
			drops: saved.drops,
			...itemProgress(saved, this.gear),
			equippedSlot: equippedSlot ?? null,
			unseen: saved.unseen === true,
			locked
		};
	}

	getOwnedGear(): OwnedGear[] {
		return this.gear.items.flatMap((item) => {
			const owned = this.ownedGear(gearKey(item));
			return owned ? [owned] : [];
		});
	}

	private ownedJewelry(item: JewelryItem): OwnedJewelry | undefined {
		const drops = this.state.items[item.id]?.drops;
		if (!drops) return;
		const locked = this.state.items[item.id].locked === true;
		return {
			key: item.id,
			item,
			drops,
			level: jewelryLevel(drops, this.jewelry),
			equippedSlot: !locked && this.state.loadout[item.slot] === item.id ? item.slot : null,
			unseen: this.state.items[item.id].unseen === true,
			locked
		};
	}

	getOwnedJewelry(): OwnedJewelry[] {
		return this.jewelry.items.flatMap((item) => this.ownedJewelry(item) ?? []);
	}

	/** What the worn jewelry adds up to, economy specials included. */
	private wornJewelry() {
		const totals = this.slotTotals();
		return jewelryTotals(
			this.getOwnedJewelry()
				.filter((owned) => owned.equippedSlot)
				.map(({ item, level }) => ({
					item,
					level,
					slotBonus: slotBonus(totals[bonusType(item)] ?? 0, this.jewelry)
				})),
			this.jewelry
		);
	}

	/** The item levels found of each type, read straight from the saved items. */
	private slotTotals(): SlotTotals {
		const { items } = this.state;
		return slotTotals([
			...this.gear.items.flatMap((item) => {
				const saved = items[gearKey(item)];
				return saved?.drops ? [{ item, level: itemProgress(saved, this.gear).level }] : [];
			}),
			...this.jewelry.items.flatMap((item) => {
				const drops = items[item.id]?.drops;
				return drops ? [{ item, level: jewelryLevel(drops, this.jewelry) }] : [];
			})
		]);
	}

	/**
	 * An item type's total and the bonus it gives the one worn (0024 §4).
	 * @param added - levels not yet there, for a preview
	 */
	getSlotBonus(type: BonusType, added = 0): { total: number; bonus: number } {
		const total = (this.slotTotals()[type] ?? 0) + added;
		const rules = (JEWELRY_SLOTS as readonly string[]).includes(type) ? this.jewelry : this.gear;
		return { total, bonus: slotBonus(total, rules) };
	}

	/**
	 * The jewelry slots open now (item kit §4.2). The amulet and ring slots are
	 * there from the start; the charm slot opens with the first charm. A view shows
	 * only these, so a later slot stays a surprise (0024 §3).
	 */
	getJewelrySlots(): JewelrySlot[] {
		return JEWELRY_SLOTS.filter(
			(slot) => slot !== 'charm' || this.getOwnedJewelry().some(({ item }) => item.slot === slot)
		);
	}

	/** Whether a slot opened during play and hasn't been looked at (0024 §3). */
	isSlotNew(slot: JewelrySlot): boolean {
		return (
			slot === 'charm' &&
			this.getJewelrySlots().includes(slot) &&
			!this.state.seenSlots.includes(slot)
		);
	}

	markSlotSeen(slot: JewelrySlot): boolean {
		if (!this.isSlotNew(slot)) return false;
		this.state.seenSlots.push(slot);
		return true;
	}

	/** The player opened or equipped an item: its "new" cue goes. False if it had none. */
	markItemSeen(key: string): boolean {
		const saved = this.state.items[key];
		if (!saved?.unseen) return false;
		// Absent is the seen state, so seen items save exactly as before 2.11
		delete saved.unseen;
		return true;
	}

	/** Items for the arsenal's badge: found and not looked at, and with copies to level up with */
	getArsenalCues(): { unseen: number; levelUps: number } {
		const items = [...this.getOwnedGear(), ...this.getOwnedJewelry()];
		return {
			unseen: items.filter((item) => item.unseen).length,
			levelUps: items.filter(canLevelUpItem).length
		};
	}

	/**
	 * Every item by zone, unfound ones as null so nothing leaks (0024 §3). A zone is left out
	 * until it opens, so nothing says more are coming (operator, 2026-12-27); one with
	 * something found stays, whatever is open.
	 */
	getArsenal(): ArsenalZone[] {
		const all = this.world.zones.map((zone, index) => {
			const cells = (kind: 'armor' | 'hand') =>
				Object.keys(zone.enemies).map(
					(enemyId) => this.ownedGear(`${zone.id}/${enemyId}/${kind}`) ?? null
				);
			return {
				id: zone.id,
				number: index + 1,
				name: zone.name,
				armor: cells('armor'),
				hands: cells('hand'),
				jewelry: this.jewelryRow(zone.id)
			};
		});
		return all.filter(
			(zone) =>
				this.isZoneOpen(zone.id) || [...zone.armor, ...zone.hands, ...zone.jewelry].some(Boolean)
		);
	}

	/** A zone's five pieces. One this build has no numbers for yet is an unfound one. */
	private jewelryRow(zoneId: string): (OwnedJewelry | null)[] {
		const known = this.jewelry.items.filter((item) => item.zone === zoneId);
		return Array.from({ length: JEWELRY_PER_ZONE }, (_, i) =>
			known[i] ? (this.ownedJewelry(known[i]) ?? null) : null
		);
	}

	equipGear(key: string, slot?: LoadoutSlot): boolean {
		const piece = this.jewelryByKey.get(key);
		if (piece) {
			const worn = this.ownedJewelry(piece);
			if (!worn || worn.locked || (slot && slot !== piece.slot)) return false;
			this.state.loadout[piece.slot] = key;
			// Wearing something there is having seen it
			this.markSlotSeen(piece.slot);
			this.markItemSeen(key);
			return true;
		}
		const owned = this.ownedGear(key);
		if (!owned || owned.locked) return false;
		const preferred =
			owned.item.slot === 'either-hand'
				? (owned.equippedSlot ??
					(this.state.loadout['main-hand'] && !this.state.loadout['off-hand']
						? 'off-hand'
						: 'main-hand'))
				: owned.item.slot;
		const target = slot ?? preferred;
		if (!fitsSlot(owned.item, target)) return false;
		for (const other of EQUIPMENT_SLOTS) {
			if (other !== target && this.state.loadout[other] === key) delete this.state.loadout[other];
		}
		this.state.loadout[target] = key;
		this.markItemSeen(key);
		return true;
	}

	unequipGear(slot: LoadoutSlot): boolean {
		const key = this.state.loadout[slot];
		if (isJewelrySlot(slot)) {
			if (!this.jewelryByKey.has(key)) return false;
			delete this.state.loadout[slot];
			return true;
		}
		if (!this.ownedGear(key) || !EQUIPMENT_SLOTS.includes(slot)) return false;
		delete this.state.loadout[slot];
		return true;
	}

	/** The worn pieces with the slots the loadout puts them in (0023: not fitGear's order) */
	private getEquipped(): EquippedGear[] {
		const totals = this.slotTotals();
		return this.getOwnedGear().flatMap(({ item, level, mastery, equippedSlot }) =>
			equippedSlot
				? [
						{
							item,
							level,
							mastery,
							slot: equippedSlot,
							slotBonus: slotBonus(totals[bonusType(item)] ?? 0, this.gear)
						}
					]
				: []
		);
	}

	/** What everything worn adds, jewelry included. */
	getGearBonuses(): GearBonuses {
		const { flat, percent } = gearBonuses(this.getEquipped(), this.gear);
		const { bonuses } = this.wornJewelry();
		for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
			flat[stat] += bonuses.flat[stat];
			percent[stat] += bonuses.percent[stat];
		}
		return { flat, percent };
	}

	/**
	 * The player's combat block under the current rules: stats, gear, kind and
	 * offhand (0023), then knowledge on the four stats, as the retreat sim
	 * measured it (0012 §30)
	 */
	getPlayerCombatant(): Combatant {
		const player = buildPlayerCombatant(
			this.deps.getStats(),
			this.getEquipped(),
			this.gear,
			this.adventure,
			ALL_RULES,
			this.wornJewelry().bonuses
		);
		return scaleCombatant(player, this.deps.getKnowledgeEffects?.().combat ?? 1);
	}

	// -------------------------------------------------------------------------
	// Bestiary (design 0007, draft ap-upgrades-and-bestiary §6)
	// -------------------------------------------------------------------------

	/**
	 * Every record in number order, undiscovered ones included (their name is
	 * blank): story order needs the whole catalog (0021 §4). A view lists
	 * `getDiscoveredBestiary()`. Intel and story availability derive from the
	 * defeat map alone, so old saves need no migration.
	 */
	getBestiary(): BestiaryEntry[] {
		const { perRecordBonus, tierShares, thresholds } = this.adventure.bestiary;
		const at = this.adventure.bestiaryIntel;
		const story = this.storyOrder();
		const player = this.getPlayerCombatant();
		return this.records.map((record, i) => {
			const defeats = this.state.defeats[record.key] ?? 0;
			const saved = this.state.bestiary[record.key];
			const unlocked = saved !== undefined;
			const list = thresholds[record.rank];
			const tier = unlocked ? list.filter((n) => defeats >= n).length : 0;
			const intel =
				defeats >= at.sheet ? 3 : defeats >= at.stats ? 2 : defeats >= at.discover ? 1 : 0;
			const { available, blockedBy } = story[i];
			return {
				key: record.key,
				level: record.level ?? null,
				number: i + 1,
				zoneId: record.zoneId,
				zoneName: record.zoneName,
				id: record.id,
				name: intel > 0 ? record.name : '',
				rank: record.rank,
				met: this.met.has(record.key),
				discovered: intel > 0,
				intel,
				stats:
					intel >= 2
						? {
								...record.combat,
								damageDealt: this.spanOf(player, record.fighter),
								damageTaken: this.spanOf(record.fighter, player)
							}
						: null,
				sheet: intel >= 3 ? { ...record.rewards } : null,
				storyAvailable: available,
				gearPickupAvailable: this.canClaimBestiaryGear(record.key),
				storyBlockedBy: intel > 0 && !available ? blockedBy : null,
				unlocked,
				read: (saved?.read ?? false) || this.state.readStories.includes(record.key),
				defeats,
				tier,
				thresholds: list,
				nextThreshold: tier < list.length ? list[tier] : null,
				story: available ? record.story : null,
				bonus: perRecordBonus * tierShares.slice(0, tier).reduce((a, b) => a + b, 0)
			};
		});
	}

	/** What each enemy level multiplies by, for the bestiary's note (0006 §8c) */
	getEnemyLevelGrowth(): { statGrowth: number; statExpGrowth: number } {
		return { ...this.world.rules.enemyLevels };
	}

	/** The entries a view may list: those with the discovery kills, in number order */
	getDiscoveredBestiary(): BestiaryEntry[] {
		return this.getBestiary().filter((e) => e.discovered);
	}

	/**
	 * Story availability by catalog position (0021 §4). A main story opens with
	 * its own kill and a kill of every earlier main enemy; reading is never
	 * required. A roaming boss is a side story: it opens with its own kill and
	 * the story unlock of the entry just before it, and no main story waits on
	 * it. `blockedBy` is the earliest main number before this one with no kill.
	 */
	private storyOrder(): { available: boolean; blockedBy: number | null }[] {
		const out: { available: boolean; blockedBy: number | null }[] = [];
		let firstMissingMain: number | null = null;
		this.records.forEach((record, i) => {
			const killed = (this.state.defeats[record.key] ?? 0) >= this.adventure.bestiaryIntel.discover;
			const roaming = record.rank === 'roamingBoss';
			const available =
				killed && firstMissingMain === null && (!roaming || (out[i - 1]?.available ?? false));
			out.push({ available, blockedBy: firstMissingMain });
			if (!roaming && !killed && firstMissingMain === null) firstMissingMain = i + 1;
		});
		return out;
	}

	/** A first lifetime kill opens the tab; record bonuses still need a safe return. */
	isBestiaryUnlocked(): boolean {
		return (
			Object.keys(this.state.bestiary).length > 0 ||
			this.records.some(({ key }) => this.getDefeats(key) > 0)
		);
	}

	/** Available stories not marked read, for the unread badge (0021 §4: blocked ones don't count) */
	getUnreadBestiaryCount(): number {
		return this.getBestiary().filter(isStoryUnread).length;
	}

	/**
	 * Marks an available story as read: the only thing that clears unread (0021
	 * §4). Does nothing for a blocked or unknown one. Works from the kill on: until
	 * the safe return creates the record, `readStories` holds the mark, because a
	 * record existing is what grants its bonus (0007).
	 */
	markBestiaryRead(key: string): void {
		const record = this.state.bestiary[key];
		const entry = this.getBestiary().find((e) => e.key === key);
		if (!entry?.storyAvailable || entry.read) return;
		if (record) record.read = true;
		else this.state.readStories.push(key);
	}

	/** Kills of an enemy, ever, deaths included (0007) */
	getDefeats(key: string): number {
		return this.state.defeats[key] ?? 0;
	}

	/** Kills of every enemy, ever */
	getTotalDefeats(): number {
		return Object.values(this.state.defeats).reduce((sum, n) => sum + n, 0);
	}

	/**
	 * The running bestiary bonus on adventure stat EXP and AP (0007, draft §6):
	 * (1 + Σ perRecordBonus × the record's reached tier shares) ×
	 * zoneCompleteFactor^(zones with every record at its last tier).
	 */
	getBestiaryMultiplier(): number {
		const entries = this.getBestiary();
		const sum = entries.reduce((total, e) => total + e.bonus, 0);
		const complete = this.world.zones.filter((zone) =>
			entries.filter((e) => e.zoneId === zone.id).every((e) => e.tier === e.thresholds.length)
		).length;
		return (1 + sum) * this.adventure.bestiary.zoneCompleteFactor ** complete;
	}

	/**
	 * The safe return (a won or stopped run home, 0007): every enemy defeated
	 * at least once whose record isn't unlocked yet unlocks now, so a first
	 * defeat in a death run waits for the next safe return. A roaming boss
	 * needs its zone boss's record first; records are in number order, so a
	 * zone boss unlocking now counts.
	 */
	private unlockRecords(): void {
		for (const record of this.records) {
			if (this.state.bestiary[record.key] || !this.state.defeats[record.key]) continue;
			if (record.rank === 'roamingBoss' && !this.state.bestiary[enemyKey(record.zoneId, 'boss')]) {
				continue;
			}
			const { readStories } = this.state;
			this.state.bestiary[record.key] = { read: readStories.includes(record.key) };
			this.state.readStories = readStories.filter((key) => key !== record.key);
			this.deps.onRecordUnlocked?.(record.key);
		}
	}

	serialize(): AdventureState {
		const run = this.active ? copyRun(this.active.saved) : this.unknownRun;
		return {
			areaCompletions: { ...this.state.areaCompletions },
			selectedArea: this.state.selectedArea,
			run,
			ap: this.state.ap,
			metEnemies: [...this.met],
			deaths: this.state.deaths,
			items: structuredClone(this.state.items),
			loadout: { ...this.state.loadout },
			journeyAp: this.state.journeyAp,
			apUnlocked: this.state.apUnlocked,
			apUpgrades: { ...this.state.apUpgrades },
			defeats: { ...this.state.defeats },
			bestiary: structuredClone(this.state.bestiary),
			gearPickupClaims: { ...this.state.gearPickupClaims },
			seenSlots: [...this.state.seenSlots],
			readStories: [...this.state.readStories]
		};
	}

	/**
	 * Loads saved state. A run resumes where it was; a run in an area this
	 * build doesn't know is kept and written back, but not played.
	 */
	load(saved: AdventureState): void {
		this.invalidateEffects();
		this.state = {
			areaCompletions: { ...saved.areaCompletions },
			selectedArea: saved.selectedArea,
			ap: saved.ap,
			deaths: saved.deaths,
			items: structuredClone(saved.items),
			loadout: { ...saved.loadout },
			journeyAp: saved.journeyAp,
			apUnlocked: saved.apUnlocked,
			apUpgrades: { ...saved.apUpgrades },
			defeats: { ...saved.defeats },
			bestiary: structuredClone(saved.bestiary),
			gearPickupClaims: { ...saved.gearPickupClaims },
			seenSlots: [...saved.seenSlots],
			readStories: [...saved.readStories]
		};
		this.met = new Set(saved.metEnemies);
		this.active = null;
		this.unknownRun = null;
		this.deathLog = [];
		if (!saved.run) return;
		const area = this.byKey.get(saved.run.area);
		const run = copyRun(saved.run);
		if (!area) {
			this.unknownRun = run;
			return;
		}
		const active = this.replay(area, run);
		this.active = active;
		this.noteMet(active);
		// An honest save never holds a finished run (it pays out in the same
		// tick); a hand-edited one might: finish it
		if (run.elapsedSeconds >= this.endOf(active)) this.finish(active);
	}
}

/**
 * A copy of a saved run, with `stoppedAt` left out unless the run was stopped
 * and `phaseMultiplier` unless it was set (so a 2.3 run round-trips unchanged).
 */
function copyRun(saved: SavedRun): SavedRun {
	const { stoppedAt, phaseMultiplier, ...rest } = saved;
	const run: SavedRun = { ...rest, player: structuredClone(saved.player) };
	if (stoppedAt !== undefined && stoppedAt !== null) run.stoppedAt = stoppedAt;
	if (phaseMultiplier !== undefined) run.phaseMultiplier = phaseMultiplier;
	return run;
}
