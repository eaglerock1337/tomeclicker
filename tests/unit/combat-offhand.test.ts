import { describe, it, expect } from 'vitest';
import {
	followUpChance,
	type LogEntry,
	resolveFight,
	softCap,
	type Combatant,
	type Offhand,
	type WeaponOffhand
} from '#lib/adventure/combat.ts';
import { loadAdventure, loadAdventureFromData } from '#lib/config/config-loader.ts';
import { createSeededRng, type Rng, type RngStream } from '#lib/utils/rng.ts';

const adventure = loadAdventure();
const combat = adventure.combat;

/** Scripted rolls per stream (cycled), a default for the rest, and a draw record. */
function scripted(
	rolls: Partial<Record<RngStream, number | number[]>> = {},
	fallback = 0.5
): Rng & { draws: Partial<Record<RngStream, number>> } {
	const draws: Partial<Record<RngStream, number>> = {};
	return {
		draws,
		next(stream) {
			const n = draws[stream] ?? 0;
			draws[stream] = n + 1;
			const r = rolls[stream];
			if (r === undefined) return fallback;
			return Array.isArray(r) ? r[n % r.length] : r;
		}
	};
}

// Attack 10 vs defense 0: 10 damage a hit. Tough, so single rounds don't end fights.
const base = { maxHp: 1000, attack: 10, defense: 0, speed: 1 };
const fighter = (o: Partial<Combatant> = {}): Combatant => ({ ...base, ...o });

const shield = (o: Partial<Extract<Offhand, { type: 'shield' }>> = {}): Offhand => ({
	type: 'shield',
	deflectChance: 0.2,
	blockChance: 0.3,
	blockShare: 0.5,
	...o
});
const weapon = (o: Partial<WeaponOffhand> = {}): WeaponOffhand => ({
	type: 'weapon',
	followUpBase: 1,
	followUpAttack: 4,
	parryChance: 0,
	parryShare: 0.5,
	...o
});

/** One round: the cap ends it via maxHp being huge, so use a 1-round config. */
const oneRound = { ...combat, roundCap: 1 };

describe('softCap', () => {
	it('is the identity up to the cap', () => {
		for (const x of [0, 0.1, 0.3, 0.6]) expect(softCap(x, 0.6)).toBe(x);
	});
	it('is monotonic, continuous at the cap and stays below 1', () => {
		let prev = -1;
		for (let x = 0; x <= 20; x += 0.05) {
			const y = softCap(x, 0.6);
			expect(y).toBeGreaterThanOrEqual(prev);
			expect(y).toBeLessThan(1 + 1e-12);
			prev = y;
		}
		expect(softCap(1e6, 0.6)).toBeLessThanOrEqual(1);
		expect(softCap(5, 0.6)).toBeLessThan(1);
		expect(softCap(0.6 + 1e-9, 0.6)).toBeCloseTo(0.6, 8);
		// slope 1 at the cap
		expect((softCap(0.6 + 1e-6, 0.6) - 0.6) / 1e-6).toBeCloseTo(1, 4);
	});
});

describe('followUpChance', () => {
	it('adds slope per step of excess speed and ignores slower fighters', () => {
		expect(followUpChance(0.2, 3, 1, combat)).toBeCloseTo(
			0.6 + 0.4 * (1 - Math.exp(-0.1 / 0.4)),
			9
		);
		expect(followUpChance(0.1, 2, 1, combat)).toBeCloseTo(0.35, 9);
		expect(followUpChance(0.1, 1, 2, combat)).toBeCloseTo(0.1, 9);
	});
	it('slope 0 means speed adds nothing', () => {
		const flat = { ...combat, followUp: { ...combat.followUp, slope: 0 } };
		expect(followUpChance(0.25, 3, 1, flat)).toBe(0.25);
		expect(followUpChance(0.25, 1, 0, flat)).toBe(0.25);
	});
	it('stays below 1 even for base 1 and huge speed', () => {
		expect(followUpChance(1, 3, 1, combat)).toBeLessThan(1);
		expect(followUpChance(1, 1e6, 1, combat)).toBeLessThan(1);
		// A stopped opponent is an infinite ratio; the chance still stays below 1
		expect(followUpChance(1, 1, 0, combat)).toBeLessThan(1);
	});
});

