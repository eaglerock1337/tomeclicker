import { vi } from 'vitest';
import { Game } from '#lib/game.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { getMilestone } from '#lib/sim/milestones.ts';
import type { MilestoneHit, Persona, Phase, RunResult } from '#lib/sim/types.ts';

/** Sim step: the game tick rate, 1 s of game time (design 0014 §2). */
export const STEP_SECONDS = 1;
/**
 * How often the real game tick (updateIdleActions) runs inside a step.
 * +page.svelte calls it every 100 ms. At 1 s per call, idle actions would
 * complete up to a second late (overshoot is dropped), skewing every speed
 * upgrade, so the sim keeps the browser's cadence.
 */
export const IDLE_TICK_MS = 100;
/** Arbitrary fixed epoch so Date.now() is never 0. */
const EPOCH_MS = 1_700_000_000_000;

export interface RunOptions {
	/** Overrides the phase's end condition (smoke tests use a short one). */
	until?: (game: Game) => boolean;
	/** Overrides the phase's time limit, in game seconds. */
	maxSeconds?: number;
	idleTickMs?: number;
	/** Plays on this game instead of a new one (the retreat sim's later runs). */
	game?: Game;
}

/**
 * Runs one persona through one phase on the real Game. Fake timers drive
 * Date.now(); the loop advances time, ticks the game, then the persona clicks
 * and decides. The same seed gives the same result.
 */
export function runPersona(persona: Persona, phase: Phase, opts: RunOptions = {}): RunResult {
	const idleTickMs = opts.idleTickMs ?? IDLE_TICK_MS;
	const maxSeconds = opts.maxSeconds ?? phase.maxSeconds;
	const isDone = opts.until ?? phase.isDone;
	const milestones = phase.milestones.map(getMilestone);

	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(EPOCH_MS);
		const game = opts.game ?? new Game('Sim');
		game.rng = createSeededRng(persona.seed);

		const hits: Record<string, MilestoneHit> = {};
		for (const m of milestones) hits[m.id] = { seconds: null };
		const record = (t: number) => {
			for (const m of milestones) {
				if (hits[m.id].seconds === null && m.check(game)) hits[m.id].seconds = t;
			}
		};

		let t = 0;
		let clickCarry = 0;
		// Seconds the upgrade cue was lit, and the tally when adventure unlocked
		let litSeconds = 0;
		let atAdventure: { lit: number; t: number } | null = null;
		record(t);
		while (t < maxSeconds && !isDone(game)) {
			// 1-2. advance the clock and run the real tick
			const ticks = Math.round((STEP_SECONDS * 1000) / idleTickMs);
			for (let k = 1; k <= ticks; k++) {
				vi.setSystemTime(EPOCH_MS + t * 1000 + k * idleTickMs);
				game.updateIdleActions();
			}
			t += STEP_SECONDS;

			// 3. the persona acts: clicks first, then decisions
			if (persona.input.isPresent(t, game)) {
				const rate = persona.input.clicksPerSec(t, game);
				clickCarry += rate * STEP_SECONDS;
				const clicks = Math.floor(clickCarry);
				clickCarry -= clicks;
				for (let i = 0; i < clicks; i++) game.click();
				persona.policy.act(game, {
					t,
					effectiveClicksPerSec: rate * persona.input.presenceFraction(game),
					levelCap: phase.levelCap
				});
			}
			if (game.hasAvailableUpgrades()) litSeconds += STEP_SECONDS;
			record(t);
			if (!atAdventure && hits['adventure:unlocked']?.seconds === t) {
				atAdventure = { lit: litSeconds, t };
			}
		}

		return {
			personaId: persona.id,
			personaName: persona.name,
			phaseId: phase.id,
			seed: persona.seed,
			endReason: isDone(game) ? 'done' : 'time-limit',
			endSeconds: t,
			milestones: hits,
			deadAir: longestDeadAir(phase, hits, isDone(game) ? null : t),
			upgradeAvailable: availability(atAdventure ?? { lit: litSeconds, t }, !!atAdventure)
		};
	} finally {
		vi.useRealTimers();
	}
}

function availability(
	window: { lit: number; t: number },
	atAdventure: boolean
): RunResult['upgradeAvailable'] {
	return {
		fraction: window.t > 0 ? window.lit / window.t : 0,
		seconds: window.lit,
		windowSeconds: window.t,
		upTo: atAdventure ? 'adventure' : 'end'
	};
}

/**
 * Longest gap between consecutive pacing milestones, from t=0 up to adventure.
 * A run that hit the time limit before adventure also counts the gap to its
 * end, so a stalled run doesn't under-report its dead air.
 */
function longestDeadAir(
	phase: Phase,
	hits: Record<string, MilestoneHit>,
	timeLimitAt: number | null
): RunResult['deadAir'] {
	const events = phase.milestones
		.filter((id) => getMilestone(id).kind === 'pacing' && hits[id].seconds !== null)
		.map((id) => ({ id, t: hits[id].seconds as number }))
		.sort((a, b) => a.t - b.t);
	const adventure = hits['adventure:unlocked']?.seconds ?? null;
	if (timeLimitAt !== null && adventure === null) events.push({ id: 'time-limit', t: timeLimitAt });
	let prev = { id: 'start', t: 0 };
	let best: RunResult['deadAir'] = null;
	for (const e of events) {
		if (adventure !== null && e.t > adventure) break;
		const gap = e.t - prev.t;
		if (!best || gap > best.seconds) best = { seconds: gap, from: prev.id, to: e.id };
		prev = e;
	}
	return best;
}
