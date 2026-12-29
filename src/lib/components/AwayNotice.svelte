<script lang="ts">
	import { fromGame, tick } from '#lib/game-tick.svelte.ts';
	import type { Game } from '#lib/game.ts';
	import { formatDuration, formatPercent, formatValue } from '#lib/utils/format.ts';

	// What time away paid (0025). Stays until tapped, like the pickup notice
	let { game }: { game: Game } = $props();
	const report = $derived(fromGame(game, (g) => g.awayReport));

	const time = (ms: number) => formatDuration(Math.floor(ms / 60_000) * 60);
	const gains = $derived(
		report
			? [
					report.exp > 0 && `+${formatValue(report.exp)} EXP`,
					report.statExp > 0 && `+${formatValue(report.statExp)} stat EXP`
				].filter(Boolean)
			: []
	);

	function dismiss() {
		game.awayReport = null;
		tick.bump();
	}
</script>

<div role="status">
	{#if report}
		<button onclick={dismiss}>
			<span>
				while you were away: {gains.length ? gains.join(', ') : 'nothing finished'}.
				{time(report.paidMs)} of {time(report.awayMs)} paid, at {formatPercent(report.rate)}.
			</span>
			<b>okay</b>
		</button>
	{/if}
</div>

<style>
	div {
		flex-shrink: 0;
	}
	button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		width: 100%;
		min-height: 2.75rem;
		border: 0;
		border-bottom: 1px solid var(--accent);
		padding: 0.35rem 0.75rem;
		background: var(--alt-bg);
		color: var(--text);
		font: 0.85rem var(--font-data);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	b {
		color: var(--green);
	}
	button:focus-visible {
		outline: 2px solid var(--green);
		outline-offset: -4px;
	}
</style>
