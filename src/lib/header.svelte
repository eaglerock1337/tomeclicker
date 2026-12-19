<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import { MAX_LEVEL_LABEL } from '#lib/utils/upgrade-display.ts';
	import { formatValue, HEADER_CONDENSE_FROM } from '#lib/utils/format.ts';
	import { narrowScreen, trackNarrowScreen } from '#lib/utils/narrow.svelte.ts';

	interface Props {
		game: Game;
	}

	let { game }: Props = $props();

	trackNarrowScreen();

	/**
	 * Progress toward the cheapest next major purchase: Level Up or any
	 * available special upgrade (Discipline, Breakthrough, Settled Mind, ...).
	 * Only shown at Level 2+ to avoid cluttering early game.
	 */
	const progressInfo = $derived.by(() => {
		if (game.level < 2) return null;

		const exp = game.exp;
		// At the cap there is no level-up target: the bar turns yellow (no further levels)
		// but still fills toward the next special upgrade, e.g. Discipline
		const capped = game.isAtLevelCap();

		let nextCost = capped ? Infinity : game.getLevelUpCost();
		let target: 'level' | 'special' = 'level';

		for (const [id, upgrade] of Object.entries(game.upgrades)) {
			if (upgrade.category !== 'special') continue;
			if ((upgrade.minLevel ?? 0) > game.level) continue;
			if (upgrade.currentLevel >= upgrade.maxLevel) continue;
			const cost = game.getUpgradeCost(id);
			if (cost < nextCost) {
				nextCost = cost;
				target = 'special';
			}
		}

		// Capped with every special upgrade bought: a full, calm bar
		if (capped && !Number.isFinite(nextCost))
			return { progress: 1, canAfford: false, target, capped };
		if (!Number.isFinite(nextCost) || nextCost <= 0) return null;

		return {
			progress: Math.min(exp / nextCost, 1),
			canAfford: exp >= nextCost,
			target,
			capped
		};
	});

	// Edge-triggered: pulse when "can afford" turns on during play, never at page load
	// (design 0003 rule 2). The bar then stays solid via .full.
	let pulsing = $state(false);
	let wasAffordable: boolean | null = null;
	$effect(() => {
		const now = progressInfo?.canAfford ?? false;
		if (wasAffordable !== null && now && !wasAffordable) pulsing = true;
		if (!now) pulsing = false;
		wasAffordable = now;
	});
</script>

<header>
	<div class="container">
		<div class="item">
			EXP: {formatValue(game.exp, { exactBelow: HEADER_CONDENSE_FROM, narrow: narrowScreen.value })}
		</div>
		<!-- At the cap the label itself says so, in the yellow of a maxed upgrade -->
		<div class="item" class:capped={game.isAtLevelCap()}>
			{game.isAtLevelCap() ? `${MAX_LEVEL_LABEL}` : 'level'}: {game.level}
		</div>
	</div>
	{#if game.lastSaveError}
		<!-- Visible outside Settings; clears when a later save succeeds (Game.recordSaveResult) -->
		<div class="save-warning" role="alert">save failed: go to settings to back up your save</div>
	{/if}
	{#if progressInfo}
		<div class="progress-container">
			<div
				class="progress-bar"
				class:special={progressInfo.target === 'special'}
				class:capped={progressInfo.capped}
				class:full={progressInfo.canAfford}
				class:pulse={pulsing}
				style="width: {progressInfo.progress * 100}%"
			></div>
		</div>
	{/if}
</header>

<style>
	header {
		background-color: var(--alt-bg);
		padding: 2px 2px;
		font-size: 1.2em;
		font-weight: 400;
		font-family:
			JetBrains Mono,
			monospace;
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		align-items: center;
		color: var(--text);
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
		position: relative;
	}

	.container {
		width: 100%;
		display: flex;
		flex-direction: row;
		justify-content: space-between;
		align-items: center;
	}

	.item {
		min-width: 50px;
		display: inline-flex;
		padding: 0px 5px;
		text-align: center;
	}

	.progress-container {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		height: 3px;
		background-color: rgba(0, 0, 0, 0.1);
		overflow: hidden;
	}

	.progress-bar {
		height: 100%;
		--bar-color: var(--green);
		background-color: var(--bar-color);
		transition:
			width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
			box-shadow 0.3s ease;
		box-shadow: 0 0 4px var(--bar-color);
	}

	.progress-bar.special {
		--bar-color: var(--blue);
	}

	.progress-bar.special.capped,
	.progress-bar.capped {
		--bar-color: var(--yellow);
	}

	.item.capped {
		color: var(--yellow);
	}

	.save-warning {
		font-size: 0.65em;
		color: var(--red);
		padding: 0 5px 3px;
	}

	/* Affordable: solid glow. The shared .pulse (app.css) fires once on the edge. */
	.progress-bar {
		--pulse-color: var(--bar-color);
	}

	.progress-bar.full {
		box-shadow:
			0 0 8px var(--bar-color),
			0 0 16px var(--bar-color);
	}
</style>
