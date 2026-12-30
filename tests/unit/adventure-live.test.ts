import { describe, it, expect, vi } from 'vitest';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureStopReason,
	type RunStatus
} from '#lib/managers/adventure-manager.ts';
import type { PhysicalStats } from '#lib/adventure/combat.ts';
import { prepareSeconds } from '#lib/adventure/time.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

// These tests cover how zones open, so they lift zones.yaml's openZones lock
// (zone 2 is shut until gear ships, operator 2026-12-17); adventure-zone-lock
// tests the lock itself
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

// The blow-by-blow state and discovery rules a view reads (0006 §14)
const adventure = loadAdventure();
const world = loadZones();
const A1 = 'zone-1/area-1';

const uniform = (n: number): PhysicalStats => ({
	strength: n,
	agility: n,
	willpower: n,
	endurance: n
});

function harness(stats: PhysicalStats, options: { phaseMultiplier?: number; seed?: number } = {}) {
	const stops: AdventureStopReason[] = [];
	const manager = new AdventureManager(world, adventure, {
		getStats: () => stats,
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => undefined,
		addCharacterExp: () => undefined,
		addStatExp: () => undefined,
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		onStopped: (reason) => stops.push(reason),
		getPhaseMultiplier: () => options.phaseMultiplier ?? 1,
		rng: createSeededRng(options.seed ?? 7)
	});
	return { manager, stops };
}

/** Plays a run in small steps, collecting a status at each. */
function walk(manager: AdventureManager, step: number, until: () => boolean): RunStatus[] {
	const seen: RunStatus[] = [];
	for (let i = 0; i < 100_000 && manager.isRunning() && !until(); i++) {
		seen.push(manager.getRunStatus()!);
		manager.advance(step);
	}
	return seen;
}

