import { describe, it, expect } from 'vitest';
import { MARKER, cell, compare, label } from '../../scripts/sim-compare.mjs';

const run = (personaId: string, l2: number | null, adv: number | null, endReason = 'done') => ({
	personaId,
	personaName: personaId,
	endReason,
	milestones: { 'level:2': { seconds: l2 }, 'adventure:unlocked': { seconds: adv } }
});
const report = (results: ReturnType<typeof run>[]) => ({
	version: 1,
	phase: 'act-1',
	settings: { stepSeconds: 1, idleTickMs: 100 },
	wallMs: 2500,
	results
});

describe('sim PR report (scripts/sim-compare.mjs)', () => {
	it('labels milestones', () => {
		expect(label('level:4')).toBe('L4');
		expect(label('adventure:unlocked')).toBe('Adventure');
		expect(label('upgrade:discipline')).toBe('discipline');
	});

	it('shows the change against base, bolding 10% or more', () => {
		expect(cell(600, undefined)).toBe('10.0');
		expect(cell(600, 600)).toBe('10.0');
		expect(cell(630, 600)).toBe('10.5 (+0.5)');
		expect(cell(480, 600)).toBe('**8.0 (-2.0)**');
		expect(cell(null, 600)).toBe('- (was 10.0)');
	});

	it("uses the report's own labels when it has them", () => {
		const md = compare(
			{ ...report([run('holder', 72, 1980)]), labels: { 'level:2': 'Two' } },
			null
		);
		expect(md).toContain('| Persona | Two | Adventure | Ended |');
	});

	it('reports head only when the base has no sim', () => {
		const md = compare(report([run('holder', 72, 1980)]), null);
		expect(md.startsWith(MARKER)).toBe(true);
		expect(md).toContain('no sim report to compare');
		expect(md).toContain('| holder | 1.2 | 33.0 | done |');
		expect(md).not.toContain('milestone time');
	});

	it('counts moved milestones, new personas and time-limit runs', () => {
		const head = report([run('holder', 72, 1980), run('idle', 180, null, 'time-limit')]);
		const base = report([run('holder', 72, 2100)]);
		const md = compare(head, base);
		expect(md).toContain('| holder | 1.2 | 33.0 (-2.0) | done |');
		expect(md).toContain('| idle | 3.0 | - | **time limit** |');
		expect(md).toContain('1 milestone time changed.');
		expect(md).toContain('New personas (no base to compare): idle.');
		expect(compare(base, base)).toContain('No milestone moved.');
	});
});
