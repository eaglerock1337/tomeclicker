import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { SaveManager, type GameState } from '#lib/managers/save-manager.ts';
import {
	CURRENT_VERSION,
	SAVE_STORAGE_KEY,
	SAVE_VERSION,
	liveKey,
	premigrationKey
} from '#lib/managers/save-schema.ts';
import { MIGRATIONS, type MigrationStep } from '#lib/managers/save-migrations.ts';
import { Config } from '#lib/config.ts';
import { MemoryStorage } from '../helpers/memory-storage';
import { GameBuilder } from '../helpers/gameFactory';

// Machinery tests for design 0009 rollout steps 1 and 3. They are written
// against CURRENT_VERSION so they keep meaning the same thing at every format version.

const OLD_MAJOR = CURRENT_VERSION.major - 1;
const passThrough2: MigrationStep = (save) => ({ ...save, saveVersion: SAVE_VERSION });
const NEWER_MAJOR = `${CURRENT_VERSION.major + 1}.0`;

/** A SaveManager over a game that records what it was asked to load */
function manager(storage = new MemoryStorage(), steps?: Record<number, MigrationStep>) {
	const loaded: GameState[] = [];
	const game = new Game('Real');
	const state = JSON.parse(game.exportSave()).gameState as GameState;
	const m = new SaveManager(
		{ getGameState: () => state, loadGameState: (s) => loaded.push(s), appVersion: 'test-build' },
		storage,
		steps
	);
	return { m, loaded, storage, state };
}

function currentSave(
	overrides: Record<string, unknown> = {},
	gameState: Record<string, unknown> = {}
) {
	const base = JSON.parse(new GameBuilder().withExp(500).withLevel(2).build().exportSave());
	return { ...base, ...overrides, gameState: { ...base.gameState, ...gameState } };
}

