import { describe, expect, it, vi } from 'vitest';
import { Game } from '#lib/game.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type RunLogFight
} from '#lib/managers/adventure-manager.ts';
import { SaveEnvelopeSchema } from '#lib/managers/save-schema.ts';
import {
	BOSS_RULES,
	COMBAT_RULES,
	DODGE_RULES,
	KIND_RULES,
	REBALANCE_RULES,
	type PhysicalStats
} from '#lib/adventure/combat.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// zone 2 is shut until gear ships (zones.yaml openZones); not under test here
vi.mock('#lib/config/zones.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/config/zones.ts')>();
	return {
		...actual,
		loadZones: () => {
			const world = actual.loadZones();
			return { ...world, rules: { ...world.rules, openZones: undefined } };
		}
	};
});

const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';
const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

const piece = (id: string) => `zone-1/${id}`;
const ownedItems = (...ids: string[]) =>
	Object.fromEntries(ids.map((id) => [piece(id), { drops: 1, level: 1, itemExp: 0 }]));

function harness(stats: PhysicalStats, seed = 7) {
	const manager = new AdventureManager(world, adventure, {
		getStats: () => stats,
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => undefined,
		addCharacterExp: () => undefined,
		addStatExp: () => undefined,
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: () => undefined,
		rng: createSeededRng(seed)
	});
	return manager;
}

/** Plays the started run to just before its end and returns every fight it fought. */
function fightsOf(manager: AdventureManager): RunLogFight[] {
	manager.advance(manager.getRunEndSeconds()! - manager.getRunStatus()!.elapsedSeconds - 0.0001);
	return manager.getRunLog();
}

const flat = (fights: RunLogFight[]) => fights.map((f) => ({ ...f, enemy: f.enemy.id }));

function shielded(manager: AdventureManager) {
	manager.load({
		...emptyAdventureState(),
		items: ownedItems('enemy-1/hand', 'enemy-2/hand', 'enemy-4/hand', 'enemy-5/hand'),
		loadout: { 'main-hand': piece('enemy-1/hand'), 'off-hand': piece('enemy-2/hand') },
		areaCompletions: {},
		metEnemies: [],
		run: null
	});
}

