<script module lang="ts">
	// Everything a card needs to render, so Level Up and upgrades share one template
	export interface CardModel {
		id: string;
		name: string;
		level: string;
		effect: string;
		total: string | null;
		// Compact text for the pill; costFull (when it differs) is the title and aria text
		cost: string;
		costFull?: string;
		affordable: boolean;
		maxed: boolean;
		// Level Up at the level cap: inert like a maxed card, but styled apart from MAX
		capped?: boolean;
		label: string;
		onSelect: () => void;
		onBuy: () => void;
	}
</script>

<script lang="ts">
	import { cardTapAction, MAX_LEVEL_LABEL } from '#lib/utils/upgrade-display.ts';

	interface Props {
		// The buyable card. Omit for a preview tile
		card?: CardModel;
		selected?: boolean;
		// Brief highlight after a tap-to-buy
		flash?: boolean;
		tapToBuy?: boolean;
		// Greyed, inert look-ahead tile (next level's upgrades) instead of a buyable card
		preview?: { name: string; label: string };
	}

	let { card, selected = false, flash = false, tapToBuy = false, preview }: Props = $props();

	// Tap-to-buy: affordable cards buy at once; unaffordable/maxed bodies do nothing (the strip opens details)
	function handleTap() {
		if (!card) return;
		const action = cardTapAction(tapToBuy, card.affordable, card.maxed);
		if (action === 'buy') card.onBuy();
		else if (action === 'details') card.onSelect();
	}
</script>

