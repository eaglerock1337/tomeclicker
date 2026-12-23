<script lang="ts">
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import ItemTile from '#lib/components/ItemTile.svelte';
	import type { EquipmentSlot } from '#lib/config/gear.ts';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import { slotLabel, type ItemIconName } from '#lib/utils/gear-display.ts';

	interface Props {
		owned: OwnedGear[];
		selectedKey: string | null;
		onselect: (key: string) => void;
	}
	let { owned, selectedKey, onselect }: Props = $props();
	const worn = $derived(new Map(owned.map((item) => [item.equippedSlot, item])));

	// Slot centres in the silhouette's own units (0024 §3: weapon on the left, shield on the
	// right, gauntlets off to the side). Jewelry joins them once it drops.
	const WIDTH = 220;
	const HEIGHT = 298;
	const TOP = -8;
	const PLACES: { slot: EquipmentSlot; icon: ItemIconName; x: number; y: number }[] = [
		{ slot: 'helm', icon: 'helm', x: 110, y: 31 },
		{ slot: 'breastplate', icon: 'breastplate', x: 110, y: 112 },
		{ slot: 'gauntlets', icon: 'gauntlets', x: 27, y: 139 },
		{ slot: 'main-hand', icon: 'weapon', x: 27, y: 193 },
		{ slot: 'off-hand', icon: 'shield', x: 193, y: 193 },
		{ slot: 'legs', icon: 'legs', x: 110, y: 188 },
		{ slot: 'boots', icon: 'boots', x: 110, y: 262 }
	];
	const BODY =
		'M97 61V68C82 70 66 72 58 80C48 92 39 116 30 140L17 163C12 172 17 182 26 181C34 180 38 172 41 164L58 132L70 108L76 150C74 164 71 174 71 184L65 262L54 271C50 277 54 280 61 280H93C97 279 97 274 96 268L105 196Q110 188 115 196L124 268C123 274 123 279 127 280H159C166 280 170 277 166 271L155 262L149 184C149 174 146 164 144 150L150 108L162 132L179 164C182 172 186 180 194 181C203 182 208 172 203 163L190 140C181 116 172 92 162 80C154 72 138 70 123 68V61Z';
</script>

<div class="doll">
	<svg class="body" viewBox="0 {TOP} {WIDTH} {HEIGHT}" aria-hidden="true">
		<circle cx="110" cy="31" r="35" />
		<path d={BODY} />
	</svg>
	{#each PLACES as { slot, icon, x, y } (slot)}
		{@const item = worn.get(slot)}
		<div class="slot" style:left="{(x / WIDTH) * 100}%" style:top="{((y - TOP) / HEIGHT) * 100}%">
			{#if item}
				<ItemTile
					owned={item}
					wornIn={slotLabel(slot)}
					selected={item.key === selectedKey}
					{onselect}
				/>
			{:else}
				<div class="empty" role="img" aria-label="{slotLabel(slot)}: empty">
					<ItemIcon name={icon} size="1.1rem" />
					<span>{slotLabel(slot)}</span>
					<span>empty</span>
				</div>
			{/if}
		</div>
	{/each}
</div>

<style>
	.doll {
		position: relative;
		width: 100%;
		max-width: 20rem;
		margin: 0 auto;
		aspect-ratio: 220 / 298;
	}
	.body {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: color-mix(in srgb, var(--text) 17%, var(--alt-bg));
		stroke: color-mix(in srgb, var(--text) 60%, var(--alt-bg));
		stroke-width: 1.5px;
	}
	.body > * {
		vector-effect: non-scaling-stroke;
	}
	.slot {
		position: absolute;
		width: 22.73%;
		height: 14.09%;
		transform: translate(-50%, -50%);
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		box-sizing: border-box;
		height: 100%;
		padding: 2px;
		border: 1px solid color-mix(in srgb, var(--text) 50%, transparent);
		border-radius: 8px;
		background: var(--bg);
		font:
			400 0.68rem/1.1 Lato,
			sans-serif;
		text-align: center;
	}
	.empty > :global(*) {
		opacity: 0.65;
	}
	@media (max-width: 700px) {
		.doll {
			max-width: 22rem;
		}
		.empty {
			font-size: 0.6rem;
		}
	}
</style>