describe('saved runs and the rules field (0023)', () => {
	it('writes the rules and the player snapshot at entry, and keeps them through a save', () => {
		const manager = harness(uniform(12));
		shielded(manager);
		expect(manager.start(A1)).toBe(true);
		const run = manager.serialize().run!;
		expect(run.rules).toBe(COMBAT_RULES);
		expect(run.player.damageRange).toBe(adventure.combat.weaponKinds.heavy.range);
		expect(run.player.offhand).toMatchObject({ type: 'shield' });
		// And the whole save still parses
		const game = new Game();
		game.adventure.load(manager.serialize());
		const saved = JSON.parse(game.exportSave());
		expect(SaveEnvelopeSchema.safeParse(saved).success).toBe(true);
		expect(saved.gameState.adventure.run.rules).toBe(COMBAT_RULES);
		expect(saved.gameState.adventure.run.player.offhand.type).toBe('shield');
	});

	it('keeps a shocking weapon with the run, and a run without one stays without', () => {
		const battery = 'zone-2/enemy-5/hand';
		const stats = uniform(12);
		const manager = harness(stats);
		manager.load({
			...emptyAdventureState(),
			items: { [battery]: { drops: 100, level: 100, itemExp: 1e12 } },
			loadout: { 'main-hand': battery }
		});
		expect(manager.start(A1)).toBe(true);
		const game = new Game();
		game.adventure.load(manager.serialize());
		const saved = SaveEnvelopeSchema.parse(JSON.parse(game.exportSave()));
		const run = JSON.parse(JSON.stringify(saved)).gameState.adventure.run;
		expect(run.player.elemental.element).toBe('shock');
		const reloaded = harness(stats, 99);
		reloaded.load({ ...manager.serialize(), run });
		const fights = flat(fightsOf(reloaded));
		expect(fights).toEqual(flat(fightsOf(manager)));
		expect(fights.some((f) => f.log.some((entry) => entry.elemental))).toBe(true);

		// Without the field nothing shocks
		const { elemental: _elemental, ...player } = run.player;
		const older = harness(stats, 99);
		older.load({ ...manager.serialize(), run: { ...run, player } });
		expect(older.serialize().run!.player).toEqual(player);
		expect(fightsOf(older).some((f) => f.log.some((entry) => entry.elemental))).toBe(false);
	});

	it('finishes a run from before dodging without it (0030)', () => {
		const manager = harness(uniform(12));
		expect(manager.start(A1)).toBe(true);
		const state = manager.serialize();
		// Four times as fast as anything here, so a run under today's rules dodges
		const player = { ...state.run!.player, maxHp: 1e6, speed: state.run!.player.speed * 4 };
		const dodges = (rules: number) => {
			const loaded = harness(uniform(12), 99);
			loaded.load({ ...state, run: { ...state.run!, player, rules } });
			expect(loaded.serialize().run!.rules).toBe(rules);
			return fightsOf(loaded).flatMap((f) => f.log.filter((entry) => entry.defense === 'dodge'))
				.length;
		};
		expect(dodges(COMBAT_RULES)).toBeGreaterThan(0);
		expect(dodges(DODGE_RULES - 1)).toBe(0);
	});

	it('finishes a run from before the rebalance against its former enemies (0031)', () => {
		const manager = harness(uniform(40));
		const state = manager.serialize();
		const entry = 'zone-2/area-1';
		const zone = world.zones[1];
		const seagullHp = (rules: number) => {
			const loaded = harness(uniform(40), 99);
			const player = { maxHp: 1e6, attack: 1e4, defense: 1e4, speed: 50 };
			const run = { area: entry, seed: 7, elapsedSeconds: 0, player, rules, secondsPerRound: 1 };
			loaded.load({ ...state, run } as unknown as typeof state);
			return fightsOf(loaded).find((f) => f.enemy.id === 'enemy-1')!.enemy.maxHp;
		};
		const now = seagullHp(COMBAT_RULES);
		const before = seagullHp(REBALANCE_RULES - 1);
		expect(before / now).toBeCloseTo(
			zone.retired!['enemy-1'].maxHp / zone.enemies['enemy-1'].maxHp
		);
		expect(before).toBeLessThan(now);
	});

	it('finishes a run from before the wider weapon kinds against the former damage (0023)', () => {
		const manager = harness(uniform(40));
		const state = manager.serialize();
		const attackOf = (enemy: string, rules: number) => {
			const loaded = harness(uniform(40), 99);
			const player = { maxHp: 1e6, attack: 1e4, defense: 1e4, speed: 50 };
			const run = { area: A1, seed: 7, elapsedSeconds: 0, player, rules, secondsPerRound: 1 };
			loaded.load({ ...state, run } as unknown as typeof state);
			return fightsOf(loaded).find((f) => f.enemy.id === enemy)!.enemy.attack;
		};
		const { heavy, light } = adventure.combat.weaponKinds;
		// The rat's wrench is light and the influencer's selfie stick heavy
		for (const rules of [REBALANCE_RULES - 1, KIND_RULES - 1]) {
			expect(attackOf('enemy-1', rules) / attackOf('enemy-1', COMBAT_RULES)).toBeCloseTo(
				light.retiredDamage! / light.damage
			);
			expect(attackOf('enemy-2', rules) / attackOf('enemy-2', COMBAT_RULES)).toBeCloseTo(
				heavy.retiredDamage! / heavy.damage
			);
		}
	});

	it('finishes a run from before the stronger boss against the former one (0031)', () => {
		const manager = harness(uniform(40));
		const state = manager.serialize();
		const bossHp = (rules: number) => {
			const loaded = harness(uniform(40), 99);
			const player = { maxHp: 1e6, attack: 1e4, defense: 1e4, speed: 50 };
			const run = {
				area: 'zone-1/area-5',
				seed: 7,
				elapsedSeconds: 0,
				player,
				rules,
				secondsPerRound: 1
			};
			loaded.load({ ...state, run } as unknown as typeof state);
			return fightsOf(loaded).at(-1)!.enemy.maxHp;
		};
		const zone = world.zones[0];
		for (const rules of [REBALANCE_RULES - 1, KIND_RULES - 1, BOSS_RULES - 1]) {
			expect(bossHp(rules) / bossHp(COMBAT_RULES)).toBeCloseTo(
				zone.retiredBoss!.maxHp / zone.boss.maxHp
			);
		}
		expect(zone.retiredBoss!.maxHp).toBeLessThan(zone.boss.maxHp);
	});

	it('round-trips through save and load to an identical replay', () => {
		const stats = uniform(9);
		const original = harness(stats);
		shielded(original);
		original.start(A1);
		const state = JSON.parse(JSON.stringify(original.serialize()));
		const reloaded = harness(stats, 1234);
		reloaded.load(state);
		expect(flat(fightsOf(reloaded))).toEqual(flat(fightsOf(original)));
		// The saved shape is unchanged by a reload
		expect(reloaded.serialize().run).toMatchObject({ rules: COMBAT_RULES });
	});

	it('replays with the snapshot from entry after a mid-run gear swap and reload', () => {
		const stats = uniform(9);
		const manager = harness(stats);
		shielded(manager);
		manager.start(A1);
		const before = JSON.parse(JSON.stringify(manager.serialize()));
		const twin = harness(stats, 5);
		twin.load(before);
		const expected = flat(fightsOf(twin));
		// Swap the off hand and unequip the main hand mid-run, then reload from the save
		manager.equipGear(piece('enemy-4/hand'), 'off-hand');
		manager.unequipGear('main-hand');
		const swapped = manager.serialize();
		expect(swapped.run).toEqual(before.run);
		const reloaded = harness(stats, 77);
		reloaded.load(JSON.parse(JSON.stringify(swapped)));
		expect(flat(fightsOf(reloaded))).toEqual(expected);
	});

	it('a new run after the swap fights with the new loadout', () => {
		const stats = uniform(9);
		const manager = harness(stats);
		shielded(manager);
		manager.equipGear(piece('enemy-4/hand'), 'off-hand');
		manager.equipGear(piece('enemy-5/hand'), 'main-hand');
		manager.start(A1);
		const { player } = manager.serialize().run!;
		expect(player.damageRange).toBe(adventure.combat.weaponKinds.light.range);
		expect(player.offhand).toMatchObject({ type: 'weapon', followUpBase: 0.25 });
	});

	it('uses the slot the loadout holds for an either-hand weapon', () => {
		const stats = uniform(9);
		const manager = harness(stats);
		manager.load({
			...emptyAdventureState(),
			items: ownedItems('enemy-1/hand', 'enemy-3/hand'),
			loadout: { 'main-hand': piece('enemy-1/hand'), 'off-hand': piece('enemy-3/hand') }
		});
		expect(manager.getPlayerCombatant().offhand).toMatchObject({
			type: 'weapon',
			followUpBase: 0.2
		});
		manager.unequipGear('main-hand');
		manager.equipGear(piece('enemy-3/hand'), 'main-hand');
		expect(manager.getPlayerCombatant()).toMatchObject({
			damageRange: adventure.combat.weaponKinds.normal.range
		});
		expect(manager.getPlayerCombatant().offhand).toBeUndefined();
	});
});

