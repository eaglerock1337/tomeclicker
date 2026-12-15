/**
 * Adventure runs (design 0005, 0006 §8a, §8b, §10; v1 scope in 0005 Rollout).
 *
 * One concern: which areas are open, the run in progress, and what runs pay.
 * The Game wires it to the rest (character EXP, stats, the idle slot).
 *
 * A run is resolved in full when it starts, from a seed and the player's
 * combat block at that moment, with the pure combat core. It is then played
 * out over game time: each fight ends at a known second (time.ts), its kill
 * pays stat EXP as it is shown, and a won run pays character EXP and AP at
 * the end. The save keeps only the seed, the player's block and the elapsed
 * seconds, so a reload replays the same run and resumes where it was
 * (operator, 2026-12-14). Closing the game pauses it: v1 has no offline
 * (0006 §9a), so the tick gap is capped.
 */

import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { ZonesConfig } from '#lib/config/zones.ts';
import {
	combatantFromStats,
	expectedRun,
	resolveRun,
	type Combatant,
	type LogEntry,
	type PhysicalStats,
	type RunResult
} from '#lib/adventure/combat.ts';
import { areaLineup, worldAreas, type Area, type AreaEnemy } from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS, type PhysicalStat } from '#lib/adventure/rewards.ts';
import { travelSeconds } from '#lib/adventure/time.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

/** The run in progress as the save keeps it. */
export interface SavedRun {
	/** Area key, `zone-1/area-3` */
	area: string;
	/** Seeds the run's spawns and combat rolls */
	seed: number;
	/** Game seconds played so far, travel included */
	elapsedSeconds: number;
	/** The player's combat block when the run started; the replay fights with it */
	player: Combatant;
}

/** The adventure section of the save (format 2.2). */
export interface AdventureState {
	/** Area key → won runs */
	areaCompletions: Record<string, number>;
	/** The area last picked, shown when no run is going */
	selectedArea: string | null;
	run: SavedRun | null;
	/** Unspent adventure points */
	ap: number;
}

export function emptyAdventureState(): AdventureState {
	return { areaCompletions: {}, selectedArea: null, run: null, ap: 0 };
}

/** Why runs stopped repeating on their own. */
export type AdventureStopReason = 'death' | 'unaffordable';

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
	/** Draws run seeds */
	rng: Rng;
}

/** A run being played out: the saved part plus everything replayed from it. */
interface ActiveRun {
	saved: SavedRun;
	area: Area;
	enemies: AreaEnemy[];
	result: RunResult;
	/** Seconds into the run at which each fought fight ends */
	fightEnds: number[];
	travelSeconds: number;
	totalSeconds: number;
	/** Fights whose outcome has been applied */
	settled: number;
}

/** What the view shows of the run in progress. */
export interface RunStatus {
	area: Area;
	elapsedSeconds: number;
	totalSeconds: number;
	/** Fights finished so far, out of `fights` */
	fightsDone: number;
	fights: number;
	/** The enemy being fought, or met first while travelling */
	enemy: AreaEnemy;
	travelling: boolean;
	/** Player HP after the last finished fight */
	hp: number;
	maxHp: number;
}

/** One finished fight of the run in progress, for the fight log. */
export interface RunLogFight {
	/** Position in the run, from 0 */
	index: number;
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
	private readonly areas: Area[];
	private readonly byKey: Map<string, Area>;
	private state: Omit<AdventureState, 'run'> = emptyAdventureState();
	private active: ActiveRun | null = null;
	/** A saved run in an area this build doesn't know: kept and written back untouched */
	private unknownRun: SavedRun | null = null;
	/** The fights of the last run, kept after it ended in a death so the view can show why */
	private deathLog: RunLogFight[] = [];
	/** Win chance per area, kept while the player's combat block is unchanged */
	private readonly winChances = new Map<string, { player: string; chance: number }>();

	constructor(
		private readonly world: ZonesConfig,
		private readonly adventure: AdventureConfig,
		private readonly deps: AdventureDeps
	) {
		this.areas = worldAreas(world);
		this.byKey = new Map(this.areas.map((a) => [a.key, a]));
	}

