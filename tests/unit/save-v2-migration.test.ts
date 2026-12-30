import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';
import { PLAY_TIME_TICK_CAP_MS } from '#lib/constants/game.ts';
import { MIGRATIONS, V1_TO_V2_STEPS, V2_KNOWN, v1ToV2 } from '#lib/managers/save-migrations.ts';
import { SaveManager, type GameState } from '#lib/managers/save-manager.ts';
import {
	LEGACY_SAVE_KEY,
	SAVE_STORAGE_KEY,
	SAVE_VERSION,
	SaveEnvelopeSchema,
	premigrationKey
} from '#lib/managers/save-schema.ts';
import { MemoryStorage } from '../helpers/memory-storage';
import { GameBuilder } from '../helpers/gameFactory';

/** A save from a build newer than this one, whatever this one's minor is */
const NEWER_MINOR = '2.99';

// The 1.0 -> 2.0 migration (design 0009 §8): what each sub-step does, that it
// is pure, and what a converted save looks like. The whole-fixture checks are
// in save-fixtures.test.ts.

const fixture = (name: string) =>
	readFileSync(join(process.cwd(), 'tests/fixtures/saves', name), 'utf8');
const fixtureJson = (name: string) => JSON.parse(fixture(name));

/** A minimal 1.0 envelope around a gameState, as the old build wrote it */
function v1(gameState: Record<string, unknown>) {
	return { version: '0.2.0', timestamp: 1_700_000_000_000, gameState };
}
const base = { name: 'N', exp: 5, lifetimeExp: 10, level: 1, upgrades: {} };

