import { describe, it, expect } from 'vitest';
import {
	actionChances,
	actionsThisRound,
	combatantFromStats,
	damage,
	damageRange,
	dodgeChance,
	expectedRun,
	resolveFight,
	resolveRun,
	MAX_ACTIONS_PER_ROUND,
	type Combatant
} from '#lib/adventure/combat.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

const adventure = loadAdventure();
const combat = adventure.combat;

/** An Rng that always returns the same roll. */
const fixedRng = (x: number): Rng => ({ next: () => x });

function foe(overrides: Partial<Combatant> = {}): Combatant {
	return { maxHp: 30, attack: 6, defense: 2, speed: 3, ...overrides };
}

function lineup(enemy: Combatant): Combatant[] {
	return Array.from({ length: adventure.run.fights }, () => enemy);
}

describe('adventure config (0006 §9a)', () => {
	it('loads the round 2 proposal constants (placeholders, not approved)', () => {
		expect(adventure).toEqual({
			combat: {
				stats: {
					attackPerStrength: 1,
					speedPerAgility: 1,
					defensePerWillpower: 1,
					hpPerEndurance: 5
				},
				damage: { defenseFactor: 0.5, minDamageShare: 0.1, range: 0 },
				speed: { secondActionFullAt: 1, thirdActionFullAt: 2 },
				followUp: { slope: 0.25, softCap: 0.6 },
				// 0030, provisional
				dodge: { slope: 0.25, softCap: 0.25 },
				// 0023 provisional numbers (design/drafts/0023-numbers.md)
				weaponKinds: {
					heavy: {
						name: 'TODO(operator): heavy kind',
						speed: 0.9,
						damage: 1.16,
						retiredDamage: 1.08,
						range: 0.28,
						reach: 'melee'
					},
					normal: {
						name: 'TODO(operator): normal kind',
						speed: 1,
						damage: 1,
						range: 0.14,
						reach: 'melee'
					},
					light: {
						name: 'TODO(operator): light kind',
						speed: 1.1,
						pairedSpeed: 1.2,
						damage: 0.92,
						retiredDamage: 0.96,
						range: 0.07,
						reach: 'melee'
					}
				},
				defaultKind: 'normal',
				offhand: {
					shield: { deflectChance: 0.1, blockChance: 0.5, blockShare: 0.25 },
					weapon: { parryChance: 0.2, parryShare: 0.35, followUpStrengthShare: 0.5 }
				},
				roundCap: 50
			},
			run: { fights: 12 },
			estimate: { runs: 500, winChanceRuns: 100 },
			time: {
				prepare: { baseSeconds: 30 },
				recover: { baseSeconds: 30 },
				defeatRecover: { extraShare: 1 },
				phaseSpeed: { maxSpeedRatio: 3, minShare: 0.5 },
				secondsPerRound: 5,
				roundRamp: { startSpeed: 5, endSpeed: 25, endSeconds: 2.5 },
				maxTickSeconds: 90
			},
			// Draft ap-upgrades-and-bestiary §6, provisional for zone 1 (0018)
			bestiary: {
				perRecordBonus: 0.02,
				tierShares: [0.25, 0.25, 0.5],
				zoneCompleteFactor: 1.1,
				thresholds: {
					regular: [1, 10, 100],
					elite: [1, 10, 50],
					boss: [1, 5, 25],
					roamingBoss: [1, 3, 10]
				}
			},
			bestiaryIntel: { discover: 1, stats: 10, sheet: 100 }
		});
	});

	it('rejects unknown keys and bad values, naming the path', () => {
		expect(() => loadAdventureFromData({ ...adventure, typo: 1 })).toThrow(
			/invalid adventure configuration/
		);
		const bad = structuredClone(adventure);
		bad.run.fights = 0;
		expect(() => loadAdventureFromData(bad)).toThrow(/run\.fights/);
		const inverted = structuredClone(adventure);
		// Below secondActionFullAt (1)
		inverted.combat.speed.thirdActionFullAt = 0.5;
		expect(() => loadAdventureFromData(inverted)).toThrow(/thirdActionFullAt/);
		const floor = structuredClone(adventure);
		floor.combat.damage.minDamageShare = 1.5;
		expect(() => loadAdventureFromData(floor)).toThrow(/minDamageShare/);
		for (const range of [-0.01, 1, 1.5]) {
			const wide = structuredClone(adventure);
			wide.combat.damage.range = range;
			expect(() => loadAdventureFromData(wide)).toThrow(/range/);
		}
		const phases = structuredClone(adventure);
		phases.time.phaseSpeed.maxSpeedRatio = 0.5;
		expect(() => loadAdventureFromData(phases)).toThrow(/maxSpeedRatio/);
	});
});

