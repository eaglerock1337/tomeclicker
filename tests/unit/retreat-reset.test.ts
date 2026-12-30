import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { catchUpGain, masteryFromExp, retreatMastery } from '#lib/adventure/gear.ts';
import { loadGear } from '#lib/config/gear.ts';
import { loadKnowledge } from '#lib/config/knowledge.ts';
import { loadZones } from '#lib/config/zones.ts';
import { emptyAdventureState, type AdventureState } from '#lib/managers/adventure-manager.ts';
import { Game } from '#lib/game.ts';
import type { GameState } from '#lib/managers/save-manager.ts';
import { GameBuilder } from '../helpers/gameFactory';
import { SNAPSHOT_NOW } from '../helpers/save-snapshot';
import { adventureGame, play } from '../helpers/adventure-fixtures';

// Numbers come from the config, so tuning the YAML doesn't touch a test
const config = loadKnowledge();
const gear = loadGear();
const AREA = 'zone-1/area-1';
const HAND = 'zone-1/enemy-1/hand';
const ARMOR = 'zone-1/enemy-1/armor';

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(SNAPSHOT_NOW);
	localStorage.clear();
});
afterEach(() => vi.useRealTimers());

function load(raw: string): Game {
	const game = new Game();
	expect(game.importSave(raw).error).toBeUndefined();
	return game;
}

const saved = (game: Game) => JSON.parse(game.exportSave()).gameState as GameState;

/** Brings a game to the gate: level and stats at cap, journey AP and EXP earned. */
function earn(game: Game): Game {
	const n = game.getRunStatCap();
	game.level = game.getLevelCap();
	game.setStats({ ...game.stats, strength: n, agility: n, willpower: n, endurance: n });
	game.journeyExp = game.getRetreatGate().exp;
	const state = game.adventure.serialize();
	game.adventure.load({ ...state, journeyAp: game.getRetreatGate().ap });
	return game;
}

/** A save from the 2.9 build with both bosses beaten and a run going, at the gate. */
function ready(patch: Partial<AdventureState> = {}): Game {
	const game = load(readFileSync('tests/fixtures/saves/save-v29-zone1-bosses-beaten.json', 'utf8'));
	game.adventure.load({ ...game.adventure.serialize(), ...patch });
	return earn(game);
}

