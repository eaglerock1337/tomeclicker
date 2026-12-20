<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import GearReceipt from '#lib/components/GearReceipt.svelte';

	let { game = $bindable() }: { game: Game } = $props();
	let dismissed = $state.raw(new Set<string>());
	let reward = $state.raw<OwnedGear>();
	let storyOpen = $state<string>();
	const count = $derived(game.adventure.getAvailableGearPickupCount());
	const entry = $derived(
		count
			? game.adventure
					.getDiscoveredBestiary()
					.find((entry) => entry.gearPickupAvailable && !dismissed.has(entry.key))
			: undefined
	);

	function claim(key: string) {
		const item = game.claimBestiaryGear(key);
		if (item) {
			reward = item;
			game = game;
		}
	}
</script>

{#if reward}
	<GearReceipt bind:game {reward} onclose={() => (reward = undefined)} />
{:else if entry && game.menu !== 'bestiary'}
	{@const key = entry.key}
	<aside class="notice card" aria-label="first defeat reward">
		<p role="status">
			<strong>{entry.name}</strong> · gear available
			{#if entry.story !== null}
				· story available{/if}
		</p>
		{#if storyOpen === key && entry.story !== null}
			<p class="story">{entry.story}</p>
			{#if entry.storyAvailable && entry.unlocked && !entry.read}
				<button
					onclick={() => {
						game.markBestiaryRead(key);
						game = game;
						game.autoSave();
					}}
				>
					mark as read
				</button>
			{/if}
		{/if}
		<div class="actions">
			<button class="pickup" onclick={() => claim(key)}>pick up gear</button>
			{#if entry.story !== null}
				<button
					aria-expanded={storyOpen === key}
					onclick={() => {
						storyOpen = storyOpen === key ? undefined : key;
					}}
				>
					{storyOpen === key ? 'close story' : 'read its story'}
				</button>
			{/if}
			<button onclick={() => (dismissed = new Set([...dismissed, key]))}>later</button>
		</div>
	</aside>
{/if}

<style>
	.notice {
		position: fixed;
		z-index: 99;
		right: 0.75rem;
		bottom: calc(6rem + env(safe-area-inset-bottom, 0px));
		width: min(24rem, calc(100% - 1.5rem));
		box-sizing: border-box;
		max-height: 55dvh;
		overflow: auto;
		color: var(--text);
		font: 0.85rem var(--font-data);
	}
	.card {
		padding: 0.75rem;
		border: 1px solid var(--green);
		border-radius: 8px;
		background: var(--alt-bg);
	}
	p {
		margin: 0;
	}
	.story {
		margin: 0.5rem 0;
		white-space: pre-line;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	button {
		min-height: 2.75rem;
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--text);
		border-radius: 6px;
		background: var(--bg);
		color: var(--text);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.pickup {
		border-color: var(--green);
	}
</style>
