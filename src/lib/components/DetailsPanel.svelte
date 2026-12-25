<script lang="ts">
	import type { Snippet } from 'svelte';

	// The details pane: a sticky sidebar card on desktop, a bottom sheet above the navbar on
	// phones (under 1024px). The page decides what goes in it, so the upgrades page, the AP
	// grid and the bestiary can share one shell.
	interface Props {
		// Heading. null/undefined shows the empty prompt (and hides the sheet on mobile)
		title?: string | null;
		// Shown when there is no title; the sheet stays hidden on phones
		emptyText?: string;
		// Close button, visible on the mobile sheet only. On desktop the page deselects by tapping
		// the selected item again
		onclose?: () => void;
		// Body: put text paragraphs here (.description, .effect, .cost, .level get the panel's type)
		children?: Snippet;
		// Footer: the buy button on desktop, a column to the right of the body on mobile
		actions?: Snippet;
		// For prose. On phones the text takes the width, the close button sits beside it and the
		// actions run along the bottom; only the text scrolls, so both stay in reach
		reading?: boolean;
		// The cue box (app.css): set while the panel holds something a nav badge is about
		cue?: 'green' | 'blue';
	}

	let {
		title = null,
		emptyText = 'select an upgrade to view details',
		onclose,
		children,
		actions,
		reading = false,
		cue
	}: Props = $props();
</script>