describe('the hit range', () => {
	it('bounds every ordinary player hit of a new run by its hit range', () => {
		const manager = harness(uniform(12));
		shielded(manager);
		expect(manager.start(A1)).toBe(true);
		let checked = 0;
		for (let i = 0; i < 4000 && manager.getRunStatus(); i++) {
			manager.advance(0.25);
			const status = manager.getRunStatus();
			if (!status?.damageRange || status.phase !== 'fight') continue;
			const { low, high } = status.damageRange;
			for (const hit of status.hits) {
				if (hit.actor !== 'player' || hit.followUp || hit.defense) continue;
				expect(hit.damage).toBeGreaterThanOrEqual(low - 1e-9);
				expect(hit.damage).toBeLessThanOrEqual(high + 1e-9);
				checked++;
			}
		}
		expect(checked).toBeGreaterThan(0);
	});
});

describe('estimates agree with live runs', () => {
	it('matches the win chance readout to the live win rate over many seeds', () => {
		const stats = uniform(7);
		const readout = (() => {
			const manager = harness(stats);
			shielded(manager);
			return manager.getWinChance(A1);
		})();
		let wins = 0;
		const seeds = 500;
		for (let seed = 1; seed <= seeds; seed++) {
			const manager = harness(stats, seed);
			shielded(manager);
			manager.start(A1);
			const fights = fightsOf(manager);
			wins +=
				fights.length === adventure.run.fights && fights.every((f) => f.winner === 'player')
					? 1
					: 0;
		}
		const live = wins / seeds;
		// A readout of a hundred runs is about five points of noise, live about two
		expect(Math.abs(readout - live)).toBeLessThan(0.12);
		// A boundary case: neither all wins nor all losses, or the check proves nothing
		expect(live).toBeGreaterThan(0.05);
		expect(live).toBeLessThan(0.95);
	});

	it('recomputes the readout when the loadout changes', () => {
		const stats = uniform(7);
		const manager = harness(stats);
		const bare = manager.getWinChance(A1);
		shielded(manager);
		expect(manager.getWinChance(A1)).not.toBe(bare);
		const withShield = manager.getWinChance(A1);
		manager.equipGear(piece('enemy-4/hand'), 'off-hand');
		expect(manager.getWinChance(A1)).not.toBe(withShield);
	});
});