describe('Game.retreat', () => {
	it('refuses until the gate is met, changing nothing', () => {
		const game = ready();
		game.journeyExp--;
		const before = game.exportSave();
		expect(game.retreat()).toBe(false);
		expect(game.exportSave()).toBe(before);
	});

	it('keeps what a life keeps and resets the journey', () => {
		const game = ready();
		game.name = 'Keeper';
		game.nameChanged = true;
		game.playTimeMs = 5000;
		game.records.taps = 7;
		game.records.levelTimes = { 5: 4000 };
		game.seenNotes = ['practice'];
		game.upgrades.discipline.currentLevel = 2;
		game.startIdleAction('studying', 'study-research');
		const before = saved(game);
		const earned = game.knowledge.getEarned();
		const entries = game.getStoryJournalPages();

		expect(game.retreat()).toBe(true);
		const after = saved(game);

		for (const key of [
			'name',
			'nameChanged',
			'nameChangeUnlocked',
			'lifetimeExp',
			'playTimeMs',
			'seenNotes',
			'seenUpgrades',
			'records'
		] as const) {
			expect(after[key], key).toEqual(before[key]);
		}
		// The journal is kept, and only the retreat scene plays: the rest wait for their moment (0026)
		expect(after.adventureUnlockAttempted).toBe(false);
		expect(after.story.entryStates).toEqual(before.story.entryStates);
		expect(game.getStoryJournalPages()).toEqual(entries);
		expect(game.checkStoryUnlocks().newlyUnlocked.map((e) => e.id)).toEqual(['retreat-scene']);

		expect(after).toMatchObject({ exp: 0, journeyExp: 0, level: 1, retreatCount: 1 });
		expect(after.adventureModeUnlocked).toBe(false);
		expect(Object.values(after.stats).every((n) => n === 0)).toBe(true);
		const fresh = new Game();
		expect(after.upgrades).toEqual(saved(fresh).upgrades);
		expect(Object.values(after.studyingActions).some((a) => a.isActive)).toBe(false);

		const a = after.adventure;
		const b = before.adventure;
		for (const key of [
			'metEnemies',
			'deaths',
			'apUnlocked',
			'defeats',
			'bestiary',
			'gearPickupClaims',
			'seenSlots',
			'readStories'
		] as const) {
			expect(a[key], key).toEqual(b[key]);
		}
		expect(a).toMatchObject({
			ap: 0,
			journeyAp: 0,
			apUpgrades: {},
			areaCompletions: {},
			selectedArea: null,
			run: null
		});
		expect(Object.keys(a.items)).toEqual(Object.keys(b.items));

		expect(game.knowledge.getEarned()).toBe(earned + config.awards.perRetreat[0]);
		expect(game.getLevelCap()).toBeGreaterThan(fresh.getLevelCap());
		// Rates are the fresh ones, with knowledge on top
		fresh.knowledge.ensureEarned(game.knowledge.getEarned());
		expect(game.clickMultiplier).toBe(fresh.clickMultiplier);
		expect(game.idleExpRate).toBe(fresh.idleExpRate);
		expect(game.critChance).toBe(0);
	});

	it('drops the run in progress and its loot, whether preparing, fighting or recovering', () => {
		for (const phase of ['prepare', 'fight', 'recover'] as const) {
			const game = adventureGame(3, 100);
			expect(game.startAdventure(AREA)).toBe(true);
			while (game.adventure.getRunStatus()!.phase !== phase) play(game, 1);
			const state = game.adventure.serialize();
			earn(game);
			expect(game.retreat()).toBe(true);
			expect(game.adventure.isRunning()).toBe(false);
			expect(game.adventure.serialize().items).toEqual(state.items);
			expect(game.exp).toBe(0);
		}
		// A lost run's recovery holds the idle slot; a retreat frees it
		const game = adventureGame(3, 1);
		expect(game.startAdventure(AREA)).toBe(true);
		while (!game.adventure.isRecovering()) play(game, 1);
		earn(game);
		expect(game.retreat()).toBe(true);
		expect(game.adventure.isRecovering()).toBe(false);
		expect(game.adventure.getRunLog()).toEqual([]);
	});

	it('applies the planned respec', () => {
		const game = ready();
		game.knowledge.ensureEarned(5);
		expect(game.knowledge.buy('levels')).toBe(true);
		expect(game.knowledge.plan({ fights: 1 })).toBe(true);
		game.retreat();
		expect(game.knowledge.serialize()).toMatchObject({ nodes: { fights: 1 }, planned: null });
	});

	it('saves at once, and a reloaded game retreats again at the higher gate', () => {
		const game = ready();
		game.retreat();
		const earned = game.knowledge.getEarned();
		const next = new Game();
		expect(next.loadFromLocalStorage()).toBe(true);
		expect(next.retreatCount).toBe(1);
		expect(next.knowledge.getEarned()).toBe(earned);
		expect(saved(next).adventure.items).toEqual(saved(game).adventure.items);

		expect(next.retreat()).toBe(false);
		expect(earn(next).retreat()).toBe(true);
		expect(next.retreatCount).toBe(2);
		expect(next.knowledge.getEarned()).toBe(earned + config.awards.perRetreat[1]);
	});

	it('shows the retreat page, its numbers and the notes for good', () => {
		const game = ready();
		const notes = game.getNotesActs();
		expect(game.retreat()).toBe(true);
		expect(game.showRetreat()).toBe(true);
		expect(game.showRetreatStats()).toBe(true);
		expect(game.showNotes()).toBe(true);
		const topics = (acts: typeof notes) => acts.flatMap((a) => a.topics.map((t) => t.id));
		expect(topics(game.getNotesActs())).toEqual(expect.arrayContaining(topics(notes)));
		expect(topics(load(game.exportSave()).getNotesActs())).toEqual(topics(game.getNotesActs()));

		const first = new GameBuilder().build();
		expect(first.showRetreat()).toBe(false);
		expect(first.showNotes()).toBe(false);
	});
});