describe('v1ToV2', () => {
	it('is registered as the step from major 1', () => {
		expect(MIGRATIONS[1]).toBe(v1ToV2);
		expect(V1_TO_V2_STEPS.length).toBeGreaterThan(0);
	});

	it('swaps version for saveVersion and keeps the timestamp', () => {
		const out = v1ToV2(v1(base));
		expect(out.saveVersion).toBe('2.0');
		expect(out.version).toBeUndefined();
		expect(out.timestamp).toBe(1_700_000_000_000);
	});

	it('is pure: does not touch its input, and gives the same answer twice', () => {
		const input = fixtureJson('save-synthetic-legacy.json');
		const frozen = JSON.stringify(input);
		const first = v1ToV2(input);
		expect(JSON.stringify(input)).toBe(frozen);
		expect(v1ToV2(input)).toEqual(first);
	});

	describe('slimUpgrades', () => {
		it('keeps only the level, and leaves out level 0', () => {
			const out = v1ToV2(
				v1({
					...base,
					upgrades: {
						discipline: {
							id: 'discipline',
							name: 'Discipline',
							currentLevel: 7,
							baseCost: 50
						},
						'settled-mind': { id: 'settled-mind', currentLevel: 0 },
						broken: { id: 'broken' }
					}
				})
			);
			expect((out.gameState as GameState).upgrades).toEqual({ discipline: 7 });
		});

		it('throws on a save with no upgrades object, as the old validator rejected it', () => {
			expect(() => v1ToV2(v1({ name: 'N', exp: 1, lifetimeExp: 1 }))).toThrow('upgrades');
		});
	});

	describe('rescaleUpgradesVariantB (design 0015)', () => {
		const levels = (upgrades: Record<string, number>) =>
			(v1ToV2(v1({ ...base, upgrades })).gameState as GameState).upgrades;

		it('divides by 5, 10 and 4 for the 50 -> 10, 50 -> 5 and 20 -> 5 upgrades', () => {
			expect(levels({ 'click-power': 40, 'critical-clicks': 40, 'click-mastery': 16 })).toEqual({
				'click-power': 8,
				'critical-clicks': 4,
				'click-mastery': 4
			});
		});

		it('rounds to the nearest level', () => {
			// 32 / 5 = 6.4, 33 / 5 = 6.6, 25 / 10 = 2.5, 24 / 10 = 2.4, 9 / 4 = 2.25
			expect(
				levels({ 'click-power': 32, 'research-power': 33, 'critical-clicks': 25, 'focus-flow': 24 })
			).toEqual({ 'click-power': 6, 'research-power': 7, 'critical-clicks': 3, 'focus-flow': 2 });
			expect(levels({ 'click-mastery': 9 })).toEqual({ 'click-mastery': 2 });
		});

		it('keeps at least 1 for any level above 0, so a purchase never vanishes', () => {
			expect(
				levels({ 'click-power': 1, 'critical-clicks': 4, 'studying-mastery': 1, 'perfect-form': 1 })
			).toEqual({
				'click-power': 1,
				'critical-clicks': 1,
				'studying-mastery': 1,
				'perfect-form': 1
			});
		});

		it('caps at the new maximum, whatever the old level was', () => {
			expect(levels({ 'click-power': 50, 'critical-clicks': 9999, 'click-mastery': 20 })).toEqual({
				'click-power': 10,
				'critical-clicks': 5,
				'click-mastery': 5
			});
		});

		it('leaves Discipline, Breakthrough and Settled Mind alone', () => {
			const same = { discipline: 7, breakthrough: 1, 'settled-mind': 1 };
			expect(levels(same)).toEqual(same);
		});

		it('does not rescale unknown ids; the major migration drops them afterwards', () => {
			// 0009 unknown-value policy: a major migration clears unknown ids
			expect(levels({ discipline: 7, 'removed-upgrade': 12 })).toEqual({ discipline: 7 });
		});

		it('uses its own table, not the live config', () => {
			// Pinned: every divisor the step applied when it shipped
			const old: Record<string, number> = {
				'click-power': 50,
				'critical-clicks': 50,
				'devastating-click': 50,
				'click-mastery': 20,
				'research-power': 50,
				'research-speed': 50,
				'focus-flow': 50,
				'intense-thoughts': 50,
				'research-mastery': 20,
				'studying-power': 50,
				'studying-speed': 50,
				'studying-efficiency': 50,
				'perfect-form': 50,
				'devastating-studying': 50,
				'studying-mastery': 20
			};
			expect(levels(old)).toEqual({
				'click-power': 10,
				'critical-clicks': 5,
				'devastating-click': 5,
				'click-mastery': 5,
				'research-power': 10,
				'research-speed': 5,
				'focus-flow': 5,
				'intense-thoughts': 5,
				'research-mastery': 5,
				'studying-power': 10,
				'studying-speed': 5,
				'studying-efficiency': 5,
				'perfect-form': 5,
				'devastating-studying': 5,
				'studying-mastery': 5
			});
		});

		it('rescales the levels of a real 1.0 save', () => {
			const out = v1ToV2(fixtureJson('save-level-3.json')).gameState as GameState;
			expect(out.upgrades).toMatchObject({
				'click-power': 6, // 32
				'critical-clicks': 3, // 25
				'devastating-click': 2, // 23
				'click-mastery': 2, // 9
				'research-power': 5, // 23
				'research-speed': 2, // 18
				'focus-flow': 2, // 21
				discipline: 3 // unchanged
			});
		});
	});

	describe('renameStats', () => {
		const stats = (gameState: Record<string, unknown>) =>
			(v1ToV2(v1({ ...base, ...gameState })).gameState as GameState).stats;

		it('maps dexterity to agility, intelligence to willpower and wisdom to endurance', () => {
			expect(
				stats({
					stats: {
						strength: 3,
						dexterity: 2,
						intelligence: 4,
						wisdom: 1,
						dexterityExp: 40,
						intelligenceExp: 7,
						wisdomExp: 3
					}
				})
			).toMatchObject({
				strength: 3,
				agility: 2,
				willpower: 4,
				endurance: 1,
				agilityExp: 40,
				willpowerExp: 7,
				enduranceExp: 3
			});
		});

		it('keeps the ambiguity: legacy intelligence and wisdom also fill the magic stats', () => {
			// The old loader read them both ways, so a legacy player already had these values
			expect(
				stats({ stats: { intelligence: 4, wisdom: 1, intelligenceExp: 7, wisdomExp: 3 } })
			).toMatchObject({
				willpower: 4,
				intelligence: 4,
				endurance: 1,
				wisdom: 1,
				willpowerExp: 7,
				intelligenceExp: 7,
				enduranceExp: 3,
				wisdomExp: 3
			});
		});

		it('prefers the current names over the legacy ones, and a real 0 over a fallback', () => {
			expect(
				stats({ stats: { agility: 0, dexterity: 9, willpower: 5, intelligence: 8 } })
			).toMatchObject({ agility: 0, willpower: 5, intelligence: 8 });
		});

		it('drops the legacy keys', () => {
			const out = stats({ stats: { dexterity: 2, dexterityExp: 4 } });
			expect(out).not.toHaveProperty('dexterity');
			expect(out).not.toHaveProperty('dexterityExp');
		});

		it('fills a missing or partial stats block with zeros', () => {
			expect(stats({})).toMatchObject({ strength: 0, agility: 0, wisdomExp: 0 });
			expect(stats({ stats: { strength: 2 } })).toMatchObject({ strength: 2, agility: 0 });
		});
	});

	describe('remapActionIds', () => {
		const action = (progress: number) => ({ progress, isActive: false, lastUpdate: 1 });
		const studying = (map: Record<string, unknown>) =>
			(v1ToV2(v1({ ...base, studyingActions: map })).gameState as GameState).studyingActions;

		it('renames every pre-rebrand study id', () => {
			const out = studying({
				'practice-ruminate': action(0.1),
				'train-strength': action(0.2),
				'train-agility': action(0.3),
				'train-willpower': action(0.4),
				'train-endurance': action(0.5)
			});
			expect(Object.keys(out).sort()).toEqual([
				'study-athletics',
				'study-fitness',
				'study-kinetics',
				'study-research',
				'study-selfdefense'
			]);
			expect(out['study-research'].progress).toBe(0.1);
			expect(out['study-athletics'].progress).toBe(0.2);
			expect(out['study-kinetics'].progress).toBe(0.3);
			expect(out['study-selfdefense'].progress).toBe(0.4);
			expect(out['study-fitness'].progress).toBe(0.5);
		});

		it('lets the current id win when a save has both', () => {
			const out = studying({ 'practice-ruminate': action(0.9), 'study-research': action(0.2) });
			expect(out['study-research'].progress).toBe(0.2);
			expect(out).not.toHaveProperty('practice-ruminate');
		});

		it('leaves current ids alone and drops ids 2.0 does not know', () => {
			const out = studying({ 'study-fitness': action(0.6), mystery: action(0.7) });
			expect(out['study-fitness'].progress).toBe(0.6);
			expect(out).not.toHaveProperty('mystery');
		});
	});

	describe('slimActions', () => {
		it('keeps progress, isActive, lastUpdate and completed, and nothing else', () => {
			const out = v1ToV2(
				v1({
					...base,
					studyingActions: {
						'study-research': {
							id: 'study-research',
							name: 'Research',
							description: 'x',
							progress: 0.5,
							baseDuration: 15000,
							duration: 12000,
							expCost: 0,
							isActive: true,
							lastUpdate: 99
						}
					},
					meditationActions: {
						disassociate: {
							id: 'disassociate',
							name: 'D',
							progress: 0,
							isActive: false,
							lastUpdate: 5,
							completed: true
						}
					}
				})
			).gameState as GameState;
			expect(out.studyingActions).toEqual({
				'study-research': { progress: 0.5, isActive: true, lastUpdate: 99 }
			});
			expect(out.meditationActions).toEqual({
				disassociate: { progress: 0, isActive: false, lastUpdate: 5, completed: true }
			});
		});
	});

	describe('dropDerived', () => {
		it('drops clickMultiplier and idleExpRate without leaving them in extra', () => {
			const storage = new MemoryStorage();
			const m = new SaveManager(
				{ getGameState: () => ({}) as GameState, loadGameState: () => {} },
				storage
			);
			const result = m.importSave(
				JSON.stringify(v1({ ...base, clickMultiplier: 5, idleExpRate: 9 }))
			);
			expect(result.success).toBe(true);
			const exported = JSON.parse(m.exportSave());
			expect(exported.extra).toBeUndefined();
		});
	});
});

