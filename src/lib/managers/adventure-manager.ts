/**
 * Adventure runs (design 0005, 0006 §8a, §8b, §10; v1 scope in 0005 Rollout).
 *
 * One concern: which areas are open, the run in progress, and what runs pay.
 * The Game wires it to the rest (character EXP, stats, the idle slot).
 *
 * A run is resolved in full when it starts, from a seed and the player's
 * combat block at that moment, with the pure combat core. It is then played
 * out over game time (0006 §14): a prepare phase, the fights (each ends at a
 * known second, and its rounds land `secondsPerRound` apart so a view can
 * show the blows as they come), then, after a win, a recover phase. A kill
 * pays stat EXP when its fight ends; a won run pays character EXP and AP when
 * it recovers, and a death ends the run the moment its fatal fight does, with
 * no recover (operator, 2026-12-15). Stopping a run mid-fight turns for home
 * (0006 §15): the fight in progress is dropped and the recover phase starts
 * from there; once it ends the player is home, with the stat EXP already paid
 * and no chest, character EXP or AP. The save keeps only the seed, the
 * player's block and the elapsed seconds, so a reload replays the same run and resumes where it was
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
import { prepareSeconds, recoverSeconds } from '#lib/adventure/time.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

/** The run in progress as the save keeps it. */
export interface SavedRun {
	/** Area key, `zone-1/area-3` */
	area: string;
	/** Seeds the run's spawns and combat rolls */
	seed: number;
	/** Game seconds played so far, prepare and recover included */
	elapsedSeconds: number;
	/** The player's combat block when the run started; the replay fights with it */
	player: Combatant;
	/**
	 * The elapsed second the player stopped the run and turned for home (2.4,
	 * 0006 §15), or absent: no fight after it counts, and the run ends one
	 * recover phase later. Left out of the save while the run isn't stopped.
	 */
	stoppedAt?: number | null;
}

/** One item the player has found (2.4, 0017): persisted, not yet written by any build. */
export interface SavedItem {
	/** Copies found: the item's mastery, which sets its level ceiling (0006 §5) */
	drops: number;
	level: number;
	itemExp: number;
	/** Fields a newer build wrote: kept and written back (unknown-value policy) */
	[field: string]: unknown;
}

