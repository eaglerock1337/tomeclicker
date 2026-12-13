<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { LEVEL_CAP, RETREAT_CAP_GAIN } from '#lib/constants/game.ts';
	import { calculateMaxStatLevel } from '#lib/utils/calculations.ts';
	import { getRetreatRequirements, getRetreatRewards } from '#lib/utils/retreat.ts';

	interface Props {
		game: Game;
	}

	// Bindable only because the legacy parent still passes `bind:game` (0011 §4).
	let { game = $bindable() }: Props = $props();

	const requirements = $derived(
		getRetreatRequirements({
			level: game.level,
			levelCap: LEVEL_CAP,
			stats: game.stats,
			maxStatLevel: (stat) => game.getMaxStatLevel(stat)
		})
	);

	// Static per build: the next run's caps come from config, knowledge is a mock
	const rewards = getRetreatRewards({
		levelCap: LEVEL_CAP,
		capGain: RETREAT_CAP_GAIN,
		statCapAt: calculateMaxStatLevel
	});
</script>

<ViewLayout title="retreat">
	<p class="intro">
		my progress is slowing to a crawl. maybe this is a sign i should head home and rest. i can head
		back stronger when i am ready.
	</p>

	<h2>requirements</h2>
	<!-- Same colours as the adventure unlock's requirements (operator, 2026-12-13) -->
	<div class="requirements">
		<div class="requirements-grid">
			{#each requirements as req, i (req.label)}
				<div class="requirement-item" class:met={req.met} class:wide={i === 0}>
					<span class="requirement-label">{req.label}:</span>
					<span class="requirement-value">
						{req.current} / {req.required}
						{#if req.met}✓{/if}
					</span>
					<span class="visually-hidden">{req.met ? '(done)' : '(not yet)'}</span>
				</div>
			{/each}
		</div>
	</div>

	<h2>rewards</h2>
	<div class="rewards">
		<div class="rewards-grid">
			{#each rewards as reward (reward.label)}
				<div class="reward-item" class:placeholder={reward.placeholder}>
					<span class="requirement-label">{reward.label}:</span>
					<span class="requirement-value">{reward.value}</span>
				</div>
			{/each}
		</div>
	</div>
	<!-- Operator's wording (2026-12-13); the numbers are still in flux (0012) -->
	<div class="kp-blurb">
		<p>
			knowledge points (KP) can be spent to unlock powerful new upgrades that persist after a
			retreat.
		</p>
		<p>your lifetime KP also gives a passive bonus to EXP gain.</p>
	</div>

	<div class="retreat-action">
		<button class="retreat-btn" disabled>retreat</button>
		<p class="soon">coming soon</p>
	</div>
</ViewLayout>

<style>
	.intro {
		font-family: Lato, sans-serif;
		font-size: 1.05rem;
		line-height: 1.5;
		margin: 0 0 1.5rem;
	}

	h2 {
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
		margin: 0 0 0.75rem;
	}

	/* The grid follows its own width, not the viewport's: stacked on phones,
	   two columns once a box has room for its label and value (operator, 2026-12-13) */
	.requirements {
		container-type: inline-size;
		margin: 0 0 2rem;
	}

	.requirements-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	@container (min-width: 30rem) {
		.requirements-grid {
			/* minmax(0, …): the nowrap values mustn't push the grid past its edge */
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	/* Max level spans the row, like adventure's identity requirement */
	.requirement-item.wide {
		grid-column: 1 / -1;
	}

	.requirement-item {
		display: flex;
		flex-wrap: wrap; /* on very narrow phones the value drops under its label */
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
		transition: border-color 0.3s;
		font-size: 0.9rem;
	}

	/* Met requirements are green, as on the adventure unlock (operator, 2026-12-13) */
	.requirement-item.met {
		border-color: var(--green);
	}

	.requirement-label {
		min-width: 0;
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
	}

	.requirement-value {
		color: var(--text);
		font-family: 'JetBrains Mono', monospace;
		font-weight: 700;
		white-space: nowrap;
		margin-left: auto;
	}

	.requirement-item.met .requirement-value {
		color: var(--green);
	}

	/* Rewards: same boxes as the requirements, never green (nothing to act on) */
	/* Same snapping as the requirements: stacked on phones, 2×2 when wide
	   (operator, 2026-12-13). Real rewards fill the top row, KP the bottom. */
	.rewards {
		container-type: inline-size;
		margin: 0 0 1rem;
	}

	.rewards-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	@container (min-width: 30rem) {
		.rewards-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.kp-blurb {
		font-family: Lato, sans-serif;
		font-size: 0.9rem;
		line-height: 1.5;
		opacity: 0.85;
		margin: 0 0 2rem;
	}

	.kp-blurb p {
		margin: 0 0 0.5rem;
	}

	.reward-item {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
		font-size: 0.9rem;
	}

	.reward-item .requirement-value {
		margin-left: auto;
	}

	/* A mock until knowledge exists: dashed and dimmed, like the upgrade previews */
	.reward-item.placeholder {
		border-style: dashed;
		opacity: 0.6;
	}

	.retreat-action {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}

	.retreat-btn {
		width: 100%;
		max-width: 16rem;
		padding: 0.9rem 1.5rem;
		font-family: Lato, sans-serif;
		font-size: 1.1rem;
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		opacity: 0.5;
		cursor: not-allowed;
		-webkit-tap-highlight-color: transparent;
	}

	.soon {
		margin: 0;
		font-size: 0.85rem;
		opacity: 0.7;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