describe('legacy fights (no offhand)', () => {
	it('draw nothing from the new streams', () => {
		const rng = scripted();
		resolveFight(fighter({ speed: 3 }), fighter(), rng, combat);
		for (const s of [
			'defense-player',
			'defense-enemy',
			'followup-player',
			'followup-enemy'
		] as const) {
			expect(rng.draws[s]).toBeUndefined();
		}
	});
	it('log entries carry no new fields', () => {
		const fight = resolveFight(fighter({ speed: 3 }), fighter(), scripted(), oneRound);
		for (const e of fight.log)
			expect(Object.keys(e).sort()).toEqual(['actor', 'damage', 'round', 'targetHp']);
	});
});

describe('shield', () => {
	// Player 10 dmg → enemy's shield. One action each (equal speed), player first.
	const hit = (u: number, o = {}) => {
		const rng = scripted({ 'defense-enemy': u });
		const fight = resolveFight(fighter(), fighter({ offhand: shield(o) }), rng, oneRound);
		return { entry: fight.log[0], rng };
	};

	it('deflects below deflectChance, blocks up to the combined band, else full', () => {
		expect(hit(0).entry).toMatchObject({ damage: 0, defense: 'deflect', absorbed: 10 });
		expect(hit(0.1999).entry).toMatchObject({ damage: 0, defense: 'deflect' });
		expect(hit(0.2).entry).toMatchObject({ damage: 5, defense: 'block', absorbed: 5 });
		expect(hit(0.4999).entry).toMatchObject({ damage: 5, defense: 'block' });
		const full = hit(0.5).entry;
		expect(full.damage).toBe(10);
		expect(full.defense).toBeUndefined();
		expect(full.absorbed).toBeUndefined();
	});
	it('chance 0 never triggers and 1 always does', () => {
		expect(hit(0, { deflectChance: 0, blockChance: 0 }).entry.defense).toBeUndefined();
		expect(hit(0.999, { deflectChance: 1, blockChance: 0 }).entry.defense).toBe('deflect');
		expect(hit(0.999, { deflectChance: 0, blockChance: 1 }).entry.defense).toBe('block');
	});
	it('rolls once per incoming hit on the defender stream only', () => {
		const { rng } = hit(0.9);
		expect(rng.draws['defense-enemy']).toBe(1);
		expect(rng.draws['defense-player']).toBeUndefined();
	});
	it('works symmetrically on the player', () => {
		const rng = scripted({ 'defense-player': 0 });
		const fight = resolveFight(fighter({ offhand: shield() }), fighter(), rng, oneRound);
		expect(fight.log[1]).toMatchObject({
			actor: 'enemy',
			damage: 0,
			defense: 'deflect',
			absorbed: 10
		});
		expect(fight.playerHp).toBe(1000);
		expect(rng.draws['defense-enemy']).toBeUndefined();
	});
});

describe('parry', () => {
	const hit = (u: number, o: Partial<WeaponOffhand> = {}) => {
		const rng = scripted({ 'defense-enemy': u });
		const fight = resolveFight(
			fighter(),
			fighter({ offhand: weapon({ followUpBase: 0, parryChance: 0.3, ...o }) }),
			rng,
			oneRound
		);
		return { entry: fight.log[0], rng };
	};
	it('parries below parryChance only', () => {
		expect(hit(0.2999).entry).toMatchObject({ damage: 5, defense: 'parry', absorbed: 5 });
		expect(hit(0.3).entry.defense).toBeUndefined();
		expect(hit(0.3).entry.damage).toBe(10);
	});
	it('chance 0 and 1', () => {
		expect(hit(0, { parryChance: 0 }).entry.defense).toBeUndefined();
		expect(hit(0.99, { parryChance: 1 }).entry.defense).toBe('parry');
	});
	it('is one roll per hit', () => {
		expect(hit(0.1).rng.draws['defense-enemy']).toBe(1);
	});
});

