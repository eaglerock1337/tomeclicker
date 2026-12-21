<script lang="ts">
	import { Ban, Lock } from '@lucide/svelte';
	import type { ApCellView } from '#lib/managers/adventure-manager.ts';
	import { formatValue, COST_PILL } from '#lib/utils/format.ts';
	import { cellStatusNote } from '#lib/utils/ap-display.ts';

	interface Props {
		cell: ApCellView;
		flash?: boolean;
		/** Whether the retreat has been named yet (0021 §1) */
		retreatNamed?: boolean;
		onbuy: () => void;
	}

	let { cell, flash = false, retreatNamed = false, onbuy }: Props = $props();

	// AD-style: the face says everything, and a click buys when it can
	function tap() {
		if (cell.affordable) onbuy();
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
	const note = $derived(cellStatusNote(cell.status, retreatNamed));
</script>

<button
	class="cell {look}"
	class:flash
	onclick={tap}
	aria-disabled={!cell.affordable}
	aria-label="{cell.name}, level {cell.level} of {cell.maxLevel}, {cell.description} {cell.status ===
	'maxed'
		? 'maxed'
		: cell.status === 'excluded'
			? (note ?? 'excluded')
			: `${cell.status === 'locked' ? 'locked, ' : ''}next level costs ${formatValue(cell.nextCost ?? 0)} AP`}"
>
	<span class="top">
		<span class="name">{cell.name}</span>
		<span class="level">{cell.level}/{cell.maxLevel}</span>
	</span>
	<span class="desc">{cell.description}</span>
	<span class="foot">
		{#if cell.status === 'locked'}
			<span class="pill preview" title="{formatValue(cell.nextCost ?? 0)} AP">
				{formatValue(cell.nextCost ?? 0, COST_PILL)} AP
			</span>
			<span class="why"><Lock size={14} aria-hidden="true" />{note}</span>
		{:else if cell.status === 'excluded'}
			<Ban size={14} aria-hidden="true" />
			<span class="why">{note}</span>
		{:else if cell.status === 'maxed'}
			<span class="pill">maxed</span>
		{:else}
			<span class="pill" title="{formatValue(cell.nextCost ?? 0)} AP">
				{formatValue(cell.nextCost ?? 0, COST_PILL)} AP
			</span>
		{/if}
	</span>
</button>

<style>
	.cell {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		width: 100%;
		min-width: 0;
		min-height: 5rem;
		padding: 0.45rem;
		text-align: left;
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		font-family: var(--font-data);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 0.2s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.3rem;
	}

	.name {
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.level {
		font-size: 0.7rem;
		opacity: 0.8;
		white-space: nowrap;
	}

	.desc {
		flex: 1;
		font-size: 0.7rem;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.65rem;
		line-height: 1.2;
	}

	.foot :global(svg) {
		flex: none;
	}

	.why {
		display: inline-flex;
		align-items: flex-start;
		gap: 0.25rem;
		opacity: 0.9;
	}

	/* A locked cell's price is a preview, not an offer: outlined rather than filled */
	.preview {
		border: 1px solid currentColor;
	}

	.pill {
		padding: 0 0.4rem;
		border-radius: 999px;
		white-space: nowrap;
		font-size: 0.75rem;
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
		cursor: default;
	}

	.maxed {
		border-color: var(--yellow);
		cursor: default;
	}

	.maxed .pill {
		border: 1px solid var(--yellow);
	}

	/* Locked and excluded stay visible so the whole grid can be planned, but dashed and
	   faded, each with its own glyph so colour is never the only cue (0003 rule 5) */
	.locked,
	.excluded {
		border-style: dashed;
		opacity: 0.75;
		cursor: default;
	}

	.excluded {
		background-image: repeating-linear-gradient(
			135deg,
			transparent 0 6px,
			color-mix(in srgb, var(--text) 12%, transparent) 6px 8px
		);
	}

	@media (hover: hover) {
		.affordable:hover {
			background-color: color-mix(in srgb, var(--green) 15%, var(--alt-bg));
		}
	}

	@media (min-width: 1024px) {
		.cell {
			padding: 0.6rem;
		}

		.name {
			font-size: 0.85rem;
		}

		.level,
		.desc {
			font-size: 0.75rem;
		}

		.foot {
			font-size: 0.7rem;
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