describe('combatantFromStats (0006 §1)', () => {
	it('maps Strength, Agility, Willpower and Endurance to attack, speed, defense and HP', () => {
		expect(
			combatantFromStats({ strength: 7, agility: 3, willpower: 4, endurance: 10 }, combat)
		).toEqual({ attack: 7, speed: 3, defense: 4, maxHp: 50 });
	});
});

describe('damage (draft adventure-scaling §2.1)', () => {
	it('is attack − defense/2, with no mitigation term', () => {
		// 10 − 4 × 0.5 = 8; the old ×(1 − 4/204) factor is gone
		expect(damage(10, 4, combat)).toBe(8);
		expect(damage(100, 0, combat)).toBe(100);
		// 300 − 200 × 0.5 = 200, above the floor of 0.1 × 300 = 30
		expect(damage(300, 200, combat)).toBe(200);
	});

	it('floors at minDamageShare of the attacker’s attack, so the floor scales with it', () => {
		// 1 − 10 × 0.5 < 0, so the floor 0.1 × 1 applies
		expect(damage(1, 10, combat)).toBeCloseTo(combat.damage.minDamageShare * 1, 12);
		expect(damage(100, 1000, combat)).toBeCloseTo(10, 12);
		expect(damage(0, 10, combat)).toBe(0);
	});

	it('is homogeneous of degree 1', () => {
		for (const [a, d] of [
			[10, 4],
			[1, 10],
			[7.5, 3.3]
		]) {
			expect(damage(a * 10, d * 10, combat)).toBeCloseTo(10 * damage(a, d, combat), 10);
		}
	});
});