describe('a major migration clears unknown values (0009 unknown-value policy)', () => {
	it('drops unknown fields, ids, envelope fields and extra, and the derived crit fields', () => {
		const out = v1ToV2({
			version: '0.2.0',
			timestamp: 1,
			futureEnvelopeField: 1,
			extra: { old: true },
			gameState: {
				...base,
				critChance: 0.2,
				critDamage: 1,
				studyingCritChance: 0.1,
				mysteryField: 1,
				upgrades: { discipline: { currentLevel: 2 }, 'removed-upgrade': { currentLevel: 4 } },
				story: { entryStates: [{ id: 'ch1-awakening', unlocked: true }, { id: 'ch9-gone' }] }
			}
		});
		expect(Object.keys(out).sort()).toEqual(['gameState', 'saveVersion', 'timestamp']);
		const gs = out.gameState as Record<string, unknown>;
		expect(gs).not.toHaveProperty('mysteryField');
		expect(gs).not.toHaveProperty('critChance');
		expect(gs).not.toHaveProperty('critDamage');
		expect(gs).not.toHaveProperty('studyingCritChance');
		// Discipline is not rescaled by Variant B, so its level passes through unchanged
		expect(gs.upgrades).toEqual({ discipline: 2 });
		expect((gs.story as { entryStates: { id: string }[] }).entryStates.map((e) => e.id)).toEqual([
			'ch1-awakening'
		]);
	});

	// V2_KNOWN is frozen at 2.0. An id added by a later 2.x can't be in a 1.x save,
	// so it stays out of V2_KNOWN; list it here so every addition is a conscious one.
	const ADDED_SINCE_2_0 = {
		gameState: ['journeyExp', 'adventure', 'seenUpgrades', 'records', 'retreatCount', 'knowledge'],
		story: [
			'ch2-max-level',
			'ch2-second-wind',
			'ch2-first-death',
			'ch2-journal-bestiary',
			'ch2-journal-ap-bestiary',
			'act2-interlude',
			'ch3-waking-up',
			'retreat-scene'
		],
		upgrades: ['second-wind']
	};
	// Ids 2.0 had that later builds retired. A save keeps their state as an
	// unknown id (the unknown-value policy), so 2.0 still knows them
	const RETIRED_SINCE_2_0 = {
		story: ['ch2-adventure-unlock'] // replaced by the act II interlude (0019)
	};

	it('knows every id the 2.0 game has, so no real progress is dropped', () => {
		const g = new Game();
		const state = JSON.parse(g.exportSave()).gameState;
		expect(V2_KNOWN.upgrades.slice().sort()).toEqual(
			Object.keys(g.upgrades)
				.filter((id) => !ADDED_SINCE_2_0.upgrades.includes(id))
				.sort()
		);
		expect(V2_KNOWN.studyingActions.slice().sort()).toEqual(Object.keys(g.studyingActions).sort());
		expect(V2_KNOWN.meditationActions.slice().sort()).toEqual(
			Object.keys(g.meditationActions).sort()
		);
		const storyIds = state.story.entryStates.map((e: { id: string }) => e.id);
		expect(V2_KNOWN.story.filter((id) => !RETIRED_SINCE_2_0.story.includes(id)).sort()).toEqual(
			storyIds.filter((id: string) => !ADDED_SINCE_2_0.story.includes(id)).sort()
		);
		for (const id of RETIRED_SINCE_2_0.story) {
			expect(V2_KNOWN.story).toContain(id);
			expect(storyIds).not.toContain(id);
		}
		// An id added since 2.0 really is new, not a 2.0 id left off the frozen list
		for (const id of ADDED_SINCE_2_0.story) expect(V2_KNOWN.story).not.toContain(id);
		for (const id of ADDED_SINCE_2_0.upgrades) expect(V2_KNOWN.upgrades).not.toContain(id);
		for (const field of ADDED_SINCE_2_0.gameState) expect(V2_KNOWN.gameState).not.toContain(field);
		expect(V2_KNOWN.gameState.slice().sort()).toEqual(
			Object.keys(state)
				.filter((field) => !ADDED_SINCE_2_0.gameState.includes(field))
				.sort()
		);
	});
});