describe('follow-up windows', () => {
	// Player 3 actions vs enemy 1 (speed 3:1 → chances 1 and 1; combat roll 0.5).
	const fast = { speed: 3 };
	const run = (
		player: Partial<Combatant>,
		enemy: Partial<Combatant>,
		rolls: Partial<Record<RngStream, number | number[]>> = {},
		cfg = oneRound
	) => {
		const rng = scripted(rolls);
		const fight = resolveFight(fighter(player), fighter(enemy), rng, cfg);
		return { fight, rng };
	};
	const followUps = (f: { log: LogEntry[] }) => f.log.filter((e) => e.followUp);

	it('opens no window when actions are equal, even with base 1', () => {
		const { fight, rng } = run({ offhand: weapon() }, {}, { 'followup-player': 0 });
		expect(followUps(fight)).toHaveLength(0);
		expect(rng.draws['followup-player']).toBeUndefined();
	});

	it('gives at most one follow-up per window, two in a 3 vs 1 round', () => {
		const { fight, rng } = run({ ...fast, offhand: weapon() }, {}, { 'followup-player': 0 });
		expect(followUps(fight)).toHaveLength(2);
		expect(rng.draws['followup-player']).toBe(2);
		// follow-up damage uses followUpAttack: 4
		expect(followUps(fight)[0].damage).toBe(4);
		// Sequence: p, e, p, fu, p, fu (enemy acts only at slot 0)
		expect(fight.log.map((e) => `${e.actor}${e.followUp ? '*' : ''}`)).toEqual([
			'player',
			'enemy',
			'player',
			'player*',
			'player',
			'player*'
		]);
	});

	it('does not follow up when the roll misses', () => {
		const { fight } = run({ ...fast, offhand: weapon() }, {}, { 'followup-player': 0.999 });
		expect(followUps(fight)).toHaveLength(0);
	});

	it('followUps: false turns them off even with surplus speed', () => {
		const { fight, rng } = run(
			{ ...fast, offhand: weapon({ followUps: false }) },
			{},
			{ 'followup-player': 0 }
		);
		expect(followUps(fight)).toHaveLength(0);
		expect(rng.draws['followup-player']).toBeUndefined();
	});

	it('follow-ups do not consume the 3-action cap', () => {
		const { fight } = run({ ...fast, offhand: weapon() }, {}, { 'followup-player': 0 });
		expect(fight.log.filter((e) => e.actor === 'player' && !e.followUp)).toHaveLength(3);
	});

	it('a deflected, blocked or parried hit opens no window', () => {
		for (const [offhand, u] of [
			[shield({ deflectChance: 1 }), 0],
			[shield({ deflectChance: 0, blockChance: 1 }), 0],
			[weapon({ followUpBase: 0, parryChance: 1 }), 0]
		] as const) {
			const { fight, rng } = run(
				{ ...fast, offhand: weapon() },
				{ offhand },
				{ 'followup-player': 0, 'defense-enemy': u }
			);
			expect(followUps(fight)).toHaveLength(0);
			expect(rng.draws['followup-player']).toBeUndefined();
		}
	});

	it('an undefended hit against a shield still opens one', () => {
		const { fight } = run(
			{ ...fast, offhand: weapon() },
			{ offhand: shield() },
			{ 'followup-player': 0, 'defense-enemy': 0.99 }
		);
		expect(followUps(fight)).toHaveLength(2);
	});

	it('follow-ups are defended too, without opening further windows', () => {
		const { fight } = run(
			{ ...fast, offhand: weapon() },
			{ offhand: shield({ deflectChance: 0, blockChance: 0.5 }) },
			// slot 0 hit and each surplus hit land full (0.99); each follow-up is blocked (0.2)
			{ 'followup-player': 0, 'defense-enemy': [0.99, 0.99, 0.2, 0.99, 0.2] }
		);
		const fu = followUps(fight);
		expect(fu).toHaveLength(2);
		for (const e of fu) expect(e).toMatchObject({ defense: 'block', damage: 2, absorbed: 2 });
	});

	it('a follow-up can end the fight', () => {
		// Hits of 3 leave 10 → 7 → 4, then the follow-up (5) kills
		const { fight } = run(
			{ ...fast, attack: 3, offhand: weapon({ followUpAttack: 5 }) },
			{ maxHp: 10 },
			{ 'followup-player': 0 }
		);
		expect(fight.winner).toBe('player');
		expect(fight.log.at(-1)).toMatchObject({ followUp: true, targetHp: 0 });
		expect(fight.log).toHaveLength(4);
	});

	it('no window opens when the hit already killed the target', () => {
		const { rng } = run({ ...fast, offhand: weapon() }, { maxHp: 10 }, { 'followup-player': 0 });
		expect(rng.draws['followup-player']).toBeUndefined();
	});

	it('works for the enemy side symmetrically', () => {
		const { fight, rng } = run({}, { speed: 3, offhand: weapon() }, { 'followup-enemy': 0 });
		// enemy is faster and acts first; player (1 action) is the slower side
		expect(followUps(fight).every((e) => e.actor === 'enemy')).toBe(true);
		expect(followUps(fight)).toHaveLength(2);
		expect(rng.draws['followup-player']).toBeUndefined();
	});

	it('draws nothing new for a shield-only attacker', () => {
		const { rng } = run({ ...fast, offhand: shield() }, {}, {});
		expect(rng.draws['followup-player']).toBeUndefined();
		expect(rng.draws['defense-enemy']).toBeUndefined();
	});
});