describe('actionsThisRound (speed ratio → extra actions)', () => {
	it('gives a 2nd action with chance own/opponent − 1, up to 2× the opponent', () => {
		// ratio 1.5: x = 0.5, so the 2nd-action chance is 0.5
		expect(actionsThisRound(15, 10, fixedRng(0.49), combat)).toBe(2);
		expect(actionsThisRound(15, 10, fixedRng(0.51), combat)).toBe(1);
		// equal or slower: x = 0, never a 2nd action
		expect(actionsThisRound(10, 10, fixedRng(0), combat)).toBe(1);
		expect(actionsThisRound(0, 10, fixedRng(0), combat)).toBe(1);
		// ratio 2: the 2nd action is certain, the 3rd has chance 0
		expect(actionsThisRound(20, 10, fixedRng(0), combat)).toBe(2);
		expect(actionsThisRound(20, 10, fixedRng(0.999), combat)).toBe(2);
	});

	it('gives a 3rd action between 2× and 3× the opponent, certain at 3×', () => {
		// ratio 2.5: x = 1.5, so the 2nd is certain and the 3rd has chance 0.5
		expect(actionsThisRound(25, 10, fixedRng(0.49), combat)).toBe(3);
		expect(actionsThisRound(25, 10, fixedRng(0.51), combat)).toBe(2);
		expect(actionsThisRound(30, 10, fixedRng(0.999), combat)).toBe(3);
	});

	it('expects clamp(speed ratio, 1, 3) actions', () => {
		// E = 1 + p2 + p2 × p3, and p3 > 0 only once p2 = 1, so E = 1 + p2 + p3
		for (const ratio of [0, 0.5, 1, 1.25, 1.5, 2, 2.4, 3, 5, 100]) {
			const { second, third } = actionChances(ratio * 7, 7, combat);
			expect(1 + second + second * third).toBeCloseTo(Math.min(3, Math.max(1, ratio)), 12);
		}
	});

	it('is scale-free: the same ratio gives the same chances at any magnitude', () => {
		expect(actionChances(2400, 1000, combat)).toEqual(actionChances(24, 10, combat));
	});

	it('guards a zero opponent speed: infinitely fast, or equal when both are 0', () => {
		expect(actionsThisRound(5, 0, fixedRng(0), combat)).toBe(MAX_ACTIONS_PER_ROUND);
		expect(actionsThisRound(0, 0, fixedRng(0), combat)).toBe(1);
		expect(actionChances(0, 0, combat)).toEqual({ second: 0, third: 0 });
		expect(actionChances(-3, -1, combat)).toEqual({ second: 0, third: 0 });
	});

	it('never exceeds 3 actions, however fast', () => {
		expect(actionsThisRound(1e9, 1, fixedRng(0), combat)).toBe(MAX_ACTIONS_PER_ROUND);
		const fast: Combatant = { maxHp: 1e9, attack: 1, defense: 0, speed: 1e9 };
		const slow: Combatant = { ...fast, speed: 1 };
		const fight = resolveFight(fast, slow, fixedRng(0), combat);
		const roundOne = fight.log.filter((e) => e.round === 1);
		expect(roundOne.filter((e) => e.actor === 'player')).toHaveLength(3);
		// The slow side never gets a 2nd action: ratio 1e-9 is below 1
		expect(roundOne.filter((e) => e.actor === 'enemy')).toHaveLength(1);
	});

	it('always draws two combat rolls, whatever the outcome', () => {
		let draws = 0;
		const counting: Rng = {
			next: (stream) => {
				expect(stream).toBe('combat');
				draws++;
				return 0.99;
			}
		};
		actionsThisRound(0, 1, counting, combat);
		expect(draws).toBe(2);
	});
});