it.each(['2.5', '2.6'])('restores a run written by an older build in a %s envelope', (version) => {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.adventureModeUnlocked = true;
	game.setStats({ ...game.stats, strength: 5, agility: 5, willpower: 5, endurance: 5 });
	expect(game.adventure.start('zone-1/area-1')).toBe(true);
	const old = JSON.parse(game.exportSave());
	expect(old.gameState.adventure.run.secondsPerRound).toBe(5);
	old.saveVersion = version;
	delete old.gameState.adventure.run.secondsPerRound;
	const restored = new Game();
	expect(restored.importSave(JSON.stringify(old)).success).toBe(true);
	expect(restored.adventure.serialize().run?.secondsPerRound).toBe(2.5);
	expect(restored.adventure.getRunEndSeconds()).toBeLessThan(game.adventure.getRunEndSeconds()!);
});

it('defaults 2.6 pickup claims and saves a claim together with its item', () => {
	const enemy = 'zone-1/enemy-1';
	const old = {
		saveVersion: '2.6',
		gameState: {
			exp: 10,
			lifetimeExp: 10,
			adventure: { defeats: { [enemy]: 4 } }
		}
	};
	const game = new GameBuilder().build();
	expect(game.importSave(JSON.stringify(old)).success).toBe(true);
	expect(game.adventure.serialize().gearPickupClaims).toEqual({});
	expect(game.adventure.getAvailableGearPickupCount()).toBe(1);
	const item = game.claimBestiaryGear(enemy)!;
	expect(item).toMatchObject({ level: 1, drops: 1 });
	const persisted = JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY)!);
	expect(persisted.gameState.adventure.gearPickupClaims).toEqual({ [enemy]: true });
	expect(persisted.gameState.adventure.items[item.key]).toMatchObject({ drops: 1, level: 1 });
	expect(game.showGear()).toBe(true);
	expect(game.equipGear(item.key)).toBe(true);

	const saved = JSON.parse(game.exportSave());
	expect(saved.saveVersion).toBe(SAVE_VERSION);
	expect(saved.gameState.adventure.gearPickupClaims).toEqual({ [enemy]: true });
	saved.saveVersion = NEWER_MINOR;
	saved.gameState.adventure.gearPickupClaims['zone-11/enemy-1'] = true;
	saved.gameState.adventure.items['zone-11/enemy-1/trinket'] = {
		drops: 2,
		level: 2,
		itemExp: 10,
		futureProperty: { value: 'kept' }
	};
	saved.gameState.adventure.loadout.trinket = 'zone-11/enemy-1/trinket';
	saved.gameState.adventure.futureField = 'kept';
	const restored = new GameBuilder().build();
	expect(restored.importSave(JSON.stringify(saved)).success).toBe(true);
	expect(restored.claimBestiaryGear(enemy)).toBeUndefined();
	expect(restored.adventure.getOwnedGear()[0].equippedSlot).not.toBeNull();
	const roundTrip = JSON.parse(restored.exportSave());
	expect(roundTrip.saveVersion).toBe(NEWER_MINOR);
	expect(roundTrip.gameState.adventure).toEqual(saved.gameState.adventure);
});

