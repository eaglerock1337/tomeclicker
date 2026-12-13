import { getMilestone } from '#lib/sim/milestones.ts';
import { IDLE_TICK_MS, STEP_SECONDS, runPersona, type RunOptions } from '#lib/sim/loop.ts';
import { getPhase } from '#lib/sim/phases.ts';
import { personasForPhase } from '#lib/sim/personas.ts';
import type { SimReport } from '#lib/sim/report.ts';

export { runPersona } from '#lib/sim/loop.ts';
export { formatTable, type SimReport } from '#lib/sim/report.ts';
export { PERSONAS, personasForPhase } from '#lib/sim/personas.ts';
export { ACT_1, getPhase } from '#lib/sim/phases.ts';

/** Runs every persona that lists the phase, sequentially (fake timers are global). */
export function runPhase(phaseId: string, opts: RunOptions = {}): SimReport {
	const phase = getPhase(phaseId);
	const results = personasForPhase(phaseId).map((p) => runPersona(p, phase, opts));
	return {
		version: 1,
		phase: phaseId,
		settings: { stepSeconds: STEP_SECONDS, idleTickMs: opts.idleTickMs ?? IDLE_TICK_MS },
		labels: Object.fromEntries(phase.milestones.map((id) => [id, getMilestone(id).label])),
		results
	};
}
