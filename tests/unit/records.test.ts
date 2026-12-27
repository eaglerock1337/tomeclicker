import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, cleanup } from '@testing-library/svelte';
import { Game } from '#lib/game.ts';
import { emptyRecords } from '#lib/managers/save-schema.ts';
import Stats from '#lib/views/stats.svelte';
import { GameBuilder } from '../helpers/gameFactory';

// Lifetime records on the Statistics page (0020 §10, save 2.12)

afterEach(() => cleanup());

describe('counting', () => {
	it('splits taps from held clicks, and counts crits of both', () => {
		const game = new Game();
		game.critChance = 1;
		const a = game.click();
		const b = game.click(true);
		const c = game.click(true);
		expect(game.records).toMatchObject({ taps: 1, holdClicks: 2, criticalClicks: 3 });
		expect(game.records.clickExp).toBe(a.value + b.value + c.value);
		expect(game.records.clickExp).toBe(game.lifetimeExp);
	});

	it('keeps the play time at which each level was first reached', () => {
		const game = new Game();
		game.exp = game.lifetimeExp = 1e12;
		game.playTimeMs = 5000;
		game.levelUp();
		game.playTimeMs = 9000;
		game.levelUp();
		expect(game.records.levelTimes).toEqual({ 2: 5000, 3: 9000 });
		game.level = 1; // as after a retreat
		game.levelUp();
		expect(game.records.levelTimes[2]).toBe(5000);
	});

	describe('over time', () => {
		beforeEach(() => vi.useFakeTimers());
		afterEach(() => vi.useRealTimers());

		it('credits research, and every source adds up to lifetime EXP', () => {
			const game = new GameBuilder().withLevel(5).build();
			const before = game.lifetimeExp;
			game.startIdleAction('studying', 'study-research');
			for (let i = 0; i < 1200; i++) {
				vi.advanceTimersByTime(100);
				game.updateIdleActions();
			}
			game.click();
			const { clickExp, researchExp, adventureExp } = game.records;
			expect(researchExp).toBeGreaterThan(0);
			expect(clickExp + researchExp + adventureExp).toBeCloseTo(game.lifetimeExp - before);
		});

		it('credits adventure', () => {
			const game = new GameBuilder().withLevel(5).withExp(1e15).build();
			game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
			game.adventureModeUnlocked = true;
			const before = game.lifetimeExp;
			expect(game.startAdventure('zone-1/area-1')).toBe(true);
			for (let i = 0; i < 6000 && game.records.adventureExp === 0; i++) {
				vi.advanceTimersByTime(100);
				game.updateIdleActions();
			}
			expect(game.records.adventureExp).toBeGreaterThan(0);
			expect(game.records.adventureExp).toBeCloseTo(game.lifetimeExp - before, 0);
			expect(game.adventure.getTotalDefeats()).toBeGreaterThan(0);
		});
	});
});

describe('saving', () => {
	it('round-trips, with records a newer build added', () => {
		const game = new Game();
		game.click();
		const save = JSON.parse(game.exportSave());
		save.gameState.records.future = 7;
		const loaded = new Game();
		expect(loaded.importSave(JSON.stringify(save)).success).toBe(true);
		loaded.click(true);
		expect(JSON.parse(loaded.exportSave()).gameState.records).toMatchObject({
			taps: 1,
			holdClicks: 1,
			future: 7
		});
	});

	it('loads a 2.11 save with empty records and its progress intact', () => {
		const save = JSON.parse(new GameBuilder().withLevel(3).withExp(500).build().exportSave());
		save.saveVersion = '2.11';
		delete save.gameState.records;
		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		expect(game.records).toEqual(emptyRecords());
		expect([game.level, game.exp]).toEqual([3, 500]);
	});

	it('loads a stored pre-records fixture', () => {
		const text = readFileSync(
			join(process.cwd(), 'tests/fixtures/saves/save-adventure-v24-zone1-area2.json'),
			'utf8'
		);
		const game = new Game();
		expect(game.importSave(text).success).toBe(true);
		expect(game.records).toEqual(emptyRecords());
	});

	it('is cleared by a hard reset', () => {
		const game = new Game();
		game.click();
		game.hardReset(false);
		expect(game.records).toEqual(emptyRecords());
	});
});

describe('Statistics page', () => {
	function rows(game: Game) {
		const { container } = render(Stats, { props: { game } });
		return Object.fromEntries(
			[...container.querySelectorAll('.rate-row')].map((row) => [
				row.querySelector('.rate-label')!.textContent,
				row.querySelector('.rate-value')!.textContent
			])
		);
	}

	it('shows play time, clicks and level times', () => {
		const game = new Game();
		game.playTimeMs = 3_725_400;
		game.records = { ...emptyRecords(), taps: 12_345, holdClicks: 9, levelTimes: { 2: 65_000 } };
		expect(rows(game)).toMatchObject({
			'play time:': '1h 2m 5s',
			'taps:': '12,345',
			'clicks from holding:': '9',
			'level 2:': '1m 5s'
		});
	});

	it('hides crits and adventure until the player has met them', () => {
		const game = new Game();
		expect(rows(game)).not.toHaveProperty('critical clicks:');
		expect(rows(game)).not.toHaveProperty('deaths:');
		cleanup();
		game.critChance = 0.1;
		game.adventureModeUnlocked = true;
		expect(rows(game)).toMatchObject({ 'critical clicks:': '0', 'enemies defeated:': '0' });
		expect(rows(game)).toHaveProperty('deaths:');
	});

	it('shows upgrade progress by category, not a list of owned upgrades', () => {
		const game = new GameBuilder().withLevel(5).build();
		for (const u of game.getUpgradesByCategory('click')) u.currentLevel = u.maxLevel;
		const shown = rows(game);
		expect(shown).toMatchObject({ 'click power:': '100.0%', 'research:': '0.0%' });
		expect(shown).toHaveProperty('all upgrades:');
		cleanup();
		// Discipline's levels count toward special, like any other upgrade
		for (const u of game.getUpgradesByCategory('special')) u.currentLevel = u.maxLevel;
		expect(rows(game)).toMatchObject({ 'special:': '100.0%' });
		cleanup();
		game.upgrades['discipline'].currentLevel--;
		expect(rows(game)['special:']).not.toBe('100.0%');
		// AP has its own section, once it opens
		expect(shown).not.toHaveProperty('supplies:');
	});

	it('shows AP upgrades by column once AP opens', () => {
		const game = new GameBuilder().withLevel(5).build();
		vi.spyOn(game, 'showApUpgrades').mockReturnValue(true);
		expect(rows(game)).toMatchObject({ 'supplies:': '0.0%', 'passive:': '0.0%' });
	});
});
