<script lang="ts">
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import ItemTile from '#lib/components/ItemTile.svelte';
	import type { JewelrySlot } from '#lib/config/jewelry.ts';
	import type { LoadoutSlot, OwnedItem } from '#lib/managers/adventure-manager.ts';
	import { formatPercent } from '#lib/utils/format.ts';
	import {
		SLOT_BONUS_NAME,
		slotLabel,
		totalText,
		type ItemIconName
	} from '#lib/utils/gear-display.ts';

	interface Props {
		owned: OwnedItem[];
		/** The jewelry slots open so far: later ones stay a surprise (0024 §3) */
		jewelrySlots: JewelrySlot[];
		/** The total and bonus of each worn slot (0024 §4) */
		slotBonuses: ReadonlyMap<LoadoutSlot, { total: number; bonus: number }>;
		/** Slots opened during play and not looked at yet: the blue "new" ring */
		newSlots: JewelrySlot[];
		selectedKey: string | null;
		onselect: (key: string) => void;
		onseen: (slot: JewelrySlot) => void;
	}
	let { owned, jewelrySlots, slotBonuses, newSlots, selectedKey, onselect, onseen }: Props =
		$props();
	const worn = $derived(new Map(owned.map((item) => [item.equippedSlot, item])));

	// Slot centres in the silhouette's own units (0024 §3: weapon on the left, shield on the
	// right, gauntlets off to the side, the amulet beside the neck). Rings and charms
	// go in a row under the feet that grows as slots open.
	const WIDTH = 220;
	const HEIGHT = 298;
	const TOP = -8;
	const PLACES: { slot: LoadoutSlot; icon: ItemIconName; x: number; y: number }[] = [
		{ slot: 'helm', icon: 'helm', x: 110, y: 31 },
		{ slot: 'amulet', icon: 'amulet', x: 172, y: 58 },
		{ slot: 'breastplate', icon: 'breastplate', x: 110, y: 112 },
		{ slot: 'gauntlets', icon: 'gauntlets', x: 27, y: 139 },
		{ slot: 'main-hand', icon: 'weapon', x: 27, y: 193 },
		{ slot: 'off-hand', icon: 'shield', x: 193, y: 193 },
		{ slot: 'legs', icon: 'legs', x: 110, y: 188 },
		{ slot: 'boots', icon: 'boots', x: 110, y: 262 }
	];
	const bottom = $derived(jewelrySlots.filter((slot) => slot !== 'amulet'));
	// Drawn only while an amulet is worn, so it reads as hanging from the neck
	const CHAIN = 'M98 66L110 80L122 66M110 80L147 66';
	const BODY =
		'M97 61V68C82 70 66 72 58 80C48 92 39 116 30 140L17 163C12 172 17 182 26 181C34 180 38 172 41 164L58 132L70 108L76 150C74 164 71 174 71 184L65 262L54 271C50 277 54 280 61 280H93C97 279 97 274 96 268L105 196Q110 188 115 196L124 268C123 274 123 279 127 280H159C166 280 170 277 166 271L155 262L149 184C149 174 146 164 144 150L150 108L162 132L179 164C182 172 186 180 194 181C203 182 208 172 203 163L190 140C181 116 172 92 162 80C154 72 138 70 123 68V61Z';
</script>

{#snippet place(slot: LoadoutSlot, icon: ItemIconName)}
	{@const item = worn.get(slot)}
	{@const fresh = newSlots.find((open) => open === slot)}
	{#if item}
		{@const worth = slotBonuses.get(slot)!}
		{@const total = totalText(worth.total)}
		{@const bonus = `+${formatPercent(worth.bonus, 3)}`}
		<ItemTile
			owned={item}
			wornIn={slotLabel(slot)}
			note="{SLOT_BONUS_NAME} {total}, {bonus}"
			selected={item.key === selectedKey}
			{onselect}
		/>
		<!-- No room for the name between the hands and the edge: the details and labels say it -->
		<span class="worth" aria-hidden="true">{total} · {bonus}</span>
	{:else if fresh}
		<button
			class="empty new cue-ring"
			aria-label="{slotLabel(slot)}: empty, new"
			onclick={() => onseen(fresh)}
		>
			{@render vacant(slot, icon)}
		</button>
	{:else}
		<div class="empty" role="img" aria-label="{slotLabel(slot)}: empty">
			{@render vacant(slot, icon)}
		</div>
	{/if}
{/snippet}

{#snippet vacant(slot: LoadoutSlot, icon: ItemIconName)}
	<ItemIcon name={icon} size="1.1rem" />
	<span>{slotLabel(slot)}</span>
	<span>empty</span>
{/snippet}

<div class="doll">
	<svg class="body" viewBox="0 {TOP} {WIDTH} {HEIGHT}" aria-hidden="true">
		<circle cx="110" cy="31" r="35" />
		<path d={BODY} />
		{#if worn.has('amulet')}<path class="chain" d={CHAIN} />{/if}
	</svg>
	{#each PLACES as { slot, icon, x, y } (slot)}
		<div class="slot" style:left="{(x / WIDTH) * 100}%" style:top="{((y - TOP) / HEIGHT) * 100}%">
			{@render place(slot, icon)}
		</div>
	{/each}
</div>
<div class="bottom">
	{#each bottom as slot (slot)}
		<div>{@render place(slot, slot)}</div>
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
	.body .chain {
		fill: none;
		stroke: var(--text);
		stroke-width: 2px;
	}
	.slot {
		position: absolute;
		width: 22.73%;
		height: 14.09%;
		transform: translate(-50%, -50%);
	}
	.bottom {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		/* Wide enough apart for the line under each tile */
		gap: 1rem 1.9rem;
		width: 100%;
		max-width: 20rem;
		margin: 0.85rem auto 0;
		/* The rings' and charms' lines hang below their tiles */
		padding-bottom: 0.75rem;
	}
	/* Centred under its tile, wider than it if need be */
	.worth {
		position: absolute;
		top: calc(100% + 1px);
		left: 50%;
		transform: translateX(-50%);
		padding: 0 2px;
		border-radius: 3px;
		background: var(--alt-bg);
		font: 400 0.6rem/1.2 var(--font-data);
		letter-spacing: -0.04em;
		white-space: nowrap;
	}
	/* The size of a slot on the figure */
	.bottom > div {
		position: relative;
		width: 22.73%;
		aspect-ratio: 50 / 42;
	}
	button.empty {
		width: 100%;
		color: var(--text);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.empty.new {
		--pulse-color: var(--blue);
		border-color: var(--blue);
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
		.doll,
		.bottom {
			max-width: 22rem;
		}
		.empty {
			font-size: 0.6rem;
		}
	}
	/* Two four-digit totals still clear each other on the narrowest phones */
	@media (max-width: 349px) {
		.worth {
			font-size: 0.55rem;
		}
	}
</style>
