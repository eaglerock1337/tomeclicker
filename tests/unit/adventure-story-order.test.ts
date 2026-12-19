/**
 * 0021 §1: the Bestiary introduction and the chest story unlock on their own
 * pages, and the Adventure view waits for the act II interlude to be dismissed.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { GameBuilder } from '../helpers/gameFactory';

const A1 = 'zone-1/area-1';
const RAT = 'zone-1/enemy-1';
const INTRO = 'ch2-journal-bestiary';
const CHEST = 'ch2-journal-ap-bestiary';

function adventurer(): Game {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({
		...game.stats,
		strength: 60,
		agility: 60,
		willpower: 60,
		endurance: 60
	});
	game.adventureModeUnlocked = true;
	game.rng = createSeededRng(5);
	return game;
}

/** Ticks the run a second at a time until `done`, collecting queued story ids in order */
function play(game: Game, done: () => boolean, queued: string[]): void {
	for (let i = 0; i < 10_000 && !done(); i++) {
		vi.advanceTimersByTime(1000);
		game.updateIdleActions();
		for (const e of game.checkStoryUnlocks().newlyUnlocked) {
			if (!queued.includes(e.id)) queued.push(e.id);
		}
	}
}

const isUnlocked = (game: Game, id: string) => game.getStoryEntry(id)!.unlocked;

describe('Bestiary and chest journal entries (0021 §1)', () => {
	afterEach(() => vi.useRealTimers());

	it('a stop with kills opens only the Bestiary entry; a later win gives the chest', () => {
		vi.useFakeTimers();
		const game = adventurer();
		const queued: string[] = [];
		game.startAdventure(A1);
		game.updateIdleActions();
		play(game, () => !game.adventure.isRunning() || game.adventure.getDefeats(RAT) > 0, queued);
		expect(game.adventure.isRunning()).toBe(true);
		game.stopAdventure();
		play(game, () => !game.adventure.isRunning(), queued);

		expect(game.showBestiary()).toBe(true);
		expect(game.showApUpgrades()).toBe(false);
		expect(isUnlocked(game, INTRO)).toBe(true);
		expect(isUnlocked(game, CHEST)).toBe(false);
		expect(game.getStoryEntry(INTRO)!.text.trim()).not.toBe('');
		expect(queued).toContain(INTRO);
		expect(queued).not.toContain(CHEST);

		game.startAdventure(A1);
		game.updateIdleActions();
		play(game, () => !game.adventure.isRunning(), queued);
		expect(game.showApUpgrades()).toBe(true);
		expect(isUnlocked(game, CHEST)).toBe(true);
		expect(game.getStoryEntry(CHEST)!.text.trim()).not.toBe('');
		expect(queued.filter((id) => id === INTRO)).toHaveLength(1);
		expect(queued.indexOf(INTRO)).toBeLessThan(queued.indexOf(CHEST));
	});

	it('a first win opens both pages: the Bestiary entry queues before the chest', () => {
		vi.useFakeTimers();
		const game = adventurer();
		const queued: string[] = [];
		game.startAdventure(A1);
		game.updateIdleActions();
		play(game, () => !game.adventure.isRunning(), queued);

		expect(game.showApUpgrades()).toBe(true);
		expect(game.showBestiary()).toBe(true);
		const story = queued.filter((id) => id === INTRO || id === CHEST);
		expect(story).toEqual([INTRO, CHEST]);
	});

	it('a reload neither repeats nor re-queues them', () => {
		vi.useFakeTimers();
		const game = adventurer();
		const queued: string[] = [];
		game.startAdventure(A1);
		game.updateIdleActions();
		play(game, () => !game.adventure.isRunning(), queued);
		game.acknowledgeStoryEntry(INTRO);

		const again = new Game();
		expect(again.importSave(game.exportSave()).success).toBe(true);
		expect(isUnlocked(again, INTRO)).toBe(true);
		expect(isUnlocked(again, CHEST)).toBe(true);
		const ids = again.checkStoryUnlocks().newlyUnlocked.map((e) => e.id);
		expect(ids).not.toContain(INTRO);
		expect(ids).not.toContain(CHEST);
		// Read stays read; unread stays unread
		expect(again.getStoryEntry(INTRO)!.acknowledged).toBe(true);
		expect(again.getStoryEntry(CHEST)!.acknowledged).toBe(false);
	});
});

describe('adventureRevealed (0021 §1, Adventure spoilers)', () => {
	it('is false until adventure unlocks, and while the interlude is pending', () => {
		const game = new Game();
		expect(game.adventureRevealed()).toBe(false);
		game.adventureModeUnlocked = true;
		// Unlocked, but the interlude hasn't been queued yet
		expect(game.adventureRevealed()).toBe(false);
		const queued = game.checkStoryUnlocks().newlyUnlocked.map((e) => e.id);
		expect(queued).toContain('act2-interlude');
		expect(game.adventureRevealed()).toBe(false);
		// Still pending after another check, until the player dismisses it
		game.checkStoryUnlocks();
		expect(game.adventureRevealed()).toBe(false);
	});

	it('is true once the interlude is dismissed', () => {
		const game = new Game();
		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');
		expect(game.adventureRevealed()).toBe(true);
	});

	it('is true for a loaded save that already saw the interlude', () => {
		const game = new Game();
		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');

		const loaded = new Game();
		expect(loaded.importSave(game.exportSave()).success).toBe(true);
		expect(loaded.checkStoryUnlocks().newlyUnlocked.map((e) => e.id)).not.toContain(
			'act2-interlude'
		);
		expect(loaded.adventureRevealed()).toBe(true);
	});
});
