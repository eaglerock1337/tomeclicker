<script lang="ts">
	import { onMount } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import type { OwnedItem } from '#lib/managers/adventure-manager.ts';
	import GearDetails from '#lib/components/GearDetails.svelte';
	import GearEquipButtons from '#lib/components/GearEquipButtons.svelte';

	interface Props {
		game: Game;
		reward: OwnedItem;
		onclose: () => void;
	}

	let { game = $bindable(), reward, onclose }: Props = $props();
	let heading: HTMLParagraphElement;
	onMount(() => heading.focus({ preventScroll: true }));

	const owned = $derived(
		[...game.adventure.getOwnedGear(), ...game.adventure.getOwnedJewelry()].find(
			(item) => item.key === reward.key
		) ?? reward
	);
</script>

<section class="receipt" aria-label="gear received">
	<p bind:this={heading} tabindex="-1" role="status">
		gear received · <strong>{reward.item.name}</strong>
	</p>
	<GearDetails {owned} />
	<GearEquipButtons
		{owned}
		onequip={(slot) => {
			if (game.equipGear(owned.key, slot)) game = game;
		}}
	/>
	<div class="actions">
		<button
			onclick={() => {
				game.menu = 'arsenal';
				game = game;
				onclose();
			}}
		>
			view arsenal
		</button>
		<button onclick={onclose}>close</button>
	</div>
</section>

<style>
	.receipt {
		position: fixed;
		z-index: 99;
		right: 0.75rem;
		bottom: calc(6rem + env(safe-area-inset-bottom, 0px));
		width: min(24rem, calc(100% - 1.5rem));
		box-sizing: border-box;
		max-height: 55dvh;
		overflow: auto;
		padding: 0.75rem;
		border: 1px solid var(--green);
		border-radius: 8px;
		background: var(--alt-bg);
		color: var(--text);
		font: 0.85rem var(--font-data);
	}
	p {
		margin: 0;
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
</style>
