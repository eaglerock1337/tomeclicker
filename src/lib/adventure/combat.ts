/**
 * Adventure combat core (design 0006 §9a, §10).
 *
 * Pure and deterministic for a given Rng: no Game, no save, no Svelte. The
 * game, the per-area win-chance readout, the offline expected-value payout
 * and the balance sim (0014: "the sim runs the real game code") all resolve
 * fights through this one module, so they can't drift apart.
 *
 * Fights resolve in ITRTG pet-dungeon rounds (design/reference/itrtg.md):
 * each round every combatant acts once, and the speed ratio against the
 * opponent adds a chance of a 2nd and then a 3rd action. Constants come from adventure.yaml (all placeholders).
 */

import type { AdventureConfig, ElementId } from '#lib/config/config-loader.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

export type CombatConstants = AdventureConfig['combat'];

/** Actions per round are capped at 3 (0006 §9a, after ITRTG). Structural, not a tuning knob. */
export const MAX_ACTIONS_PER_ROUND = 3;

/**
 * The combat rules version a run is saved with (0023). Raise it when a change would
 * replay a saved run differently, and give the older version its replay branch. 1 to
 * 3 had theirs until the fresh start (0028), so save 3.0 begins at 4. 5 adds dodging (0030). 6 is
 * the rebalance: stronger enemies at zone 2's entrance (0031). 7 doubles the gap between
 * heavy and light weapons, which enemies carry too (0023). 8 is zone 1's stronger boss (0031).
 */
export const COMBAT_RULES = 8;
/** The first rules version with dodging; older runs replay without it */
export const DODGE_RULES = 5;
/** The first rules version with the rebalanced enemies; older runs replay the retired strengths */
export const REBALANCE_RULES = 6;
/** The first rules version with the wider weapon kinds; enemies in older runs keep the retired damage */
export const KIND_RULES = 7;
/** The first rules version with zone 1's stronger boss; older runs end against the former one */
export const BOSS_RULES = 8;

/** A fighter's combat stat block. Enemies are given one directly; the player's comes from stats. */
export interface Combatant {
	maxHp: number;
	attack: number;
	defense: number;
	speed: number;
	/**
	 * Half-width of this fighter's per-hit damage roll (0023), overriding the
	 * config's. The player's is saved with the run at entry (SavedRun.player).
	 */
	damageRange?: number;
	/**
	 * Offhand effects (0023), either side; the player's is saved with the run at
	 * entry. Without one, no effect rolls and no new rng stream is drawn.
	 */
	offhand?: Offhand;
	/** Its main hits can add elemental damage (0024 §6). Without one, nothing rolls */
	elemental?: ElementalHit;
	/** Player only: a chance each round to heal (0027 §2). Without one, nothing rolls */
	regen?: Regen;
	/** Base chance to dodge, before speed's (0030): from worn jewelry and gear. Absent: 0 */
	dodge?: number;
}

/** A `chance` each round to restore `share` of max HP. */
export interface Regen {
	chance: number;
	share: number;
}

/**
 * A chance for a main hit to add `share` of its own damage. The element only names it:
 * it is ordinary damage until elements have rules (0008), so a defense cuts it too.
 */
export interface ElementalHit {
	element: ElementId;
	chance: number;
	share: number;
}

/**
 * A shield defends: one roll per incoming hit, absolute bands. u below
 * deflectChance deflects (0 damage); else u below deflectChance + blockChance
 * blocks (damage × (1 − blockShare)); else the hit lands in full.
 */
export interface ShieldOffhand {
	type: 'shield';
	deflectChance: number;
	blockChance: number;
	blockShare: number;
}

/**
 * A weapon offhand parries (one roll per incoming hit, damage × (1 − parryShare))
 * and may follow up after a surplus action. followUpAttack is precomputed by
 * the caller (50% of Strength attack plus the item's attack, 0023).
 */
export interface WeaponOffhand {
	type: 'weapon';
	followUpBase: number;
	followUpAttack: number;
	/** False turns follow-ups off entirely (an enemy's `traits` in zones.yaml); speed alone can't add them back. */
	followUps?: boolean;
	parryChance: number;
	parryShare: number;
}

export type Offhand = ShieldOffhand | WeaponOffhand;

/** The four physical stats that feed combat (0006 §1). */
export interface PhysicalStats {
	strength: number;
	agility: number;
	willpower: number;
	endurance: number;
}

/**
 * Range stance (0006 §10). A typed hook only: stances and range movesets are
 * not designed yet, so every stance currently fights the same. Center is the
 * full-idle choice.
 */
export type Stance = 'forward' | 'center' | 'rear';