describe('scale-freedom (draft adventure-scaling §2.1, §16.3)', () => {
	const scale = (c: Combatant, k: number): Combatant => ({
		maxHp: c.maxHp * k,
		attack: c.attack * k,
		defense: c.defense * k,
		speed: c.speed * k
	});
	// A mix of speed ratios. Whole-number blocks whose damage is never floor-bound, so
	// ×10 is exact in floating point (the floor's 0.1 × attack is not).
	const wholePool: Combatant[] = [
		{ maxHp: 45, attack: 10, defense: 4, speed: 3 },
		{ maxHp: 91, attack: 10, defense: 6, speed: 6 },
		{ maxHp: 168, attack: 11, defense: 10, speed: 11 },
		{ maxHp: 364, attack: 12, defense: 10, speed: 12 }
	];
	// The draft's fractional λ blocks (§3): λ 3.2, 6.5, 12 regular, λ 13 boss
	const draftPool: Combatant[] = [
		{ maxHp: 14 * 3.2, attack: 0.75 * 3.2, defense: 0.8 * 3.2, speed: 0.9 * 3.2 },
		{ maxHp: 14 * 6.5, attack: 0.75 * 6.5, defense: 0.8 * 6.5, speed: 0.9 * 6.5 },
		{ maxHp: 14 * 12, attack: 0.75 * 12, defense: 0.8 * 12, speed: 0.9 * 12 },
		{ maxHp: 28 * 13, attack: 0.85 * 13, defense: 0.8 * 13, speed: 0.9 * 13 }
	];
	const stats = (n: number) => ({ strength: n, agility: n, willpower: n, endurance: n });

	function compare(pool: Combatant[], k: number) {
		for (const level of [8, 13, 18]) {
			const player = combatantFromStats(stats(level), combat);
			const draw = (factor: number) => (rng: Rng) =>
				Array.from({ length: adventure.run.fights }, () =>
					scale(pool[Math.floor(rng.next('spawns') * pool.length)], factor)
				);
			const base = expectedRun(player, draw(1), 5, adventure, 300);
			const big = expectedRun(scale(player, k), draw(k), 5, adventure, 300);
			expect(big.winRate).toBe(base.winRate);
			expect(big.meanRounds).toBe(base.meanRounds);
			expect(big.meanFightsWon).toBe(base.meanFightsWon);
		}
	}

	it('multiplying every stat on both sides by 10 leaves win rate and rounds unchanged on the same seed', () => {
		compare(wholePool, 10);
	});

	// ×10 on fractional blocks can leave 1e-13 of HP where the unscaled run lands on exactly 0
	// (one run in 300 flips at level 18), which is rounding, not the formulas; a power of two
	// scales exactly, so the draft's own blocks must match bit for bit.
	it('the draft’s fractional blocks scale exactly by a power of two', () => {
		compare(draftPool, 16);
	});

	it('a single seeded fight plays out the same round by round', () => {
		const player = combatantFromStats(stats(13), combat);
		const a = resolveFight(player, wholePool[1], createSeededRng(9), combat);
		const b = resolveFight(scale(player, 10), scale(wholePool[1], 10), createSeededRng(9), combat);
		expect(b.winner).toBe(a.winner);
		expect(b.rounds).toBe(a.rounds);
		expect(b.log.map((e) => e.actor)).toEqual(a.log.map((e) => e.actor));
	});
});

describe('resolveFight', () => {
	const player: Combatant = { maxHp: 50, attack: 10, defense: 4, speed: 5 };

	it('lets the faster side strike first, the player on a tie', () => {
		const slow = resolveFight(player, foe({ speed: 1 }), fixedRng(0.99), combat);
		expect(slow.log[0].actor).toBe('player');
		const tie = resolveFight(player, foe({ speed: 5 }), fixedRng(0.99), combat);
		expect(tie.log[0].actor).toBe('player');
		const fast = resolveFight(player, foe({ speed: 9 }), fixedRng(0.99), combat);
		expect(fast.log[0].actor).toBe('enemy');
	});

	it('ends when a side hits 0 HP and reports both HPs', () => {
		const fight = resolveFight(player, foe(), fixedRng(0.99), combat);
		expect(fight.winner).toBe('player');
		expect(fight.enemyHp).toBe(0);
		expect(fight.playerHp).toBeGreaterThan(0);
		expect(fight.playerHp).toBeLessThan(player.maxHp);
		expect(fight.log.at(-1)).toMatchObject({ actor: 'player', targetHp: 0 });
		expect(fight.rounds).toBe(fight.log.at(-1)!.round);
	});

	it('stops at the round cap with no winner', () => {
		const wall: Combatant = { maxHp: 1e9, attack: 0, defense: 1e6, speed: 0 };
		const fight = resolveFight(wall, wall, fixedRng(0.99), combat);
		expect(fight.winner).toBe('none');
		expect(fight.rounds).toBe(combat.roundCap);
		expect(fight.log).toHaveLength(combat.roundCap * 2);
	});

	it('starts from the given HP, capped at max', () => {
		const hurt = resolveFight(player, foe({ attack: 100 }), fixedRng(0.99), combat, {
			playerHp: 1
		});
		expect(hurt.winner).toBe('enemy');
		expect(hurt.log.filter((e) => e.actor === 'enemy')).toHaveLength(1);
		const over = resolveFight(player, foe({ maxHp: 1 }), fixedRng(0.99), combat, {
			playerHp: 999
		});
		expect(over.playerHp).toBe(player.maxHp);
	});

	it('calls the round hook each round and applies its buffs', () => {
		const rounds: number[] = [];
		const plain = resolveFight(player, foe(), fixedRng(0.99), combat, {
			onRound: ({ round }) => {
				rounds.push(round);
				return undefined;
			}
		});
		expect(rounds).toEqual(Array.from({ length: plain.rounds }, (_, i) => i + 1));
		const buffed = resolveFight(player, foe(), fixedRng(0.99), combat, {
			onRound: () => ({ attackMultiplier: 10, defenseMultiplier: 10, heal: 5 })
		});
		expect(buffed.rounds).toBeLessThan(plain.rounds);
		expect(buffed.log[0].damage).toBeCloseTo(damage(100, 2, combat), 12);
	});

	it('skips the log when asked', () => {
		expect(resolveFight(player, foe(), fixedRng(0.99), combat, { log: false }).log).toEqual([]);
	});
});

