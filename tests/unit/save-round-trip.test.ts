import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { PLAY_TIME_TICK_CAP_MS } from '#lib/constants/game.ts';
import { CURRENT_VERSION, SAVE_STORAGE_KEY, SAVE_VERSION } from '#lib/managers/save-schema.ts';
import { MemoryStorage } from '../helpers/memory-storage';
import { GameBuilder } from '../helpers/gameFactory';

/** A save from a build newer than this one, whatever this one's minor is */
const NEWER_MINOR = `${CURRENT_VERSION.major}.99`;

// A save goes out and comes back the same, unknown values included (0009)

it('defaults missing pickup claims and saves a claim together with its item', () => {
	const enemy = 'zone-1/enemy-1';
	const old = {
		saveVersion: SAVE_VERSION,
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

describe('a hard reset', () => {
	it('saves exactly what a brand-new game does', () => {
		const blank = (game: Game) => {
			const { timestamp: _t, ...save } = JSON.parse(game.exportSave());
			for (const a of Object.values<{ lastUpdate?: number }>(save.gameState.studyingActions)) {
				delete a.lastUpdate;
			}
			for (const a of Object.values<{ lastUpdate?: number }>(save.gameState.meditationActions)) {
				delete a.lastUpdate;
			}
			for (const clock of ['startedAt', 'lastAt']) delete save.gameState.playLog[clock];
			return save;
		};
		const played = new GameBuilder().withLevel(5).withExp(1e15).withStats({ strength: 9 }).build();
		played.checkStoryUnlocks();
		played.retreatCount = 3;
		played.seenNotes = ['x'];
		played.adventureModeUnlocked = true;
		played.startAdventure('zone-1/area-1');
		played.hardReset(false);
		expect(blank(played)).toEqual(blank(new Game()));
	});
});

describe('round trip: save -> load', () => {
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

	it('is reset by a hard reset', () => {
		const game = new Game();
		game.updateIdleActions();
		tick(game, 100);
		expect(game.playTimeMs).toBe(100);
		game.hardReset(false);
		expect(game.playTimeMs).toBe(0);
	});
});