export type Side = 'player' | 'enemy';

/** A fighter's state as the round hook sees it. */
export interface FighterView {
	readonly combatant: Readonly<Combatant>;
	readonly hp: number;
}

/**
 * Player buffs for one round. The hook is where Unleash-style buffs drop in
 * later (0006 §9a); v1 is fully idle and passes none.
 */
export interface RoundBuff {
	attackMultiplier?: number;
	defenseMultiplier?: number;
	/** HP restored at the start of the round, capped at max HP */
	heal?: number;
}

export type RoundHook = (ctx: {
	round: number;
	player: FighterView;
	enemy: FighterView;
}) => RoundBuff | undefined;

export interface FightOptions {
	/** Player's starting HP; defaults to full. Runs carry HP across fights (0006 §10). */
	playerHp?: number;
	stance?: Stance;
	/** Called at the start of every round; the v1 default does nothing. */
	onRound?: RoundHook;
	/** Record the action log (default true). Monte Carlo turns it off. */
	log?: boolean;
}

export interface LogEntry {
	round: number;
	actor: Side;
	damage: number;
	/** The target's HP after the hit */
	targetHp: number;
	/** HP the round's heal restored, on the round's first entry only */
	healed?: number;
	/** The player's HP after that heal, before this hit; set with `healed` */
	healedHp?: number;
	/** Set only on a follow-up hit (0023) */
	followUp?: true;
	/** Set only when the hit added elemental damage: the part of `damage` that is its own */
	elemental?: { element: ElementId; damage: number };
	/** Set only when the target dodged, or its offhand triggered on this hit */
	defense?: Defense;
	/** Damage the defense took off this hit; set with `defense` */
	absorbed?: number;
}

export type Defense = 'dodge' | 'deflect' | 'block' | 'parry';

export interface FightResult {
	/** 'none' when the round cap ended the fight */
	winner: Side | 'none';
	rounds: number;
	playerHp: number;
	enemyHp: number;
	log: LogEntry[];
}

const noBuffs: RoundHook = () => undefined;

/** Derives the player's stat block: Agility → speed, Strength → attack, Willpower → defense, Endurance → HP. */
export function combatantFromStats(stats: PhysicalStats, constants: CombatConstants): Combatant {
	const c = constants.stats;
	return {
		maxHp: stats.endurance * c.hpPerEndurance,
		attack: stats.strength * c.attackPerStrength,
		defense: stats.willpower * c.defensePerWillpower,
		speed: stats.agility * c.speedPerAgility
	};
}

/**
 * Damage = max(minDamageShare × attack, attack − defense × defenseFactor): the
 * ITRTG subtractive shape without its fixed D/(D+200) mitigation, with a floor
 * that is a share of the attacker's attack instead of a flat 1. Homogeneous of
 * degree 1, so scaling every stat on both sides by k scales damage by k (draft
 * adventure-scaling §2.1: scale-freedom).
 */
export function damage(attack: number, defense: number, constants: CombatConstants): number {
	const d = constants.damage;
	return Math.max(d.minDamageShare * attack, attack - defense * d.defenseFactor);
}

/** Half-width of the attacker's damage roll: its own override, else the config's. */
export function effectiveDamageRange(attacker: Combatant, constants: CombatConstants): number {
	return attacker.damageRange ?? constants.damage.range;
}

/** Lowest and highest damage of a hit that deals `base` with the given range. */
export function damageBounds(base: number, range: number): { min: number; max: number } {
	return { min: base * (1 - range), max: base * (1 + range) };
}

/**
 * The damage range readout: lowest and highest hit of attacker against
 * defender, after defense and the minimum-damage floor (0023).
 */
export function damageRange(
	attacker: Combatant,
	defender: Combatant,
	constants: CombatConstants
): { min: number; max: number } {
	return damageBounds(
		damage(attacker.attack, defender.defense, constants),
		effectiveDamageRange(attacker, constants)
	);
}

/**
 * One hit's damage: the usual damage times 1 + range × (2u − 1), uniform in
 * ±range. Range 0 draws nothing, so legacy fights keep their exact streams.
 * Each side rolls on its own stream, apart from the action rolls.
 */
export function rollDamage(
	base: number,
	range: number,
	rng: Rng,
	stream: 'damage-player' | 'damage-enemy'
): number {
	if (range === 0) return base;
	return base * (1 + range * (2 * rng.next(stream) - 1));
}

/**
 * Diminishing returns on a chance: identity up to `cap`, then
 * cap + (1 − cap)(1 − e^(−(x − cap)/(1 − cap))), continuous with slope 1 at the
 * cap and approaching but never reaching 1 (0023 numbers draft).
 */