describe('resolveRun', () => {
	const player: Combatant = { maxHp: 200, attack: 10, defense: 4, speed: 5 };

	it('carries HP from one fight to the next', () => {
		const run = resolveRun(player, lineup(foe()), fixedRng(0.99), adventure);
		expect(run.won).toBe(true);
		expect(run.fightsWon).toBe(adventure.run.fights);
		for (let i = 1; i < run.fights.length; i++) {
			expect(run.fights[i].playerHp).toBeLessThan(run.fights[i - 1].playerHp);
		}
		expect(run.hpLeft).toBe(run.fights.at(-1)!.playerHp);
		expect(run.rounds).toBe(run.fights.reduce((sum, f) => sum + f.rounds, 0));
	});

	it('ends and loses the run on a death', () => {
		// Each foe is beatable alone, but the run wears the player down.
		const run = resolveRun({ ...player, maxHp: 40 }, lineup(foe()), fixedRng(0.99), adventure);
		expect(run.won).toBe(false);
		expect(run.hpLeft).toBe(0);
		expect(run.fights.length).toBeLessThan(adventure.run.fights);
		expect(run.fightsWon).toBe(run.fights.length - 1);
		expect(run.fights.at(-1)!.winner).toBe('enemy');
	});

	it('treats a round-cap draw as a lost run', () => {
		const wall = foe({ maxHp: 1e9, attack: 0 });
		const run = resolveRun(player, lineup(wall), fixedRng(0.99), adventure);
		expect(run.won).toBe(false);
		expect(run.fightsWon).toBe(0);
	});

	it('needs exactly the configured number of enemies', () => {
		expect(() => resolveRun(player, [foe()], fixedRng(0.99), adventure)).toThrow(RangeError);
	});
});

describe('expectedRun (seeded Monte Carlo)', () => {
	const stats = (n: number) => ({ strength: n, agility: n, willpower: n, endurance: n });
	const enemy = foe({ maxHp: 20, attack: 4, defense: 2, speed: 60 });

	it('replays exactly for a seed', () => {
		const p = combatantFromStats(stats(15), combat);
		expect(expectedRun(p, lineup(enemy), 7, adventure, 200)).toEqual(
			expectedRun(p, lineup(enemy), 7, adventure, 200)
		);
		const a = resolveRun(p, lineup(enemy), createSeededRng(3), adventure);
		const b = resolveRun(p, lineup(enemy), createSeededRng(3), adventure);
		expect(a).toEqual(b);
	});

	it('rises with the player’s stats', () => {
		const rates = [5, 10, 15, 20, 30, 60].map(
			(n) => expectedRun(combatantFromStats(stats(n), combat), lineup(enemy), 11, adventure).winRate
		);
		for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThanOrEqual(rates[i - 1]);
		expect(rates[0]).toBeLessThan(0.5);
		expect(rates.at(-1)).toBe(1);
	});

	it('draws a lineup per run when given a function', () => {
		let calls = 0;
		const p = combatantFromStats(stats(60), combat);
		const est = expectedRun(
			p,
			() => {
				calls++;
				return lineup(enemy);
			},
			1,
			adventure,
			25
		);
		expect(calls).toBe(25);
		expect(est).toMatchObject({ runs: 25, winRate: 1, meanFightsWon: adventure.run.fights });
		expect(est.meanHpLeftOnWin).toBeGreaterThan(0);
	});

	it('reports 0 HP left when no run is won, and rejects a non-positive run count', () => {
		const weak = combatantFromStats(stats(1), combat);
		expect(expectedRun(weak, lineup(enemy), 1, adventure, 10)).toMatchObject({
			winRate: 0,
			meanHpLeftOnWin: 0
		});
		expect(() => expectedRun(weak, lineup(enemy), 1, adventure, 0)).toThrow(RangeError);
	});
});

