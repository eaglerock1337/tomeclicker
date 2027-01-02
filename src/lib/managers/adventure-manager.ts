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
 * (operator, 2026-12-14). Closing the game pauses it: time away pays
 * only the Library so far (0025), so the tick gap is capped.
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
	AREAS_PER_ZONE,
	preBossWorld,
	preRebalanceWorld,
	worldAtRetreat,
	type ZonesConfig
} from '#lib/config/zones.ts';
import { loadGear, type GearConfig, type GearItem } from '#lib/config/gear.ts';
import { isJewelry, type JewelryItem, type WornJewelrySlot } from '#lib/config/jewelry.ts';
import {
	addRegen,
	buildPlayerCombatant,
	scaleCombatant,
	type GearBonuses
} from '#lib/adventure/gear.ts';
import {
	Arsenal,
	type ArsenalZone,
	type LoadoutSlot,
	type OwnedGear,
	type OwnedItem,
	type OwnedJewelry,
	type SavedItem
} from '#lib/adventure/arsenal.ts';
import {
	bestiaryEntries,
	bestiaryMultiplier,
	bestiaryRecords,
	damageSpan,
	isStoryUnread,
	type BestiaryEntry,
	type BestiaryRecord,
	type DamageSpan
} from '#lib/adventure/bestiary.ts';
import type { BonusType } from '#lib/adventure/slot-bonus.ts';
import { rollRunLoot } from '#lib/adventure/loot.ts';
import {
	COMBAT_RULES,
	BOSS_RULES,
	DODGE_RULES,
	KIND_RULES,
	REBALANCE_RULES,
	resolveRun,
	type Combatant,
	type Regen,
	type LogEntry,
	type PhysicalStats,
	type RunResult
} from '#lib/adventure/combat.ts';
import {
	ROAMING_BOSS_ID,
	areaLineup,
	enemyKey,
	runFights,
	splitStatExp,
	withMarathons,
	worldAreas,
	type Area,
	type AreaEnemy
} from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { preKindRules } from '#lib/adventure/traits.ts';
import { roamingRunChance } from '#lib/adventure/spawns.ts';
import { estimateAdventure, type AdventureEstimate } from '#lib/adventure/estimate.ts';
import {
	defeatRecoverSeconds,
	prepareSeconds,
	recoverSeconds,
	roundSeconds
} from '#lib/adventure/time.ts';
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
	 * Written at entry only, so a later change to them can still replay this run.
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
	 * The drop chance special at entry (2.9, 0024 §5), like the combat block:
	 * a charm found before the run ends must not pay for it. Absent: none.
	 */
	dropBonus?: number;
	/**
	 * The run's own length (2.14, 0027: a marathon), fixed at entry so a balance
	 * change can't redraw it. Absent: the config's run.fights.
	 */
	fights?: number;
}

/** A bestiary record the player has unlocked (2.5, 0007). */
export interface BestiaryRecordState {
	/** Opened in the bestiary since it unlocked: the unread badge */
	read: boolean;
	/** Fields a newer build wrote: kept and written back (unknown-value policy) */
	[field: string]: unknown;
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
	/** Scaler ids whose gate was met once (3.5, 0018): open for good. Unknown ids round-trip */
	learned: string[];
	/** Enemy key → kills, ever, deaths included (2.5, 0007): the bestiary's tiers */
	defeats: Record<string, number>;
	/** Enemy key → its unlocked bestiary record (2.5, 0007). Kept through retreats */
	bestiary: Record<string, BestiaryRecordState>;
	/** Enemy key → its guaranteed first-kill pickup has been claimed (2.7, 0017) */
	gearPickupClaims: Record<string, boolean>;
	/** Slots opened during play that the player has looked at (2.9). Unused since charms have none */
	seenSlots: string[];
	/** Stories marked read before the safe return unlocked their record (2.10, 0007) */
	readStories: string[];
	/** Zone ids whose marathon is won (2.14, 0027): once ever, kept through retreats */
	marathonsWon: string[];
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
		learned: [],
		defeats: {},
		bestiary: {},
		gearPickupClaims: {},
		seenSlots: [],
		readStories: [],
		marathonsWon: []
	};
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
	/** Play time at the current character level, for a scaler's gate (0018). Absent: 0 */
	getLevelHours?(): number;
	/**
	 * Gives back part of an entry cost (haggling, 0018). Absent: addCharacterExp.
	 * Separate because a refund is the player's own EXP back, not EXP earned.
	 */
	refundCharacterExp?(amount: number): void;
	/** Knowledge's AP, combat and unlock effects (0012 §30). Absent: none, as in the sim */
	getKnowledgeEffects?(): { ap: number; combat: number; unlockWins: number; autoFarm: number };
	/** Healing from a retreat milestone (0034 §5). Absent: none */
	getRegen?(): Regen | undefined;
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
	/** The cell before it in its column has no level yet */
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
	/** The name of the upgrade whose first level opens this one; null for a column's first */
	needs: string | null;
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
	/** How far the gate is, in its own unit */
	progress: number;
	level: number;
	nextCost: number;
	open: boolean;
	affordable: boolean;
}