export function softCap(x: number, cap: number): number {
	if (x <= cap) return Math.max(0, x);
	const room = 1 - cap;
	return cap + room * (1 - Math.exp(-(x - cap) / room));
}

/** Excess speed ratio counted for a chance: far past where the soft cap flattens, but finite. */
const MAX_CHANCE_EXCESS = 4;

/** Own speed over the opponent's, by the same zero-speed rules as actionChances. */
function speedRatio(speed: number, opponentSpeed: number): number {
	return opponentSpeed > 0 ? speed / opponentSpeed : speed > 0 ? Infinity : 1;
}

/**
 * Chance of a follow-up after a surplus action (0023): the weapon's base plus
 * slope per step of excess speed ratio, through the soft cap. A slope of 0
 * means speed adds nothing.
 */
export function followUpChance(
	base: number,
	speed: number,
	opponentSpeed: number,
	constants: CombatConstants
): number {
	return speedChance(base, speed, opponentSpeed, constants.followUp);
}

/**
 * Chance to dodge a hit (0030): the fighter's base, which an item can give, plus
 * more for being faster than the attacker. Without a base only the faster one can.
 */
export function dodgeChance(
	base: number | undefined,
	speed: number,
	attackerSpeed: number,
	constants: CombatConstants
): number {
	return speedChance(base ?? 0, speed, attackerSpeed, constants.dodge);
}

function speedChance(
	base: number,
	speed: number,
	opponentSpeed: number,
	{ slope, softCap: cap }: { slope: number; softCap: number }
): number {
	const excess = Math.max(0, speedRatio(speed, opponentSpeed) - 1);
	// A stopped opponent (infinite ratio) would saturate the soft cap to exactly 1; keep it below
	return softCap(base + slope * Math.min(excess, MAX_CHANCE_EXCESS), cap);
}

/**
 * The defender's offhand against one hit of `dealt`: one roll, drawn only when
 * there is an offhand. Returns the damage that lands and what triggered.
 */
function defend(
	offhand: Offhand | undefined,
	dealt: number,
	rng: Rng,
	stream: 'defense-player' | 'defense-enemy'
): { damage: number; defense?: Defense; absorbed?: number } {
	if (!offhand) return { damage: dealt };
	const u = rng.next(stream);
	if (offhand.type === 'shield') {
		if (u < offhand.deflectChance) return { damage: 0, defense: 'deflect', absorbed: dealt };
		if (u < offhand.deflectChance + offhand.blockChance) {
			const damage = dealt * (1 - offhand.blockShare);
			return { damage, defense: 'block', absorbed: dealt - damage };
		}
		return { damage: dealt };
	}
	if (u < offhand.parryChance) {
		const damage = dealt * (1 - offhand.parryShare);
		return { damage, defense: 'parry', absorbed: dealt - damage };
	}
	return { damage: dealt };
}

function clamp01(x: number): number {
	return Math.min(1, Math.max(0, x));
}

/**
 * Chances of a 2nd and a 3rd action this round. Speed is a ratio against the
 * opponent's: with x = max(0, own / opponent − 1), the 2nd-action chance is
 * x / secondActionFullAt and the 3rd climbs from secondActionFullAt to
 * thirdActionFullAt, both clamped to [0, 1]. With the proposed 1 and 2 the
 * expected actions are clamp(own / opponent, 1, 3). A zero or negative
 * opponent speed counts as infinitely slow (3 actions), unless we are at 0
 * too, which counts as equal.
 */
export function actionChances(
	speed: number,
	opponentSpeed: number,
	constants: CombatConstants
): { second: number; third: number } {
	const { secondActionFullAt, thirdActionFullAt } = constants.speed;
	const ratio = opponentSpeed > 0 ? speed / opponentSpeed : speed > 0 ? Infinity : 1;
	const x = Math.max(0, ratio - 1);
	return {
		second: clamp01(x / secondActionFullAt),
		third: clamp01((x - secondActionFullAt) / (thirdActionFullAt - secondActionFullAt))
	};
}

/**
 * Actions this round: 1, plus a speed-ratio chance of a 2nd, then a 3rd.
 * Always draws exactly two rolls so the stream's position doesn't depend on
 * the outcome, which keeps seeded comparisons between builds aligned.
 */
export function actionsThisRound(
	speed: number,
	opponentSpeed: number,
	rng: Rng,
	constants: CombatConstants
): number {
	const chances = actionChances(speed, opponentSpeed, constants);
	const second = rng.next('combat') < chances.second;
	const third = rng.next('combat') < chances.third;
	if (!second) return 1;
	return third ? 3 : 2;
}

