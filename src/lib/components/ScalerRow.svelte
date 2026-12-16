<script lang="ts">
	import { Lock } from '@lucide/svelte';
	import type { ApScalerView } from '#lib/managers/adventure-manager.ts';
	import { formatCompact } from '#lib/utils/format.ts';

	interface Props {
		scaler: ApScalerView;
		selected?: boolean;
		flash?: boolean;
		// With tap to buy, an affordable row buys at once
		tapToBuy?: boolean;
		onselect: () => void;
		onbuy: () => void;
	}

	let {
		scaler,
		selected = false,
		flash = false,
		tapToBuy = false,
		onselect,
		onbuy
	}: Props = $props();

	function tap() {
		if (tapToBuy && scaler.affordable) onbuy();
		else onselect();
	}
</script>

<button
	class="scaler"
	class:selected
	class:affordable={scaler.affordable}
	class:closed={!scaler.open}
	class:unaffordable={scaler.open && !scaler.affordable}
	class:flash
	onclick={tap}
	aria-label="{scaler.name}, level {scaler.level}, {scaler.open
		? `next level costs ${formatCompact(scaler.nextCost, 1)} AP`
		: 'locked'}"
>
	<span class="name">{scaler.name}</span>
	<span class="level">lv {scaler.level}</span>
	<span class="cost">
		{#if scaler.open}
			{formatCompact(scaler.nextCost, 1)} AP
		{:else}
			<Lock size={14} aria-hidden="true" /> locked
		{/if}
	</span>
</button>

<style>
	.scaler {
		display: grid;
		grid-template-columns: 1fr auto auto;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 0.6rem 0.75rem;
		text-align: left;
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		font-family:
			JetBrains Mono,
			monospace;
		font-size: 0.85rem;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 0.2s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}

	.name {
		font-weight: 400;
	}

	.level {
		opacity: 0.8;
		white-space: nowrap;
	}

	.cost {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	.affordable {
		border-color: var(--green);
	}

	.affordable .cost {
		background-color: var(--green);
		color: var(--alt-bg);
	}

	.unaffordable {
		opacity: 0.6;
	}

	/* Dashed + lock glyph: the shape says locked, not just the fade (0003 rule 5) */
	.closed {
		border-style: dashed;
		opacity: 0.5;
	}

	.selected {
		background-color: var(--text);
		border-color: var(--text);
		color: var(--alt-bg);
		opacity: 1;
	}

	.selected.unaffordable .cost,
	.selected.closed .cost {
		color: var(--alt-bg);
	}

	@media (hover: hover) {
		.scaler:not(.selected):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}
	}

	.flash {
		animation: buy-flash 0.45s ease-out;
	}

	@keyframes buy-flash {
		0% {
			box-shadow: 0 0 0 0 var(--green);
			transform: scale(0.98);
		}
		100% {
			box-shadow: 0 0 0 10px transparent;
			transform: scale(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.flash {
			animation: none;
			outline: 3px solid var(--green);
		}
	}
</style>
