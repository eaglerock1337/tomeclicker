import type { PlayLogState } from '#lib/managers/play-log.ts';
import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';

/** One journey's totals, for the Statistics page (0020 §10) */
export interface JourneyRecord {
	number: number;
	playSeconds: number;
	exp: number;
	kills: number;
	deaths: number;
	/** Null when its retreat was logged before save 3.6 */
	ap: number | null;
	kp: number | null;
}

/** When one journey reached each thing it did, in seconds of its own play time */
export interface JourneySplits {
	number: number;
	/** `level`, `win.<area>` or `marathon.<zone>`, in the order they came */
	splits: { key: string; value: number | string; seconds: number }[];
}

type Totals = Omit<JourneyRecord, 'number'>;

const at = (sample: number[], field: (typeof SAMPLE_FIELDS)[number]): number | null =>
	sample[SAMPLE_FIELDS.indexOf(field)] ?? null;

const totalsOf = (sample: number[]): Totals => ({
	playSeconds: at(sample, 'playSeconds') ?? 0,
	exp: at(sample, 'lifetimeExp') ?? 0,
	kills: at(sample, 'kills') ?? 0,
	deaths: at(sample, 'deaths') ?? 0,
	ap: at(sample, 'ap'),
	kp: at(sample, 'kp')
});

/**
 * Every finished journey, oldest first. The play log keeps the lifetime totals at each
 * retreat (0036), so a journey is the difference between two of them. Retreats from before
 * the log are missing, and so is the journey that started at the last of them.
 */
export function finishedJourneys(samples: number[][], retreatCount: number): JourneyRecord[] {
	const unlogged = retreatCount - samples.length;
	let before: Totals | null =
		unlogged === 0 ? { playSeconds: 0, exp: 0, kills: 0, deaths: 0, ap: 0, kp: 0 } : null;
	const journeys: JourneyRecord[] = [];
	samples.forEach((sample, i) => {
		const end = totalsOf(sample);
		if (before) {
			journeys.push({
				number: unlogged + i + 1,
				playSeconds: end.playSeconds - before.playSeconds,
				exp: end.exp - before.exp,
				kills: end.kills - before.kills,
				deaths: end.deaths - before.deaths,
				ap: end.ap,
				kp: end.kp === null || before.kp === null ? null : end.kp - before.kp
			});
		}
		before = end;
	});
	return journeys;
}

/**
 * Each journey's splits, oldest first, the current one last. A journey already under way
 * when the log began is left out after a retreat: its start isn't known.
 */
export function journeySplits(
	events: PlayLogState['events'],
	retreatCount: number
): JourneySplits[] {
	const logged = events.filter(([, , key]) => key === 'retreats').length;
	let journey: JourneySplits = { number: retreatCount - logged + 1, splits: [] };
	const journeys = journey.number === 1 ? [journey] : [];
	let start = 0;
	for (const [at, , key, value] of events) {
		if (key === 'retreats') {
			start = at;
			journey = { number: journey.number + 1, splits: [] };
			journeys.push(journey);
		} else if (/^(level$|win\.|marathon\.)/.test(key) && !(key === 'level' && value === 1)) {
			journey.splits.push({ key, value, seconds: at - start });
		}
	}
	return journeys;
}