describe('run phases (0006 §14)', () => {
	it('starts in prepare with no enemy shown and a countdown, then fights, then recovers', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const first = manager.getRunStatus()!;
		const prepare = prepareSeconds(
			{ player: manager.serialize().run!.player.speed, enemyMean: first.area.meanEnemySpeed },
			adventure.time
		);
		expect(first.phase).toBe('prepare');
		expect(first.enemy).toBeNull();
		expect(first.phaseSecondsLeft).toBeCloseTo(prepare, 9);
		expect(first.hp).toBe(first.maxHp);

		const seen = walk(manager, 0.25, () => manager.getCompletions(A1) > 0);
		const order = seen.map((s) => s.phase).filter((p, i, all) => p !== all[i - 1]);
		expect(order).toEqual(['prepare', 'fight', 'recover']);
		// A countdown only in the phases, never in a fight
		expect(seen.every((s) => (s.phase === 'fight') === (s.phaseSecondsLeft === null))).toBe(true);
		const recover = seen.filter((s) => s.phase === 'recover');
		expect(recover.length).toBeGreaterThan(0);
		expect(recover[0].fightsBeaten).toBe(adventure.run.fights);
	});

	it('reports each travel phase’s full length so a view can draw a bar', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const first = manager.getRunStatus()!;
		expect(first.phaseSecondsTotal).toBeCloseTo(first.phaseSecondsLeft!, 9);
		const seen = walk(manager, 0.25, () => manager.getCompletions(A1) > 0);
		for (const s of seen) {
			if (s.phase === 'fight') {
				expect(s.phaseSecondsTotal).toBeNull();
			} else {
				expect(s.phaseSecondsTotal).toBeGreaterThan(0);
				expect(s.phaseSecondsLeft!).toBeLessThanOrEqual(s.phaseSecondsTotal! + 1e-9);
			}
		}
		// Total is constant within a phase
		for (const phase of ['prepare', 'recover'] as const) {
			const totals = new Set(seen.filter((s) => s.phase === phase).map((s) => s.phaseSecondsTotal));
			expect(totals.size).toBe(1);
		}
	});

	it('lands a round’s blows within the round, so a kill shows before its fight ends', () => {
		const { manager } = harness(uniform(20));
		manager.start(A1);
		const seen = walk(manager, 0.05, () => manager.getCompletions(A1) > 0 || !manager.isRunning());
		const fighting = seen.filter((s) => s.phase === 'fight');
		expect(fighting.some((s) => s.hits.length > 0)).toBe(true);
		for (const s of fighting) {
			expect(s.enemyHp).toBeGreaterThanOrEqual(0);
			expect(s.enemyHp).toBeLessThanOrEqual(s.enemyMaxHp);
			expect(s.hp).toBeGreaterThanOrEqual(0);
		}
		// Within one fight HP never rises and hits only accumulate
		for (let i = 1; i < fighting.length; i++) {
			const [a, b] = [fighting[i - 1], fighting[i]];
			if (a.fightIndex !== b.fightIndex) continue;
			expect(b.hits.length).toBeGreaterThanOrEqual(a.hits.length);
			expect(b.enemyHp).toBeLessThanOrEqual(a.enemyHp);
			expect(b.hp).toBeLessThanOrEqual(a.hp);
		}
		// The enemy is seen down while its fight is still on (the killing blow lands
		// before the fight's end), in a fight the player won
		expect(fighting.some((s) => s.enemyHp === 0)).toBe(true);
		// The first blows shown are round 1's
		expect(fighting.find((s) => s.hits.length > 0)!.hits[0].round).toBe(1);
	});

	it('shows a one-round fight’s blows and the enemy down before the fight ends', () => {
		// Level 60 one-rounds most zone-1 fights: the stage must not look empty until they're over
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const step = 0.05;
		const fights = new Map<number, RunStatus>();
		for (let i = 0; i < 100_000 && manager.isRunning() && manager.getCompletions(A1) === 0; i++) {
			const status = manager.getRunStatus()!;
			// The last status seen of each fight, i.e. just before it ends
			if (status.phase === 'fight') fights.set(status.fightIndex, status);
			manager.advance(step);
		}
		expect(fights.size).toBe(adventure.run.fights);
		for (const last of fights.values()) {
			expect(last.hits.length).toBeGreaterThan(0);
			expect(last.enemyHp).toBe(0);
		}
	});

	it('has revealed every blow of a fight by the step before it ends', () => {
		const { manager } = harness(uniform(20), { seed: 5 });
		manager.start(A1);
		const step = 0.05;
		let previous: RunStatus | null = null;
		let checked = 0;
		while (manager.isRunning() && manager.getCompletions(A1) === 0) {
			const status = manager.getRunStatus()!;
			if (status.phase === 'fight') {
				if (previous && previous.fightIndex < status.fightIndex) {
					const done = manager.getRunLog()[previous.fightIndex];
					expect(previous.hits).toEqual(done.log);
					checked++;
				}
				previous = status;
			}
			manager.advance(step);
		}
		expect(checked).toBeGreaterThan(0);
	});

	it('counts kills by enemy type as fights end', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const seen = walk(manager, 0.5, () => manager.getCompletions(A1) > 0);
		for (const s of seen) {
			expect(s.kills.reduce((n, k) => n + k.count, 0)).toBe(s.fightsBeaten);
		}
		const last = seen.at(-1)!;
		expect(last.fightsBeaten).toBe(adventure.run.fights);
		const area = last.area;
		for (const kill of last.kills) {
			expect(area.spawns.some((sp) => sp.value.id === kill.id && sp.value.name === kill.name)).toBe(
				true
			);
			expect(kill.key).toBe(`zone-1/${kill.id}`);
		}
	});

	it('a death recovers before the player is idle, and shows as defeated meanwhile (0021 §2)', () => {
		const { manager, stops } = harness(uniform(5));
		manager.start(A1);
		const seen = walk(manager, 0.25, () => false);
		expect(stops).toEqual(['death']);
		expect(seen.some((s) => s.defeated)).toBe(true);
		expect(seen.filter((s) => s.defeated).every((s) => s.phase === 'recover')).toBe(true);
		expect(manager.isRunning()).toBe(false);
		// The fatal fight stays in the log, the enemy still up
		const fatal = manager.getRunLog().at(-1)!;
		expect(fatal.winner).not.toBe('player');
		expect(fatal.log.at(-1)!.actor).toBe('enemy');
		expect(fatal.log.at(-1)!.targetHp).toBe(0);
	});

	it('ends a death one defeat recovery after the fatal fight’s end', () => {
		const { manager } = harness(uniform(5));
		manager.start(A1);
		const total = manager.getRunEndSeconds()!;
		const prepare = manager.getRunStatus()!.phaseSecondsLeft!;
		const rounds = manager.getRunLog().length; // no fights logged yet
		expect(rounds).toBe(0);
		manager.advance(total - 0.001);
		expect(manager.isRunning()).toBe(true);
		manager.advance(0.001);
		expect(manager.isRunning()).toBe(false);
		const fights = manager.getRunLog();
		const roundsPlayed = fights.reduce((n, f) => n + f.rounds, 0);
		const extra = 1 + adventure.time.defeatRecover.extraShare;
		const fightsEnd = prepare + roundsPlayed * adventure.time.secondsPerRound;
		const recovery = (total - fightsEnd) / extra;
		// R is a normal return for this player and area
		expect(recovery).toBeGreaterThan(0);
		expect(total - fightsEnd).toBeCloseTo(recovery * extra, 9);
	});

	it('tags each log fight with its zone id, mid-run and after a death', () => {
		const { manager } = harness(uniform(20));
		manager.start(A1);
		walk(manager, 1, () => manager.getRunLog().length > 0);
		expect(manager.getRunLog().every((f) => f.zoneId === 'zone-1')).toBe(true);
		const dead = harness(uniform(5));
		dead.manager.start(A1);
		walk(dead.manager, 1, () => false);
		const log = dead.manager.getRunLog();
		expect(log.length).toBeGreaterThan(0);
		expect(log.every((f) => f.zoneId === 'zone-1')).toBe(true);
	});

	it('is deterministic from the seed, and a reload mid-fight shows the same state', () => {
		const a = harness(uniform(20), { seed: 3 });
		const b = harness(uniform(20), { seed: 3 });
		a.manager.start(A1);
		b.manager.start(A1);
		a.manager.advance(70);
		b.manager.load(a.manager.serialize());
		expect(b.manager.getRunStatus()).toEqual(a.manager.getRunStatus());
		a.manager.advance(13.3);
		b.manager.advance(13.3);
		expect(b.manager.getRunStatus()).toEqual(a.manager.getRunStatus());
	});

	it('takes the upgrade seam: a multiplier of 0 removes prepare and recover', () => {
		const normal = harness(uniform(60));
		const none = harness(uniform(60), { phaseMultiplier: 0 });
		normal.manager.start(A1);
		none.manager.start(A1);
		expect(none.manager.getRunStatus()!.phase).toBe('fight');
		expect(none.manager.getRunStatus()!.enemy).not.toBeNull();
		const phases = normal.manager.getRunEndSeconds()! - none.manager.getRunEndSeconds()!;
		const { prepare, recover } = adventure.time;
		expect(phases).toBeGreaterThan(0);
		expect(phases).toBeLessThanOrEqual(prepare.baseSeconds + recover.baseSeconds);
	});
});