describe('items through a retreat', () => {
	const exp = 40 * gear.mastery.tierExp;
	const items = () => ({
		[HAND]: { drops: 5, level: 3, itemExp: exp },
		[ARMOR]: { drops: 2, level: 2, itemExp: 0 },
		'zone-1/amulet': { drops: 4, level: 4, itemExp: 0 },
		'zone-1/charm-1': { drops: 2, level: 2, itemExp: 0 },
		'zone-9/newer': { drops: 1, level: 1, itemExp: 7 }
	});
	const loadout = { 'main-hand': HAND, amulet: 'zone-1/amulet', charm: 'zone-1/charm-1' };

	function retreated(): Game {
		const game = ready({ items: items(), loadout, run: null });
		expect(game.retreat()).toBe(true);
		return game;
	}
	const gearOf = (game: Game, key: string) =>
		game.adventure.getOwnedGear().find((g) => g.key === key)!;

	it('locks and takes off everything but charms, keeping refine and copies', () => {
		const game = ready({ items: items(), loadout, run: null });
		const bonus = game.adventure.getSlotBonus('amulet');
		game.retreat();
		const a = game.adventure.serialize();
		expect(a.loadout).toEqual({ charm: 'zone-1/charm-1' });
		expect(a.items[HAND]).toMatchObject({ drops: 5, level: 3, locked: true });
		expect(a.items[ARMOR]).toMatchObject({ drops: 2, level: 2, locked: true });
		expect(a.items['zone-1/amulet']).toMatchObject({ level: 4, locked: true });
		expect(a.items['zone-1/charm-1']).toEqual(items()['zone-1/charm-1']);
		expect(a.items['zone-9/newer']).toEqual(items()['zone-9/newer']);
		// The slot bonus still counts what is locked (0024 §2)
		expect(game.adventure.getSlotBonus('amulet')).toEqual(bonus);

		expect(game.equipGear(HAND)).toBe(false);
		expect(game.equipGear('zone-1/amulet')).toBe(false);
		expect(gearOf(game, HAND)).toMatchObject({ locked: true, equippedSlot: null });
	});

	it('does not count a locked item an older build put on', () => {
		const game = retreated();
		game.adventure.load({ ...game.adventure.serialize(), loadout });
		expect(gearOf(game, HAND).equippedSlot).toBeNull();
		expect(
			game.adventure.getOwnedJewelry().find((j) => j.key === 'zone-1/amulet')!.equippedSlot
		).toBeNull();
	});

	it('keeps part of the mastery and remembers the best', () => {
		const item = retreated().adventure.serialize().items[HAND];
		const before = masteryFromExp(exp, gear).level;
		expect(masteryFromExp(item.itemExp, gear).level).toBe(
			Math.floor(before * gear.mastery.retreatKept)
		);
		expect(item.bestMasteryExp).toBe(exp);
	});

	it('never lifts mastery for the floor of 1', () => {
		expect(retreatMastery(0, gear)).toBe(0);
		expect(retreatMastery(10, gear)).toBe(10);
	});

	it('unlocks on the first drop, refining by one, and can be worn again', () => {
		const game = retreated();
		// Area 1 drops enemy-1's armor and hand sooner or later
		for (let i = 0; i < 2000 && gearOf(game, HAND).locked; i++) {
			if (!game.adventure.isRunning()) {
				game.level = 5;
				game.exp = 1e15;
				game.setStats({
					...game.stats,
					strength: 100,
					agility: 100,
					willpower: 100,
					endurance: 100
				});
				game.adventureModeUnlocked = true;
				expect(game.startAdventure(AREA)).toBe(true);
			}
			play(game, 60);
		}
		const item = gearOf(game, HAND);
		expect(item.locked).toBe(false);
		expect(item.drops).toBeGreaterThan(5);
		expect(item.level).toBe(4);
		expect(game.adventure.serialize().items[HAND]).not.toHaveProperty('locked');
		expect(game.equipGear(HAND)).toBe(true);
	});

	it('brings an item back from a bestiary pickup still unclaimed, jewelry too', () => {
		const state = emptyAdventureState();
		const game = new Game();
		game.adventure.load({
			...state,
			defeats: { 'zone-1/boss': 1 },
			items: { 'zone-1/amulet': { drops: 4, level: 4, itemExp: 0, locked: true } }
		});
		expect(game.claimBestiaryGear('zone-1/boss')).toBeDefined();
		const item = game.adventure.serialize().items['zone-1/amulet'];
		expect(item).toMatchObject({ drops: 5, level: 5 });
		expect(item).not.toHaveProperty('locked');
	});

	it('earns faster up to the best, and only up to it', () => {
		const { catchUp } = gear.mastery;
		expect(catchUpGain(0, 10, 1000, catchUp)).toBe(10 * catchUp);
		// 30 of the gap costs 10 of the gain at x3; the other 90 is plain
		expect(catchUpGain(970, 100, 1000, 3)).toBe(120);
		expect(catchUpGain(1000, 100, 1000, 3)).toBe(100);
		expect(catchUpGain(5, 100, 0, 3)).toBe(100);
	});

	it('trains a worn item at the catch-up rate in play', () => {
		const train = (bestMasteryExp: number) => {
			const game = adventureGame(3, 100);
			game.adventure.load({
				...emptyAdventureState(),
				items: { [HAND]: { drops: 100, level: 100, itemExp: 0, bestMasteryExp } },
				loadout: { 'main-hand': HAND }
			});
			expect(game.startAdventure(AREA)).toBe(true);
			while (game.adventure.getRunStatus()!.phase !== 'recover') play(game, 1);
			return game.adventure.serialize().items[HAND].itemExp;
		};
		const plain = train(0);
		expect(plain).toBeGreaterThan(0);
		expect(train(1e12)).toBeCloseTo(plain * gear.mastery.catchUp);
		// The crossing kill is split, so the total is the best plus the rest at x1
		const best = plain;
		expect(train(best)).toBeCloseTo(plain + best - best / gear.mastery.catchUp);
	});
});

