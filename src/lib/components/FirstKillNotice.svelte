<script lang="ts">
	import { fromGame } from '#lib/game-tick.svelte.ts';
	import { onDestroy } from 'svelte';
	import type { Game } from '#lib/game.ts';

	let { game, onopen }: { game: Game; onopen: (key: string) => void } = $props();
	const count = $derived(fromGame(game, (g) => g.adventure.getAvailableGearPickupCount()));
	const pending = $derived(
		count ? fromGame(game, (g) => g.adventure.getAvailableGearPickups()) : []
	);
	const pendingKeys = $derived(pending.map((entry) => entry.key).join(' '));
	const inBestiary = $derived(fromGame(game, (g) => g.menu === 'bestiary'));

	const NOTICE_MS = 8000;
	let visible = $state(false);
	let previous = new Set<string>();
	let timeout: ReturnType<typeof setTimeout> | undefined;

	function hide() {
		clearTimeout(timeout);
		visible = false;
	}

	$effect(() => {
		const keys = pendingKeys ? pendingKeys.split(' ') : [];
		const hasNewPickup = keys.some((key) => !previous.has(key));
		previous = new Set(keys);
		if (inBestiary || keys.length === 0) hide();
		else if (hasNewPickup) {
			clearTimeout(timeout);
			visible = true;
			timeout = setTimeout(hide, NOTICE_MS);
		}
	});
	onDestroy(() => clearTimeout(timeout));
</script>

<div class="notice" role="status">
	{#if visible && pending[0]}
		{@const entry = pending[0]}
		<button
			onclick={() => {
				hide();
				onopen(entry.key);
			}}
		>
			{#if pending.length === 1}
				{entry.name} · gear available in the bestiary
			{:else}
				{pending.length} gear pickups available in the bestiary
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
	button:focus-visible {
		outline: 2px solid var(--bg);
		outline-offset: -4px;
	}
</style>
