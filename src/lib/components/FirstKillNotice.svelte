<script lang="ts">
	import { fromGame } from '#lib/game-tick.svelte.ts';
	import type { Game } from '#lib/game.ts';

	// Stays until every pickup is claimed: the player must not be able to miss it (0017).
	// The bestiary has its own cues, so it hides there and returns if gear is left behind
	let { game, onopen }: { game: Game; onopen: (key: string) => void } = $props();
	const count = $derived(fromGame(game, (g) => g.adventure.getAvailableGearPickupCount()));
	const pending = $derived(
		count ? fromGame(game, (g) => g.adventure.getAvailableGearPickups()) : []
	);
	const inBestiary = $derived(fromGame(game, (g) => g.menu === 'bestiary'));
</script>

<div class="notice" role="status">
	{#if !inBestiary && pending[0]}
		{@const entry = pending[0]}
		<button onclick={() => onopen(entry.key)}>
			{#if pending.length === 1}
				<span class="roomy">{entry.name} ·</span> gear available in the bestiary
			{:else}
				{pending.length} gear pickups <span class="roomy">available</span> in the bestiary
			{/if}
		</button>
	{/if}
</div>

<style>
	.notice {
		flex-shrink: 0;
	}
	button {
		display: block;
		width: 100%;
		min-height: 2.75rem;
		border: 0;
		padding: 0.35rem 0.75rem;
		background: var(--green);
		color: var(--bg);
		font: 0.85rem var(--font-data);
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	/* Phones: one line, so the words that can go are left out */
	@media (max-width: 600px) {
		.roomy {
			display: none;
		}
	}
	button:focus-visible {
		outline: 2px solid var(--bg);
		outline-offset: -4px;
	}
</style>