// 0023 slice 1: the per-hit damage roll
describe('dodging (0030)', () => {
	const even: Combatant = { maxHp: 1e6, attack: 9, defense: 3, speed: 10 };
	const { slope, softCap } = combat.dodge;

	it('is for the faster fighter only, and grows with the lead without reaching 1', () => {
		expect(dodgeChance(undefined, 10, 10, combat)).toBe(0);
		expect(dodgeChance(undefined, 9, 10, combat)).toBe(0);
		expect(dodgeChance(undefined, 15, 10, combat)).toBeCloseTo(Math.min(softCap, slope / 2));
		expect(dodgeChance(undefined, 30, 10, combat)).toBeGreaterThan(
			dodgeChance(undefined, 20, 10, combat)
		);
		expect(dodgeChance(undefined, 10, 0, combat)).toBeLessThan(1);
		expect(dodgeChance(undefined, 0, 0, combat)).toBe(0);
		// A base counts at any speed, and speed adds to it
		expect(dodgeChance(0.1, 9, 10, combat)).toBeCloseTo(0.1);
		expect(dodgeChance(0.1, 15, 10, combat)).toBeGreaterThan(
			dodgeChance(undefined, 15, 10, combat)
		);
	});

	it.each(['player', 'enemy'] as const)(
		'lets a faster %s avoid whole hits at its chance',
		(who) => {
			const fast = { ...even, speed: 20 };
			const [player, enemy] = who === 'player' ? [fast, even] : [even, fast];
			let dodged = 0;
			let hits = 0;
			for (let seed = 0; seed < 60; seed++) {
				for (const hit of resolveFight(player, enemy, createSeededRng(seed), combat).log) {
					if (hit.actor === who) {
						expect(hit.defense).toBeUndefined();
						continue;
					}
					hits++;
					if (hit.defense !== 'dodge') continue;
					dodged++;
					expect(hit.damage).toBe(0);
					expect(hit.absorbed).toBeGreaterThan(0);
				}
			}
			expect(dodged / hits).toBeCloseTo(dodgeChance(undefined, 20, 10, combat), 1);
		}
	);

	it('comes before the offhand, and draws nothing at even speed', () => {
		const streams = new Set<string>();
		const rng: Rng = { next: (s) => (streams.add(s), 0) };
		const shield = { type: 'shield', deflectChance: 1, blockChance: 0, blockShare: 0 } as const;
		const guarded = { ...even, offhand: shield };
		const first = (player: Combatant) =>
			resolveFight(player, even, rng, combat).log.find((h) => h.actor === 'enemy')!.defense;
		expect(first(guarded)).toBe('deflect');
		expect([...streams].some((s) => s.startsWith('dodge'))).toBe(false);
		expect(first({ ...guarded, speed: 20 })).toBe('dodge');
	});
});