/** What the owned AP upgrades and scalers add up to (0018, draft §2 "Stacking"). */
interface ApEffects {
	autoRetry: boolean;
	entry: number;
	refundChance: number;
	refundShare: number;
	phase: number;
	statExp: number;
	unlockCompletionsAdd: number;
	favouredShareAdd: number;
	/** On practice at any time, in a run or not */
	practice: number;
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

/** An area's average pace (0006 §19). */
export interface RunRates {
	damagePerSecond: number;
	killsPerMinute: number;
	apPerHour: number;
	statExpPerHour: number;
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
	/** The zones' marathons (0027): in `byKey`, but not among `areas` */
	private marathons: Area[] = [];
	/** The same areas before the rebalance, for replaying runs saved then (0031) */
	/** The areas as runs from before each rules version fight them, oldest first */
	private former: { before: number; byKey: Map<string, Area> }[] = [];
	private readonly arsenal: Arsenal;
	private state: Omit<AdventureState, 'run' | 'metEnemies'> = emptyAdventureState();
	private met = new Set<string>();
	private active: ActiveRun | null = null;
	/** A saved run in an area this build doesn't know: kept and written back untouched */
	private unknownRun: SavedRun | null = null;
	/** The fights of the last run, kept after it ended in a death so the view can show why */
	private deathLog: RunLogFight[] = [];
	/** What runs of an area come to, kept while the player's combat block is unchanged */
	private readonly estimates = new Map<
		string,
		{ player: string; speed: number; estimate: AdventureEstimate }
	>();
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
	private records: BestiaryRecord[] = [];

	constructor(
		private readonly world: ZonesConfig,
		private readonly adventure: AdventureConfig,
		private readonly deps: AdventureDeps,
		private readonly apConfig: ApUpgradesConfig = loadApUpgrades(),
		private readonly gear: GearConfig = loadGear()
	) {
		this.arsenal = new Arsenal(world, gear, {
			getState: () => this.state,
			getRng: () => deps.rng
		});
		this.setRetreatCount(0);
	}

