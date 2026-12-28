// The legacy goldens in tests/fixtures/legacy-replay-0023.json were captured from the
// build before slice 4 (commit 157a249): a throwaway git worktree at that commit ran the
// same scenario code as below (stopScenario, defeatScenario) and dumped its output as JSON.
// The fight logs of the two fixtures (as saved, and with a weak snapshot player) came from
// the same build. Nothing here may be re-captured from the current code.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type RunLogFight
} from '#lib/managers/adventure-manager.ts';
import { SaveEnvelopeSchema } from '#lib/managers/save-schema.ts';
import { COMBAT_RULES, type PhysicalStats } from '#lib/adventure/combat.ts';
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
const dir = join(process.cwd(), 'tests/fixtures/saves');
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

	it('keeps a shocking weapon with the run, and a run without one replays as before', () => {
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

		// A save from before the field: the run loads, and nothing shocks
		const { elemental: _elemental, ...player } = run.player;
		const older = harness(stats, 99);
		older.load({ ...manager.serialize(), run: { ...run, player } });
		expect(older.serialize().run!.player).toEqual(player);
		expect(fightsOf(older).some((f) => f.log.some((entry) => entry.elemental))).toBe(false);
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

// Scenario code, identical to what produced the goldens

function loadLegacy(dir: string, name: string, player: object, seed: number) {
	const raw = JSON.parse(readFileSync(join(dir, name), 'utf8'));
	raw.gameState.adventure.run.player = player;
	const game = new Game();
	if (!game.importSave(JSON.stringify(raw)).success) throw new Error('import');
	game.rng = createSeededRng(seed);
	return game;
}
function reload(game: Game, seed: number) {
	const next = new Game();
	if (!next.importSave(game.exportSave()).success) throw new Error('reimport');
	next.rng = createSeededRng(seed);
	return next;
}
const snap = (game: Game) => {
	const m = game.adventure;
	const s = m.getRunStatus();
	return {
		elapsed: s?.elapsedSeconds ?? null,
		phase: s?.phase ?? null,
		returning: s?.returning ?? null,
		defeated: s?.defeated ?? null,
		left: s?.phaseSecondsLeft ?? null,
		end: m.getRunEndSeconds(),
		deaths: m.getDeaths(),
		past: m.getPastRuns(),
		run: m.serialize().run ?? null
	};
};
const flatLog = (game: Game) => flat(game.adventure.getRunLog());

function stopScenario(dir: string, player: object) {
	let game = loadLegacy(dir, 'save-adventure-v22-zone1-midrun.json', player, 99);
	const m = () => game.adventure;
	const trace: unknown[] = [];
	// Into a fight, then stop
	while (m().getRunStatus()!.phase !== 'fight') m().advance(1);
	m().advance(1);
	const before = snap(game);
	m().stop();
	const stopped = snap(game);
	game = reload(game, 5);
	const reloaded = snap(game);
	let guard = 0;
	while (m().getRunStatus() && guard++ < 1000) {
		m().advance(3);
		trace.push(snap(game));
	}
	return { before, stopped, reloaded, trace, after: snap(game) };
}

function defeatScenario(dir: string, player: object) {
	let game = loadLegacy(dir, 'save-adventure-v22-zone1-midrun.json', player, 99);
	const m = () => game.adventure;
	const trace: unknown[] = [];
	const log: unknown[] = [];
	let reloadedAt: unknown = null;
	let guard = 0;
	while (m().getRunStatus() && guard++ < 2000) {
		m().advance(3);
		const s = snap(game);
		trace.push(s);
		if (s.defeated && !reloadedAt) {
			log.push(flatLog(game));
			game = reload(game, 11);
			reloadedAt = snap(game);
		}
	}
	return { trace, reloadedAt, defeatLog: log, deathLog: flatLog(game), after: snap(game) };
}

describe('runs saved before 0023 replay bit-identically', () => {
	// Captured from the build before slice 4 (tests/fixtures/legacy-replay-0023.json):
	// the fight logs of two adventure fixtures as saved, and again with a weak
	// snapshot player so the fights are long and one is lost
	// The captured run log names its area as it was spelled then; names may change
	const golden = JSON.parse(
		readFileSync(join(process.cwd(), 'tests/fixtures/legacy-replay-0023.json'), 'utf8').replaceAll(
			'7th Avenue Subway',
			loadZones().zones[0].areas[1].name
		)
	) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
	const weak = { maxHp: 60, attack: 9, defense: 3, speed: 7 };
	const weakest = { maxHp: 15, attack: 3, defense: 1, speed: 7 };

	it.each(Object.keys(golden).filter((key) => !key.startsWith('scenario:')))('%s', (key) => {
		const [name, variant] = key.split(':');
		const raw = JSON.parse(readFileSync(join(dir, name), 'utf8'));
		expect(raw.gameState.adventure.run.rules).toBeUndefined();
		if (variant) raw.gameState.adventure.run.player = weak;
		const game = new Game();
		expect(game.importSave(JSON.stringify(raw)).success).toBe(true);
		game.rng = createSeededRng(99);
		const manager = game.adventure;
		expect(manager.getRunEndSeconds()).toBe(golden[key].end);
		expect(flat(fightsOf(manager))).toEqual(golden[key].log);
		// Resuming does not stamp the run with the new rules
		const run = manager.serialize().run;
		expect(run?.rules).toBeUndefined();
	});

	it('a legacy run stopped mid-fight, saved, reloaded and played out matches the golden', () => {
		const got = JSON.parse(JSON.stringify(stopScenario(dir, weak)));
		expect(got).toEqual(golden['scenario:stopped']);
		// Never stamped with the new rules, before or after the reload
		expect(got.stopped.run.rules).toBeUndefined();
		expect(got.reloaded.run.rules).toBeUndefined();
		expect(got.stopped.run.stoppedAt).toBe(got.reloaded.run.stoppedAt);
		for (const step of got.trace) expect(step.run?.rules).toBeUndefined();
	});

	it('a legacy run that ends in a defeat and recovers matches the golden', () => {
		const got = JSON.parse(JSON.stringify(defeatScenario(dir, weakest)));
		expect(got).toEqual(golden['scenario:defeat']);
		expect(got.after.deaths).toBe(1);
		expect(got.reloadedAt.defeated).toBe(true);
		expect(got.reloadedAt.run.rules).toBeUndefined();
		for (const step of got.trace) expect(step.run?.rules).toBeUndefined();
	});

	it('a legacy snapshot carries no range or offhand, even with gear on', () => {
		const raw = JSON.parse(readFileSync(join(dir, 'save-adventure-v22-zone1-midrun.json'), 'utf8'));
		const game = new Game();
		game.importSave(JSON.stringify(raw));
		const run = JSON.parse(game.exportSave()).gameState.adventure.run;
		expect(run.player).toEqual(raw.gameState.adventure.run.player);
		expect(run.rules).toBeUndefined();
	});

	it("reads a legacy run's hit range on its own rules: no spread", () => {
		const raw = JSON.parse(readFileSync(join(dir, 'save-adventure-v22-zone1-midrun.json'), 'utf8'));
		const game = new Game();
		expect(game.importSave(JSON.stringify(raw)).success).toBe(true);
		const status = game.adventure.getRunStatus()!;
		expect(status.damageRange).not.toBeNull();
		expect(status.damageRange!.low).toBe(status.damageRange!.high);
	});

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