<div class="upgrade-details" class:reading data-cue-box={cue}>
	{#if title != null}
		<div class="details-header">
			<h2>{title}</h2>
			<button class="close-btn" onclick={() => onclose?.()} aria-label="close"> × </button>
		</div>

		<div class="details-body">
			<div class="details-content">
				{@render children?.()}
			</div>

			{#if actions}
				<div class="details-actions">
					{@render actions()}
				</div>
			{/if}
		</div>
	{:else}
		<p class="select-prompt">{emptyText}</p>
	{/if}
</div>

<style>
	h2 {
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin-bottom: 0.5rem;
	}

	.details-content :global(.description) {
		font-style: italic;
		margin-bottom: 1rem;
		opacity: 0.9;
	}

	.details-content :global(.effect),
	.details-content :global(.cost),
	.details-content :global(.level) {
		margin-bottom: 0.5rem;
	}

	.select-prompt {
		text-align: center;
		opacity: 0.7;
		font-style: italic;
	}

	.details-actions :global(.purchase-btn) {
		color: var(--alt-bg);
		background-color: var(--green);
		font-family: var(--font-data);
		font-weight: 400;
		font-size: 1.1em;
		padding: 0.8rem 2rem;
		border: 2px solid var(--green);
		border-radius: 10px;
		cursor: pointer;
		width: 100%;
		margin-top: 1rem;
		transition:
			background-color 0.2s ease,
			color 0.2s ease,
			border-color 0.2s ease;
	}

	/* Blue: this button clears something to read, it is no benefit (0003) */
	.details-actions :global(.purchase-btn.read-btn) {
		color: var(--on-blue);
		background-color: var(--blue);
		border-color: var(--blue);
	}

	.details-actions :global(.purchase-btn:disabled) {
		background-color: var(--alt-bg);
		color: var(--text);
		border-color: var(--text);
		opacity: 0.6;
		cursor: not-allowed;
	}

	@media (hover: hover) {
		.details-actions :global(.purchase-btn:not(:disabled):hover) {
			background-color: var(--text);
			color: var(--bg);
			border-color: var(--text);
		}
	}

	.upgrade-details {
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 1.5rem;
		text-align: left;
		display: flex;
		flex-direction: column;
		position: relative;
	}

	.details-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	/* Its page hides the heading, so the header is empty on wide screens */
	.reading .details-header {
		margin-bottom: 0;
	}

	.close-btn {
		display: none; /* Hidden by default on desktop */
	}

	.details-body {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.details-content {
		flex: 1;
		overflow-y: auto;
	}

	.details-actions {
		flex-shrink: 0;
		padding-top: 1rem;
		border-top: 2px solid var(--text);
		background-color: var(--alt-bg);
	}

	/* Mobile: Make details panel overlay just above navbar */
	@media (max-width: 1023px) {
		.upgrade-details {
			position: fixed;
			left: 0.5rem;
			right: 0.5rem;
			bottom: 180px; /* Well above navbar (allows for 2 rows + gap) */
			height: auto;
			max-height: 45vh; /* room for per-level and total lines without scrolling */
			border-radius: 10px;
			border: 2px solid var(--text);
			box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
			z-index: 100;
			margin: 0;
			padding: 1rem;
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
			overflow-y: auto;
			-webkit-overflow-scrolling: touch;
		}

		/* Hide panel on mobile when nothing is selected */
		.upgrade-details:has(.select-prompt) {
			display: none;
		}

		.details-header {
			margin-bottom: 0;
		}

		.close-btn {
			display: flex;
			flex-shrink: 0;
			width: 28px;
			height: 28px;
			background-color: transparent;
			color: var(--text);
			border: none;
			border-radius: 5px;
			font-size: 1.6rem;
			line-height: 1;
			cursor: pointer;
			padding: 0;
			align-items: center;
			justify-content: center;
			transition: background-color 0.2s ease;
		}

		@media (hover: hover) {
			.close-btn:hover {
				background-color: var(--text);
				color: var(--bg);
			}
		}

		.close-btn:active {
			transform: scale(0.95);
		}

		.details-body {
			display: flex;
			flex-direction: row;
			gap: 0.75rem;
			align-items: stretch;
		}

		.details-content {
			flex: 1;
			overflow-y: visible;
			padding: 0;
			margin: 0;
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
		}

		.details-actions {
			flex: 0 0 auto;
			width: 120px;
			padding: 0;
			border-top: none;
			background-color: transparent;
			display: flex;
			align-items: center;
		}

		.details-actions :global(.purchase-btn) {
			width: 100%;
			margin-top: 0;
			padding: 1rem 0.5rem;
			font-size: 0.9rem;
			white-space: normal;
			word-wrap: break-word;
		}

		.details-header h2 {
			font-size: 1rem;
			margin: 0;
			font-weight: 400;
			flex: 1;
		}

		.details-content :global(.description) {
			font-size: 0.8rem;
			margin-bottom: 0.25rem;
			opacity: 0.8;
		}

		.details-content :global(.effect),
		.details-content :global(.cost),
		.details-content :global(.level) {
			font-size: 0.75rem;
			margin-bottom: 0.15rem;
			line-height: 1.3;
		}

		.details-content :global(p) {
			margin: 0;
		}
	}

	/* Extra small screens - even more compact */
	@media (max-width: 480px) {
		.upgrade-details {
			padding: 0.6rem;
			gap: 0.4rem;
		}

		.details-actions {
			width: 100px;
		}

		.details-actions :global(.purchase-btn) {
			padding: 0.75rem 0.4rem;
			font-size: 0.8rem;
		}

		.details-header h2 {
			font-size: 0.9rem;
		}

		.details-content :global(.description) {
			font-size: 0.75rem;
		}

		.details-content :global(.effect),
		.details-content :global(.cost),
		.details-content :global(.level) {
			font-size: 0.7rem;
		}
	}

	@media (max-width: 1023px) {
		.reading {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-rows: minmax(0, 1fr) auto;
			gap: 0.5rem;
			overflow: hidden;
		}

		.reading .details-body {
			display: contents;
		}

		.reading .details-header {
			grid-area: 1 / 2;
			align-self: start;
		}

		.reading .close-btn {
			/* A full-size tap target, pulled into the padding so it takes little width from the text */
			width: 44px;
			height: 44px;
			margin: -0.4rem -0.4rem 0 0;
		}

		.reading .details-content {
			grid-area: 1 / 1;
			min-height: 0;
			display: block;
			overflow-y: auto;
			-webkit-overflow-scrolling: touch;
		}

		.reading .details-actions {
			grid-area: 2 / 1 / auto / span 2;
			width: auto;
		}

		.reading .details-actions :global(.purchase-btn) {
			padding: 0.7rem;
			font-size: 0.9rem;
		}
	}

	/* Never taller than the window minus the page chrome, so the action button stays reachable
	   on short windows; it scrolls inside instead. The parent sets --details-offset to add
	   whatever sits above the panel (the upgrades toggles). --zoom: see utils/desktop-zoom.ts */
	@media (min-width: 1024px) {
		.upgrade-details {
			max-height: calc(100dvh / var(--zoom, 1) - var(--details-offset, 15rem));
			overflow-y: auto;
		}
	}
</style>
