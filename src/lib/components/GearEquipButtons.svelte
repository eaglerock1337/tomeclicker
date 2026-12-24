<script lang="ts">
	import type { LoadoutSlot, OwnedItem } from '#lib/managers/adventure-manager.ts';
	import { slotLabel } from '#lib/utils/gear-display.ts';

	interface Props {
		owned: OwnedItem;
		onequip: (slot: LoadoutSlot) => void;
	}
	let { owned, onequip }: Props = $props();
	const slots = $derived<LoadoutSlot[]>(
		owned.item.slot === 'either-hand' ? ['main-hand', 'off-hand'] : [owned.item.slot]
	);
</script>

<div class="actions">
	{#each slots as slot (slot)}
		<button disabled={owned.equippedSlot === slot} onclick={() => onequip(slot)}>
			{owned.equippedSlot === slot
				? `equipped in ${slotLabel(slot)}`
				: slots.length === 1
					? 'equip'
					: `equip in ${slotLabel(slot)}`}
		</button>
	{/each}
</div>

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	button {
		min-height: 2.75rem;
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--green);
		border-radius: 6px;
		background: var(--bg);
		color: var(--text);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	button:disabled {
		opacity: 0.7;
		border-color: var(--text);
		cursor: default;
	}
</style>
