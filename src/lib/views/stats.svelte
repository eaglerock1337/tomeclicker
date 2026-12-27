<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { formatCombatStat } from '#lib/utils/gear-display.ts';
	import {
		formatDuration,
		formatValue,
		formatRate,
		EXACT_COUNT,
		statExpLabel
	} from '#lib/utils/format.ts';

	import { LEVEL_CAP } from '#lib/constants/game.ts';
	import { formatShare, ownedShare, upgradeProgress } from '#lib/utils/upgrade-display.ts';

	interface Props {
		game: Game;
	}

	// Bindable only because the legacy parent still passes `bind:game` (0011 §4).
	let { game = $bindable() }: Props = $props();

	const combatant = $derived(game.showGear() ? game.adventure.getPlayerCombatant() : null);

	const CATEGORIES = [
		{ category: 'click', label: 'click power' },
		{ category: 'research', label: 'research' },
		{ category: 'studying', label: 'studying' },
		{ category: 'special', label: 'special' }
	] as const;

	const upgradeRows = $derived.by(() => {
		const row = (label: string, upgrades: Parameters<typeof upgradeProgress>[0]) => {
			const progress = upgradeProgress(upgrades, LEVEL_CAP);
			return progress ? [{ label, ...progress }] : [];
		};
		return [
			...row('all upgrades', Object.values(game.upgrades)),
			...CATEGORIES.flatMap((c) => row(c.label, game.getUpgradesByCategory(c.category)))
		];
	});

	// Per column only: the active/passive choice locks one side out, so a grid total
	// couldn't say what is still possible before the choice. Scalers have no maximum
	const apRows = $derived.by(() => {
		const cells = game.adventure.getApGrid().filter((c) => c.status !== 'excluded');
		return [...new Set(cells.map((c) => c.column))].map((column) => ({
			label: column,
			share: ownedShare(cells.filter((c) => c.column === column))
		}));
	});

	const playTime = (ms: number) => formatDuration(Math.floor(ms / 1000));

	// Define all 4 physical stats with their effects (v0.1.5+ stat system)
	// Magic stats (INT/WIS) will be unlocked later through meditation
	interface StatDisplay {
		id: keyof Pick<Game['stats'], 'strength' | 'agility' | 'willpower' | 'endurance'>;
		name: string;
		shortName: string;
		level: number;
		currentExp: number;
		requiredExp: number;
		maxLevel: number;
		trainingCost: number;
		effect: string;
		color: string;
		available: boolean;
		atCap: boolean;
		isLocked: boolean;
	}

	// Re-runs when the root's per-tick `game = game` re-signals the prop.
	const rpgStats = $derived.by(
		() =>
			[
				{
					id: 'strength' as const,
					name: game.isStatLocked('strength') ? '???' : 'strength',
					shortName: game.isStatLocked('strength') ? '???' : 'STR',
					level: game.stats.strength,
					currentExp: game.getStatExp('strength'),
					requiredExp: game.getStatExpRequired('strength'),
					maxLevel: game.getMaxStatLevel('strength'),
					trainingCost: game.getStatStudyingCost('strength'),
					effect: game.isStatLocked('strength') ? '???' : 'attack',
					color: 'var(--stat-str)',
					available: game.level >= 3,
					atCap: game.stats.strength >= game.getMaxStatLevel('strength'),
					isLocked: game.isStatLocked('strength')
				},
				{
					id: 'agility' as const,
					name: game.isStatLocked('agility') ? '???' : 'agility',
					shortName: game.isStatLocked('agility') ? '???' : 'AGI',
					level: game.stats.agility,
					currentExp: game.getStatExp('agility'),
					requiredExp: game.getStatExpRequired('agility'),
					maxLevel: game.getMaxStatLevel('agility'),
					trainingCost: game.getStatStudyingCost('agility'),
					effect: game.isStatLocked('agility') ? '???' : 'attack speed',
					color: 'var(--stat-agi)',
					available: game.level >= 3,
					atCap: game.stats.agility >= game.getMaxStatLevel('agility'),
					isLocked: game.isStatLocked('agility')
				},
				{
					id: 'willpower' as const,
					name: game.isStatLocked('willpower') ? '???' : 'willpower',
					shortName: game.isStatLocked('willpower') ? '???' : 'WIL',
					level: game.stats.willpower,
					currentExp: game.getStatExp('willpower'),
					requiredExp: game.getStatExpRequired('willpower'),
					maxLevel: game.getMaxStatLevel('willpower'),
					trainingCost: game.getStatStudyingCost('willpower'),
					effect: game.isStatLocked('willpower') ? '???' : 'defense',
					color: 'var(--stat-wil)',
					available: game.level >= 3,
					atCap: game.stats.willpower >= game.getMaxStatLevel('willpower'),
					isLocked: game.isStatLocked('willpower')
				},
				{
					id: 'endurance' as const,
					name: game.isStatLocked('endurance') ? '???' : 'endurance',
					shortName: game.isStatLocked('endurance') ? '???' : 'END',
					level: game.stats.endurance,
					currentExp: game.getStatExp('endurance'),
					requiredExp: game.getStatExpRequired('endurance'),
					maxLevel: game.getMaxStatLevel('endurance'),
					trainingCost: game.getStatStudyingCost('endurance'),
					effect: game.isStatLocked('endurance') ? '???' : 'HP',
					color: 'var(--stat-end)',
					available: game.level >= 3,
					atCap: game.stats.endurance >= game.getMaxStatLevel('endurance'),
					isLocked: game.isStatLocked('endurance')
				}
			] as StatDisplay[]
	);
