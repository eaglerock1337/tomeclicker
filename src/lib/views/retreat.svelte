<script lang="ts">
	import { Check, Circle } from '@lucide/svelte';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { LEVEL_CAP } from '#lib/constants/game.ts';
	import { getRetreatRequirements } from '#lib/utils/retreat.ts';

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
</script>

<ViewLayout title="Retreat">
	<p class="intro">
		My progress is slowing to a crawl. Maybe this is a sign I should head home and rest. I can head
		back stronger when I am ready.
	</p>

	<h2>What a retreat needs</h2>
	<ul class="requirements">
		{#each requirements as req (req.label)}
			<li class:met={req.met}>
				<span class="mark" aria-hidden="true">
					{#if req.met}<Check size={18} />{:else}<Circle size={18} />{/if}
				</span>
				<span class="label">{req.label}</span>
				<span class="progress">{req.current}/{req.required}</span>
				<span class="visually-hidden">{req.met ? '(done)' : '(not yet)'}</span>
			</li>
		{/each}
	</ul>

	<div class="retreat-action">
		<button class="retreat-btn" disabled>Retreat</button>
		<p class="soon">Coming soon</p>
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

	.requirements {
		list-style: none;
		margin: 0 0 2rem;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	/* Neutral, not green: green means "you can act here" (0003). The tick shape plus
	   full contrast says "done"; unmet items are an empty circle and dimmed. */
	.requirements li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 0.8rem;
		background-color: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		opacity: 0.6;
	}

	.requirements li.met {
		opacity: 1;
	}

	.mark {
		display: flex;
		flex-shrink: 0;
	}

	.label {
		flex: 1 1 auto;
		font-family: Lato, sans-serif;
	}

	.progress {
		font-family: 'JetBrains Mono', monospace;
		font-weight: 600;
		font-size: 0.9rem;
		white-space: nowrap;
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
