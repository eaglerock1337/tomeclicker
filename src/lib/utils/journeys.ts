import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';

/** One journey's totals, for the Statistics page (0020 §10) */
export interface JourneyRecord {
	number: number;
	playSeconds: number;
	exp: number;
	kills: number;
	deaths: number;
}

type Totals = Omit<JourneyRecord, 'number'>;

const at = (sample: number[], field: (typeof SAMPLE_FIELDS)[number]) =>
	sample[SAMPLE_FIELDS.indexOf(field)];

const totalsOf = (sample: number[]): Totals => ({
	playSeconds: at(sample, 'playSeconds'),
	exp: at(sample, 'lifetimeExp'),
	kills: at(sample, 'kills'),
	deaths: at(sample, 'deaths')
});

/**
 * Every finished journey, oldest first. The play log keeps the lifetime totals at each
 * retreat (0036), so a journey is the difference between two of them. Retreats from before
 * the log are missing, and so is the journey that started at the last of them.
 */
export function finishedJourneys(samples: number[][], retreatCount: number): JourneyRecord[] {
	const unlogged = retreatCount - samples.length;
	let before: Totals | null =
		unlogged === 0 ? { playSeconds: 0, exp: 0, kills: 0, deaths: 0 } : null;
	const journeys: JourneyRecord[] = [];
	samples.forEach((sample, i) => {
		const end = totalsOf(sample);
		if (before) {
			journeys.push({
				number: unlogged + i + 1,
				playSeconds: end.playSeconds - before.playSeconds,
				exp: end.exp - before.exp,
				kills: end.kills - before.kills,
				deaths: end.deaths - before.deaths
			});
		}
		before = end;
	});
	return journeys;
}
