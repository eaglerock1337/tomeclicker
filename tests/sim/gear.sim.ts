import { mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { describe, it } from 'vitest';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import { gearSizing } from '#lib/sim/adventure/gear.ts';
import { loadScenario } from '#lib/sim/adventure/scenario.ts';
import { formatColumns } from '#lib/sim/adventure/table.ts';
import scenarioYaml from './adventure-scenarios.yaml';
import gearScenarioYaml from './gear-scenarios.yaml';

describe('balance sim: gear', () => {
	it('compares fixed-stat loadouts on paired adventure seeds', () => {
		const scenario = loadScenario(scenarioYaml);
		const gear = loadGear(scenario);
		const { partialLoadout, ...options } = z
			.object({
				runs: z.number().int().positive(),
				openingProfile: z.string(),
				zone1EnemyScale: z.number().positive(),
				partialLoadout: z
					.array(
						z
							.object({
								id: z.string(),
								level: z.number().int().min(1).max(gear.maxLevel),
								mastery: z.number().int().min(1).max(gear.maxLevel)
							})
							.strict()
					)
					.nonempty()
			})
			.strict()
			.parse(gearScenarioYaml);
		const report = gearSizing(scenario, gear, loadAdventure(), {
			...options,
			partialLoadout: partialLoadout.map(({ id, level, mastery }) => {
				const item = gear.items.find((item) => item.id === id);
				if (!item) throw new Error(`unknown gear item ${id}`);
				return { item, level, mastery };
			})
		});

		mkdirSync('sim-report', { recursive: true });
		writeFileSync(
			'sim-report/gear.json',
			JSON.stringify({ version: 1, ...report }, null, 2) + '\n'
		);

		const pct = (rate: number) => (rate * 100).toFixed(2);
		const header = [
			'Loadout',
			'Opening reward case',
			'First kill %',
			'2nd kind %',
			'Clear %',
			'Mean kills',
			'Win hits',
			'Survive hits',
			'Rounds',
			'HP left',
			'Run s'
		];
		for (const comparison of [report.opening, report.zone2]) {
			const body = comparison.builds.map((build) => [
				build.id,
				'rewardCase' in build ? String(build.rewardCase) : '',
				pct(build.firstKillRate),
				pct(build.secondDistinctKillRate),
				pct(build.clearRate),
				build.meanFightsWon.toFixed(2),
				build.meanFirstEnemyHitsToWin.toFixed(1),
				build.meanFirstEnemyHitsSurvived.toFixed(1),
				build.meanRounds.toFixed(1),
				build.meanHpLeft.toFixed(1),
				build.meanSeconds.toFixed(1)
			]);
			console.log(
				`\n${comparison.area} · ${report.runs} paired runs per loadout\n${formatColumns(header, body)}\n`
			);
		}
		console.log(
			'First kills without gear by opening enemy:',
			report.opening.builds[0].firstKillsByEnemy
		);
		console.log('Full results -> sim-report/gear.json');
	});
});