/**
 * Resolves one fight. The faster side acts first in each round (ITRTG: speed
 * sets the turn order), the player on a tie, and the two sides alternate
 * actions. The fight ends when one side reaches 0 HP or at the round cap.
 */
export function resolveFight(
	player: Combatant,
	enemy: Combatant,
	rng: Rng,
	constants: CombatConstants,
	options: FightOptions = {}
): FightResult {
	const onRound = options.onRound ?? noBuffs;
	const keepLog = options.log ?? true;
	const log: LogEntry[] = [];
	const hp: Record<Side, number> = {
		player: Math.min(player.maxHp, options.playerHp ?? player.maxHp),
		enemy: enemy.maxHp
	};
	// A player who starts a fight already down loses it without acting
	if (hp.player <= 0) {
		return { winner: 'enemy', rounds: 0, playerHp: hp.player, enemyHp: hp.enemy, log };
	}
	const order: [Side, Side] =
		player.speed >= enemy.speed ? ['player', 'enemy'] : ['enemy', 'player'];

	const dodge: Record<Side, number> = {
		player: dodgeChance(player.dodge, player.speed, enemy.speed, constants),
		enemy: dodgeChance(enemy.dodge, enemy.speed, player.speed, constants)
	};

	for (let round = 1; round <= constants.roundCap; round++) {
		const buff =
			onRound({
				round,
				player: { combatant: player, hp: hp.player },
				enemy: { combatant: enemy, hp: hp.enemy }
			}) ?? {};
		const { regen } = player;
		let heal = buff.heal ?? 0;
		if (regen && rng.next('regen') < regen.chance) heal += regen.share * player.maxHp;
		let healed = 0;
		if (heal) {
			const before = hp.player;
			hp.player = Math.min(player.maxHp, hp.player + heal);
			healed = hp.player - before;
		}
		const healedHp = hp.player;
		const stats: Record<Side, { attack: number; defense: number }> = {
			player: {
				attack: player.attack * (buff.attackMultiplier ?? 1),
				defense: player.defense * (buff.defenseMultiplier ?? 1)
			},
			enemy: { attack: enemy.attack, defense: enemy.defense }
		};
		const actions: Record<Side, number> = {
			player: actionsThisRound(player.speed, enemy.speed, rng, constants),
			enemy: actionsThisRound(enemy.speed, player.speed, rng, constants)
		};

		// One hit: damage roll, then the target's dodge, then its offhand. Returns what landed.
		const strike = (actor: Side, attack: number, followUp: boolean) => {
			const target: Side = actor === 'player' ? 'enemy' : 'player';
			const attacker = actor === 'player' ? player : enemy;
			const defender = actor === 'player' ? enemy : player;
			const rolled = rollDamage(
				damage(attack, stats[target].defense, constants),
				effectiveDamageRange(attacker, constants),
				rng,
				actor === 'player' ? 'damage-player' : 'damage-enemy'
			);
			// Main hits only: a follow-up is the other hand's
			const extra = followUp ? undefined : attacker.elemental;
			const added =
				extra &&
				rng.next(actor === 'player' ? 'elemental-player' : 'elemental-enemy') < extra.chance
					? extra
					: undefined;
			const dealt = added ? rolled * (1 + added.share) : rolled;
			const dodged =
				dodge[target] > 0 &&
				rng.next(target === 'player' ? 'dodge-player' : 'dodge-enemy') < dodge[target];
			const hit: ReturnType<typeof defend> = dodged
				? { damage: 0, defense: 'dodge', absorbed: dealt }
				: defend(
						defender.offhand,
						dealt,
						rng,
						target === 'player' ? 'defense-player' : 'defense-enemy'
					);
			hp[target] = Math.max(0, hp[target] - hit.damage);
			if (keepLog) {
				const entry: LogEntry = { round, actor, damage: hit.damage, targetHp: hp[target] };
				if (healed > 0) {
					entry.healed = healed;
					entry.healedHp = healedHp;
					healed = 0;
				}
				if (followUp) entry.followUp = true;
				if (added && hit.damage > 0) {
					const { element, share } = added;
					entry.elemental = { element, damage: (hit.damage * share) / (1 + share) };
				}
				if (hit.defense) {
					entry.defense = hit.defense;
					entry.absorbed = hit.absorbed;
				}
				log.push(entry);
			}
			return hit;
		};
		const finished = (actor: Side): FightResult => ({
			winner: actor,
			rounds: round,
			playerHp: hp.player,
			enemyHp: hp.enemy,
			log
		});

		for (let i = 0; i < MAX_ACTIONS_PER_ROUND; i++) {
			for (const actor of order) {
				if (i >= actions[actor]) continue;
				const target: Side = actor === 'player' ? 'enemy' : 'player';
				const hit = strike(actor, stats[actor].attack, false);
				if (hp[target] === 0) return finished(actor);
				// A surplus action (the opponent has no action at this slot) that landed
				// with no defense triggering opens one follow-up window (0023)
				const attacker = actor === 'player' ? player : enemy;
				const offhand = attacker.offhand;
				if (offhand?.type !== 'weapon' || offhand.followUps === false) continue;
				if (i < actions[target] || hit.defense) continue;
				const chance = followUpChance(
					offhand.followUpBase,
					attacker.speed,
					(actor === 'player' ? enemy : player).speed,
					constants
				);
				if (rng.next(actor === 'player' ? 'followup-player' : 'followup-enemy') < chance) {
					// Round attack buffs reach follow-ups too (0023): the same multiplier as a main hit
					const buffed = actor === 'player' ? (buff.attackMultiplier ?? 1) : 1;
					strike(actor, offhand.followUpAttack * buffed, true);
					if (hp[target] === 0) return finished(actor);
				}
			}
		}
	}
	return {
		winner: 'none',
		rounds: constants.roundCap,
		playerHp: hp.player,
		enemyHp: hp.enemy,
		log
	};
}

