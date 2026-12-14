import { describe, it, expect } from 'vitest';
import {
	actionsThisRound,
	combatantFromStats,
	damage,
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
	it('loads the placeholder combat constants', () => {
		expect(adventure).toEqual({
			combat: {
				stats: {
					attackPerStrength: 1,
					speedPerAgility: 1,
					defensePerWillpower: 1,
					hpPerEndurance: 5
				},
				damage: { defenseFactor: 0.5, mitigation: 200, minDamage: 1 },
				speed: { secondActionFullAt: 500, thirdActionFullAt: 1500 },
				roundCap: 100
			},
			run: { fights: 12 },
			estimate: { runs: 500 },
			time: {
				travel: { baseSeconds: 120, agilityHalvesAt: 10, minSeconds: 10 },
				secondsPerRound: 1.5,
				secondsPerFight: 2
			}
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
		inverted.combat.speed.thirdActionFullAt = 100;
		expect(() => loadAdventureFromData(inverted)).toThrow(/thirdActionFullAt/);
	});
});

describe('combatantFromStats (0006 §1)', () => {
	it('maps Strength, Agility, Willpower and Endurance to attack, speed, defense and HP', () => {
		expect(
			combatantFromStats({ strength: 7, agility: 3, willpower: 4, endurance: 10 }, combat)
		).toEqual({ attack: 7, speed: 3, defense: 4, maxHp: 50 });
	});
});

describe('damage (ITRTG shape)', () => {
	it('is (attack − defense/2) × (1 − D/(D+200))', () => {
		expect(damage(10, 4, combat)).toBeCloseTo(8 * (200 / 204), 12);
		expect(damage(100, 0, combat)).toBe(100);
		expect(damage(300, 200, combat)).toBeCloseTo(200 * 0.5, 12);
	});

	it('floors at minDamage when defense outweighs attack', () => {
		expect(damage(1, 10, combat)).toBe(combat.damage.minDamage);
	});
});

describe('actionsThisRound (speed → extra actions)', () => {
	it('gives a 2nd action with chance speed/500', () => {
		expect(actionsThisRound(250, fixedRng(0.49), combat)).toBe(2);
		expect(actionsThisRound(250, fixedRng(0.51), combat)).toBe(1);
		expect(actionsThisRound(0, fixedRng(0), combat)).toBe(1);
	});

	it('gives a 3rd action from speed 500, certain at 1500', () => {
		expect(actionsThisRound(500, fixedRng(0), combat)).toBe(2);
		expect(actionsThisRound(1000, fixedRng(0.49), combat)).toBe(3);
		expect(actionsThisRound(1000, fixedRng(0.51), combat)).toBe(2);
	});

	it('never exceeds 3 actions, however fast', () => {
		expect(actionsThisRound(1e9, fixedRng(0), combat)).toBe(MAX_ACTIONS_PER_ROUND);
		const fast: Combatant = { maxHp: 1e9, attack: 1, defense: 0, speed: 1e9 };
		const fight = resolveFight(fast, fast, fixedRng(0), combat);
		const roundOne = fight.log.filter((e) => e.round === 1);
		expect(roundOne.filter((e) => e.actor === 'player')).toHaveLength(3);
		expect(roundOne.filter((e) => e.actor === 'enemy')).toHaveLength(3);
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
		actionsThisRound(0, counting, combat);
		expect(draws).toBe(2);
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
