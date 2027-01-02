import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';
import { Game } from '#lib/game.ts';
import { finishedJourneys, journeySplits } from '#lib/utils/journeys.ts';
import Stats from '#lib/views/stats.svelte';

// Journeys on the Statistics page (0020 §10), read from the play log's retreat totals (0036)

const sample = (totals: Partial<Record<(typeof SAMPLE_FIELDS)[number], number>>) =>
	SAMPLE_FIELDS.map((field) => totals[field] ?? 0);

const first = sample({
	playSeconds: 21969,
	lifetimeExp: 3e16,
	kills: 973,
	deaths: 7,
	ap: 2500,
	kp: 3
});
const second = sample({
	playSeconds: 30000,
	lifetimeExp: 5e18,
	kills: 1400,
	deaths: 9,
	ap: 6000,
	kp: 5
});

describe('finished journeys', () => {
	it('are the differences between the totals at each retreat', () => {
		expect(finishedJourneys([first, second], 2)).toEqual([
			{ number: 1, playSeconds: 21969, exp: 3e16, kills: 973, deaths: 7, ap: 2500, kp: 3 },
			{ number: 2, playSeconds: 8031, exp: 5e18 - 3e16, kills: 427, deaths: 2, ap: 6000, kp: 2 }
		]);
	});

	it('have no AP or KP when the retreat was logged before save 3.6', () => {
		const old = first.slice(0, SAMPLE_FIELDS.indexOf('kp'));
		expect(finishedJourneys([old, second], 2)).toMatchObject([
			{ ap: null, kp: null },
			{ ap: 6000, kp: null }
		]);
	});

	it('leave out a journey whose start was before the log', () => {
		expect(finishedJourneys([first, second], 4).map((j) => j.number)).toEqual([4]);
	});

	it('are none before a retreat', () => {
		expect(finishedJourneys([], 0)).toEqual([]);
	});
});

describe('journey times', () => {
	const events: [number, number, string, number | string][] = [
		[0, 0, 'level', 1],
		[120, 0, 'level', 2],
		[150, 0, 'up.click-power', 3],
		[300, 0, 'win.zone-1/area-5', 1],
		[400, 0, 'retreats', 1],
		[430, 0, 'level', 2]
	];

	it('count from the start of each journey', () => {
		expect(journeySplits(events, 1)).toEqual([
			{
				number: 1,
				splits: [
					{ key: 'level', value: 2, seconds: 120 },
					{ key: 'win.zone-1/area-5', value: 1, seconds: 300 }
				]
			},
			{ number: 2, splits: [{ key: 'level', value: 2, seconds: 30 }] }
		]);
	});

	it('leave out a journey whose start was before the log', () => {
		expect(journeySplits(events, 3).map((j) => j.number)).toEqual([4]);
	});

	it('show on the page with the boss by name, after a retreat', () => {
		const game = new Game();
		game.retreatCount = 1;
		game.getJourneySplits = () => journeySplits(events, 1);
		game.getFinishedJourneys = () => finishedJourneys([first], 1);
		const { container } = render(Stats, { game });
		const boss = game.adventure.getArea('zone-1/area-5')!.boss!.name;
		const [now, past] = [...container.querySelectorAll('details')].map((d) => d.textContent);
		expect(now).toMatch(/journey 2 \(now\)/);
		expect(past).toContain(boss);
		expect(past).toMatch(/deaths:\s*7/);
		cleanup();
	});
});

describe('the statistics page', () => {
	afterEach(() => cleanup());

	const page = (retreatCount: number, samples: number[][]) => {
		const game = new Game();
		game.retreatCount = retreatCount;
		game.getFinishedJourneys = () => finishedJourneys(samples, retreatCount);
		const { container } = render(Stats, { game });
		const rows = [...container.querySelectorAll('tbody tr')].map((row) =>
			[...row.children].map((cell) => cell.textContent)
		);
		return { text: container.textContent ?? '', rows };
	};

	it('says nothing of retreats before the first', () => {
		expect(page(0, []).text).not.toMatch(/retreats|journey/);
	});

	it('shows a finished journey, with no fastest until there are two', () => {
		const { text, rows } = page(1, [first]);
		expect(rows).toHaveLength(1);
		expect(rows[0].slice(0, 2)).toEqual(['1', '6h 6m 9s']);
		expect(rows[0].slice(3)).toEqual(['2,500', '3']);
		expect(text).not.toMatch(/fastest/);
	});

	it('shows the newest first, and the fastest', () => {
		const { text, rows } = page(2, [first, second]);
		expect(rows.map((row) => row[0])).toEqual(['2', '1']);
		expect(text).toMatch(/fastest journey:\s*2h 13m 51s/);
	});

	it('shows the latest ten', () => {
		const samples = Array.from({ length: 12 }, (_, i) => sample({ playSeconds: 100 * (i + 1) }));
		const { rows } = page(12, samples);
		expect(rows).toHaveLength(10);
		expect(rows[0][0]).toBe('12');
	});
});

describe('a retreat', () => {
	const retreated = () => {
		const game = new Game();
		game.meetsRetreatGate = () => true;
		game.playTimeMs = 90_000;
		expect(game.retreat()).toBe(true);
		return JSON.parse(game.exportSave());
	};
	const journeysOf = (save: unknown) => {
		const game = new Game();
		expect(game.importSave(JSON.stringify(save)).success).toBe(true);
		return game.getFinishedJourneys();
	};

	it('keeps its journey through a save, with the KP it paid', () => {
		expect(journeysOf(retreated())).toMatchObject([{ number: 1, playSeconds: 90, ap: 0, kp: 1 }]);
	});

	it('from a 3.5 save gets the KP earned by now, and no AP', () => {
		const save = retreated();
		save.saveVersion = '3.5';
		save.gameState.playLog.journeys[0].length = SAMPLE_FIELDS.indexOf('kp');
		expect(journeysOf(save)).toMatchObject([{ playSeconds: 90, ap: null, kp: 1 }]);
	});
});