export interface RunResult {
	/** True only if every fight was won; a loss or a round-cap draw ends the run */
	won: boolean;
	fightsWon: number;
	rounds: number;
	/** Player HP at the end (0 on a death) */
	hpLeft: number;
	fights: FightResult[];
}

/**
 * Resolves one run: a fixed number of fights (`options.fights` for a run with a
 * length of its own, a marathon's) against the given
 * lineup, HP carried from fight to fight (0006 §10). A loss ends the run, and
 * the caller forfeits its loot, EXP and entry cost (0006 §8a, §8b).
 */
export function resolveRun(
	player: Combatant,
	enemies: readonly Combatant[],
	rng: Rng,
	adventure: AdventureConfig,
	options: Omit<FightOptions, 'playerHp'> & { fights?: number } = {}
): RunResult {
	const length = options.fights ?? adventure.run.fights;
	if (enemies.length !== length) {
		throw new RangeError(`a run has ${length} fights, got ${enemies.length} enemies`);
	}
	let hp = player.maxHp;
	let rounds = 0;
	const fights: FightResult[] = [];
	for (const enemy of enemies) {
		const fight = resolveFight(player, enemy, rng, adventure.combat, { ...options, playerHp: hp });
		fights.push(fight);
		rounds += fight.rounds;
		hp = fight.playerHp;
		if (fight.winner !== 'player') {
			return { won: false, fightsWon: fights.length - 1, rounds, hpLeft: hp, fights };
		}
	}
	return { won: true, fightsWon: fights.length, rounds, hpLeft: hp, fights };
}

/** A run's lineup: fixed, or drawn per run (spawn weights plug in here later). */
export type Lineup = readonly Combatant[] | ((rng: Rng) => readonly Combatant[]);

export interface RunEstimate {
	runs: number;
	winRate: number;
	meanFightsWon: number;
	/** Mean rounds per run, wins and losses together; with a round duration this gives runs per hour */
	meanRounds: number;
	/** Mean HP left over the won runs; 0 if none were won */
	meanHpLeftOnWin: number;
}

/**
 * Seeded Monte Carlo over many runs: the estimate behind the win-chance
 * readout and offline expected value (0006 §9a). Deterministic: the same seed,
 * inputs and run count give the same estimate.
 */
export function expectedRun(
	player: Combatant,
	lineup: Lineup,
	seed: number,
	adventure: AdventureConfig,
	runs: number = adventure.estimate.runs
): RunEstimate {
	if (!Number.isInteger(runs) || runs < 1) {
		throw new RangeError(`expectedRun needs a positive whole number of runs, got ${runs}`);
	}
	const rng = createSeededRng(seed);
	let wins = 0;
	let fightsWon = 0;
	let rounds = 0;
	let hpOnWin = 0;
	for (let i = 0; i < runs; i++) {
		const enemies = typeof lineup === 'function' ? lineup(rng) : lineup;
		const run = resolveRun(player, enemies, rng, adventure, { log: false });
		fightsWon += run.fightsWon;
		rounds += run.rounds;
		if (run.won) {
			wins++;
			hpOnWin += run.hpLeft;
		}
	}
	return {
		runs,
		winRate: wins / runs,
		meanFightsWon: fightsWon / runs,
		meanRounds: rounds / runs,
		meanHpLeftOnWin: wins ? hpOnWin / wins : 0
	};
}