	getAreas(): readonly Area[] {
		return this.areas;
	}

	getArea(key: string): Area | undefined {
		return this.byKey.get(key);
	}

	/** The zones in order, each with its name and areas, for the area list */
	getZones(): { id: string; name: string; areas: Area[] }[] {
		return this.world.zones.map((zone, i) => ({
			id: zone.id,
			name: zone.name,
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
		const wins = area.areaIndex === 0 ? 1 : this.world.rules.areaUnlockCompletions;
		return { previous: this.areas[index - 1], wins };
	}

	getCompletions(key: string): number {
		return this.state.areaCompletions[key] ?? 0;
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
		const index = this.areas.indexOf(area);
		if (index === 0) return true;
		const req = this.getUnlockRequirement(key)!;
		return this.getCompletions(req.previous.key) >= req.wins;
	}

	/** Character EXP to set out for this area now (0006 §8b) */
	getEntryCost(key: string): number {
		const area = this.byKey.get(key);
		return area ? area.entryCharExp * this.deps.getCharExpMultiplier() : Infinity;
	}

	canStart(key: string): boolean {
		return this.isUnlocked(key) && this.deps.getCharacterExp() >= this.getEntryCost(key);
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
		const saved: SavedRun = {
			area: key,
			seed: Math.floor(this.deps.rng.next('spawns') * 2 ** 32),
			elapsedSeconds: 0,
			player: combatantFromStats(this.deps.getStats(), this.adventure.combat)
		};
		this.active = this.replay(area, saved);
		return true;
	}

	/** Stops the run in progress. Its entry cost and unpaid rewards are lost. */
	stop(): void {
		this.active = null;
		this.deathLog = [];
		this.unknownRun = null;
	}

	/**
	 * Plays `seconds` of game time. A finished run pays out and the next one
	 * starts in the same area, carrying the leftover time; a death or an
	 * unaffordable entry stops the repeats.
	 */
	advance(seconds: number): void {
		let left = Math.max(0, seconds);
		while (this.active && left > 0) {
			const run = this.active;
			const step = Math.min(left, run.totalSeconds - run.saved.elapsedSeconds);
			run.saved.elapsedSeconds += step;
			left -= step;
			if (!this.settle(run)) return;
			if (run.saved.elapsedSeconds < run.totalSeconds) return;
			this.complete(run);
		}
	}

	getRunStatus(): RunStatus | null {
		const run = this.active;
		if (!run) return null;
		const fights = this.adventure.run.fights;
		const fightsDone = run.fightEnds.filter((end) => end <= run.saved.elapsedSeconds).length;
		const last = fightsDone > 0 ? run.result.fights[fightsDone - 1] : null;
		return {
			area: run.area,
			elapsedSeconds: run.saved.elapsedSeconds,
			totalSeconds: run.totalSeconds,
			fightsDone,
			fights,
			enemy: run.enemies[Math.min(fightsDone, run.enemies.length - 1)],
			travelling: run.saved.elapsedSeconds < run.travelSeconds,
			hp: last ? last.playerHp : run.saved.player.maxHp,
			maxHp: run.saved.player.maxHp
		};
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
		const done = run.fightEnds.filter((end) => end <= run.saved.elapsedSeconds).length;
		return this.logOf(run, done);
	}

	private logOf(run: ActiveRun, fights: number): RunLogFight[] {
		return run.result.fights.slice(0, fights).map((fight, index) => ({
			index,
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
		const player = combatantFromStats(this.deps.getStats(), this.adventure.combat);
		const id = JSON.stringify(player);
		const cached = this.winChances.get(key);
		if (cached?.player === id) return cached.chance;
		// A fixed seed per area keeps the readout steady between recomputes
		const seed = this.areas.indexOf(area) + 1;
		const { winRate } = expectedRun(
			player,
			areaLineup(area, this.adventure.run.fights),
			seed,
			this.adventure,
			this.adventure.estimate.winChanceRuns
		);
		this.winChances.set(key, { player: id, chance: winRate });
		return winRate;
	}

	/**
	 * Applies every fight that has ended by now: a won fight pays its kill's
	 * stat EXP, which a death keeps (0006 §8a). A lost or drawn fight ends the run.
	 * @returns false if the run ended in a death
	 */
	private settle(run: ActiveRun): boolean {
		while (
			run.settled < run.fightEnds.length &&
			run.fightEnds[run.settled] <= run.saved.elapsedSeconds
		) {
			const fight = run.result.fights[run.settled];
			if (fight.winner !== 'player') {
				// The run's character EXP and AP were never paid; the entry cost is forfeit
				this.deathLog = this.logOf(run, run.settled + 1);
				this.active = null;
				this.deps.onStopped('death');
				return false;
			}
			this.payKill(run.enemies[run.settled]);
			run.settled++;
		}
		return true;
	}

	private payKill(enemy: AreaEnemy): void {
		const multiplier = this.deps.getStatExpMultiplier();
		for (const stat of PHYSICAL_STATS) {
			const amount = enemy.rewards.statExp[stat] ?? 0;
			if (amount > 0) this.deps.addStatExp(stat, amount * multiplier);
		}
	}

	/** Pays a won run and starts the next one, or stops if it can't be afforded. */
	private complete(run: ActiveRun): void {
		let charExp = 0;
		let ap = 0;
		for (const enemy of run.enemies) {
			charExp += enemy.rewards.charExp;
			ap += enemy.rewards.ap;
		}
		this.deps.addCharacterExp(charExp * this.deps.getCharExpMultiplier());
		this.state.ap += ap;
		this.state.areaCompletions[run.saved.area] = this.getCompletions(run.saved.area) + 1;
		this.active = null;
		if (!this.start(run.saved.area)) this.deps.onStopped('unaffordable');
	}

	/** Rebuilds a run from its saved part: the same seed gives the same lineup and fights. */
	private replay(area: Area, saved: SavedRun): ActiveRun {
		const rng = createSeededRng(saved.seed);
		const enemies = areaLineup(area, this.adventure.run.fights)(rng);
		const result = resolveRun(saved.player, enemies, rng, this.adventure);
		const time = this.adventure.time;
		const travel = travelSeconds(
			{ player: saved.player.speed, enemyMean: area.meanEnemySpeed },
			time
		);
		let t = travel;
		const fightEnds = result.fights.map((fight) => {
			t += fight.rounds * time.secondsPerRound + time.secondsBetweenFights;
			return t;
		});
		const run: ActiveRun = {
			saved,
			area,
			enemies,
			result,
			fightEnds,
			travelSeconds: travel,
			totalSeconds: t,
			settled: 0
		};
		// Fights that ended before the save were paid before it
		run.settled = fightEnds.filter((end) => end <= saved.elapsedSeconds).length;
		return run;
	}

	serialize(): AdventureState {
		const run = this.active
			? { ...this.active.saved, player: { ...this.active.saved.player } }
			: this.unknownRun;
		return {
			areaCompletions: { ...this.state.areaCompletions },
			selectedArea: this.state.selectedArea,
			run,
			ap: this.state.ap
		};
	}

	/**
	 * Loads saved state. A run resumes where it was; a run in an area this
	 * build doesn't know is kept and written back, but not played.
	 */
	load(saved: AdventureState): void {
		this.state = {
			areaCompletions: { ...saved.areaCompletions },
			selectedArea: saved.selectedArea,
			ap: saved.ap
		};
		this.active = null;
		this.unknownRun = null;
		if (!saved.run) return;
		const area = this.byKey.get(saved.run.area);
		const run = { ...saved.run, player: { ...saved.run.player } };
		if (!area) {
			this.unknownRun = run;
			return;
		}
		const active = this.replay(area, run);
		// An honest save never holds a lost fight that has already ended (the
		// death clears the run) or a finished run (it pays out in the same tick).
		// A hand-edited one might: drop the first, finish the second.
		if (active.result.fights.slice(0, active.settled).some((f) => f.winner !== 'player')) return;
		this.active = active;
		if (run.elapsedSeconds >= active.totalSeconds) this.complete(active);
	}
}
