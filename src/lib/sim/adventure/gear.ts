import type { Area } from '#lib/adventure/areas.ts';
import { damage, resolveRun, type Combatant, type PhysicalStats } from '#lib/adventure/combat.ts';
import { buildPlayerCombatant, fitGear, type EquippedGear } from '#lib/adventure/gear.ts';
import { meanEnemySpeed, runSeconds } from '#lib/adventure/time.ts';
import { loadBalance, type AdventureConfig } from '#lib/config/config-loader.ts';
import type { GearConfig } from '#lib/config/gear.ts';
import { areaLineup, profileStats, simAreas, type Scenario } from '#lib/sim/adventure/scenario.ts';
import { createSeededRng } from '#lib/utils/rng.ts';

export interface GearSizingOptions {
	runs: number;
	openingProfile: string;
	zone1EnemyScale: number;
	partialLoadout: EquippedGear[];
}

interface Build {
	id: string;
	loadout: readonly EquippedGear[];
}

interface BuildTotals {
	clears: number;
	defeats: number;
	fightsWon: number;
	secondDistinctKills: number;
	rounds: number;
	hpLeft: number;
	seconds: number;
	firstEnemyHitsToWin: number;
	firstEnemyHitsSurvived: number;
	firstKillsByEnemy: Record<string, number>;
	moreKillsThanBaseline: number;
	fewerKillsThanBaseline: number;
}

function emptyTotals(): BuildTotals {
	return {
		clears: 0,
		defeats: 0,
		fightsWon: 0,
		secondDistinctKills: 0,
		rounds: 0,
		hpLeft: 0,
		seconds: 0,
		firstEnemyHitsToWin: 0,
		firstEnemyHitsSurvived: 0,
		firstKillsByEnemy: {},
		moreKillsThanBaseline: 0,
		fewerKillsThanBaseline: 0
	};
}

function scaleEnemies(area: Area, factor: number): Area {
	const scale = <T extends Combatant>(enemy: T): T => ({
		...enemy,
		maxHp: enemy.maxHp * factor,
		attack: enemy.attack * factor,
		defense: enemy.defense * factor,
		speed: enemy.speed * factor,
		// A follow-up is a share of the enemy's attack: it scales with it (0023)
		...(enemy.offhand?.type === 'weapon' && {
			offhand: { ...enemy.offhand, followUpAttack: enemy.offhand.followUpAttack * factor }
		})
	});
	const spawns = area.spawns.map(({ value, weight }) => ({ value: scale(value), weight }));
	return {
		...area,
		spawns,
		boss: area.boss && scale(area.boss),
		meanEnemySpeed: meanEnemySpeed(spawns)
	};
}

function compareArea(
	area: Area,
	stats: PhysicalStats,
	builds: readonly Build[],
	gear: GearConfig,
	adventure: AdventureConfig,
	seed: number,
	runs: number
) {
	const lineup = areaLineup(area, adventure.run.fights);
	const rows = builds.map((build) => ({
		...build,
		player: buildPlayerCombatant(stats, build.loadout, gear, adventure),
		totals: emptyTotals()
	}));
	for (let i = 0; i < runs; i++) {
		const runSeed = seed + i;
		const enemies = lineup(createSeededRng(runSeed));
		let baselineKills = 0;
		for (const [index, { player, totals }] of rows.entries()) {
			// Replay the same lineup and initial combat rolls for every build. Give
			// the next run a fresh seed even when the previous one ended early.
			const run = resolveRun(player, enemies, createSeededRng(runSeed), adventure, { log: false });
			if (index === 0) baselineKills = run.fightsWon;
			totals.moreKillsThanBaseline += Number(run.fightsWon > baselineKills);
			totals.fewerKillsThanBaseline += Number(run.fightsWon < baselineKills);
			totals.fightsWon += run.fightsWon;
			totals.clears += Number(run.won);
			totals.defeats += Number(run.hpLeft === 0);
			totals.rounds += run.rounds;
			totals.hpLeft += run.hpLeft;
			totals.seconds += runSeconds(
				run,
				{ player: player.speed, enemyMean: area.meanEnemySpeed },
				adventure.time
			);

			const first = enemies[0];
			const outgoing = damage(player.attack, first.defense, adventure.combat);
			const incoming = damage(first.attack, player.defense, adventure.combat);
			totals.firstEnemyHitsToWin += Math.ceil(first.maxHp / outgoing);
			totals.firstEnemyHitsSurvived += Math.ceil(player.maxHp / incoming) - 1;
			if (run.fightsWon > 0) {
				totals.firstKillsByEnemy[first.id] = (totals.firstKillsByEnemy[first.id] ?? 0) + 1;
				const kills = enemies.slice(0, run.fightsWon);
				totals.secondDistinctKills += Number(kills.some((enemy) => enemy.id !== first.id));
			}
		}
	}
	return {
		area: area.key,
		stats,
		builds: rows.map(({ id, loadout, player, totals }) => ({
			id,
			loadout: loadout.map(({ item, level, mastery }) => ({ id: item.id, level, mastery })),
			player,
			clears: totals.clears,
			clearRate: totals.clears / runs,
			defeats: totals.defeats,
			firstKillRate: Object.values(totals.firstKillsByEnemy).reduce((a, b) => a + b, 0) / runs,
			firstKillsByEnemy: totals.firstKillsByEnemy,
			secondDistinctKillRate: totals.secondDistinctKills / runs,
			meanFightsWon: totals.fightsWon / runs,
			meanRounds: totals.rounds / runs,
			meanHpLeft: totals.hpLeft / runs,
			meanSeconds: totals.seconds / runs,
			meanFirstEnemyHitsToWin: totals.firstEnemyHitsToWin / runs,
			meanFirstEnemyHitsSurvived: totals.firstEnemyHitsSurvived / runs,
			moreKillsThanBaseline: totals.moreKillsThanBaseline,
			fewerKillsThanBaseline: totals.fewerKillsThanBaseline
		}))
	};
}