describe('damage range (0023)', () => {
	const fighter: Combatant = { maxHp: 240, attack: 9, defense: 3, speed: 12 };
	const rat: Combatant = { maxHp: 40, attack: 7, defense: 3, speed: 9 };
	const withRange = (range: number) => {
		const c = structuredClone(combat);
		c.damage.range = range;
		// These fights are about the damage roll alone
		c.dodge.slope = 0;
		return c;
	};
	const adventureWith = (range: number) => ({ ...adventure, combat: withRange(range) });

	it('is off by default', () => {
		expect(combat.damage.range).toBe(0);
	});

	it('keeps legacy results at range 0 (golden values from before the roll existed)', () => {
		const fight = resolveFight(fighter, rat, createSeededRng(7), withRange(0));
		expect(fight.winner).toBe('player');
		expect(fight.rounds).toBe(4);
		expect(fight.playerHp).toBe(223.5);
		expect(fight.enemyHp).toBe(0);
		expect(fight.log).toHaveLength(9);
		expect(fight.log.reduce((sum, hit) => sum + hit.damage, 0)).toBe(61.5);

		const run = resolveRun(fighter, lineup(rat), createSeededRng(7), adventureWith(0), {
			log: false
		});
		expect(run).toMatchObject({ won: false, fightsWon: 10, rounds: 54, hpLeft: 0 });

		expect(expectedRun(fighter, lineup(rat), 3, adventureWith(0), 200)).toEqual({
			runs: 200,
			winRate: 0.025,
			meanFightsWon: 10.5,
			meanRounds: 51.89,
			meanHpLeftOnWin: 4.6
		});
	});

	it('draws no damage rolls at range 0', () => {
		const streams = new Set<string>();
		const rng: Rng = {
			next: (stream) => {
				streams.add(stream);
				return 0.5;
			}
		};
		resolveFight(fighter, rat, rng, withRange(0));
		expect(streams).toEqual(new Set(['combat']));
	});

	it('keeps every hit within ±range of the usual damage, boundaries included', () => {
		const range = 0.14;
		const even = { speed: 10 };
		const p = { ...fighter, ...even, maxHp: 1e6 };
		const e = { ...rat, ...even, maxHp: 1e6 };
		const playerBase = damage(p.attack, e.defense, combat);
		const enemyBase = damage(e.attack, p.defense, combat);
		const at = (u: number): Rng => ({ next: (s) => (s === 'combat' ? 0.9 : u) });
		for (const [u, factor] of [
			[0, 1 - range],
			[1 - 1e-12, 1 + range],
			[0.5, 1]
		] as const) {
			const fight = resolveFight(p, e, at(u), withRange(range));
			expect(fight.log.length).toBeGreaterThan(0);
			for (const hit of fight.log) {
				const base = hit.actor === 'player' ? playerBase : enemyBase;
				expect(hit.damage).toBeCloseTo(base * factor, 6);
			}
		}
		for (const seed of [1, 2, 3]) {
			const fight = resolveFight(p, e, createSeededRng(seed), withRange(range));
			for (const hit of fight.log) {
				const base = hit.actor === 'player' ? playerBase : enemyBase;
				expect(hit.damage).toBeGreaterThanOrEqual(base * (1 - range) - 1e-9);
				expect(hit.damage).toBeLessThanOrEqual(base * (1 + range) + 1e-9);
			}
		}
	});

	it('applies the range after the minimum-damage floor', () => {
		const tank = { ...rat, defense: 1000, maxHp: 1e6 };
		const floor = damage(fighter.attack, tank.defense, combat);
		const lo = resolveFight(fighter, tank, { next: () => 0 }, withRange(0.28));
		expect(lo.log[0].damage).toBeCloseTo(floor * 0.72, 9);
	});

	it('replays the same seed to the same log', () => {
		const a = resolveFight(fighter, rat, createSeededRng(11), withRange(0.14));
		const b = resolveFight(fighter, rat, createSeededRng(11), withRange(0.14));
		expect(a).toEqual(b);
		const c = resolveFight(fighter, rat, createSeededRng(12), withRange(0.14));
		expect(c.log).not.toEqual(a.log);
	});

	it('leaves the combat stream sequence unchanged when the range is on', () => {
		const record = (range: number) => {
			const inner = createSeededRng(5);
			const draws: Record<string, number[]> = {};
			const rng: Rng = {
				next: (stream) => {
					const x = inner.next(stream);
					(draws[stream] ??= []).push(x);
					return x;
				}
			};
			const fight = resolveFight(
				{ ...fighter, maxHp: 1e6 },
				{ ...rat, maxHp: 1e6 },
				rng,
				withRange(range)
			);
			return { draws, fight };
		};
		const off = record(0);
		const on = record(0.28);
		expect(on.draws['damage-player']?.length).toBeGreaterThan(0);
		expect(on.draws['damage-enemy']?.length).toBeGreaterThan(0);
		// Same fight length (round cap), so the combat draws are identical
		expect(on.draws.combat).toEqual(off.draws.combat);
		expect(on.fight.rounds).toBe(off.fight.rounds);
	});

	it('gives resolveRun and expectedRun the same roll as resolveFight', () => {
		const adv = adventureWith(0.14);
		const a = expectedRun(fighter, lineup(rat), 3, adv, 100);
		const b = expectedRun(fighter, lineup(rat), 3, adv, 100);
		expect(a).toEqual(b);
		const run = resolveRun(fighter, lineup(rat), createSeededRng(7), adv);
		const hits = run.fights.flatMap((f) => f.log);
		expect(new Set(hits.map((h) => h.damage)).size).toBeGreaterThan(2);
	});

	it('lets a combatant override beat the config, per side', () => {
		const wide = withRange(0.28);
		const fixed = resolveFight(
			{ ...fighter, damageRange: 0 },
			{ ...rat, damageRange: 0 },
			createSeededRng(2),
			wide
		);
		expect(new Set(fixed.log.filter((h) => h.actor === 'player').map((h) => h.damage)).size).toBe(
			1
		);
		expect(new Set(fixed.log.filter((h) => h.actor === 'enemy').map((h) => h.damage)).size).toBe(1);

		// Config off, only the player rolls
		const mixed = resolveFight(
			{ ...fighter, maxHp: 1e6, damageRange: 0.14 },
			{ ...rat, maxHp: 1e6 },
			createSeededRng(2),
			withRange(0)
		);
		const playerHits = mixed.log.filter((h) => h.actor === 'player').map((h) => h.damage);
		const enemyHits = mixed.log.filter((h) => h.actor === 'enemy').map((h) => h.damage);
		expect(new Set(playerHits).size).toBeGreaterThan(1);
		expect(new Set(enemyHits).size).toBe(1);
	});

	it('averages the usual damage over many hits', () => {
		const p: Combatant = { maxHp: 1e9, attack: 10, defense: 0, speed: 10 };
		const e: Combatant = { maxHp: 1e9, attack: 10, defense: 0, speed: 10 };
		const base = damage(10, 0, combat);
		let total = 0;
		let count = 0;
		for (let seed = 0; seed < 400; seed++) {
			for (const hit of resolveFight(p, e, createSeededRng(seed), withRange(0.28)).log) {
				total += hit.damage;
				count++;
			}
		}
		expect(count).toBeGreaterThan(20000);
		expect(total / count).toBeCloseTo(base, 1);
	});

	it('reports the readout bounds for attacker against defender', () => {
		expect(damageRange(fighter, rat, combat)).toEqual({ min: 7.5, max: 7.5 });
		const bounds = damageRange({ ...fighter, damageRange: 0.5 }, rat, combat);
		expect(bounds.min).toBeCloseTo(3.75, 12);
		expect(bounds.max).toBeCloseTo(11.25, 12);
		const floored = damageRange(
			{ ...fighter, damageRange: 0.1 },
			{ ...rat, defense: 1000 },
			combat
		);
		expect(floored.max).toBeCloseTo(0.9 * 1.1, 12);
	});
});