{#if preview}
	<!-- Not a button: nothing to buy or select, just a look ahead -->
	<div class="card preview">
		<div class="preview-body">
			<span class="upgrade-name">{preview.name}</span>
			<span class="preview-label">{preview.label}</span>
		</div>
	</div>
{:else if card}
	{@const c = card}
	<div
		class="card"
		class:selected
		class:affordable={c.affordable}
		class:maxed={c.maxed}
		class:capped={c.capped}
		class:unaffordable={!c.affordable && !c.maxed}
		class:flash
		class:has-strip={tapToBuy}
	>
		<button
			class="upgrade-btn"
			class:inert={tapToBuy && !c.affordable}
			onclick={handleTap}
			aria-disabled={tapToBuy && !c.affordable ? 'true' : undefined}
			aria-label={!tapToBuy
				? `details for ${c.label}. ${c.effect}`
				: c.affordable
					? `buy ${c.label}. ${c.effect}`
					: `${c.name}, ${c.maxed ? 'maxed' : "can't afford yet"}`}
		>
			<span class="upgrade-name" class:wide={!c.level}>{c.name}</span>
			{#if c.level}<span class="upgrade-level">{c.level}</span>{/if}
			<span class="upgrade-foot">
				<span class="upgrade-benefit">
					{c.effect}{#if c.total}<span class="upgrade-total">{c.total}</span>{/if}
				</span>
				{#if c.capped}
					<span class="upgrade-cost max-badge capped-badge">{MAX_LEVEL_LABEL}</span>
				{:else if c.maxed}
					<span class="upgrade-cost max-badge">max</span>
				{:else}
					<span class="upgrade-cost" title="{c.costFull ?? c.cost} EXP">{c.cost} EXP</span>
				{/if}
			</span>
		</button>
		{#if tapToBuy}
			<button class="details-strip" onclick={c.onSelect} aria-label="details for {c.name}">
				tap for details
			</button>
		{/if}
	</div>
{/if}

<style>
	/* Compact card: wrapper owns border/state, the main button fills it */
	.card {
		display: flex;
		min-height: 4rem;
		/* Lets a narrow card rearrange itself (see the @container rule below) */
		container-type: inline-size;
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		overflow: hidden;
		transition:
			background-color 0.2s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}

	.upgrade-btn {
		flex: 1;
		min-width: 0;
		display: grid;
		/* min-content: names wrap between words, never mid-word ("Disciplin/e") */
		grid-template-columns: minmax(min-content, 1fr) auto;
		grid-template-areas:
			'name level'
			'foot foot';
		align-items: start;
		gap: 0.25rem 0.35rem;
		padding: 0.5rem 0.55rem;
		text-align: left;
		color: inherit;
		background: transparent;
		border: none;
		font-family: var(--font-data);
		font-weight: 300;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.upgrade-name {
		grid-area: name;
		font-size: 0.8em;
		font-weight: 400;
		line-height: 1.2;
	}

	.upgrade-name.wide {
		grid-column: 1 / -1;
	}

	.upgrade-level {
		grid-area: level;
		justify-self: end;
		font-size: 0.75em;
		opacity: 0.8;
		white-space: nowrap;
	}

	/* Effect text and cost pill share a wrapping row: when the pill doesn't fit beside the
	   effect's longest word (any card width, any pill length) it drops to its own line instead
	   of being clipped by the card's border. */
	.upgrade-foot {
		grid-area: foot;
		align-self: end;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.25rem 0.35rem;
	}

	.upgrade-benefit {
		flex: 1 1 5rem;
		font-size: 0.75em;
		color: var(--green);
		line-height: 1.25;
	}

	.upgrade-total {
		display: block;
		opacity: 0.75;
	}

	.upgrade-cost {
		flex: 0 0 auto;
		margin-left: auto;
		font-size: 0.8em;
		font-weight: 400;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	/* A card under ~180px (phones, and 16px-root desktop columns at ~171px) can't fit a long
	   name beside "lv 8/10": the name may hyphenate ("Compre-hension"), so nothing spills. */
	@container (max-width: 178px) {
		.upgrade-name {
			hyphens: auto;
		}
	}

	/* Tap mode: body on top, full-width details strip below */
	.card.has-strip {
		flex-direction: column;
	}

	.upgrade-btn.inert {
		cursor: default;
	}

	.details-strip {
		flex: 0 0 auto;
		min-height: 32px;
		padding: 0 0.5rem;
		color: var(--text);
		background: transparent;
		border: none;
		border-top: 1px solid color-mix(in srgb, var(--text) 40%, transparent);
		font-family: var(--font-data);
		font-size: 0.7rem;
		opacity: 0.8;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	/* States */
	.card.affordable {
		border-color: var(--green);
	}

	.card.affordable .upgrade-cost {
		background-color: var(--green);
		color: var(--alt-bg);
	}

	.card.unaffordable {
		opacity: 0.6;
	}

	.card.unaffordable .upgrade-cost {
		color: var(--text);
		opacity: 0.7;
	}

	.card.maxed {
		border-color: var(--yellow);
	}

	.max-badge {
		background-color: transparent;
		color: var(--text);
		border: 1px solid var(--yellow);
		letter-spacing: 0.05em;
	}

	/* Level cap: accent, not the yellow of a maxed upgrade, so "can't go higher" reads apart */
	.card.capped {
		border-color: var(--accent);
	}

	.capped-badge {
		border-color: var(--accent);
		color: var(--accent);
	}

	/* Next-level preview: greyed and inert, no green, no pulse (0003) */
	.card.preview {
		border-style: dashed;
		opacity: 0.45;
		cursor: default;
	}

	.preview-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.25rem;
		padding: 0.5rem 0.55rem;
		font-family: var(--font-data);
		font-weight: 300;
	}

	.preview-label {
		font-size: 0.7em;
		opacity: 0.8;
	}

	.card.selected {
		background-color: var(--text);
		border-color: var(--text);
		color: var(--alt-bg);
		opacity: 1;
	}

	.card.selected .upgrade-benefit,
	.card.selected .details-strip {
		color: var(--alt-bg);
	}

	/* The selected card's background is --text, so an unaffordable cost pill or a "max" badge
	   in --text would vanish into it. The affordable pill keeps its green. */
	.card.selected.unaffordable .upgrade-cost,
	.card.selected .max-badge:not(.capped-badge) {
		color: var(--alt-bg);
	}

	@media (hover: hover) {
		.card:not(.selected):not(:has(.inert)):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}

		.upgrade-btn:not(.inert):hover,
		.details-strip:hover {
			filter: brightness(1.1);
		}
	}

	/* Brief feedback for tap-to-buy */
	.card.flash {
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
		.card.flash {
			animation: none;
			outline: 3px solid var(--green);
		}
	}
</style>
