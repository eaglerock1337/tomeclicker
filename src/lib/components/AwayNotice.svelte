<script lang="ts">
	import { fromGame, tick } from '#lib/game-tick.svelte.ts';
	import type { Game } from '#lib/game.ts';
	import { formatDuration, formatValue } from '#lib/utils/format.ts';
	import { narrowScreen } from '#lib/utils/narrow.svelte.ts';

	// What time away paid (0025): the gains, how much of the allowed time was used, okay.
	// Stays until okayed, so the player can't miss it
	let { game }: { game: Game } = $props();
	const report = $derived(fromGame(game, (g) => g.awayReport));

	const amount = (n: number) =>
		formatValue(n, { narrow: narrowScreen.value, compact: narrowScreen.value });
	const time = (ms: number) => formatDuration(Math.floor(ms / 60_000) * 60);
	const gains = $derived(
		report
			? [
					report.exp > 0 && `+${amount(report.exp)} EXP`,
					report.statExp > 0 && `+${amount(report.statExp)} stat EXP`
				].filter(Boolean)
			: []
	);
	const used = $derived(report ? (report.paidMs / report.allowedMs) * 100 : 0);

	function dismiss() {
		game.awayReport = null;
		tick.bump();
	}
</script>

<div class="slot" role="status">
	{#if report}
		<div class="notice">
			<div class="gains">
				{#each gains as gain (gain)}<b>{gain}</b>{:else}nothing finished{/each}
			</div>
			<div class="meter">
				<span>away <span class="roomy">{time(report.awayMs)}</span></span>
				<span
					class="bar"
					role="progressbar"
					aria-label="time away used"
					aria-valuemin="0"
					aria-valuemax="100"
					aria-valuenow={Math.round(used)}
				>
					<span class="fill" style:width="{used}%"></span>
				</span>
				<span class="amount">{time(report.paidMs)}/{time(report.allowedMs)}</span>
			</div>
			<button onclick={dismiss}>okay</button>
		</div>
	{/if}
</div>

<style>
	.slot {
		flex-shrink: 0;
	}

	.notice {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-bottom: 1px solid var(--accent);
		padding: 0.35rem 0.75rem;
		background: var(--alt-bg);
		color: var(--text);
		font: 0.85rem var(--font-data);
	}

	.gains {
		display: flex;
		flex-direction: column;
		gap: 0 1rem;
	}

	b {
		color: var(--green);
		white-space: nowrap;
	}

	/* The header's run bars (RunBars): labels over the bar on a phone, one row with room */
	.meter {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 2px 0.3rem;
		flex: 1;
		min-width: 0;
		font-size: 0.75rem;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.roomy {
		display: none;
	}

	.bar {
		grid-row: 2;
		grid-column: 1 / -1;
		height: 5px;
		overflow: hidden;
		background: var(--bg);
		border-radius: 3px;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--blue);
	}

	button {
		min-height: 2.75rem;
		border: 2px solid var(--green);
		border-radius: 8px;
		padding: 0 0.7rem;
		background: var(--green);
		color: var(--alt-bg);
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	button:focus-visible {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}

	@media (min-width: 640px) {
		.gains {
			flex-direction: row;
		}

		.roomy {
			display: inline;
		}

		.meter {
			grid-template-columns: auto 1fr auto;
			column-gap: 0.6rem;
			font-size: inherit;
		}

		.bar {
			grid-row: auto;
			grid-column: auto;
			height: 0.5em;
		}
	}
</style>