describe('determinism and stream isolation', () => {
	const p = fighter({
		speed: 3,
		maxHp: 200,
		offhand: weapon({ followUpBase: 0.3, parryChance: 0.2 })
	});
	const e = fighter({ maxHp: 200, offhand: shield() });
	it('replays the same seed to the same log', () => {
		const a = resolveFight(p, e, createSeededRng(9), combat);
		const b = resolveFight(p, e, createSeededRng(9), combat);
		expect(a).toEqual(b);
		expect(a.log.some((x) => x.followUp)).toBe(true);
		expect(a.log.some((x) => x.defense)).toBe(true);
	});
	it('leaves the combat stream draws identical with and without offhands', () => {
		const record = (pl: Combatant, en: Combatant) => {
			const inner = createSeededRng(4);
			const combatDraws: number[] = [];
			const rng: Rng = {
				next: (s) => {
					const x = inner.next(s);
					if (s === 'combat') combatDraws.push(x);
					return x;
				}
			};
			// Huge HP and a round cap so both fights run the same number of rounds
			resolveFight({ ...pl, maxHp: 1e9 }, { ...en, maxHp: 1e9 }, rng, combat);
			return combatDraws;
		};
		expect(record(p, e)).toEqual(
			record({ ...p, offhand: undefined }, { ...e, offhand: undefined })
		);
	});
});

describe('followUp config', () => {
	it('loads the provisional values', () => {
		expect(combat.followUp).toEqual({ slope: 0.25, softCap: 0.6 });
	});
	it('rejects bad values', () => {
		const bad = (followUp: unknown) =>
			expect(() =>
				loadAdventureFromData({ ...adventure, combat: { ...combat, followUp } })
			).toThrow(/followUp/);
		bad({ slope: -1, softCap: 0.6 });
		bad({ slope: 0.25, softCap: 1 });
		bad({ slope: 0.25, softCap: 0 });
		bad({ slope: 0.25 });
		bad({ slope: 0.25, softCap: 0.6, extra: 1 });
	});
	it('accepts slope 0', () => {
		expect(() =>
			loadAdventureFromData({
				...adventure,
				combat: { ...combat, followUp: { slope: 0, softCap: 0.6 } }
			})
		).not.toThrow();
	});
});