</script>

<ViewLayout title="statistics" width="medium">
	<!-- Player Information - Compact single column -->
	<div class="info-section">
		<div class="info-row">
			<span class="info-label">name:</span>
			<span class="info-value">{game.name}</span>
		</div>
		<div class="info-row highlight">
			<span class="info-label">level:</span>
			<span class="info-value level">{game.level}</span>
		</div>
		{#if !game.isStatLocked('endurance')}
			<div class="info-row highlight">
				<span class="info-label">HP:</span>
				<span class="info-value level">
					{combatant ? formatCombatStat(combatant.maxHp) : game.stats.endurance * 5}
				</span>
			</div>
		{/if}
		{#if !game.isStatLocked('strength')}
			<div class="info-row highlight">
				<span class="info-label">attack:</span>
				<span class="info-value level">
					{combatant ? formatCombatStat(combatant.attack) : game.stats.strength}
				</span>
			</div>
		{/if}
		{#if !game.isStatLocked('willpower')}
			<div class="info-row highlight">
				<span class="info-label">defense:</span>
				<span class="info-value level">
					{combatant ? formatCombatStat(combatant.defense) : game.stats.willpower}
				</span>
			</div>
		{/if}
		{#if !game.isStatLocked('agility')}
			<div class="info-row highlight">
				<span class="info-label">attack speed:</span>
				<span class="info-value level">
					{combatant ? formatCombatStat(combatant.speed) : game.stats.agility}
				</span>
			</div>
		{/if}
		{#if combatant}
			<button
				class="gear-link"
				onclick={() => {
					game.menu = 'arsenal';
					game = game;
				}}
			>
				view arsenal
			</button>
		{/if}
		<div class="info-row">
			<span class="info-label">current EXP:</span>
			<span class="info-value">{formatValue(game.exp)}</span>
		</div>
		<div class="info-row">
			<span class="info-label">lifetime EXP:</span>
			<span class="info-value">{formatValue(game.lifetimeExp)}</span>
		</div>
	</div>

	<!-- RPG Stats - 6 stats in single column -->
	{#if game.level >= 3}
		<div class="section-header">RPG statistics</div>
		<div class="rpg-stats">
			{#each rpgStats as stat (stat.id)}
				<div class="stat-row" class:locked={!stat.available || stat.isLocked}>
					<div class="stat-main">
						<div class="stat-name-group">
							<span
								class="stat-short"
								class:mystery={stat.isLocked}
								style="color: {stat.isLocked ? 'var(--text)' : stat.color}"
							>
								{stat.shortName}
							</span>
							<span class="stat-name" class:mystery={stat.isLocked}>{stat.name}</span>
							<span class="stat-effect" class:mystery={stat.isLocked}>+{stat.effect}</span>
						</div>
						<div class="stat-values">
							<span
								class="stat-value"
								class:mystery={stat.isLocked}
								style="color: {stat.isLocked ? 'var(--text)' : stat.color}"
							>
								{stat.isLocked ? '?' : `${stat.level}/${stat.maxLevel}`}
							</span>
						</div>
					</div>
					<!-- Stat EXP Progress Bar (v0.1.5+) -->
					<div class="stat-progress">
						<div class="progress-bar-container">
							{#if stat.isLocked}
								<div
									class="progress-bar"
									style="width: {Math.min(
										100,
										(stat.currentExp / stat.requiredExp) * 100
									)}%; background-color: var(--text); opacity: 0.3;"
								></div>
							{:else if stat.available && !stat.atCap}
								<div
									class="progress-bar"
									style="width: {Math.min(
										100,
										(stat.currentExp / stat.requiredExp) * 100
									)}%; background-color: {stat.color}"
								></div>
							{:else if stat.atCap}
								<div
									class="progress-bar"
									style="width: 100%; background-color: {stat.color}; opacity: 0.55;"
								></div>
							{:else}
								<div class="progress-bar" style="width: 0%; background-color: var(--text)"></div>
							{/if}
						</div>
						<div class="progress-info">
							{#if !stat.available}
								<span class="progress-text locked-text">unlock at level 3</span>
							{:else if stat.isLocked}
								<span class="progress-text locked-text">
									train to unlock (0 / {formatValue(stat.requiredExp, EXACT_COUNT)}
									{statExpLabel(stat.id, true)})
								</span>
							{:else if stat.atCap}
								<span class="progress-text capped-text">
									max level (character level {game.level})
								</span>
							{:else}
								<span class="progress-text">
									{formatValue(stat.currentExp, EXACT_COUNT)} / {formatValue(
										stat.requiredExp,
										EXACT_COUNT
									)}
									{statExpLabel(stat.id)}
								</span>
								<span class="progress-cost">
									training: {formatValue(stat.trainingCost, EXACT_COUNT)} EXP
								</span>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<!-- Progress Rates - Derived stats -->
	<div class="section-header">progress rates</div>
	<div class="rates-section">
		<div class="rate-row">
			<span class="rate-label">click value:</span>
			<span class="rate-value">{formatValue(game.getClickValue(), EXACT_COUNT)} EXP</span>
		</div>
		{#if game.idleExpRate > 0}
			<div class="rate-row">
				<span class="rate-label">idle EXP:</span>
				<span class="rate-value">{formatRate(game.idleExpRate, 's', EXACT_COUNT)}</span>
			</div>
		{/if}
		{#if game.level >= 3}
			<div class="rate-row">
				<span class="rate-label">training speed:</span>
				<span class="rate-value">{(game.getStudyingSpeedMultiplier() * 100).toFixed(0)}%</span>
			</div>
			<div class="rate-row">
				<span class="rate-label">training cost:</span>
				<span class="rate-value">{(game.getStudyingCostMultiplier() * 100).toFixed(0)}%</span>
			</div>
		{/if}
	</div>

	<!-- Lifetime records (0020 §10) -->
	<div class="section-header">lifetime records</div>
	<div class="rates-section">
		{@render record('play time', playTime(game.playTimeMs))}
		{@render record('taps', formatValue(game.records.taps, EXACT_COUNT))}
		{@render record('clicks from holding', formatValue(game.records.holdClicks, EXACT_COUNT))}
		{#if game.critChance > 0 || game.records.criticalClicks > 0}
			{@render record('critical clicks', formatValue(game.records.criticalClicks, EXACT_COUNT))}
		{/if}
		{@render record('EXP from clicking', formatValue(game.records.clickExp))}
		{@render record('EXP from research', formatValue(game.records.researchExp))}
		{#if game.adventureModeUnlocked || game.adventure.getTotalDefeats() > 0}
			{@render record('EXP from adventure', formatValue(game.records.adventureExp))}
			{@render record(
				'enemies defeated',
				formatValue(game.adventure.getTotalDefeats(), EXACT_COUNT)
			)}
			{@render record('deaths', formatValue(game.adventure.getDeaths(), EXACT_COUNT))}
		{/if}
	</div>

	{#if Object.keys(game.records.levelTimes).length > 0}
		<div class="section-header">play time at each level</div>
		<div class="rates-section">
			{#each Object.entries(game.records.levelTimes) as [level, ms] (level)}
				{@render record(`level ${level}`, playTime(ms))}
			{/each}
		</div>
	{/if}

	<!-- Upgrade progress (0020 §10) -->
	<div class="section-header">upgrades bought this run</div>
	<div class="rates-section">
		{#each upgradeRows as row (row.label)}
			{@render record(
				row.label,
				row.game === null
					? formatShare(row.run)
					: `${formatShare(row.run)} (${formatShare(row.game)} of the whole game)`
			)}
		{/each}
	</div>

	{#if game.showApUpgrades()}
		<div class="section-header">AP upgrades bought this run</div>
		<div class="rates-section">
			{#each apRows as row (row.label)}
				{@render record(row.label, formatShare(row.share))}
			{/each}
		</div>
	{/if}
</ViewLayout>

{#snippet record(label: string, value: string)}
	<div class="rate-row">
		<span class="rate-label">{label}:</span>
		<span class="rate-value">{value}</span>
	</div>
{/snippet}

<style>
	.gear-link {
		min-height: 2.75rem;
		margin: 0.25rem 0;
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--text);
		border-radius: 6px;
		color: var(--text);
		background: var(--bg);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	/* Section Headers */
	.section-header {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
		margin-top: 1.5rem;
		margin-bottom: 0.5rem;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid var(--text);
		opacity: 0.9;
	}

	/* Player Info Section - Compact rows */
	.info-section {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.5rem;
		margin-bottom: 1rem;
	}

	.info-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.35rem 0.5rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.info-row:last-child {
		border-bottom: none;
	}

	.info-row.highlight {
		background: rgba(255, 255, 255, 0.05);
	}

	.info-label {
		color: var(--text);
		font-size: 0.85rem;
		opacity: 0.8;
	}

	.info-value {
		color: var(--text);
		font-size: 0.9rem;
		font-weight: 700;
	}

	.info-value.level {
		color: var(--text);
		font-size: 1.05rem;
		font-weight: 800;
	}

	/* RPG Stats Section - Dense single column */
	.rpg-stats {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.stat-row {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.5rem;
		transition: opacity 0.3s;
	}

	.stat-row.locked {
		opacity: 0.4;
		border-color: rgba(255, 255, 255, 0.3);
	}

	.stat-main {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.35rem;
	}

	.stat-name-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.stat-short {
		font-weight: 700;
		font-size: 0.85rem;
		min-width: 2.5rem;
	}

	.stat-name {
		color: var(--text);
		font-size: 0.85rem;
		font-weight: 400;
	}

	.stat-short.mystery,
	.stat-name.mystery,
	.stat-effect.mystery,
	.stat-value.mystery {
		opacity: 0.3;
		font-style: italic;
	}

	.stat-effect {
		color: var(--text);
		font-size: 0.75rem;
		opacity: 0.6;
		font-style: italic;
	}

	.stat-values {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.stat-value {
		font-size: 1.1rem;
		font-weight: 700;
	}

	.progress-bar-container {
		height: 8px;
		background: rgba(0, 0, 0, 0.3);
		border-radius: 4px;
		overflow: hidden;
	}

	.progress-bar {
		height: 100%;
		background: var(--text);
		transition: width 0.3s ease;
	}

	.progress-info {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 0.7rem;
	}

	.progress-text {
		color: var(--text);
		opacity: 0.7;
	}

	.progress-text.locked-text {
		color: var(--text);
		opacity: 0.8;
	}

	.progress-text.capped-text {
		color: var(--text);
		opacity: 0.9;
		font-weight: 700;
	}

	.progress-cost {
		color: var(--text);
		opacity: 0.8;
	}

	/* Rates Section - Compact rows */
	.rates-section {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.5rem;
	}

	.rate-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.35rem 0.5rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.rate-row:last-child {
		border-bottom: none;
	}

	.rate-label {
		color: var(--text);
		font-size: 0.85rem;
		opacity: 0.8;
	}

	.rate-value {
		color: var(--text);
		font-size: 0.95rem;
		font-weight: 800;
	}

	/* Upgrades Section - Compact list */
	/* Mobile optimizations */
	@media (max-width: 768px) {
		.section-header {
			font-size: 1rem;
			margin-top: 1rem;
		}

		.info-row,
		.rate-row,
		.stat-row {
			padding: 0.4rem;
		}

		.stat-short {
			font-size: 0.8rem;
			min-width: 2.25rem;
		}

		.stat-name {
			font-size: 0.8rem;
		}

		.stat-effect {
			font-size: 0.7rem;
		}

		.stat-value {
			font-size: 1rem;
		}
	}
</style>
