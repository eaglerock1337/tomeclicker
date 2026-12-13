import type { RunResult } from '#lib/sim/types.ts';
import { getMilestone } from '#lib/sim/milestones.ts';

export interface SimReport {
	version: 1;
	phase: string;
	/** Run settings, so a number can be traced back to how it was measured. */
	settings: { stepSeconds: number; idleTickMs: number };
	/** Milestone id → column label, so readers of the JSON needn't know the registry. */
	labels: Record<string, string>;
	/** Wall time for the whole run; the only field that varies between replays. */
	wallMs?: number;
	results: RunResult[];
}

const minutes = (s: number | null) => (s === null ? '-' : (s / 60).toFixed(1));

/** Human table: one row per persona, minutes of game time per milestone. */
export function formatTable(report: SimReport): string {
	const ids = report.results[0]?.milestones ? Object.keys(report.results[0].milestones) : [];
	const header = [
		'Persona',
		...ids.map((id) => getMilestone(id).label),
		'Stat seg',
		'Dead air',
		'Upg ready',
		'Ended',
		'Seed'
	];
	const rows = report.results.map((r) => {
		const adv = r.milestones['adventure:unlocked']?.seconds ?? null;
		const l4 = r.milestones['level:4']?.seconds ?? null;
		const seg = adv !== null && l4 !== null ? adv - l4 : null;
		const air = r.deadAir
			? `${minutes(r.deadAir.seconds)} (${r.deadAir.from}>${r.deadAir.to})`
			: '-';
		return [
			r.personaName,
			...ids.map((id) => minutes(r.milestones[id].seconds)),
			minutes(seg),
			air,
			`${Math.round(r.upgradeAvailable.fraction * 100)}%`,
			r.endReason === 'done' ? 'done' : 'TIME LIMIT',
			String(r.seed)
		];
	});
	const widths = header.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)));
	const fmt = (row: string[]) =>
		row.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
	return [
		`Phase ${report.phase}: minutes of game time (- = not reached)`,
		'Upg ready: share of time to adventure (or the end) with an upgrade affordable',
		fmt(header),
		widths.map((w) => '-'.repeat(w)).join('  '),
		...rows.map(fmt)
	].join('\n');
}