export function gearSizing(
	scenario: Scenario,
	gear: GearConfig,
	adventure: AdventureConfig,
	options: GearSizingOptions
) {
	const areas = simAreas(scenario, adventure);
	const opening = areas.find((area) => area.zoneId === gear.zone && area.areaIndex === 0);
	const zone2 = areas.find((area) => area.zoneIndex === 1 && area.areaIndex === 0);
	if (!opening || !zone2) throw new Error('gear sizing requires opening and zone 2 entry areas');

	const baseline = { id: 'none', loadout: [] };
	const items = gear.items.filter((item) => item.zone === gear.zone);
	const singles = items.map((item) => ({ item, level: 1 }));
	const pairs = singles.flatMap((first, i) =>
		singles
			.slice(i + 1)
			.filter((second) => fitGear([first.item, second.item]))
			.map((second) => ({ id: `${first.item.id} + ${second.item.id}`, loadout: [first, second] }))
	);
	const cap = scenario.characterLevel * loadBalance().stats.levelsPerCharacterLevel;
	const openingComparison = compareArea(
		scaleEnemies(opening, options.zone1EnemyScale),
		profileStats(scenario, options.openingProfile),
		[baseline, ...singles.map((entry) => ({ id: entry.item.id, loadout: [entry] })), ...pairs],
		gear,
		adventure,
		scenario.seed,
		options.runs
	);
	const firstKillSources = new Set(Object.keys(openingComparison.builds[0].firstKillsByEnemy));
	const sourceByItem = new Map(items.map((item) => [item.id, item.enemyId]));
	return {
		seed: scenario.seed,
		runs: options.runs,
		characterLevel: scenario.characterLevel,
		statCap: cap,
		zone1EnemyScale: options.zone1EnemyScale,
		opening: {
			...openingComparison,
			builds: openingComparison.builds.map((build) => {
				const sources = new Set(build.loadout.map(({ id }) => sourceByItem.get(id)!));
				const pickupCandidate =
					sources.size === build.loadout.length &&
					[...sources].every((enemy) => firstKillSources.has(enemy));
				return {
					...build,
					rewardCase:
						build.id === baseline.id
							? 'baseline'
							: pickupCandidate
								? 'pickup candidate'
								: 'hypothetical'
				};
			})
		},
		zone2: compareArea(
			zone2,
			{ strength: cap, agility: cap, willpower: cap, endurance: cap },
			[
				baseline,
				{ id: 'fresh', loadout: options.partialLoadout.map(({ item }) => ({ item, level: 1 })) },
				{ id: 'partly levelled', loadout: options.partialLoadout }
			],
			gear,
			adventure,
			scenario.seed,
			options.runs
		)
	};
}
