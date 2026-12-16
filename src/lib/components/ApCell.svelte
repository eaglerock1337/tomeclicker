<script lang="ts">
	import { Ban, Lock } from '@lucide/svelte';
	import type { ApCellView } from '#lib/managers/adventure-manager.ts';
	import { formatCompact } from '#lib/utils/format.ts';

	interface Props {
		cell: ApCellView;
		selected?: boolean;
		flash?: boolean;
		// With tap to buy, an affordable cell buys at once
		tapToBuy?: boolean;
		onselect: () => void;
		onbuy: () => void;
	}

	let {
		cell,
		selected = false,
		flash = false,
		tapToBuy = false,
		onselect,
		onbuy
	}: Props = $props();

	function tap() {
		if (tapToBuy && cell.affordable) onbuy();
		else onselect();
	}

	const look = $derived(
		cell.status === 'maxed'
			? 'maxed'
			: cell.status === 'open'
				? cell.affordable
					? 'affordable'
					: 'unaffordable'
				: cell.status
	);
</script>

<button
	class="cell {look}"
	class:selected
	class:flash
	onclick={tap}
	aria-label="{cell.name}, level {cell.level} of {cell.maxLevel}, {cell.status === 'maxed'
		? 'maxed'
		: cell.status === 'open'
			? `next level costs ${formatCompact(cell.nextCost ?? 0, 1)} AP`
			: cell.status}"
>
	<span class="name">{cell.name}</span>
	<span class="foot">
		<span class="level">{cell.level}/{cell.maxLevel}</span>
		{#if cell.status === 'locked'}
			<Lock size={14} aria-hidden="true" />
		{:else if cell.status === 'excluded'}
			<Ban size={14} aria-hidden="true" />
		{:else if cell.status === 'maxed'}
			<span class="pill">max</span>
		{:else}
			<span class="pill">{formatCompact(cell.nextCost ?? 0, 1)}</span>
		{/if}
	</span>
</button>

<style>
	.cell {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.3rem;
		width: 100%;
		min-width: 0;
		min-height: 4.5rem;
		padding: 0.4rem;
		text-align: left;
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		font-family:
			JetBrains Mono,
			monospace;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 0.2s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}

	.name {
		font-size: 0.7rem;
		line-height: 1.2;
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	.foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.65rem;
	}

	.level {
		opacity: 0.8;
	}

	.pill {
		padding: 0 0.35rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	.affordable {
		border-color: var(--green);
	}

	.affordable .pill {
		background-color: var(--green);
		color: var(--alt-bg);
	}

	.unaffordable {
		opacity: 0.6;
	}

	.maxed {
		border-color: var(--yellow);
	}

	.maxed .pill {
		border: 1px solid var(--yellow);
	}

	/* Locked and excluded stay visible so the whole grid can be planned, but dashed and
	   faded, each with its own glyph so colour is never the only cue (0003 rule 5) */
	.locked,
	.excluded {
		border-style: dashed;
		opacity: 0.45;
	}

	.excluded {
		background-image: repeating-linear-gradient(
			135deg,
			transparent 0 6px,
			color-mix(in srgb, var(--text) 12%, transparent) 6px 8px
		);
	}

	.selected {
		background-color: var(--text);
		border-color: var(--text);
		color: var(--alt-bg);
		opacity: 1;
	}

	.selected.unaffordable .pill,
	.selected.maxed .pill {
		color: var(--alt-bg);
	}

	@media (hover: hover) {
		.cell:not(.selected):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}
	}

	@media (min-width: 1024px) {
		.cell {
			min-height: 5.5rem;
			padding: 0.55rem;
		}

		.name {
			font-size: 0.8rem;
		}

		.foot {
			font-size: 0.75rem;
		}
	}

	.flash {
		animation: buy-flash 0.45s ease-out;
	}

	@keyframes buy-flash {
		0% {
			box-shadow: 0 0 0 0 var(--green);
			transform: scale(0.96);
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