describe('save envelope', () => {
	it('writes saveVersion, appVersion, timestamp, gameState and migrations', () => {
		const { m } = manager();
		const saved = JSON.parse(m.exportSave());
		expect(saved.saveVersion).toBe(SAVE_VERSION);
		expect(saved.appVersion).toBe('test-build');
		expect(saved.timestamp).toBeGreaterThan(0);
		expect(saved.gameState).toBeDefined();
		expect(saved.migrations).toEqual([]);
		expect(saved.version).toBeUndefined();
		expect(saved.extra).toBeUndefined();
	});

	it('round-trips a current save unchanged', () => {
		const strip = (s: string) => {
			const { timestamp: _t, ...rest } = JSON.parse(s);
			return rest;
		};
		const first = new GameBuilder()
			.withExp(1234)
			.withLevel(3)
			.withUpgrade('click-power', 4)
			.build();
		const second = new Game();
		expect(second.importSave(first.exportSave()).success).toBe(true);
		expect(strip(second.exportSave())).toEqual(strip(first.exportSave()));
	});

	it('loads a missing field with its default', () => {
		const save = currentSave();
		delete save.gameState.playTimeMs;
		delete save.gameState.nameChanged;
		delete save.gameState.story;
		const { m } = manager();
		const result = m.importSave(JSON.stringify(save));
		expect(result.success).toBe(true);
		expect(result.state?.nameChanged).toBe(false);
		expect(result.state?.story).toEqual({ entryStates: [], journey: null });
		expect(result.state?.playTimeMs).toBe(0);
	});

	it('does not treat a legitimate zero as missing', () => {
		const { m } = manager();
		const result = m.importSave(JSON.stringify(currentSave({}, { playTimeMs: 0, level: 1 })));
		expect(result.state?.playTimeMs).toBe(0);
	});

	it('rejects a save that has no EXP rather than loading a blank game over it', () => {
		const save = currentSave();
		delete save.gameState.exp;
		delete save.gameState.lifetimeExp;
		const { m, loaded } = manager();
		const result = m.importSave(JSON.stringify(save));
		expect(result.success).toBe(false);
		expect(result.error).toContain('validation failed');
		expect(loaded).toEqual([]);
	});

	it('reads a mistyped field as a validation failure naming the field', () => {
		const { m } = manager();
		const result = m.importSave(JSON.stringify(currentSave({}, { level: 'two' })));
		expect(result.success).toBe(false);
		expect(result.error).toContain('level');
	});

	describe('unknown fields', () => {
		const future = { shinyNewThing: { a: [1, 2] }, anotherOne: 7 };

		it('survive load, save and export', () => {
			const { m } = manager();
			expect(m.importSave(JSON.stringify(currentSave({}, future))).success).toBe(true);

			const exported = JSON.parse(m.exportSave());
			expect(exported.extra).toEqual(future);
			expect(exported.gameState.shinyNewThing).toBeUndefined();

			// and through a second build
			const { m: m2 } = manager();
			expect(m2.importSave(JSON.stringify(exported)).success).toBe(true);
			expect(JSON.parse(m2.exportSave()).extra).toEqual(future);
		});

		it('are written to the live save on autosave', () => {
			const { m, storage } = manager();
			m.importSave(JSON.stringify(currentSave({}, future)));
			m.autoSave();
			expect(JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!).extra).toEqual(future);
		});

		it('survive through Game, not just the manager', () => {
			const game = new Game();
			expect(game.importSave(JSON.stringify(currentSave({}, future))).success).toBe(true);
			expect(JSON.parse(game.exportSave()).extra).toEqual(future);
		});

		it('fold back into gameState once the build knows them', () => {
			// A newer build wrote playTimeMs outside gameState from this build's view
			const { m } = manager();
			const save = currentSave({ extra: { playTimeMs: 777 } });
			delete save.gameState.playTimeMs;
			const result = m.importSave(JSON.stringify(save));
			expect(result.state?.playTimeMs).toBe(777);
			expect(JSON.parse(m.exportSave()).extra).toBeUndefined();
		});
	});

	describe('save versions', () => {
		it('treats version 0.2.0 with no saveVersion as 1.0', () => {
			const legacy = currentSave();
			legacy.version = '0.2.0';
			delete legacy.saveVersion;
			const step: MigrationStep = (save) => save;
			const { m } = manager(undefined, { 1: step, [OLD_MAJOR]: passThrough2 });
			expect(m.importSave(JSON.stringify(legacy)).success).toBe(true);
			expect(m.getSaveInfo().migrations[0]?.from).toBe('1.0');
		});

		it('keeps a newer minor and its unknown fields', () => {
			const newerMinor = `${CURRENT_VERSION.major}.${CURRENT_VERSION.minor + 3}`;
			const { m } = manager();
			const result = m.importSave(
				JSON.stringify(currentSave({ saveVersion: newerMinor }, { fromTheFuture: true }))
			);
			expect(result.success).toBe(true);
			const exported = JSON.parse(m.exportSave());
			expect(exported.saveVersion).toBe(newerMinor);
			expect(exported.extra).toEqual({ fromTheFuture: true });
		});

		it('writes the build version for an older minor', () => {
			const { m } = manager();
			m.importSave(JSON.stringify(currentSave({ saveVersion: `${CURRENT_VERSION.major}.0` })));
			expect(JSON.parse(m.exportSave()).saveVersion).toBe(SAVE_VERSION);
		});

		it('rejects a save with no readable version', () => {
			const broken = currentSave({ saveVersion: 'two' });
			const { m } = manager();
			expect(m.importSave(JSON.stringify(broken)).success).toBe(false);
			const noVersion = currentSave();
			delete noVersion.saveVersion;
			expect(m.importSave(JSON.stringify(noVersion)).success).toBe(false);
		});
	});

	describe('a save from a newer major (0009 §5)', () => {
		const newerSave = JSON.stringify(currentSave({ saveVersion: NEWER_MAJOR }));
		const newer = () => newerSave;

		it('is not loaded, and a failed import does not pause saving', () => {
			const { m, loaded } = manager();
			const result = m.importSave(newer());
			expect(result.success).toBe(false);
			expect(result.error).toContain('newer version');
			expect(loaded).toEqual([]);
			expect(m.getProblem()).toBeNull();
		});

		it('is not overwritten by autosave', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, newer());
			storage.writes = [];
			const { m, loaded } = manager(storage);

			expect(m.loadFromStorage().success).toBe(false);
			expect(loaded).toEqual([]);
			expect(m.getProblem()?.kind).toBe('newer-major');

			m.autoSave();
			expect(m.saveToStorage().success).toBe(false);
			expect(storage.writes).toEqual([]);
			expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(newer());
		});

		it('still exports the stored save untouched', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, newer());
			const { m } = manager(storage);
			m.loadFromStorage();
			expect(m.exportSave()).toBe(newer());
		});

		it('pauses a Game and lands it on Settings', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, newer());
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			try {
				const game = new Game();
				expect(game.loadFromLocalStorage()).toBe(false);
				expect(game.saveProblem?.kind).toBe('newer-major');
				expect(game.menu).toBe('settings');
				game.autoSave();
				expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(newer());
			} finally {
				vi.unstubAllGlobals();
			}
		});
	});

	describe('an unreadable stored save', () => {
		it('pauses saving, leaves the string alone, and exports it', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, '{"saveVersion": "1.0", oops');
			storage.writes = [];
			const { m } = manager(storage);
			expect(m.loadFromStorage().success).toBe(false);
			m.autoSave();
			expect(storage.writes).toEqual([]);
			expect(m.exportSave()).toBe('{"saveVersion": "1.0", oops');
		});

		it('an empty store is not a problem', () => {
			const { m, storage } = manager();
			expect(m.loadFromStorage().error).toContain('no save data found');
			expect(m.getProblem()).toBeNull();
			m.autoSave();
			expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
		});

		it('a successful import resumes saving', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, 'garbage');
			const { m } = manager(storage);
			m.loadFromStorage();
			expect(m.getProblem()).not.toBeNull();
			expect(m.importSave(JSON.stringify(currentSave())).success).toBe(true);
			expect(m.getProblem()).toBeNull();
			m.autoSave();
			expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBe('garbage');
		});

		it('a throw while hydrating the game pauses saving too', () => {
			const storage = new MemoryStorage();
			const raw = JSON.stringify(currentSave());
			storage.setItem(SAVE_STORAGE_KEY, raw);
			const m = new SaveManager(
				{
					getGameState: () => ({}) as GameState,
					loadGameState: () => {
						throw new Error('boom');
					}
				},
				storage
			);
			expect(m.loadFromStorage().success).toBe(false);
			m.autoSave();
			expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(raw);
		});
	});

	describe('migration safety (0009 §4, rollout step 3)', () => {
		const OLD_KEY = liveKey(OLD_MAJOR);
		const oldSave = () => JSON.stringify(currentSave({ saveVersion: `${OLD_MAJOR}.0` }));
		/** Brings an old save up to the current envelope shape without changing the player's data */
		const passThrough: MigrationStep = (save) => ({ ...save, saveVersion: SAVE_VERSION });

		it('converts in memory, leaves the older key alone, and writes the new live key', () => {
			const storage = new MemoryStorage();
			const raw = oldSave();
			storage.setItem(OLD_KEY, raw);
			storage.writes = [];
			const { m } = manager(storage, { [OLD_MAJOR]: passThrough });

			expect(m.loadFromStorage().success).toBe(true);

			expect(storage.getItem(OLD_KEY)).toBe(raw);
			expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
			expect(storage.writes).not.toContain(OLD_KEY);
		});

		it('prefers the new live key over an older one', () => {
			const storage = new MemoryStorage();
			storage.setItem(OLD_KEY, oldSave());
			const current = JSON.stringify(currentSave({}, { name: 'Current' }));
			storage.setItem(SAVE_STORAGE_KEY, current);
			const { m, loaded } = manager(storage, { [OLD_MAJOR]: passThrough });
			m.loadFromStorage();
			expect(loaded[0].name).toBe('Current');
			expect(m.getSaveInfo().migrations).toEqual([]);
		});

		it('keeps a write-once copy of the original, after the conversion succeeds', () => {
			const storage = new MemoryStorage();
			const raw = oldSave();
			storage.setItem(OLD_KEY, raw);
			const { m } = manager(storage, { [OLD_MAJOR]: passThrough });
			m.loadFromStorage();
			expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBe(raw);

			// an old build later autosaves a different (blank) save to its own key
			storage.removeItem(SAVE_STORAGE_KEY);
			storage.setItem(
				OLD_KEY,
				JSON.stringify(currentSave({ saveVersion: `${OLD_MAJOR}.0` }, { exp: 0, lifetimeExp: 0 }))
			);
			manager(storage, { [OLD_MAJOR]: passThrough }).m.loadFromStorage();
			expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBe(raw);
		});

		it("a blank save written by an older build cannot replace the player's save or the copy", () => {
			// The total-loss sequence: migrate, an old build autosaves blank, load again
			const storage = new MemoryStorage();
			const raw = oldSave();
			storage.setItem(OLD_KEY, raw);
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			MIGRATIONS[OLD_MAJOR] = passThrough;
			try {
				const first = new Game();
				expect(first.loadFromLocalStorage()).toBe(true);
				expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();
				// an old build can't see the new key; it autosaves blank to its own
				storage.setItem(
					OLD_KEY,
					JSON.stringify(currentSave({ saveVersion: `${OLD_MAJOR}.0` }, { exp: 0, lifetimeExp: 0 }))
				);

				const second = new Game();
				expect(second.loadFromLocalStorage()).toBe(true);
				expect(second.exp).toBe(first.exp);
				expect(second.level).toBe(2);
				expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBe(raw);
			} finally {
				delete MIGRATIONS[OLD_MAJOR];
				vi.unstubAllGlobals();
			}
		});

		it('writes nothing, not even a copy, when the save fails validation', () => {
			const storage = new MemoryStorage();
			storage.setItem(premigrationKey(OLD_MAJOR), 'the original');
			const junk = `{"saveVersion":"${OLD_MAJOR}.0","gameState":{"name":"junk"}}`;
			const { m } = manager(storage, { [OLD_MAJOR]: passThrough });
			storage.writes = [];
			expect(m.importSave(junk).success).toBe(false);
			expect(storage.writes).toEqual([]);
			expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBe('the original');

			storage.setItem(OLD_KEY, junk);
			storage.writes = [];
			expect(m.loadFromStorage().success).toBe(false);
			expect(storage.writes).toEqual([]);
			expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBe('the original');
		});

		it('an import writes no pre-migration copy at all', () => {
			const storage = new MemoryStorage();
			const { m } = manager(storage, { [OLD_MAJOR]: passThrough });
			storage.writes = [];
			expect(m.importSave(oldSave()).success).toBe(true);
			expect(storage.writes).toEqual([]);
			expect(storage.getItem(premigrationKey(OLD_MAJOR))).toBeNull();
		});

		it('a copy that cannot be written does not block the conversion', () => {
			const storage = new MemoryStorage();
			const setItem = storage.setItem.bind(storage);
			storage.setItem = (key, value) => {
				if (key.includes('premigration')) throw new Error('QuotaExceededError');
				setItem(key, value);
			};
			const raw = oldSave();
			storage.setItem(OLD_KEY, raw);
			const { m } = manager(storage, { [OLD_MAJOR]: passThrough });
			expect(m.loadFromStorage().success).toBe(true);
			expect(storage.getItem(OLD_KEY)).toBe(raw);
		});

		it('records each step in the save and shows it in the save info', () => {
			vi.useFakeTimers();
			vi.setSystemTime(1_800_000_000_000);
			try {
				const storage = new MemoryStorage();
				storage.setItem(OLD_KEY, oldSave());
				const { m } = manager(storage, { [OLD_MAJOR]: passThrough });
				expect(m.loadFromStorage().success).toBe(true);
				const record = {
					from: `${OLD_MAJOR}.0`,
					to: `${CURRENT_VERSION.major}.0`,
					at: 1_800_000_000_000,
					appVersion: 'test-build'
				};
				expect(JSON.parse(m.exportSave()).migrations).toEqual([record]);
				const info = m.getSaveInfo();
				expect(info.migrations).toEqual([record]);
				expect(info.liveKey).toBe(SAVE_STORAGE_KEY);
				expect(info.legacySaves).toContainEqual({ key: OLD_KEY, exists: true });
				expect(info.premigrationCopies).toContainEqual({
					key: premigrationKey(OLD_MAJOR),
					exists: true
				});
			} finally {
				vi.useRealTimers();
			}
		});

		describe('when a step throws', () => {
			const boom: MigrationStep = () => {
				throw new Error('step exploded');
			};

			it('leaves the stored save unchanged and reports an error', () => {
				const storage = new MemoryStorage();
				const raw = oldSave();
				storage.setItem(OLD_KEY, raw);
				storage.writes = [];
				const { m, loaded } = manager(storage, { [OLD_MAJOR]: boom });

				const result = m.loadFromStorage();

				expect(result.success).toBe(false);
				expect(result.error).toContain('step exploded');
				expect(loaded).toEqual([]);
				expect(m.getProblem()?.kind).toBe('migration-failed');
				expect(storage.getItem(OLD_KEY)).toBe(raw);
				expect(storage.writes).toEqual([]);
			});

			it('is not followed by an autosave over the save', () => {
				const storage = new MemoryStorage();
				const raw = oldSave();
				storage.setItem(OLD_KEY, raw);
				const { m } = manager(storage, { [OLD_MAJOR]: boom });
				m.loadFromStorage();
				storage.writes = [];
				m.autoSave();
				m.saveToStorage();
				expect(storage.writes).toEqual([]);
				expect(m.exportSave()).toBe(raw);
			});
		});

		it('fails when no step exists between the save and this build', () => {
			const storage = new MemoryStorage();
			const legacy = currentSave({ saveVersion: '1.0' });
			storage.setItem(liveKey(1), JSON.stringify(legacy));
			const { m } = manager(storage, { 1: passThrough });
			const result = m.loadFromStorage();
			expect(result.success).toBe(false);
			expect(result.error).toContain('No migration');
		});

		it('lands a Game whose conversion throws on Settings, and exports the real save', () => {
			const storage = new MemoryStorage();
			const raw = oldSave();
			storage.setItem(OLD_KEY, raw);
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
			MIGRATIONS[OLD_MAJOR] = () => {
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
				expect(game.exportSave()).toBe(raw);
			} finally {
				delete MIGRATIONS[OLD_MAJOR];
				spy.mockRestore();
				vi.unstubAllGlobals();
			}
		});

		it('reports a post-migration validation failure as a migration failure', () => {
			const storage = new MemoryStorage();
			storage.setItem(OLD_KEY, oldSave());
			const { m } = manager(storage, {
				[OLD_MAJOR]: () => ({ saveVersion: SAVE_VERSION, gameState: { exp: 'x' } })
			});
			expect(m.loadFromStorage().success).toBe(false);
			expect(m.getProblem()?.kind).toBe('migration-failed');
		});
	});

	describe('a throw while an import hydrates the game', () => {
		it('pauses saving instead of autosaving a half-loaded game', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, 'the real save');
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			try {
				const game = new Game();
				vi.spyOn(
					game as never as { loadFromGameState: () => void },
					'loadFromGameState'
				).mockImplementation(() => {
					throw new Error('half loaded');
				});
				const result = game.importSave(JSON.stringify(currentSave()));
				expect(result.success).toBe(false);
				expect(game.saveProblem).not.toBeNull();
				game.autoSave();
				expect(storage.getItem(SAVE_STORAGE_KEY)).toBe('the real save');
			} finally {
				vi.unstubAllGlobals();
			}
		});
	});

	describe('failed writes are not silent', () => {
		it('lastSaveError is set by a failed write and cleared by the next success', () => {
			const storage = new MemoryStorage();
			let full = true;
			const setItem = storage.setItem.bind(storage);
			storage.setItem = (key, value) => {
				if (full) throw new Error('QuotaExceededError');
				setItem(key, value);
			};
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
			try {
				const game = new Game();
				expect(game.lastSaveError).toBeNull();
				game.autoSave();
				expect(game.lastSaveError).toContain('QuotaExceededError');
				full = false;
				game.autoSave();
				expect(game.lastSaveError).toBeNull();
				full = true;
				game.saveToLocalStorage();
				expect(game.lastSaveError).not.toBeNull();
				game.hardReset(false);
				expect(game.lastSaveError).toBeNull();
			} finally {
				spy.mockRestore();
				vi.unstubAllGlobals();
			}
		});

		it('a paused save is reported by saveProblem, not lastSaveError', () => {
			const storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, 'garbage');
			vi.stubGlobal('localStorage', storage.asLocalStorage());
			const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
			try {
				const game = new Game();
				game.loadFromLocalStorage();
				game.autoSave();
				expect(game.lastSaveError).toBeNull();
				expect(game.saveProblem).not.toBeNull();
			} finally {
				spy.mockRestore();
				vi.unstubAllGlobals();
			}
		});
	});

	describe('hard reset (0009 §6)', () => {
		const OLD_KEY = liveKey(OLD_MAJOR);
		let storage: MemoryStorage;
		beforeEach(() => {
			storage = new MemoryStorage();
			storage.setItem(SAVE_STORAGE_KEY, 'live');
			storage.setItem(premigrationKey(1), 'old-v1-copy');
			storage.setItem('tomeclicker_config', '{"theme":"gruvbox"}');
			vi.stubGlobal('localStorage', storage.asLocalStorage());
		});
		afterEach(() => vi.unstubAllGlobals());

		it('removes the live saves and the copies, and keeps only the config', () => {
			storage.setItem(OLD_KEY, 'older live save');
			manager(storage).m.clearSave();
			expect(storage.keys()).toEqual(['tomeclicker_config']);
		});

		it('cannot resurrect pre-reset progress from the older key', () => {
			const storage2 = new MemoryStorage();
			storage2.setItem(OLD_KEY, JSON.stringify(currentSave({ saveVersion: `${OLD_MAJOR}.0` })));
			const { m } = manager(storage2, { [OLD_MAJOR]: passThrough2 });
			expect(m.loadFromStorage().success).toBe(true);
			m.clearSave();
			const { m: again, loaded } = manager(storage2, { [OLD_MAJOR]: passThrough2 });
			expect(again.loadFromStorage().error).toContain('no save data found');
			expect(loaded).toEqual([]);
		});

		it('removes every version of the save: v2 key, older live keys and every copy', () => {
			storage.setItem(OLD_KEY, 'older live save');
			new Game().hardReset(false);
			expect(storage.keys()).toEqual(['tomeclicker_config']);
		});

		it('cannot bring anything back on reload', () => {
			storage.setItem(OLD_KEY, JSON.stringify(currentSave({ saveVersion: `${OLD_MAJOR}.0` })));
			storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(currentSave()));
			const game = new Game();
			expect(game.loadFromLocalStorage()).toBe(true);
			expect(game.level).toBe(2);

			game.hardReset(false);
			expect(storage.keys()).toEqual(['tomeclicker_config']);

			const reloaded = new Game();
			expect(reloaded.loadFromLocalStorage()).toBe(false);
			expect(reloaded.saveProblem).toBeNull();
			expect(reloaded.freshStart).toBeNull();
			expect(reloaded.level).toBe(1);
			expect(reloaded.exp).toBe(0);
		});

		it('never calls localStorage.clear(), through Game', () => {
			storage.setItem(OLD_KEY, 'older live save');
			const game = new GameBuilder().withExp(10).build();
			expect(() => game.hardReset(false)).not.toThrow();
			expect(storage.keys()).toEqual(['tomeclicker_config']);
		});

		it('reset settings clears only the config and keeps the save and the copies', () => {
			const config = new Config('sap-green', 'dark');
			config.tapToBuy = true;
			config.showOwned = true;
			config.hints = { holdTipShows: 2, holdLearned: true };
			config.saveToLocalStorage();
			expect(storage.keys()).toContain('tomeclicker_config');

			config.resetToDefaults();

			expect(storage.keys()).toEqual([premigrationKey(1), SAVE_STORAGE_KEY].sort());
			expect(storage.getItem(SAVE_STORAGE_KEY)).toBe('live');
			expect(config.theme).toBe('prussian-blue');
			expect(config.displayMode).toBe('system');
			expect(config.tapToBuy).toBe(false);
			expect(config.showOwned).toBe(false);
			expect(config.hints).toEqual({ holdTipShows: 0, holdLearned: false });
		});

		it('hardReset() and the settings reset each leave the other side alone', () => {
			const config = new Config();
			config.saveToLocalStorage();
			new Game().hardReset(false);
			expect(storage.keys()).toEqual(['tomeclicker_config']);
			config.resetToDefaults();
			expect(storage.keys()).toEqual([]);
		});

		it('resumes saving after a locked load', () => {
			storage.setItem(SAVE_STORAGE_KEY, 'garbage');
			const game = new Game();
			game.loadFromLocalStorage();
			expect(game.saveProblem).not.toBeNull();
			game.hardReset(false);
			expect(game.saveProblem).toBeNull();
			game.autoSave();
			expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBe('garbage');
		});
	});
});

