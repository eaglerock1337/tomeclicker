<script lang="ts">
	import type { TutorialBar } from '#lib/utils/tutorial-bar.ts';
	import type { MenuView } from '#lib/types/index.ts';
	import { formatValue } from '#lib/utils/format.ts';

	interface Props {
		bar: TutorialBar;
		onopen: (menu: MenuView) => void;
	}
	let { bar, onopen }: Props = $props();

	/** A level's cost is a round number and doesn't tick, so "1 M", not "1.000 M" */
	const whole = (cost: number) => formatValue(cost, { narrow: true }).replace(/\.0+(?!\d)/, '');
</script>

{#snippet track(progress: number)}
	<span class="track" aria-hidden="true">
		<span class="fill" style:width="{progress * 100}%"></span>
	</span>
{/snippet}

<!-- The header's status line until adventure opens (0033), at that line's height -->
<button
	type="button"
	class="tutorial {bar.kind === 'say' ? `say ${bar.cue}` : ''}"
	data-testid="tutorial-bar"
	onclick={() => onopen(bar.menu)}
>
	{#if bar.kind === 'say'}
		<span class="part">{bar.text}</span>
	{:else if bar.kind === 'level'}
		<span class="part">
			reach level {bar.level}: get {whole(bar.cost)} EXP
			{@render track(bar.progress)}
		</span>
	{:else}
		{#each bar.stats as stat (stat.color)}
			<span class="part stat" class:training={stat.training} style:--stat={stat.color}>
				{stat.name}
				{#if stat.done}
					<span aria-hidden="true">✓</span><span class="visually-hidden">done</span>
				{:else}
					{stat.level}/{stat.goal}
				{/if}
				{#if stat.training}<span class="visually-hidden">(training)</span>{/if}
				{@render track(stat.progress)}
			</span>
		{/each}
	{/if}
</button>

<style>
	.tutorial {
		align-self: stretch;
		display: flex;
		gap: 2px;
		margin: 0 -2px -2px; /* edge to edge, past the header's padding */
		padding: 0;
		background: none;
		border: none;
		color: var(--text);
		font: inherit;
		font-size: 0.65em;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.part {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		padding-bottom: 5px;
		text-align: center;
		white-space: nowrap;
	}

	.stat {
		color: var(--stat);
	}

	/* Bold too, so the tint isn't the only sign */
	.training {
		background: color-mix(in srgb, var(--stat) 15%, transparent);
		font-weight: 700;
	}

	.track {
		position: absolute;
		inset: auto 0 0;
		height: var(--bar-height);
		background: rgba(0, 0, 0, 0.1);
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--stat, var(--blue));
	}

	.say {
		color: var(--bg);
		font-weight: 700;
	}

	.say .part {
		padding: 1px 0 4px;
	}

	.green {
		background: var(--green);
	}

	.yellow {
		background: var(--yellow);
	}

	.blue {
		background: var(--blue);
		color: var(--on-blue);
	}

	.tutorial:focus-visible {
		outline: 2px solid var(--text);
		outline-offset: -2px;
	}

	/* As the status line does */
	@media (min-width: 1024px) {
		.tutorial {
			font-size: 1em;
		}

		.part {
			padding-bottom: 7px;
		}

		.say .part {
			padding: 2px 0 5px;
		}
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