describe('the roaming boss after a retreat', () => {
	it('waits for the marathon, not for this journey’s zone boss (0027)', () => {
		const game = ready();
		const run = game.adventure.serialize().run!;
		expect(run.roamingBossChance).toBeGreaterThan(0);
		expect(load(game.exportSave()).adventure.serialize().run).toEqual(run);

		game.retreat();
		const chance = () => {
			game.level = 5;
			game.exp = 1e15;
			game.adventureModeUnlocked = true;
			expect(game.startAdventure(AREA)).toBe(true);
			return game.adventure.serialize().run!.roamingBossChance;
		};
		expect(game.adventure.getDefeats('zone-1/boss')).toBeGreaterThan(0);
		expect(chance()).toBeUndefined();

		game.adventure.load({ ...game.adventure.serialize(), run: null, marathonsWon: ['zone-1'] });
		expect(chance()).toBe(loadZones().rules.roamingBossChance);
	});
});

describe('enemy levels after a retreat (0006 §8c)', () => {
	const { perRetreat } = loadZones().rules.enemyLevels;
	const level = (game: Game) => game.adventure.getArea(AREA)!.level!;

	it('rise with each retreat, on a loaded save too, and fall back on a hard reset', () => {
		const game = ready();
		const first = level(game);
		const record = game.adventure.getBestiary()[0].level!;
		game.retreat();
		expect(level(game)).toBe(first + perRetreat);
		earn(game).retreat();
		expect(level(game)).toBe(first + 2 * perRetreat);
		expect(game.adventure.getBestiary()[0].level).toBe(record + 2 * perRetreat);

		const reloaded = load(game.exportSave());
		expect(level(reloaded)).toBe(first + 2 * perRetreat);
		reloaded.hardReset();
		expect(level(reloaded)).toBe(first);
	});

	it('replays a saved run the same after a reload', () => {
		const game = ready();
		game.retreat();
		earn(game);
		game.exp = 1e15;
		game.adventureModeUnlocked = true;
		expect(game.startAdventure(AREA)).toBe(true);
		play(game, 30);
		expect(game.adventure.isRunning()).toBe(true);
		expect(game.adventure.getRunLog().length).toBeGreaterThan(0);
		const reloaded = load(game.exportSave());
		expect(reloaded.adventure.getRunLog()).toEqual(game.adventure.getRunLog());
	});
});
