// Design 0034 §2: research after studying a stat is bought, not free
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import Library from '#lib/views/library.svelte';
import { Game } from '#lib/game.ts';
import { Config } from '#lib/config.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { SAVE_VERSION } from '#lib/managers/save-schema.ts';
import { tutorialBar } from '#lib/utils/tutorial-bar.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

const ID = 'back-to-the-books';

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

/** Studies strength once, with no EXP left to go on */
function studyOut(game: Game): string[] {
	game.exp = game.getStatStudyingCost('strength');
	expect(game.startIdleAction('studying', 'study-athletics')).toBe(true);
	vi.advanceTimersByTime(game.getStudyingDuration('study-athletics') + 10);
	game.updateIdleActions();
	return Object.values(game.studyingActions)
		.filter((a) => a.isActive)
		.map((a) => a.id);
}
const student = () => new GameBuilder().withLevel(4).withStats({ strength: 1 });

describe('research after studying a stat', () => {
	it('leaves the slot empty until it is bought, and still says why', () => {
		const game = student().build();
		expect(studyOut(game)).toEqual([]);
		expect(game.trainingPause).toEqual({ stat: 'strength', reason: 'unaffordable' });
		expect(game.idleSlotEmpty()).toBe(true);
	});

	it('starts research once bought, unless switched off', () => {
		const game = student().withExp(2e9).build();
		expect(game.purchaseUpgrade(ID)).toBe(true);
		expect(studyOut(game)).toEqual(['study-research']);
		game.stopIdleAction('studying', 'study-research');
		game.autoResearch = false;
		expect(studyOut(game)).toEqual([]);
	});

	it('comes with auto-farm, which sets out only when research pays', () => {
		const game = student().build();
		game.adventure.load({ ...emptyAdventureState(), apUpgrades: { 'auto-farm': 1 } });
		expect(game.ownsAutoResearch()).toBe(true);
	});
});

describe('a save from before it was for sale', () => {
	function reload(level: number, saveVersion: string): Game {
		const save = JSON.parse(new GameBuilder().withLevel(level).build().exportSave());
		save.saveVersion = saveVersion;
		const game = new Game();
		expect(game.importSave(JSON.stringify(save))).toEqual({ success: true });
		return game;
	}

	it('keeps it for this journey from level 4; a newer save does not get it', () => {
		const old = reload(4, '3.2');
		expect(old.upgrades[ID].currentLevel).toBe(1);
		expect(JSON.parse(old.exportSave()).saveVersion).toBe(SAVE_VERSION);
		expect(reload(3, '3.2').upgrades[ID].currentLevel).toBe(0);
		expect(reload(4, SAVE_VERSION).upgrades[ID].currentLevel).toBe(0);
	});
});

describe('where the player sees it', () => {
	it('the tutorial bar points at it once the adventure page opens', () => {
		const at = (level: number, endurance: number) => {
			const game = new GameBuilder()
				.withLevel(level)
				.withStats({ strength: 1, agility: 1, willpower: 1, endurance })
				// Short of a level up, which comes first
				.withExp(2e9)
				.build();
			game.startIdleAction('studying', 'study-research');
			return { game, menu: tutorialBar(game)?.menu };
		};
		expect(at(4, 0).menu).toBe('library');
		const { game, menu } = at(4, 1);
		expect(menu).toBe('upgrades');
		expect(game.getAffordableSpecialUpgrade()).not.toBeNull();
		game.purchaseUpgrade(ID);
		expect(tutorialBar(game)?.menu).not.toBe('upgrades');
	});

	it('before it opens, an idle library says research is started by hand', () => {
		const show = (level: number) => {
			cleanup();
			const game = new GameBuilder().withLevel(level).build();
			const { container } = render(Library, { props: { game, config: new Config() } });
			return container.querySelector('.away-hint')!.textContent!;
		};
		const name = new Game().upgrades[ID].name;
		expect(show(3)).not.toContain(name);
		expect(show(4)).toContain(name);
	});

	it('an idle library names it until it is bought, then shows its switch', async () => {
		const game = student().build();
		const show = (config = new Config()) => render(Library, { props: { game, config } }).container;
		const name = game.upgrades[ID].name;
		expect(show().querySelector('.away-hint')!.textContent).toContain(name);
		cleanup();
		game.startIdleAction('studying', 'study-research');
		expect(show().querySelector('.away-hint')).toBeNull();
		cleanup();

		game.upgrades[ID].currentLevel = 1;
		const config = new Config();
		const toggle = show(config).querySelector('[role="switch"]')!;
		expect(toggle.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(toggle);
		expect([config.autoResearch, game.autoResearch]).toEqual([false, false]);
	});
});
