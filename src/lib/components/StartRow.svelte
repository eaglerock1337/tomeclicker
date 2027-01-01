<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import { winOdds } from '#lib/utils/win-chance.ts';

	/** An area's win chance beside its start button, for the area cards and the quick picker */
	interface Props {
		game: Game;
		area: string;
		/** A line elsewhere that says why it can't start */
		hintId?: string;
	}
	let { game = $bindable(), area, hintId }: Props = $props();

	const chanceId = $props.id();
	const running = $derived(game.adventure.getRunStatus()?.area.key);
	const chance = $derived(winOdds(game.adventure.getWinChance(area)));

	function start() {
		if (game.startAdventure(area)) game = game;
	}
</script>

<div class="start-row">
	<p id={chanceId} class="win-chance" data-odds={chance.odds}>
		win chance<br />
		<strong>{chance.percent}%</strong>
		<span>{chance.odds}</span>
	</p>
	<button
		class="start-button"
		aria-describedby={hintId ? `${hintId} ${chanceId}` : chanceId}
		disabled={!!running || !game.canStartAdventure(area)}
		onclick={start}
	>
		{running === area ? 'running' : 'start'}
	</button>
</div>

<style>
	.start-row {
		display: grid;
		/* The chance is always two lines (operator, 2027-01-01): the button gives up the room */
		grid-template-columns: minmax(max-content, 1fr) minmax(max-content, 1fr);
		gap: 0.75rem;
	}

	.win-chance {
		--odds-color: var(--green);
		margin: 0;
		padding: 0.25rem 0 0.25rem 0.5rem;
		border-inline-start: 0.25rem solid var(--odds-color);
		font: 0.95rem var(--font-data);
		white-space: nowrap;
	}

	.win-chance[data-odds='very unlikely'] {
		--odds-color: var(--win-chance-low);
	}

	/* The existing error cue is orange across the theme palettes. */
	.win-chance[data-odds='risky'] {
		--odds-color: var(--red);
	}

	.win-chance[data-odds='fair'] {
		--odds-color: var(--yellow);
	}

	.win-chance strong {
		color: var(--odds-color);
		font-size: 1.2rem;
	}

	.win-chance span {
		font-size: 0.8rem;
	}

	button.start-button {
		min-height: 2.75rem;
		padding: 0.4rem 0.5rem;
		font-family: Lato, sans-serif;
		font-size: 0.9rem;
		font-weight: 700;
		border-radius: 4px;
		cursor: pointer;
		border: 2px solid var(--text);
		background: var(--bg);
		color: var(--text);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	button.start-button:not(:disabled) {
		border-color: var(--green);
		color: var(--green);
	}

	button.start-button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
</style>
