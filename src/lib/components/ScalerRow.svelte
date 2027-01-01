<script lang="ts">
	import { Lock } from '@lucide/svelte';
	import type { ApScalerView } from '#lib/managers/adventure-manager.ts';
	import { formatValue, COST_PILL } from '#lib/utils/format.ts';
	import { scalerOpenNote, scalerNextEffect } from '#lib/utils/ap-display.ts';

	interface Props {
		scaler: ApScalerView;
		flash?: boolean;
		onbuy: () => void;
	}

	let { scaler, flash = false, onbuy }: Props = $props();

	function tap() {
		if (scaler.affordable) onbuy();
	}

	const nextEffect = $derived(scalerNextEffect(scaler.id, scaler.level));
</script>

<button
	class="scaler"
	class:affordable={scaler.affordable}
	class:closed={!scaler.open}
	class:unaffordable={scaler.open && !scaler.affordable}
	class:flash
	onclick={tap}
	aria-disabled={!scaler.affordable}
	aria-label="{scaler.name}, level {scaler.level}, {scaler.description} {scaler.open
		? `next level costs ${formatValue(scaler.nextCost)} AP`
		: `locked, next level costs ${formatValue(scaler.nextCost)} AP`}"
>
	<span class="top">
		<span class="name">{scaler.name}</span>
		<span class="level">lv {scaler.level}</span>
	</span>
	<span class="desc">{scaler.description}</span>
	{#if nextEffect}<span class="next">{nextEffect}</span>{/if}
	<span class="cost">
		<span class="pill" class:preview={!scaler.open} title="{formatValue(scaler.nextCost)} AP">
			{formatValue(scaler.nextCost, COST_PILL)} AP
		</span>
		{#if !scaler.open}
			<span class="why">
				<Lock size={14} aria-hidden="true" /><span class="note">
					{scalerOpenNote(scaler.opens, scaler.progress)}
				</span>
			</span>
		{/if}
	</span>
</button>

<style>
	.scaler {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		width: 100%;
		padding: 0.6rem 0.75rem;
		text-align: left;
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		font-family: var(--font-data);
		font-size: 0.85rem;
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
		gap: 0.5rem;
	}

	.name {
		font-weight: 700;
	}

	.desc {
		font-size: 0.75rem;
		line-height: 1.3;
	}

	.level {
		opacity: 0.8;
		white-space: nowrap;
	}

	.note {
		font-size: 0.75rem;
	}

	.next {
		font-size: 0.75rem;
		opacity: 0.85;
	}

	.cost {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.5rem;
		margin-top: auto;
		font-size: 0.8rem;
	}

	.pill {
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	/* A locked scaler's price is a preview: outlined, beside its unlock condition */
	.preview {
		border: 1px solid currentColor;
	}

	.why {
		display: inline-flex;
		align-items: flex-start;
		gap: 0.25rem;
	}

	.why :global(svg) {
		flex: none;
		margin-top: 0.1rem;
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

	/* Dashed + lock glyph: the shape says locked, not just the fade (0003 rule 5) */
	.closed {
		border-style: dashed;
		opacity: 0.75;
		cursor: default;
	}

	@media (hover: hover) {
		.affordable:hover {
			background-color: color-mix(in srgb, var(--green) 15%, var(--alt-bg));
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