describe('the version a save started on (2.12)', () => {
	const old = (overrides: Record<string, unknown>) => {
		const { firstVersion: _f, ...save } = currentSave(overrides);
		return JSON.stringify(save);
	};

	it('is this build for a new game', () => {
		const { m } = manager();
		const first = { appVersion: 'test-build', exact: true };
		expect(m.getSaveInfo().firstVersion).toEqual(first);
		expect(JSON.parse(m.exportSave()).firstVersion).toEqual(first);
	});

	it('survives later builds writing the save', () => {
		const { m } = manager();
		const first = { appVersion: '0.60.0', exact: true };
		m.importSave(JSON.stringify(currentSave({ appVersion: '0.70.0', firstVersion: first })));
		const saved = JSON.parse(m.exportSave());
		expect(saved.appVersion).toBe('test-build');
		expect(saved.firstVersion).toEqual(first);
	});

	it('falls back to the earliest build on record for a save that lacks it', () => {
		const { m } = manager();
		m.importSave(old({ appVersion: '0.54.1' }));
		expect(m.getSaveInfo().firstVersion).toEqual({ appVersion: '0.54.1', exact: false });

		const migrations = [{ from: '1.0', to: '2.0', at: 1, appVersion: '0.10.0' }];
		m.importSave(old({ appVersion: '0.54.1', migrations }));
		expect(m.getSaveInfo().firstVersion).toEqual({ appVersion: '0.10.0', exact: false });

		// Once written, it no longer moves with the build that writes it
		m.importSave(m.exportSave());
		expect(m.getSaveInfo().firstVersion).toEqual({ appVersion: '0.10.0', exact: false });
	});

	it('starts over on a hard reset', () => {
		const { m } = manager();
		m.importSave(old({ appVersion: '0.54.1' }));
		m.clearSave();
		expect(m.getSaveInfo().firstVersion).toEqual({ appVersion: 'test-build', exact: true });
	});
});