describe('unknown values within a major round-trip untouched', () => {
	// A save from a newer minor than this build's, played on this build
	const future = () => {
		const save = JSON.parse(
			new GameBuilder().withExp(50).withUpgrade('click-power', 3).build().exportSave()
		);
		save.saveVersion = NEWER_MINOR;
		save.futureEnvelope = { profile: 'a' };
		save.gameState.futureField = [1, 2];
		save.gameState.upgrades['future-upgrade'] = 4;
		save.gameState.studyingActions['future-action'] = {
			progress: 0.5,
			isActive: false,
			lastUpdate: 9,
			newThing: 'x'
		};
		save.gameState.meditationActions['future-meditation'] = {
			progress: 0.1,
			isActive: false,
			lastUpdate: 9
		};
		save.gameState.story.entryStates.push({
			id: 'ch9-future',
			unlocked: true,
			acknowledged: false,
			extraBit: 1
		});
		return save;
	};

	it('survive load, play and export, and the save keeps its minor', () => {
		vi.useFakeTimers();
		try {
			const game = new Game();
			expect(game.importSave(JSON.stringify(future())).success).toBe(true);
			game.updateIdleActions();
			vi.advanceTimersByTime(100);
			game.updateIdleActions();
			game.click();

			const out = JSON.parse(game.exportSave());
			const want = future();
			expect(out.saveVersion).toBe(NEWER_MINOR);
			expect(out.futureEnvelope).toEqual({ profile: 'a' });
			expect(out.extra.futureField).toEqual([1, 2]);
			expect(out.gameState.upgrades['future-upgrade']).toBe(4);
			expect(out.gameState.upgrades['click-power']).toBe(3);
			expect(out.gameState.studyingActions['future-action']).toEqual(
				want.gameState.studyingActions['future-action']
			);
			expect(out.gameState.meditationActions['future-meditation']).toBeDefined();
			expect(
				out.gameState.story.entryStates.find((e: { id: string }) => e.id === 'ch9-future')
			).toEqual(
				want.gameState.story.entryStates.find((e: { id: string }) => e.id === 'ch9-future')
			);
		} finally {
			vi.useRealTimers();
		}
	});

	it('survive an autosave to storage and a reload, without duplicating an id', () => {
		const storage = new MemoryStorage();
		storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(future()));
		vi.stubGlobal('localStorage', storage.asLocalStorage());
		try {
			const game = new Game();
			expect(game.loadFromLocalStorage()).toBe(true);
			game.autoSave();
			const again = new Game();
			again.loadFromLocalStorage();
			again.autoSave();
			const out = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
			expect(out.gameState.upgrades['future-upgrade']).toBe(4);
			const ids = out.gameState.story.entryStates.map((e: { id: string }) => e.id);
			expect(ids.filter((i: string) => i === 'ch9-future')).toHaveLength(1);
			expect(new Set(ids).size).toBe(ids.length);
			expect(out.futureEnvelope).toEqual({ profile: 'a' });
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('are not carried through a hard reset', () => {
		const game = new Game();
		game.importSave(JSON.stringify(future()));
		game.hardReset(false);
		expect(JSON.parse(game.exportSave()).gameState.upgrades).toEqual({});
	});
});

describe('damaged and null-bearing 1.x saves', () => {
	const bad = (patch: Record<string, unknown>) => v1({ ...base, ...patch });

	it.each([
		['upgrades is an array', { upgrades: [] }],
		['stats is a string', { stats: 'strong' }],
		['studyingActions is a number', { studyingActions: 5 }],
		['meditationActions is an array', { meditationActions: [] }]
	])('throws when %s', (_name, patch) => {
		expect(() => v1ToV2(bad(patch))).toThrow();
	});

	it('throws with no name, as the old validator rejected it', () => {
		const { name: _n, ...noName } = base;
		expect(() => v1ToV2(v1(noName))).toThrow('name');
	});

	it('still defaults sections that are simply absent', () => {
		const out = v1ToV2(bad({})).gameState as GameState;
		expect(out.studyingActions).toEqual({});
		expect(out.stats).toMatchObject({ strength: 0 });
	});

	it('locks a stored save with a damaged section and writes nothing', () => {
		const storage = new MemoryStorage();
		const raw = JSON.stringify(bad({ stats: 'strong' }));
		storage.setItem(LEGACY_SAVE_KEY, raw);
		storage.writes = [];
		const m = new SaveManager(
			{ getGameState: () => ({}) as GameState, loadGameState: () => {} },
			storage
		);
		expect(m.loadFromStorage().success).toBe(false);
		expect(m.getProblem()?.kind).toBe('migration-failed');
		m.autoSave();
		expect(storage.writes).toEqual([]);
		expect(m.exportSave()).toBe(raw);
	});

	it('treats nulls like missing fields, as the old loader did', () => {
		const game = new Game();
		const result = game.importSave(
			JSON.stringify(
				v1({
					...base,
					level: null,
					critChance: null,
					adventureModeUnlocked: null,
					studyingActions: {
						'study-research': { progress: null, isActive: false, lastUpdate: null }
					},
					story: {
						entryStates: [
							{ id: 'ch1-awakening', unlocked: true, acknowledged: null, timestamp: null }
						]
					}
				})
			)
		);
		expect(result.error).toBeUndefined();
		expect(game.level).toBe(1);
		expect(game.adventureModeUnlocked).toBe(false);
		expect(game.studyingActions['study-research'].progress).toBe(0);
	});

	it('reads level 0 as level 1, as the old loader did', () => {
		expect((v1ToV2(bad({ level: 0 })).gameState as GameState).level).toBe(1);
		const game = new Game();
		expect(game.importSave(JSON.stringify(bad({ level: 0 }))).success).toBe(true);
		expect(game.level).toBe(1);
	});
});

describe('loading a 1.0 save', () => {
	let storage: MemoryStorage;
	beforeEach(() => {
		storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage.asLocalStorage());
	});
	afterEach(() => vi.unstubAllGlobals());

	it('leaves the 1.0 key as it was, keeps a copy, and writes the new key', () => {
		const raw = fixture('save-level-3.json');
		storage.setItem(LEGACY_SAVE_KEY, raw);
		storage.writes = [];

		const game = new Game();
		expect(game.loadFromLocalStorage()).toBe(true);

		// a pre-2.0 build on the same origin still finds its own intact save
		expect(storage.getItem(LEGACY_SAVE_KEY)).toBe(raw);
		expect(storage.writes).not.toContain(LEGACY_SAVE_KEY);
		expect(storage.getItem(premigrationKey(1))).toBe(raw);

		const live = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
		expect(live.saveVersion).toBe(SAVE_VERSION);
		expect(live.migrations).toHaveLength(1);
		expect(live.migrations[0]).toMatchObject({ from: '1.0', to: '2.0' });
		expect(typeof live.migrations[0].at).toBe('number');
		expect(typeof live.migrations[0].appVersion).toBe('string');

		game.autoSave();
		expect(storage.getItem(LEGACY_SAVE_KEY)).toBe(raw);
	});

	it('shows the history and the copy in the save info, and converts only once', () => {
		storage.setItem(LEGACY_SAVE_KEY, fixture('save-level-2.json'));
		const game = new Game();
		game.loadFromLocalStorage();
		const info = game.getSaveInfo();
		expect(info.saveVersion).toBe(SAVE_VERSION);
		expect(info.migrations).toHaveLength(1);
		expect(info.premigrationCopies).toEqual([{ key: premigrationKey(1), exists: true }]);

		// Save, then load the converted save: no second conversion
		game.autoSave();
		const again = new Game();
		again.loadFromLocalStorage();
		expect(again.getSaveInfo().migrations).toHaveLength(1);
	});

	it('a brand-new game has no history and no copy', () => {
		const info = new Game().getSaveInfo();
		expect(info.saveVersion).toBe(SAVE_VERSION);
		expect(info.migrations).toEqual([]);
		expect(info.premigrationCopies).toEqual([{ key: premigrationKey(1), exists: false }]);
	});

	it('fails visibly if the conversion throws, and leaves the stored save alone', () => {
		const raw = fixture('save-level-3.json');
		storage.setItem(LEGACY_SAVE_KEY, raw);
		const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const original = MIGRATIONS[1];
		MIGRATIONS[1] = () => {
			throw new Error('conversion bug');
		};
		try {
			const game = new Game();
			expect(game.loadFromLocalStorage()).toBe(false);
			expect(game.saveProblem?.kind).toBe('migration-failed');
			expect(game.saveProblem?.message).toContain('conversion bug');
			expect(game.menu).toBe('settings');

			storage.writes = [];
			game.autoSave();
			expect(storage.writes).toEqual([]);
			expect(storage.getItem(LEGACY_SAVE_KEY)).toBe(raw);
			// Export save hands over the player's real save, not the blank game
			expect(game.exportSave()).toBe(raw);
		} finally {
			MIGRATIONS[1] = original;
			spy.mockRestore();
		}
	});

	it('shrinks the save by dropping definitions', () => {
		for (const name of ['save-level-2.json', 'save-level-3.json', 'save-adventure-unlocked.json']) {
			const before = fixture(name).length;
			const game = new Game();
			game.importSave(fixture(name));
			const out = game.exportSave();
			// Like for like: story entries added since the fixture was made don't count
			const had = new Set(
				JSON.parse(fixture(name)).gameState.story.entryStates.map((e: { id: string }) => e.id)
			);
			const same = JSON.parse(out);
			same.gameState.story.entryStates = same.gameState.story.entryStates.filter(
				(e: { id: string }) => had.has(e.id)
			);
			expect(JSON.stringify(same).length, name).toBeLessThan(before / 3);
			// no definition text survives
			expect(out).not.toContain('description');
			expect(out).not.toContain('baseCost');
		}
	});

	it('exports a save that validates and has no leftover fields', () => {
		const game = new Game();
		game.importSave(fixture('save-adventure-unlocked.json'));
		const out = JSON.parse(game.exportSave());
		expect(SaveEnvelopeSchema.safeParse(out).success).toBe(true);
		expect(out.extra).toBeUndefined();
		expect(out.gameState.clickMultiplier).toBeUndefined();
		expect(out.gameState.idleExpRate).toBeUndefined();
		expect(Object.values(out.gameState.upgrades).every((l) => typeof l === 'number')).toBe(true);
	});
});

describe('the synthetic legacy fixture', () => {
	it('restores legacy stats and pre-rebrand actions', () => {
		const game = new Game();
		expect(game.importSave(fixture('save-synthetic-legacy.json')).success).toBe(true);
		expect(game.stats).toMatchObject({
			strength: 3,
			agility: 2, // from dexterity
			willpower: 4, // from intelligence
			endurance: 1, // from wisdom
			intelligence: 4, // intelligence and wisdom also fill the magic stats
			wisdom: 1
		});
		expect(game.studyingActions['study-research']).toMatchObject({ progress: 0.4, isActive: true });
		expect(game.studyingActions['study-athletics'].progress).toBe(0.25);
		expect(game.studyingActions['study-fitness'].progress).toBe(0.9);
		expect(game.upgrades['removed-upgrade']).toBeUndefined();
	});
});

describe('round trip 2.0 -> save -> load', () => {
	it('is unchanged', () => {
		const strip = (s: string) => {
			const { timestamp: _t, ...rest } = JSON.parse(s);
			return rest;
		};
		const source = new GameBuilder()
			.withLevel(3)
			.withExp(777)
			.withLifetimeExp(5000)
			.withUpgrade('click-power', 7)
			.withUpgrade('discipline', 1)
			.withStats({ strength: 4, agility: 2, strengthExp: 3.5 })
			.build();
		source.startIdleAction('studying', 'study-research');
		source.adventureModeUnlocked = true;
		source.seenNotes = ['a-note'];
		const loaded = new Game();
		expect(loaded.importSave(source.exportSave()).success).toBe(true);
		expect(strip(loaded.exportSave())).toEqual(strip(source.exportSave()));
		expect(loaded.seenNotes).toEqual(['a-note']);
		expect(loaded.upgrades['click-power'].currentLevel).toBe(7);
		expect(loaded.studyingActions['study-research'].isActive).toBe(true);
	});

	it('loads upgrades at 0 for ids the save leaves out', () => {
		const game = new Game();
		game.importSave(new GameBuilder().withUpgrade('click-power', 2).build().exportSave());
		expect(game.upgrades['discipline'].currentLevel).toBe(0);
	});
});

describe('seenNotes', () => {
	it('defaults to an empty list for a save that has none', () => {
		const game = new Game();
		game.seenNotes = ['stale'];
		const save = JSON.parse(new Game().exportSave());
		delete save.gameState.seenNotes;
		game.importSave(JSON.stringify(save));
		expect(game.seenNotes).toEqual([]);
	});
});

describe('playTimeMs (0010 §3)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(1_800_000_000_000);
	});
	afterEach(() => vi.useRealTimers());

	const tick = (game: Game, ms: number) => {
		vi.advanceTimersByTime(ms);
		game.updateIdleActions();
	};

	it('starts at 0, and the first tick adds nothing', () => {
		const game = new Game();
		expect(game.playTimeMs).toBe(0);
		game.updateIdleActions();
		expect(game.playTimeMs).toBe(0);
	});

	it('accumulates real time between ticks', () => {
		const game = new Game();
		game.updateIdleActions();
		for (let i = 0; i < 10; i++) tick(game, 100);
		expect(game.playTimeMs).toBe(1000);
	});

	it('caps one tick, so a throttled background tab does not count its whole gap', () => {
		const game = new Game();
		game.updateIdleActions();
		tick(game, 10 * 60 * 1000);
		expect(game.playTimeMs).toBe(PLAY_TIME_TICK_CAP_MS);
	});

	it('ignores a clock that jumps backwards', () => {
		const game = new Game();
		game.updateIdleActions();
		vi.setSystemTime(Date.now() - 5000);
		game.updateIdleActions();
		expect(game.playTimeMs).toBe(0);
	});

	it('is saved and restored, and the gap while closed is not play time', () => {
		const game = new Game();
		game.updateIdleActions();
		for (let i = 0; i < 20; i++) tick(game, 100);
		const saved = game.exportSave();
		expect(JSON.parse(saved).gameState.playTimeMs).toBe(2000);

		vi.advanceTimersByTime(8 * 60 * 60 * 1000); // closed for 8 hours
		const loaded = new Game();
		loaded.importSave(saved);
		expect(loaded.playTimeMs).toBe(2000);
		loaded.updateIdleActions(); // the first tick after a load adds nothing
		expect(loaded.playTimeMs).toBe(2000);
		tick(loaded, 100);
		expect(loaded.playTimeMs).toBe(2100);
	});

	it('adds nothing while the tab is hidden', () => {
		const game = new Game();
		game.updateIdleActions();
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
		try {
			tick(game, 100);
			expect(game.playTimeMs).toBe(0);
		} finally {
			Reflect.deleteProperty(document, 'hidden');
		}
		tick(game, 100);
		expect(game.playTimeMs).toBe(100);
	});

	it('is 0 for a 1.0 save, and reset by a hard reset', () => {
		const game = new Game();
		game.importSave(fixture('save-level-2.json'));
		expect(game.playTimeMs).toBe(0);
		game.updateIdleActions();
		tick(game, 100);
		expect(game.playTimeMs).toBe(100);
		game.hardReset(false);
		expect(game.playTimeMs).toBe(0);
	});
});