/** The adventure section of the save (format 2.4). */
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
	/** Item key → what the player has of it (2.4, 0017). Nothing writes it yet: gear comes next */
	items: Record<string, SavedItem>;
	/** Slot → item key (2.4, 0017). Nothing writes it yet */
	loadout: Record<string, string>;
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
		loadout: {}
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
	shouldRepeat?(): boolean;
	/**
	 * Scales the prepare and recover phases (0006 §14): the seam for the later
	 * upgrade that shortens or removes them. Defaults to 1; 0 removes them.
	 * Read when a run starts and again when a saved run is replayed, so the
	 * upgrade must snapshot it into SavedRun before it can change mid-run.
	 */
	getPhaseMultiplier?(): number;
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
	/** Prepare ends (the first fight starts) here */
	prepareSeconds: number;
	/**
	 * The run ends here: the last fight's end, plus recover if it was won; for
	 * a stopped run, the stop plus recover. Internal: a view must not show it (§14).
	 */
	totalSeconds: number;
	/** Length of the recover phase, for a win or a stop */
	recoverSeconds: number;
	/** Fights whose outcome has been applied */
	settled: number;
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
}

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
	private readonly areas: Area[];
	private readonly byKey: Map<string, Area>;
	private state: Omit<AdventureState, 'run' | 'metEnemies'> = emptyAdventureState();
	private met = new Set<string>();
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
		const wins = area.areaIndex === 0 ? 1 : this.world.rules.areaUnlockCompletions;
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
		this.noteMet(this.active);
		return true;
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
	 */
	stop(): void {
		const run = this.active;
		if (!run) {
			this.abandon();
			return;
		}
		if (this.isStopped(run)) return;
		const elapsed = run.saved.elapsedSeconds;
		if (elapsed < run.prepareSeconds || elapsed >= run.fightEnds[run.fightEnds.length - 1]) return;
		run.saved.stoppedAt = elapsed;
		this.applyStop(run);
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
	 * starts in the same area, carrying the leftover time; a death ends the
	 * run at once (no recover phase), an unaffordable entry stops the repeats, and
	 * with repeating off the run that just paid is the last.
	 */
	advance(seconds: number): void {
		let left = Math.max(0, seconds);
		while (this.active && left > 0) {
			const run = this.active;
			const step = Math.min(left, run.totalSeconds - run.saved.elapsedSeconds);
			run.saved.elapsedSeconds += step;
			left -= step;
			this.noteMet(run);
			this.settle(run);
			if (run.saved.elapsedSeconds < run.totalSeconds) return;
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
		const played = run.result.fights.length;
		const done = run.fightEnds.filter((end) => end <= clock).length;
		const phase: RunPhase = returning
			? 'recover'
			: elapsed < run.prepareSeconds
				? 'prepare'
				: done < played
					? 'fight'
					: 'recover';
		const index = phase === 'prepare' ? 0 : done < played ? done : played - 1;
		const fight = run.result.fights[index];
		const enemy = phase === 'prepare' ? null : run.enemies[index];
		const startHp = index > 0 ? run.result.fights[index - 1].playerHp : run.saved.player.maxHp;

		let hits: LogEntry[] = [];
		if (phase !== 'prepare') {
			const start = index > 0 ? run.fightEnds[index - 1] : run.prepareSeconds;
			hits = fight.log.filter(
				(entry) =>
					(phase === 'recover' && !returning) || this.blowSeconds(fight.log, entry, start) <= clock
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
				ap: 0
			};
			kill.count++;
			kill.ap += run.enemies[i].rewards.ap;
			kills.set(key, kill);
		}

		return {
			area: run.area,
			elapsedSeconds: elapsed,
			phase,
			returning,
			phaseSecondsLeft:
				phase === 'prepare'
					? run.prepareSeconds - elapsed
					: phase === 'recover'
						? Math.max(0, run.totalSeconds - elapsed)
						: null,
			phaseSecondsTotal:
				phase === 'prepare' ? run.prepareSeconds : phase === 'recover' ? run.recoverSeconds : null,
			fightIndex: index,
			fights: this.adventure.run.fights,
			fightsBeaten: run.result.fights.slice(0, done).filter((f) => f.winner === 'player').length,
			enemy,
			enemyMaxHp: enemy ? enemy.maxHp : 0,
			enemyHp: enemy ? (lastHit('player')?.targetHp ?? enemy.maxHp) : 0,
			hp: phase === 'prepare' ? run.saved.player.maxHp : (lastHit('enemy')?.targetHp ?? startHp),
			maxHp: run.saved.player.maxHp,
			hits,
			kills: [...kills.values()]
		};
	}

	/**
	 * Game seconds from the run's start to its end (recover included if won), or null
	 * with no run. For tests and the sim only: a view must not show it, since
	 * it reads as a fixed timer and gives the outcome away (0006 §14).
	 */
	getRunEndSeconds(): number | null {
		return this.active?.totalSeconds ?? null;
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

	/**
	 * Seconds into the run at which a blow lands: the i-th of n blows of a round
	 * at the round's start + (i+1)/(n+1) of it, so a round's blows never wait for
	 * its end. Display only: fight ends, and so run length, don't depend on it.
	 */
	private blowSeconds(log: readonly LogEntry[], entry: LogEntry, fightStart: number): number {
		const inRound = log.filter((e) => e.round === entry.round);
		const i = inRound.indexOf(entry);
		const { secondsPerRound } = this.adventure.time;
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
	 * Pays the stat EXP of every won fight that has ended by now, which a death
	 * keeps (0006 §8a). A lost fight pays nothing; a death ends the run there.
	 */
	private settle(run: ActiveRun): void {
		const clock = this.clockOf(run);
		while (run.settled < run.fightEnds.length && run.fightEnds[run.settled] <= clock) {
			if (run.result.fights[run.settled].winner === 'player') {
				this.payKill(run.enemies[run.settled]);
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

	private payKill(enemy: AreaEnemy): void {
		const multiplier = this.deps.getStatExpMultiplier();
		for (const stat of PHYSICAL_STATS) {
			const amount = enemy.rewards.statExp[stat] ?? 0;
			if (amount > 0) this.deps.addStatExp(stat, amount * multiplier);
		}
	}

	/**
	 * The run is over (a win's recover phase, a death's fatal fight, or a
	 * stopped run's trip home): pay a win, or end on a death or the stop.
	 */
	private finish(run: ActiveRun): void {
		if (this.isStopped(run)) {
			// Home safe: kills were paid as they fell; the chest, character EXP and AP stay behind
			this.active = null;
			this.deps.onStopped('stopped');
			return;
		}
		if (run.result.won) {
			this.complete(run);
			return;
		}
		// The run's character EXP and AP were never paid; the entry cost is forfeit
		this.deathLog = this.logOf(run, run.result.fights.length);
		this.state.deaths++;
		this.active = null;
		this.deps.onStopped('death');
	}

	/**
	 * Pays a won run, then starts the next one if repeating is on: stops as
	 * 'unaffordable' if it can't be paid for, or as 'finished' if repeating is off.
	 */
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
		if (this.deps.shouldRepeat && !this.deps.shouldRepeat()) {
			this.deps.onStopped('finished');
			return;
		}
		if (!this.start(run.saved.area)) this.deps.onStopped('unaffordable');
	}

	/** Rebuilds a run from its saved part: the same seed gives the same lineup and fights. */
	private replay(area: Area, saved: SavedRun): ActiveRun {
		const rng = createSeededRng(saved.seed);
		const enemies = areaLineup(area, this.adventure.run.fights)(rng);
		const result = resolveRun(saved.player, enemies, rng, this.adventure);
		const time = this.adventure.time;
		const speeds = { player: saved.player.speed, enemyMean: area.meanEnemySpeed };
		const multiplier = this.deps.getPhaseMultiplier?.() ?? 1;
		const prepare = prepareSeconds(speeds, time, multiplier);
		let t = prepare;
		const fightEnds = result.fights.map((fight) => {
			t += fight.rounds * time.secondsPerRound;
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
			// A death returns to idle at once; only a won run recovers (0006 §14)
			totalSeconds: t + (result.won ? recover : 0),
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
			loadout: { ...this.state.loadout }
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
			ap: saved.ap,
			deaths: saved.deaths,
			items: structuredClone(saved.items),
			loadout: { ...saved.loadout }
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
		if (run.elapsedSeconds >= active.totalSeconds) this.finish(active);
	}
}

/** A copy of a saved run, with `stoppedAt` left out unless the run was stopped (a 2.3 run round-trips unchanged). */
function copyRun(saved: SavedRun): SavedRun {
	const { stoppedAt, ...rest } = saved;
	const run: SavedRun = { ...rest, player: { ...saved.player } };
	if (stoppedAt !== undefined && stoppedAt !== null) run.stoppedAt = stoppedAt;
	return run;
}