describe('discovery without spoilers (0006 §14)', () => {
	it('opens zone 1 always and a zone with its area 1', () => {
		const { manager } = harness(uniform(5));
		const [z1, z2] = world.zones;
		expect(manager.isZoneOpen(z1.id)).toBe(true);
		expect(manager.isZoneOpen(z2.id)).toBe(false);
		expect(manager.isZoneOpen('zone-99')).toBe(false);
		expect(manager.getOpenAreas(z1.id).map((a) => a.key)).toEqual([A1]);
		expect(manager.getOpenAreas(z2.id)).toEqual([]);

		const state = emptyAdventureState();
		state.areaCompletions[A1] = world.rules.areaUnlockCompletions;
		manager.load(state);
		expect(manager.getOpenAreas(z1.id).map((a) => a.key)).toEqual([A1, 'zone-1/area-2']);

		state.areaCompletions['zone-1/area-5'] = world.rules.areaUnlockCompletions;
		state.marathonsWon = [z1.id];
		manager.load(state);
		expect(manager.isZoneOpen(z2.id)).toBe(true);
		expect(manager.getOpenAreas(z2.id).map((a) => a.key)).toEqual(['zone-2/area-1']);
	});

	it('meets an enemy when its fight starts, not when the run is resolved', () => {
		const { manager } = harness(uniform(60));
		manager.start(A1);
		const area = manager.getArea(A1)!;
		const anyMet = () => area.spawns.some((sp) => manager.isEnemyMet('zone-1', sp.value.id));
		expect(anyMet()).toBe(false);
		// Mid-prepare: still nobody
		manager.advance(1);
		expect(anyMet()).toBe(false);
		// Past prepare: the first enemy only
		manager.advance(manager.getRunStatus()!.phaseSecondsLeft! + 0.001);
		const status = manager.getRunStatus()!;
		expect(status.phase).toBe('fight');
		const met = area.spawns.filter((sp) => manager.isEnemyMet('zone-1', sp.value.id));
		expect(met.map((sp) => sp.value.id)).toEqual([status.enemy!.id]);
	});

	it('names an enemy once met, "???" before', () => {
		const { manager } = harness(uniform(60));
		const enemy = world.zones[0].enemies['enemy-1'];
		const probe = { id: 'enemy-1', name: enemy.name };
		expect(manager.getEnemyName('zone-1', probe)).toBe('???');
		const state = emptyAdventureState();
		state.metEnemies = ['zone-1/enemy-1'];
		manager.load(state);
		expect(manager.getEnemyName('zone-1', probe)).toBe(enemy.name);
		// Enemy ids repeat between zones: met in one is not met in another
		expect(manager.getEnemyName('zone-2', probe)).toBe('???');
	});

	it('keeps met enemies in the save, through a death and a reload', () => {
		const { manager } = harness(uniform(5));
		manager.start(A1);
		manager.advance(3600);
		const saved = manager.serialize();
		expect(saved.run).toBeNull();
		expect(saved.metEnemies.length).toBeGreaterThan(0);
		expect(saved.metEnemies.every((k) => k.startsWith('zone-1/enemy-'))).toBe(true);

		const again = harness(uniform(5)).manager;
		again.load(saved);
		expect(again.serialize().metEnemies).toEqual(saved.metEnemies);
		const id = saved.metEnemies[0].split('/')[1];
		expect(again.isEnemyMet('zone-1', id)).toBe(true);
	});
});