	/**
	 * Builds the areas and bestiary records at the enemy levels of this many
	 * retreats (0006 §8c). Call it before `load`, which replays a saved run.
	 */
	setRetreatCount(retreatCount: number): void {
		const { adventure } = this;
		const world = worldAtRetreat(this.world, retreatCount);
		const rules = { gear: this.gear, adventure };
		this.areas = worldAreas(world, rules);
		const all = withMarathons(world, this.areas, rules);
		const formerRules = { gear: this.gear, adventure: preKindRules(adventure) };
		const former = (before: number, from: ZonesConfig, by: typeof rules) => ({
			before,
			byKey: new Map(withMarathons(from, worldAreas(from, by), by).map((a) => [a.key, a]))
		});
		const preBoss = preBossWorld(world);
		// Oldest first: a run takes the first one it is older than
		this.former = [
			former(REBALANCE_RULES, preRebalanceWorld(preBoss), formerRules),
			former(KIND_RULES, preBoss, formerRules),
			former(BOSS_RULES, preBoss, rules)
		];
		this.marathons = all.slice(this.areas.length);
		this.byKey = new Map(all.map((a) => [a.key, a]));
		this.estimates.clear();
		this.records = bestiaryRecords(world, this.gear, adventure);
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
	 * What opens a locked area: wins of the area before it. A zone's first area
	 * asks them of the previous zone's boss area: as many as any other area when
	 * that zone has a marathon (which also has to be won, see getMarathon), else
	 * one. Null for the first area of the world, marathons and unknown keys.
	 */
	getUnlockRequirement(key: string): { previous: Area; wins: number } | null {
		const area = this.byKey.get(key);
		const index = area ? this.areas.indexOf(area) : -1;
		if (!area || index <= 0) return null;
		const oneWin = area.areaIndex === 0 && !this.world.zones[area.zoneIndex - 1].marathon;
		const wins = oneWin ? 1 : this.getUnlockCompletions();
		return { previous: this.areas[index - 1], wins };
	}

	/** The zones' marathons, one for each zone that has one (0027). */
	getMarathons(): readonly Area[] {
		return this.marathons;
	}

	/**
	 * A zone's marathon (0027), or null when it has none. `area.key` starts it
	 * through canStart/start like any area, and `area.marathon.fights` is its
	 * length. Available: its boss area has its wins and it was never won.
	 */
	getMarathon(zoneId: string): { area: Area; won: boolean; available: boolean } | null {
		const area = this.marathons.find((a) => a.zoneId === zoneId);
		if (!area) return null;
		return { area, won: this.isMarathonWon(zoneId), available: this.isUnlocked(area.key) };
	}

	/** What the zone's marathon tests, in words (zones.yaml, 0027 §3). */
	getMarathonChallenge(zoneId: string): string {
		return this.world.zones.find((z) => z.id === zoneId)?.marathon?.challenge ?? '';
	}

	/** Whether the zone's marathon has ever been won: kept through retreats. */
	isMarathonWon(zoneId: string): boolean {
		return this.state.marathonsWon.includes(zoneId);
	}

	/**
	 * Whether an open area can't be started because its zone's marathon is
	 * waiting (0027 §1): every area but the boss area, until it is won.
	 */
	isHeld(key: string): boolean {
		const area = this.byKey.get(key);
		if (!area || area.marathon || area.areaIndex === AREAS_PER_ZONE - 1) return false;
		return this.getMarathon(area.zoneId)?.available ?? false;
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
	 * areaUnlockCompletions wins of the one before it. A zone's area 1 opens
	 * after one won run of the previous zone's boss area (0006 §8a); if that zone
	 * has a marathon (0027), after the boss area's wins and the marathon instead.
	 * A marathon is open while it can be run (getMarathon). See also isHeld.
	 */
	isUnlocked(key: string): boolean {
		const area = this.byKey.get(key);
		if (!area) return false;
		const { openZones } = this.world.rules;
		if (openZones !== undefined && area.zoneIndex >= openZones) return false;
		if (area.marathon) {
			const boss = area.marathon.legs.at(-1)!;
			return (
				!this.isMarathonWon(area.zoneId) &&
				this.getCompletions(boss.key) >= this.getUnlockCompletions()
			);
		}
		const index = this.areas.indexOf(area);
		if (index === 0) return true;
		const req = this.getUnlockRequirement(key)!;
		const enough = this.getCompletions(req.previous.key) >= req.wins;
		const before = area.areaIndex === 0 ? this.world.zones[area.zoneIndex - 1] : undefined;
		if (!before?.marathon) return enough;
		return enough && this.isMarathonWon(before.id);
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
		const growth = this.entryGrowth(area, completions);
		return area.entryCharExp * this.deps.getCharExpMultiplier() * growth * this.effects().entry;
	}

	/** How many times over this many victories have raised an area's entry, before discounts */
	private entryGrowth(area: Area, completions: number): number {
		const { perVictory, exponent } = area.entryScaling;
		return (1 + perVictory * completions) ** exponent;
	}

	canStart(key: string): boolean {
		// A defeat holds the slot until its recovery ends, for any caller (0021 §2)
		return (
			!this.isRecovering() &&
			this.isUnlocked(key) &&
			!this.isHeld(key) &&
			this.deps.getCharacterExp() >= this.getEntryCost(key)
		);
	}

	/**
	 * Pays the entry cost and starts a run, replacing any run in progress (its
	 * entry cost is gone, like a retreat from a fight).
	 * @returns false if the area is locked, held, unknown or unaffordable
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
		if (area.marathon) saved.fights = area.marathon.fights;
		// Snapshot only when an upgrade changes it, so an unchanged run saves as before
		const phase = this.effects().phase;
		if (phase !== 1) saved.phaseMultiplier = (this.deps.getPhaseMultiplier?.() ?? 1) * phase;
		const roaming = this.roamingChanceIn(area);
		if (roaming > 0) saved.roamingBossChance = roaming;
		const { dropChance } = this.arsenal.wornJewelry().economy;
		if (dropChance > 0) saved.dropBonus = dropChance;
		this.active = this.replay(area, saved);
		this.noteMet(this.active);
		return true;
	}

	/**
	 * Per-fight chance of the zone's roaming boss. With a marathon: 0 until it is
	 * won, then for good (0027); a marathon itself ends with him, so 0 there.
	 * Without one: 0 until the zone boss falls this journey.
	 */
	private roamingChanceIn(area: Area): number {
		if (area.marathon) return 0;
		const roams = this.world.zones[area.zoneIndex].marathon
			? this.isMarathonWon(area.zoneId)
			: // The boss is the last fight of its area, so a win there is a boss beaten
				this.areas.some(
					(a) => a.zoneId === area.zoneId && a.boss && this.getCompletions(a.key) > 0
				);
		return roams ? this.world.rules.roamingBossChance : 0;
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
			fights: run.enemies.length,
			fightsBeaten: run.result.fights.slice(0, done).filter((f) => f.winner === 'player').length,
			enemy,
			damageRange: enemy ? damageSpan(run.saved.player, enemy, this.adventure) : null,
			enemyMaxHp: enemy ? enemy.maxHp : 0,
			enemyHp: enemy ? (lastHit('player')?.targetHp ?? enemy.maxHp) : 0,
			hp:
				phase === 'prepare'
					? run.saved.player.maxHp
					: hits.reduce(
							(hp, e) => (e.actor === 'enemy' ? e.targetHp : (e.healedHp ?? hp)),
							startHp
						),
			maxHp: run.saved.player.maxHp,
			hits,
			kills: [...kills.values()],
			potentialAp: [...kills.values()].reduce((sum, k) => sum + k.ap, 0) * this.getApMultiplier()
		};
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
		const fights = runFights(area, this.adventure);
		// The last fight: the zone boss, or a marathon's roaming boss
		const last = area.marathon ? area.roamingBoss : area.boss;
		const ordinary = last ? fights - 1 : fights;
		const roaming =
			roamingRunChance(this.roamingChanceIn(area), ordinary) * (area.roamingBoss.rewards.ap - mean);
		return (mean * ordinary + roaming + (last?.rewards.ap ?? 0)) * this.getApMultiplier();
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
		return this.estimateOf(key)?.estimate.winRate ?? 0;
	}

	/**
	 * The average pace of running this area again and again as the player is now
	 * (0006 §19): damage over the time spent fighting, the rest over whole trips,
	 * travel, returns and defeats included. A guide: a stat at its cap still counts
	 * its EXP. Null for an unknown area.
	 */
	getRunRates(key: string): RunRates | null {
		const found = this.estimateOf(key);
		if (!found) return null;
		const { estimate, speed } = found;
		const { time } = this.adventure;
		const { phase, recoverCutAdd, defeatDecay } = this.effects();
		const speeds = { player: speed, enemyMean: this.byKey.get(key)!.meanEnemySpeed };
		const travel = (this.deps.getPhaseMultiplier?.() ?? 1) * phase;
		// Long haul only shortens the return of a run that repeats
		const cut = (this.deps.shouldRepeat?.(key) ?? true) ? recoverCutAdd : 0;
		const fighting = estimate.meanRounds * roundSeconds(speed, time);
		const seconds =
			prepareSeconds(speeds, time, travel) +
			fighting +
			estimate.winRate * recoverSeconds(speeds, time, travel) * (1 - cut) +
			(1 - estimate.winRate) * defeatRecoverSeconds(speeds, time, travel, defeatDecay);
		const statExp = PHYSICAL_STATS.reduce((sum, s) => sum + estimate.perRun.statExp[s], 0);
		return {
			damagePerSecond: estimate.meanDamage / fighting,
			killsPerMinute: (estimate.meanFightsWon / seconds) * 60,
			apPerHour: ((estimate.perRun.ap * this.getApMultiplier()) / seconds) * 3600,
			statExpPerHour: ((statExp * this.killStatExpMultiplier()) / seconds) * 3600
		};
	}

	private estimateOf(key: string) {
		const area = this.byKey.get(key);
		if (!area) return;
		const player = this.getPlayerCombatant();
		const roaming = this.roamingChanceIn(area);
		// The whole block (kind, range, offhand), the rules and the roaming boss: any change recomputes
		const id = JSON.stringify([COMBAT_RULES, roaming, player]);
		const cached = this.estimates.get(key);
		if (cached?.player === id) return cached;
		// A fixed seed per area keeps the readout steady between recomputes
		const seed = this.areas.indexOf(area) + 1;
		const estimate = estimateAdventure(
			this.deps.getStats(),
			areaLineup(area, runFights(area, this.adventure), roaming),
			seed,
			this.adventure,
			{
				fights: runFights(area, this.adventure),
				runs: this.adventure.estimate.winChanceRuns,
				meanEnemySpeed: area.meanEnemySpeed,
				player
			}
		);
		const found = { player: id, speed: player.speed, estimate };
		this.estimates.set(key, found);
		return found;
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
		const multiplier = this.killStatExpMultiplier();
		const total = PHYSICAL_STATS.reduce((sum, s) => sum + (enemy.rewards.statExp[s] ?? 0), 0);
		const split = splitStatExp(total, area.favouredStats, this.getFavouredShare());
		for (const stat of PHYSICAL_STATS) {
			const amount = split[stat] ?? 0;
			if (amount > 0) this.deps.addStatExp(stat, amount * multiplier);
		}
		this.arsenal.trainEquipped(total);
	}

	private killStatExpMultiplier(): number {
		return (
			this.deps.getStatExpMultiplier() *
			this.effects().statExp *
			this.getBestiaryMultiplier() *
			(1 + this.arsenal.wornJewelry().economy.statExp)
		);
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
		if (run.area.marathon) {
			if (!this.isMarathonWon(run.area.zoneId)) this.state.marathonsWon.push(run.area.zoneId);
			// It leaves the list, so the pick goes back to the boss area
			this.state.selectedArea = run.area.marathon.legs.at(-1)!.key;
		}
		this.recordRun(
			run,
			'won',
			Number.isFinite(earned) ? Math.max(0, earned) : 0,
			this.collectLoot(run)
		);
		this.active = null;
		this.unlockRecords();
		this.deps.onWon?.(run.saved.area);
		// A marathon is won once. A held area: an upgrade bought mid-run can open the
		// marathon on fewer wins
		if (
			run.area.marathon ||
			this.isHeld(run.saved.area) ||
			(this.deps.shouldRepeat && !this.deps.shouldRepeat(run.saved.area))
		) {
			this.deps.onStopped('finished');
			return;
		}
		if (!this.start(run.saved.area)) this.deps.onStopped('unaffordable');
	}

	/** Rebuilds a run from its saved part: the same seed gives the same lineup and fights. */
	private replay(current: Area, saved: SavedRun): ActiveRun {
		// A run fights the enemies it was paid to fight
		const former = this.former.find(({ before }) => (saved.rules ?? 0) < before);
		const area = former?.byKey.get(current.key) ?? current;
		const adventure = this.rulesOf(saved);
		const rng = createSeededRng(saved.seed);
		// An older build that re-saved a marathon drops its length
		const fights = saved.fights ?? runFights(area, adventure);
		const enemies = areaLineup(area, fights, saved.roamingBossChance)(rng);
		const result = resolveRun(saved.player, enemies, rng, adventure, { fights });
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

	/** The combat config a saved run was paid for under: no dodging before it existed (0030) */
	private rulesOf({ rules }: SavedRun): AdventureConfig {
		if ((rules ?? 0) >= DODGE_RULES) return this.adventure;
		const { combat } = this.adventure;
		return { ...this.adventure, combat: { ...combat, dodge: { ...combat.dodge, slope: 0 } } };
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

	/** Owned items not found again since the last retreat (0024 §2) */
	getLockedItems(): number {
		return this.arsenal.lockedCount();
	}

	/** Whether the AP page is open: the first AP has been earned (kept through retreats) */
	isApUnlocked(): boolean {
		return this.state.apUnlocked;
	}

	/** Level of an AP cell or scaler this journey (0 if unknown). KP can own auto-farm (0012 §33) */
	getApUpgradeLevel(id: string): number {
		const cell = this.apConfig.cells[id];
		if (cell?.effect.unlock === 'autoFarm' && this.deps.getKnowledgeEffects?.().autoFarm) {
			return cell.costs.length;
		}
		return this.state.apUpgrades[id] ?? 0;
	}

	/** Whether auto-retry is bought this journey (a supplies cell): the toggle shows only then (0018) */
	hasAutoRetry(): boolean {
		return this.effects().autoRetry;
	}

	/** Auto-farm this journey: its level, and the numbers its cell carries (0018) */
	getAutoFarm(): { level: number; entries: number; defeatLimit: number } {
		// Not in the cached effects, which don't follow a KP purchase
		for (const [id, { effect }] of Object.entries(this.apConfig.cells)) {
			const level = effect.unlock === 'autoFarm' ? this.getApUpgradeLevel(id) : 0;
			if (level > 0) {
				return { level, entries: effect.farmEntries!, defeatLimit: effect.farmDefeatLimit! };
			}
		}
		return { level: 0, entries: 0, defeatLimit: 0 };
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
				const before = this.cellBefore(cell);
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
					needs: before && this.apConfig.cells[before].name,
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
				progress: this.gateProgress(scaler.opens).now,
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

	/** Practice EXP multiplier at any time (fresh perspective) */
	getPracticeMultiplier(): number {
		return this.effects().practice;
	}

	/** Research EXP multiplier (quiet study, deep study, fresh perspective) */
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
	 * The bestiary, met enemies, deaths, items, learned scalers and the AP page's
	 * unlock are kept.
	 */
	resetJourney(): void {
		this.learnLessons();
		this.abandon();
		this.state.ap = 0;
		this.state.journeyAp = 0;
		this.state.apUpgrades = {};
		this.invalidateEffects();
		this.state.areaCompletions = {};
		this.state.selectedArea = null;
		this.arsenal.lockItems();
	}

	private cellStatus(id: string, cell: ApCellConfig): ApCellStatus {
		const level = this.getApUpgradeLevel(id);
		if (level >= cell.costs.length) return 'maxed';
		const { rows, columns } = this.apConfig.grid.exclusive;
		const side = this.getExclusiveSide();
		if (side && side !== cell.column && columns.includes(cell.column) && rows.includes(cell.row)) {
			return 'excluded';
		}
		const before = this.cellBefore(cell);
		return before === null || this.getApUpgradeLevel(before) > 0 ? 'open' : 'locked';
	}

	/** The nearest earlier cell in the column (a column may skip a row), which must have a level first */
	private cellBefore(cell: ApCellConfig): string | null {
		let before: string | null = null;
		let beforeRow = 0;
		for (const [id, other] of Object.entries(this.apConfig.cells)) {
			if (other.column === cell.column && other.row < cell.row && other.row > beforeRow) {
				before = id;
				beforeRow = other.row;
			}
		}
		return before;
	}

	/** Open once its gate has been met, for good (0018 "Life lessons"), or with a level owned */
	private isScalerOpen(id: string, scaler: ApScalerConfig): boolean {
		if (this.getApUpgradeLevel(id) > 0 || this.state.learned.includes(id)) return true;
		const { now, need } = this.gateProgress(scaler.opens);
		return now >= need;
	}

	/**
	 * Remembers every open scaler. Within a journey the gates only move forward, so this
	 * is needed just before one goes back: a level up (the hours) and the retreat.
	 */
	learnLessons(): void {
		for (const [id, scaler] of Object.entries(this.apConfig.scalers)) {
			if (!this.state.learned.includes(id) && this.isScalerOpen(id, scaler)) {
				this.state.learned.push(id);
			}
		}
	}

	/** Where the player stands on a scaler's gate */
	private gateProgress(opens: ApScalerConfig['opens']): { now: number; need: number } {
		if ('defeats' in opens) return { now: this.state.deaths, need: opens.defeats };
		if ('entryGrowth' in opens) {
			const growth = [...this.byKey.values()].map((area) =>
				this.entryGrowth(area, this.getCompletions(area.key))
			);
			return { now: Math.max(1, ...growth), need: opens.entryGrowth };
		}
		if ('apSpent' in opens) {
			return { now: Math.max(0, this.state.journeyAp - this.state.ap), need: opens.apSpent };
		}
		if ('stat' in opens) {
			return { now: Math.max(...Object.values(this.deps.getStats())), need: opens.stat };
		}
		return { now: this.deps.getLevelHours?.() ?? 0, need: opens.levelHours };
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
		let refundShare = 0;
		let entryDivisor = 1;
		let apFactor = 1;
		let ownExp = 1;
		let echoShare = 0;
		let defeatDecay = 1;
		for (const [id, cell] of Object.entries(this.apConfig.cells)) {
			if (this.getApUpgradeLevel(id) > 0 && cell.effect.refundShare !== undefined) {
				refundShare = Math.max(refundShare, cell.effect.refundShare);
			}
			const level = Math.min(this.getApUpgradeLevel(id), cell.costs.length);
			if (level === 0) continue;
			if (cell.effect.unlock === 'autoRetry') autoRetry = true;
		}
		for (const [id, scaler] of Object.entries(this.apConfig.scalers)) {
			const n = this.getApUpgradeLevel(id);
			if (n === 0) continue;
			const e = scaler.effect;
			if (e.entryDivisorAdd !== undefined) entryDivisor *= 1 + e.entryDivisorAdd * n;
			if (e.apAdd !== undefined) apFactor *= 1 + e.apAdd * n;
			if (e.ownExpFactor !== undefined) ownExp *= e.ownExpFactor ** n;
			if (e.defeatExtraDecay !== undefined) defeatDecay *= e.defeatExtraDecay ** n;
			if (e.shareCap !== undefined && e.shareDecay !== undefined) {
				echoShare += e.shareCap * (1 - e.shareDecay ** n);
			}
		}
		const base: ApEffects = {
			autoRetry,
			entry: factor('entryFactor') / entryDivisor,
			refundChance: add('refundChanceAdd'),
			refundShare,
			phase: factor('phaseFactor'),
			statExp: (1 + add('statExpAdd')) * factor('statExpFactor'),
			unlockCompletionsAdd: add('unlockCompletionsAdd'),
			favouredShareAdd: add('favouredShareAdd'),
			practice: ownExp,
			practiceInRun: (1 + add('practiceInRunAdd')) * factor('practiceInRunFactor'),
			holdRateAdd: add('holdRateAdd'),
			clickedPhaseSeconds: add('clickedPhaseSeconds'),
			research: (1 + add('researchAdd')) * factor('researchFactor') * ownExp,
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
		if (run.area.marathon || this.isHeld(key)) return false;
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
	// Gear and the arsenal (design 0024): the item rules are in adventure/arsenal.ts
	// -------------------------------------------------------------------------

	/** The header only needs pickup sources, not the full combat and story catalog. */
	getAvailableGearPickups(): { key: string; name: string }[] {
		return this.records
			.filter(({ key }) => this.arsenal.canClaimBestiaryGear(key))
			.map(({ key, name }) => ({ key, name }));
	}

	// The pages' way to the arsenal
	getAvailableGearPickupCount(): number {
		return this.arsenal.getAvailableGearPickupCount();
	}

	claimBestiaryGear(enemy: string): OwnedItem | undefined {
		return this.arsenal.claimBestiaryGear(enemy);
	}

	refineGear(key: string): boolean {
		return this.arsenal.refineGear(key);
	}

	getOwnedGear(): OwnedGear[] {
		return this.arsenal.getOwnedGear();
	}

	getOwnedJewelry(): OwnedJewelry[] {
		return this.arsenal.getOwnedJewelry();
	}

	getSlotBonus(type: BonusType, added = 0): { total: number; bonus: number } {
		return this.arsenal.getSlotBonus(type, added);
	}

	getItemSlotBonus(key: string): number {
		return this.arsenal.getItemSlotBonus(key);
	}

	markItemSeen(key: string): boolean {
		return this.arsenal.markItemSeen(key);
	}

	getArsenalCues(): { unseen: number; levelUps: number; newSlots: number } {
		return this.arsenal.getArsenalCues();
	}

	getArsenal(): ArsenalZone[] {
		return this.arsenal.getArsenal((zoneId) => this.isZoneOpen(zoneId));
	}

	isSlotOpen(slot: WornJewelrySlot): boolean {
		return this.arsenal.isSlotOpen(slot);
	}

	getNewSlots(): WornJewelrySlot[] {
		return this.arsenal.getNewSlots();
	}

	markSlotSeen(slot: LoadoutSlot): boolean {
		return this.arsenal.markSlotSeen(slot);
	}

	equipGear(key: string, slot?: LoadoutSlot): boolean {
		return this.arsenal.equipGear(key, slot);
	}

	unequipGear(slot: LoadoutSlot): boolean {
		return this.arsenal.unequipGear(slot);
	}

	getGearBonuses(): GearBonuses {
		return this.arsenal.getGearBonuses();
	}

	/** What the run's first `fights` fights dropped, with the chest if `chest`. */
	private lootOf(run: ActiveRun, fights: number, chest: boolean): (GearItem | JewelryItem)[] {
		const { zoneId } = run.area;
		const pools = this.arsenal.gearByEnemy;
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
			this.arsenal.jewelry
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
		return this.arsenal.takeHome(loot);
	}

	/**
	 * The player's combat block under the current rules: stats, gear, kind and
	 * offhand (0023), then knowledge on the four stats, as the retreat sim
	 * measured it (0012 §30), and the healing milestone
	 */
	getPlayerCombatant(): Combatant {
		const player = buildPlayerCombatant(
			this.deps.getStats(),
			this.arsenal.getEquipped(),
			this.gear,
			this.adventure,
			this.arsenal.wornJewelry().bonuses
		);
		const regen = this.deps.getRegen?.();
		if (regen) addRegen(player, regen);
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
		return bestiaryEntries(this.records, this.adventure, this.getPlayerCombatant(), {
			...this.state,
			met: this.met,
			canClaimGear: (key) => this.arsenal.canClaimBestiaryGear(key)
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
		return bestiaryMultiplier(this.getBestiary(), this.adventure.bestiary);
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

	/** What the play log watches (0036). The live maps, not copies: it is read every second */
	getProgress(): Readonly<
		Pick<
			AdventureState,
			'areaCompletions' | 'defeats' | 'items' | 'loadout' | 'marathonsWon' | 'apUpgrades'
		>
	> & { runningArea?: string } {
		return { ...this.state, runningArea: this.active?.saved.area };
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
			learned: [...this.state.learned],
			defeats: { ...this.state.defeats },
			bestiary: structuredClone(this.state.bestiary),
			gearPickupClaims: { ...this.state.gearPickupClaims },
			seenSlots: [...this.state.seenSlots],
			readStories: [...this.state.readStories],
			marathonsWon: [...this.state.marathonsWon]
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
			learned: [...saved.learned],
			defeats: { ...saved.defeats },
			bestiary: structuredClone(saved.bestiary),
			gearPickupClaims: { ...saved.gearPickupClaims },
			seenSlots: [...saved.seenSlots],
			readStories: [...saved.readStories],
			marathonsWon: [...saved.marathonsWon]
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
