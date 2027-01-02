import type { z } from 'zod';
import { SAMPLE_FIELDS } from '#lib/constants/play-log.ts';
import type { PlayLogSchema } from '#lib/managers/save-schema.ts';

/**
 * The play log (design 0036): what happened when, and where the time went, so a save
 * file alone tells how a game was played. Nothing in play reads it.
 */
export type PlayLogState = z.infer<typeof PlayLogSchema>;

/** What the game looks like now: `kind.id` → value. A changed value is an event */
export type Snapshot = Record<string, number | string>;

/** Game totals a sample needs that the log doesn't count itself */
export type GameTotals = Record<
	Exclude<(typeof SAMPLE_FIELDS)[number], keyof PlayLogState['ms'] | 'playSeconds' | 'wallSeconds'>,
	number
>;

export type SlotUse = 'research' | 'training' | 'adventure' | 'nothing';

/** Caps, so the save stays small: about 130 KB when both are full */
export const MAX_EVENTS = 2500;
export const MAX_SAMPLES = 480;
/** Dropped first when the log is full. The rest are the splits a speedrun is read by */
const ROUTINE = /^(up|ap|stat|worn|item|doing|deaths|set|open|away)\b/;
/** Still clicking this long after a click, and still at the game this long after any input */
const CLICKING_MS = 2_000;
const ENGAGED_MS = 30_000;
const AWAY_EVENT_MS = 60_000;
/** Levels of one upgrade bought this close together are one event */
const MERGE_SECONDS = 60;

const seconds = (ms: number) => Math.round(ms / 1000);
/** Four figures are plenty, and keep big EXP numbers short */
const short = (n: number) => (Number.isFinite(n) ? Number(n.toPrecision(4)) : 0);

export function emptyPlayLog(sincePlayMs = 0, now = Date.now()): PlayLogState {
	return {
		sincePlayMs,
		startedAt: now,
		lastAt: now,
		sampleSeconds: 60,
		ms: {
			clicking: 0,
			engaged: 0,
			away: 0,
			hidden: 0,
			research: 0,
			training: 0,
			adventure: 0,
			nothing: 0
		},
		events: [],
		samples: [],
		journeys: []
	};
}

export class PlayLog {
	private seen: Snapshot | null = null;
	private lastInputAt = 0;
	private lastClickAt = 0;
	/** Set by a load, until the first tick says how long the game was closed */
	private justOpened: boolean;

	/** @param fresh - A new game: what it starts with is no event, what it gains is */
	constructor(
		private state: PlayLogState,
		private appVersion: string,
		private fresh = false
	) {
		this.justOpened = true;
	}

	noteInput(): void {
		this.lastInputAt = Date.now();
	}

	noteClick(): void {
		this.lastClickAt = this.lastInputAt = Date.now();
	}

	/**
	 * Counts the time since the last tick
	 * @param gapMs - Clock time since the last tick, 0 on the first
	 * @param playedMs - The part of it that counted as play. The rest is time away, or hidden
	 */
	tick(gapMs: number, playedMs: number, hidden: boolean, use: SlotUse, playMs: number): void {
		const now = Date.now();
		const { ms } = this.state;
		if (this.justOpened) {
			this.justOpened = false;
			const closed = Math.max(0, now - this.state.lastAt);
			ms.away += closed;
			this.add(playMs, 'open', this.appVersion);
			if (closed >= AWAY_EVENT_MS) this.add(playMs, 'away', seconds(closed));
		}
		// So play, away and hidden time always add up to the clock
		const rest = Math.max(0, gapMs - playedMs);
		if (hidden && rest < AWAY_EVENT_MS) ms.hidden += rest;
		else ms.away += rest;
		if (rest >= AWAY_EVENT_MS) this.add(playMs, 'away', seconds(rest));
		ms[use] += playedMs;
		if (now - this.lastClickAt <= CLICKING_MS) ms.clicking += playedMs;
		if (now - this.lastInputAt <= ENGAGED_MS) ms.engaged += playedMs;
		this.state.lastAt = now;
	}

	/** Logs what changed since the last call, and samples the totals when one is due */
	observe(playMs: number, snapshot: Snapshot, totals: GameTotals): void {
		const before = this.seen ?? (this.fresh ? {} : null);
		if (before) {
			for (const [key, value] of Object.entries(snapshot)) {
				const old = before[key];
				if (value === old) continue;
				// A retreat takes levels away; a respec is the only loss worth an event
				if (typeof value === 'number' && !key.startsWith('kp.')) {
					if (value <= (typeof old === 'number' ? old : 0)) continue;
				}
				this.add(playMs, key, value);
			}
		}
		this.seen = snapshot;

		const last = this.state.samples.at(-1);
		if (last && playMs / 1000 - last[0] < this.state.sampleSeconds) return;
		this.state.samples.push(this.sample(playMs, totals));
		if (this.state.samples.length > MAX_SAMPLES) {
			// Half as many, twice as far apart. The totals are running, so nothing is lost but detail
			this.state.samples = this.state.samples.filter((_, i) => i % 2 === 0);
			this.state.sampleSeconds *= 2;
		}
	}

	/** Keeps the totals at a retreat for good: two of them bracket a journey */
	endJourney(playMs: number, totals: GameTotals): void {
		this.state.journeys.push(this.sample(playMs, totals));
	}

	/**
	 * Gives a retreat logged before 3.6 its KP, so the next journey's can be told. The KP
	 * earned by now, which is exact unless a boss has paid since that retreat
	 */
	fillKp(earned: number): void {
		const last = this.state.journeys.at(-1);
		if (last?.length === SAMPLE_FIELDS.indexOf('kp')) last.push(earned);
	}

	/** Every event, oldest first */
	getEvents(): PlayLogState['events'] {
		return this.state.events;
	}

	/** The running totals at each retreat, oldest first */
	getJourneys(): number[][] {
		return this.state.journeys;
	}

	serialize(): PlayLogState {
		return structuredClone(this.state);
	}

	private sample(playMs: number, totals: GameTotals): number[] {
		const { ms, startedAt } = this.state;
		const own = Object.fromEntries(Object.entries(ms).map(([key, value]) => [key, seconds(value)]));
		const all: Record<string, number> = {
			...totals,
			...own,
			playSeconds: seconds(playMs),
			wallSeconds: seconds(Date.now() - startedAt)
		};
		return SAMPLE_FIELDS.map((field) =>
			field.endsWith('xp') || field === 'ap' ? short(all[field]) : all[field]
		);
	}

	private add(playMs: number, key: string, value: number | string): void {
		const { events, startedAt } = this.state;
		const at = seconds(playMs);
		if (key.startsWith('up.')) {
			for (let i = events.length - 1; i >= 0 && at - events[i][0] <= MERGE_SECONDS; i--) {
				// Never across a retreat, which starts the levels over
				if (events[i][2] === 'retreats') break;
				if (events[i][2] !== key) continue;
				events[i][3] = value;
				return;
			}
		}
		events.push([at, seconds(Date.now() - startedAt), key, value]);
		if (events.length <= MAX_EVENTS) return;
		// The oldest fifth of the routine ones; with none left, the oldest of all
		let drop = MAX_EVENTS / 5;
		const kept = events.filter(([, , kind]) => !(ROUTINE.test(kind) && drop-- > 0));
		this.state.events = kept.length < events.length ? kept : events.slice(MAX_EVENTS / 5);
	}
}
