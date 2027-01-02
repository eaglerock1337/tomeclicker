import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';
import { Game } from '#lib/game.ts';
import { finishedJourneys } from '#lib/utils/journeys.ts';
import Stats from '#lib/views/stats.svelte';

// Journeys on the Statistics page (0020 §10), read from the play log's retreat totals (0036)

const sample = (totals: Partial<Record<(typeof SAMPLE_FIELDS)[number], number>>) =>
	SAMPLE_FIELDS.map((field) => totals[field] ?? 0);

const first = sample({ playSeconds: 21969, lifetimeExp: 3e16, kills: 973, deaths: 7 });
const second = sample({ playSeconds: 30000, lifetimeExp: 5e18, kills: 1400, deaths: 9 });

describe('finished journeys', () => {
	it('are the differences between the totals at each retreat', () => {
		expect(finishedJourneys([first, second], 2)).toEqual([
			{ number: 1, playSeconds: 21969, exp: 3e16, kills: 973, deaths: 7 },
			{ number: 2, playSeconds: 8031, exp: 5e18 - 3e16, kills: 427, deaths: 2 }
		]);
	});

	it('leave out a journey whose start was before the log', () => {
		expect(finishedJourneys([first, second], 4).map((j) => j.number)).toEqual([4]);
	});

	it('are none before a retreat', () => {
		expect(finishedJourneys([], 0)).toEqual([]);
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
		expect(rows[0].slice(3)).toEqual(['973', '7']);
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

it('a retreat keeps its journey through a save', () => {
	const game = new Game();
	game.meetsRetreatGate = () => true;
	game.playTimeMs = 90_000;
	expect(game.retreat()).toBe(true);
	const loaded = new Game();
	expect(loaded.importSave(game.exportSave()).success).toBe(true);
	expect(loaded.getFinishedJourneys()).toMatchObject([{ number: 1, playSeconds: 90 }]);
});
