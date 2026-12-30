<script lang="ts">
	import type { RunningActionSummary } from '#lib/game.ts';
	import { formatFine, formatPercent } from '#lib/utils/format.ts';
	import { narrowScreen } from '#lib/utils/narrow.svelte.ts';

	/**
	 * A run as three bars: how far along, your HP, the enemy's HP (operator, 2026-12-28, 0020 §2).
	 * One component for the header line and the adventure page. The enemy's bar stays,
	 * empty, while there is no enemy, so nothing moves between fights.
	 */
	interface Props {
		run: RunningActionSummary;
		/** The adventure page: you against the enemy, then the run's progress, with the amounts */
		large?: boolean;
	}
	let { run, large = false }: Props = $props();

	type Pool = { current: number; max: number };
	const share = (p?: Pool | null) =>
		p && p.max > 0 ? Math.min(1, Math.max(0, p.current / p.max)) : 0;
	const amount = (p?: Pool | null) =>
		p
			? `${formatFine(p.current, { narrow: narrowScreen.value })}/${formatFine(p.max, { narrow: narrowScreen.value })}`
			: '';
</script>

{#snippet bar(tone: string, label: string, value: number)}
	<span
		class="bar {tone}"
		role="progressbar"
		aria-label={label}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={Math.round(value * 100)}
	>
		<span class="fill" style:width="{value * 100}%"></span>
	</span>
{/snippet}

<div class="run-bars" class:large>
	<div class="meters">
		<div class="meter run">
			<span class="name">
				{#if !large}<span class="area">{run.label}</span>{/if}
				{#if run.shortDetail}
					<span class="roomy">{run.detail}</span><span class="tight">{run.shortDetail}</span>
				{:else}
					{run.detail}
				{/if}
			</span>
			{@render bar('progress', 'run progress', run.progress)}
			<span class="amount">{formatPercent(run.progress)}</span>
		</div>
		<div class="meter">
			<span class="name">{run.hp?.name}</span>
			{@render bar('hp', 'your hp', share(run.hp))}
			<span class="amount">{amount(run.hp)}</span>
		</div>
		<div class="meter">
			<span class="name">
				{#if !large && run.enemy?.short}
					<span class="roomy">{run.enemy.name}</span><span class="tight">{run.enemy.short}</span>
				{:else}
					{run.enemy?.name ?? '...'}
				{/if}
				{#if large && run.enemy?.level}
					<span class="level" title="level {run.enemy.level}">L.{run.enemy.level}</span>
				{/if}
			</span>
			{@render bar('foe', 'enemy hp', share(run.enemy))}
			<span class="amount">{amount(run.enemy)}</span>
		</div>
	</div>
</div>

<style>
	.run-bars {
		container-type: inline-size;
		width: 100%;
		font-family: var(--font-data);
	}

	.meters {
		display: grid;
		/* "12 of 12", then you and the enemy share the rest evenly, once the longest enemy
		   name fits (0029 §3). A long player name is cut off */
		grid-template-columns: minmax(8ch, max-content) minmax(0, 1fr) minmax(20.5ch, 1fr);
		gap: 0.6rem;
	}

	/* The bar and, where it fits, the amount. The name has a line of its own */
	.meter {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-content: start;
		align-items: center;
		row-gap: 2px;
		min-width: 0;
	}

	.name {
		grid-column: 1 / -1;
		/* Below the bar. Drop this one line to put the name above it */
		order: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.amount,
	.area,
	.roomy {
		display: none;
	}

	.amount {
		margin-left: 0.6ch;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.bar {
		display: block;
		height: 5px;
		overflow: hidden;
		background: var(--bg);
		border-radius: 3px;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--blue);
		transition: width 0.25s linear;
	}

	.hp .fill {
		background: var(--green);
	}

	.foe .fill {
		background: var(--red);
	}

	/* The smallest phones: the longest enemy names still fit */
	@container (max-width: 19rem) {
		.run-bars:not(.large) .meters {
			font-size: 0.85em;
		}
	}

	@container (min-width: 30rem) {
		.roomy {
			display: inline;
		}

		.tight {
			display: none;
		}
	}

	/* The amounts only where they fit beside a bar, measured with six-digit HP */
	@container (min-width: 40rem) {
		/* You and the enemy evenly, each with room for an amount beside the bar */
		.run-bars:not(.large) .meters {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1.5fr);
			gap: 1.5rem;
		}

		.run-bars:not(.large) .bar {
			height: 0.5em;
		}

		.run-bars:not(.large) .amount {
			display: inline;
		}
	}

	@container (min-width: 100rem) {
		.area {
			display: inline;
			margin-right: 0.6ch;
		}
	}

	.run-bars.large {
		margin: 0.5rem 0;
	}

	/* The page, on a phone: one bar a row, with its name and amount above it */
	.large .meters {
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.large .meter {
		display: grid;
		grid-template: 'name amount' 'bar bar' / minmax(0, 1fr) auto;
		align-items: end;
		gap: 0.25rem 0.75rem;
	}

	/* Fighters first, the run's progress last */
	.large .run {
		order: 1;
	}

	/* Names wrap rather than cut off, and their bars still line up */
	.large .name {
		grid-area: name;
		order: 0;
		font-size: 0.85rem;
		font-weight: 700;
		white-space: normal;
		overflow-wrap: anywhere;
	}

	.large .level {
		font-size: 0.65rem;
		font-weight: 400;
		white-space: nowrap;
	}

	.large .bar {
		grid-area: bar;
		box-sizing: border-box;
		height: 0.9rem;
		border: 1px solid var(--text);
		border-radius: 4px;
	}

	.large .amount {
		grid-area: amount;
		display: block;
		margin-left: 0;
		min-height: 1.2em;
		font-size: 0.75rem;
	}

	/* A wider window: you on the left, the enemy on the right, the run below. By window, not by
	   pane: on a desktop the pane is a column hardly wider than a phone */
	@media (min-width: 640px) {
		.large .meters {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.5rem 1rem;
		}

		.large .meter {
			grid-template: 'name' 1fr 'bar' auto 'amount' auto / minmax(0, 1fr);
		}

		.large .run {
			grid-column: 1 / -1;
			grid-template: 'name amount' 'bar bar' / minmax(0, 1fr) auto;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fill {
			transition: none;
		}
	}
</style>
