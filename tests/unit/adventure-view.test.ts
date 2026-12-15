import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import AdventureHarness from '../components/AdventureHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';

afterEach(() => cleanup());

function readyGame() {
	const game = new GameBuilder().withLevel(5).withExp(1e15).build();
	game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
	game.adventureModeUnlocked = true;
	return game;
}

function labels(container: Element, selector: string): string[] {
	return [...container.querySelectorAll(selector)].map((el) =>
		(el.textContent ?? '').replace(/\s+/g, ' ').trim()
	);
}

describe('Adventure view', () => {
	it('offers one zone with its open areas only, and the next zone as ???', () => {
		const game = readyGame();
		const { container, queryByText } = render(AdventureHarness, { props: { game } });
		const zoneCarousel = container.querySelector('[aria-label="zone"]')!;
		expect(zoneCarousel.textContent).toContain('zone 1 of 2');
		expect(
			zoneCarousel.querySelector<HTMLButtonElement>('[aria-label="next zone"]')!.disabled
		).toBe(false);
		// Only area 1 is open: one slide, no locked areas or question marks
		const areaCarousel = container.querySelector('[aria-label="area"]')!;
		expect(areaCarousel.textContent).toContain('area 1 of 1');
		expect(
			areaCarousel.querySelector<HTMLButtonElement>('[aria-label="next area"]')!.disabled
		).toBe(true);
		expect(queryByText(/win \d+ runs of/)).toBeNull();
		expect(container.querySelector('.start-button')).not.toBeNull();
		expect(container.textContent).toContain('win 10 runs here to find the next area');
	});

	it("shows an open zone's description, and none for a closed zone", async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		const subway = game.adventure.getZones()[0].description!;
		expect(container.querySelector('.zone-description')!.textContent).toBe(subway);
		await fireEvent.click(container.querySelector('[aria-label="next zone"]')!);
		expect(container.querySelector('.zone-description')).toBeNull();
	});

	it('shows a closed zone as ??? with no areas', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector('[aria-label="next zone"]')!);
		expect(container.querySelector('.slide-name')!.textContent).toBe('???');
		expect(container.querySelector('[aria-label="area"]')).toBeNull();
		expect(container.querySelector('.start-button')).toBeNull();
		// Nothing past the first unopened zone
		expect(container.querySelector<HTMLButtonElement>('[aria-label="next zone"]')!.disabled).toBe(
			true
		);
	});

	it('steps through open areas and names an opened zone', async () => {
		const game = readyGame();
		const state = emptyAdventureState();
		state.areaCompletions['zone-1/area-1'] = 10;
		state.areaCompletions['zone-1/area-5'] = 1;
		game.adventure.load(state);
		const { container } = render(AdventureHarness, { props: { game } });
		const areas = game.adventure.getOpenAreas('zone-1');
		expect(areas.length).toBeGreaterThan(1);
		await fireEvent.click(container.querySelector('[aria-label="next area"]')!);
		expect(container.querySelector('[aria-label="area"] .slide-name')!.textContent).toContain(
			areas[1].name
		);
		const zoneTwo = game.adventure.getZones()[1].name;
		await fireEvent.click(container.querySelector('[aria-label="next zone"]')!);
		expect(container.querySelector('.slide-name')!.textContent).toBe(zoneTwo);
	});

	it('starts a run: prepare first with an unnamed enemy, both bars, and no stop button', async () => {
		const game = readyGame();
		const { container } = render(AdventureHarness, { props: { game } });
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.start-button')!);
		expect(game.adventure.isRunning()).toBe(true);
		const run = container.querySelector('.run')!;
		expect(run.textContent).toContain('preparing');
		// A travel bar, not a countdown: starts empty going out
		expect(run.textContent).not.toContain('left');
		const travel = run.querySelector('.bar.travel')!;
		expect(travel.getAttribute('role')).toBe('progressbar');
		expect(travel.getAttribute('aria-valuenow')).toBe('0');
		expect(run.textContent).toContain('fight 1 of 12');
		expect(run.querySelector('[aria-label="your hp"]')).not.toBeNull();
		expect(run.querySelector('[aria-label="enemy hp"]')).not.toBeNull();
		// Stop is offered only mid-fight (operator, 2026-12-15)
		expect(run.querySelector('.stop-button')).toBeNull();
		expect(run.textContent).not.toContain('abandons the entry cost');
	});

	it('shows ??? for an enemy not met, then its name and the blows once fighting', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		// Move past prepare to the first blow
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()?.hits.length === 0; i++) {
			game.adventure.advance(0.1);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		const status = game.adventure.getRunStatus()!;
		expect(status.phase).not.toBe('prepare');
		await fireEvent.click(container.querySelector('.log-toggle')!);
		const enemy = status.enemy!;
		// Met at fight start (saved), so the real name shows
		expect(game.adventure.getEnemyName('zone-1', enemy)).toBe(enemy.name);
		expect(container.querySelector('.hits li')).not.toBeNull();

		// A fresh game has met no one: the stage never names an unmet enemy
		const fresh = readyGame();
		expect(fresh.adventure.getEnemyName('zone-1', enemy)).toBe('???');
	});

	it('keeps the fight log closed until opened, listing finished fights', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 5000 && game.adventure.getRunLog().length === 0; i++) {
			game.adventure.advance(1);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		const toggle = container.querySelector<HTMLButtonElement>('.log-toggle')!;
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		await fireEvent.click(toggle);
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(container.querySelectorAll('.fights > li').length).toBeGreaterThan(0);
		expect(labels(container, '.fights summary')[0]).toMatch(/#\d+ .+: (won|lost|drawn),/);
	});

	it('says why runs stopped', () => {
		const game = readyGame();
		game.adventureStop = 'death';
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.stop-note.death')?.textContent).toContain('death');
	});

	it('stopping mid-fight reads as returning, with no stop button on the way home', async () => {
		const game = readyGame();
		game.adventure.start('zone-1/area-1');
		for (let i = 0; i < 20000 && game.adventure.getRunStatus()!.phase !== 'fight'; i++) {
			game.adventure.advance(0.5);
		}
		const { container } = render(AdventureHarness, { props: { game } });
		expect(container.querySelector('.run')!.textContent).toContain('keeps what you earned');
		await fireEvent.click(container.querySelector<HTMLButtonElement>('.stop-button')!);
		const run = container.querySelector('.run')!;
		expect(run.querySelector('.run-line.phase')!.textContent).toBe('returning');
		expect(run.querySelector('.bar.travel')!.getAttribute('aria-valuenow')).toBe('100');
		expect(run.querySelector('.stop-button')).toBeNull();
		expect(run.textContent).toContain('the chest stays behind.');
	});

	it('says the player made it home after a stop', () => {
		const game = readyGame();
		game.adventureStop = 'stopped';
		const { container } = render(AdventureHarness, { props: { game } });
		const note = container.querySelector('.stop-note')!;
		expect(note.classList.contains('death')).toBe(false);
		expect(note.textContent).toContain('you made it home.');
	});
});
