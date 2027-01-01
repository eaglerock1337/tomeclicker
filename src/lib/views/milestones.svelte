<script lang="ts">
	// Retreat milestones (design 0034 §4): a ladder, each rung given for good
	import { Check } from '@lucide/svelte';
	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { MILESTONES, isNewMilestone, milestoneText } from '#lib/config/milestones.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	let { game, config = $bindable() }: Props = $props();

	const retreats = $derived(game.retreatCount);
	const nextAt = $derived(MILESTONES.find((m) => m.at > retreats)?.at);

	// What is new stays marked for this visit, while the nav's count clears at once.
	// Read once: a retreat leaves this page, so the count can't change while it is up
	const seen = config.hints.milestonesSeen;
	$effect(() => {
		if (config.hints.milestonesSeen === retreats) return;
		config.hints = { ...config.hints, milestonesSeen: retreats };
		config.saveToLocalStorage();
	});
</script>

<ViewLayout title="milestones">
	<p class="count">retreats: <strong>{retreats}</strong></p>
	<ol>
		{#each MILESTONES as milestone (milestone.id)}
			{@const reached = milestone.at <= retreats}
			<li
				class:reached
				class:next={milestone.at === nextAt}
				data-cue-box={isNewMilestone(milestone.at, retreats, seen) ? 'blue' : undefined}
			>
				<span class="at">
					{#if reached}<Check size={16} aria-hidden="true" />{/if}
					{milestone.at}
					{milestone.at === 1 ? 'retreat' : 'retreats'}
					{#if reached}<span class="visually-hidden">(reached)</span>{/if}
					{#if milestone.at === nextAt}<span class="tag">next</span>{/if}
				</span>
				<span class="text">{milestoneText(milestone)}</span>
			</li>
		{/each}
	</ol>
</ViewLayout>

<style>
	.count {
		margin: 0 0 0.9rem;
		color: var(--text);
		font-family: var(--font-data);
		text-align: center;
	}

	ol {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* A dashed edge for what is still to come, so it isn't told by colour alone */
	li {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.75rem 1rem;
		background: var(--alt-bg);
		border: 1px dashed var(--text);
		border-radius: 8px;
		color: var(--text);
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.reached,
	.next {
		border-style: solid;
	}

	.at {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-family: var(--font-data);
		font-weight: 700;
	}

	.reached .at {
		color: var(--green);
	}

	.tag {
		margin-left: auto;
		font-weight: 400;
	}

	.text {
		font-family: Lato, sans-serif;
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
