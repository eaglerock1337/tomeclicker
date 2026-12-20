import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import {
	checkRoles,
	formatOffhandReport,
	loadOffhandScenario,
	offhandComparison
} from '#lib/sim/adventure/offhand.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import offhandYaml from './offhand-scenarios.yaml';

describe('balance sim: offhands and damage range (0023)', () => {
	it('compares loadouts on paired seeds through the real combat code', () => {
		const scenario = loadScenario(scenarioYaml);
		const offhand = loadOffhandScenario(offhandYaml);
		const report = offhandComparison(scenario, offhand, loadGear(scenario), loadAdventure());
		const roles = Object.keys(report.rulesets)
			.filter((name) => report.rulesets[name].rules.range)
			.map((name) => checkRoles(offhand, report, name));

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/offhand.json',
			JSON.stringify({ version: 1, ...report, roles }, null, 2) + '\n'
		);
		const text = formatOffhandReport(offhand, report);
		writeFileSync('sim-report/offhand.txt', text + '\n');
		console.log(text);
		for (const role of roles) {
			console.log(
				`\ntwo-role check, ruleset ${role.ruleset}: survival leads ${role.survivalHolds}, speed leads ${role.speedHolds}`,
				JSON.stringify(role.survivalLead),
				JSON.stringify(role.speedLead.map(({ area, saved }) => [area, +(saved * 100).toFixed(1)]))
			);
		}
		console.log('\nFull results -> sim-report/offhand.json');
	});
});
