<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import type { StoryEntry } from '#lib/managers/story-manager.ts';

	/**
	 * Story Modal Component
	 *
	 * Displays story entry popups with:
	 * - JetBrains Mono fixed-width font
	 * - 3-second delay before "Add to Journal" button appears
	 * - Smooth fade-in animations
	 * - No game pause (modal is non-blocking)
	 */

	interface Props {
		entry: StoryEntry;
		playerName?: string;
		onAcknowledge: (entryId: string) => void;
	}

	let { entry, playerName = 'A Stranger', onAcknowledge }: Props = $props();

	// State
	let showButton = $state(false);
	let modalElement = $state<HTMLDivElement>();

	// Button delay timer (3 seconds)
	const BUTTON_DELAY_MS = 3000;

	onMount(() => {
		// Start button delay timer
		const timer = setTimeout(() => {
			showButton = true;
		}, BUTTON_DELAY_MS);

		// Focus the modal for accessibility
		modalElement?.focus();

		return () => {
			clearTimeout(timer);
		};
	});

	/**
	 * Interpolate player name into story text
	 */
	function interpolateText(text: string): string {
		return text.replace(/<adventurer-name>/g, playerName);
	}

	/**
	 * Handle button click - dismiss modal (don't acknowledge yet)
	 * Entry stays unread until viewed in journal
	 */
	function handleDismiss() {
		onAcknowledge(entry.id);
	}

	/**
	 * Handle keyboard shortcuts
	 */
	function handleKeydown(event: KeyboardEvent) {
		// Only allow Enter/Space if button is visible
		if (showButton && (event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			handleDismiss();
		}
		// Escape key always dismisses
		if (event.key === 'Escape') {
			event.preventDefault();
			handleDismiss();
		}
	}
</script>

<!-- Modal Container (no dimmed backdrop) -->
<div
	class="modal-container"
	role="dialog"
	aria-modal="true"
	aria-describedby="story-text"
	bind:this={modalElement}
	tabindex="-1"
	onkeydown={handleKeydown}
>
	<!-- Modal Card -->
	<div class="modal-card">
		<!-- Story Text -->
		<div class="modal-content">
			<p id="story-text" class="story-text">
				{interpolateText(entry.text)}
			</p>
		</div>

		<!-- Button container - always reserves space -->
		<div class="button-container">
			{#if showButton}
				<button class="dismiss-button" onclick={handleDismiss} transition:fade>
					add to journal
				</button>
			{/if}
		</div>
	</div>
</div>

<style>
	/* Modal Container - no dark backdrop, positions within main content area */
	.modal-container {
		position: fixed;
		top: 5rem; /* Below header (mobile) */
		left: 0;
		right: 0;
		bottom: 4rem; /* Above navbar */
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 9999;
		/* Vertical padding in vh, not %: percentage padding is measured against the
		   width, so wide windows ate the whole height and left no room for the text */
		padding: clamp(0.5rem, 5vh, 3rem) clamp(1rem, 10vw, 3rem) clamp(1rem, 10vh, 6rem);
		pointer-events: auto; /* Enable clicks on modal */
	}

	/* Focus moves here programmatically so keyboard users land in the dialog; the
	   container isn't a control, so the default ring just draws a stray box */
	.modal-container:focus {
		outline: none;
	}

	/* Modal Card - fills container (60% of content area), capped at max size */
	.modal-card {
		background-color: var(--alt-bg);
		border: 3px solid var(--text);
		border-radius: 12px;
		width: 100%; /* Fill container */
		height: 100%; /* Fill container */
		max-width: 600px;
		max-height: 800px;
		display: flex;
		flex-direction: column;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
		animation: slideUp 0.3s ease-in-out;
		padding: 2.5rem 1rem; /* Narrower horizontal padding for more vertical text */
		touch-action: manipulation; /* Prevent double-tap zoom on button */
	}

	@keyframes slideUp {
		from {
			transform: translateY(20px);
			opacity: 0;
		}
		to {
			transform: translateY(0);
			opacity: 1;
		}
	}

	/* Content area - takes up available space */
	.modal-content {
		flex: 1;
		overflow-y: auto;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 0;
		min-height: 0; /* Allow flex shrink */
	}

	.story-text {
		font-family: 'JetBrains Mono', 'Courier New', monospace;
		font-size: 1.1rem;
		line-height: 1.8;
		color: var(--text);
		margin: 0;
		white-space: pre-wrap;
		word-wrap: break-word;
		text-align: center;
		max-width: 85%; /* Constrain text width to prevent horizontal scrolling */
	}

	/* Button container - always reserves space */
	.button-container {
		flex-shrink: 0;
		min-height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding-top: 1.5rem;
	}

	/* Button - fades in within reserved space */
	.dismiss-button {
		font-family: 'Lato', sans-serif;
		font-size: 1rem;
		font-weight: 600;
		padding: 0.75rem 2rem;
		background-color: var(--blue);
		color: white;
		border: none;
		border-radius: 6px;
		cursor: pointer;
		transition: all 0.2s ease;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
		touch-action: manipulation; /* Prevent double-tap zoom */
		-webkit-tap-highlight-color: rgba(0, 0, 0, 0.1); /* iOS tap feedback */
		user-select: none; /* Prevent text selection on touch */
	}

	/* Desktop hover effects */
	@media (hover: hover) and (pointer: fine) {
		.dismiss-button:hover {
			background-color: color-mix(in srgb, var(--blue) 85%, white);
			transform: translateY(-2px);
			box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
		}
	}

	.dismiss-button:active {
		transform: translateY(0);
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
	}

	/* Mobile responsiveness */
	@media (max-width: 768px) {
		.modal-container {
			top: 5rem; /* Mobile header height */
			bottom: 4rem; /* Mobile navbar height */
		}

		.modal-card {
			padding: 2rem 0.75rem; /* Even narrower on mobile for more vertical text */
		}

		.story-text {
			font-size: 1rem;
			line-height: 1.7;
			max-width: 90%; /* Slightly wider on mobile, still prevent scrolling */
		}
	}

	/* Desktop adjustments */
	@media (min-width: 769px) {
		.modal-container {
			top: 7rem; /* Desktop header height */
			bottom: 4rem; /* Navbar height */
		}

		/* Size to the text instead of filling a tall box; scroll if it can't fit.
		   Wide enough for an 80ch line plus padding, so blurbs take 1-2 lines */
		.modal-card {
			max-width: min(100%, 58rem);
			height: auto;
			min-height: min(100%, 18rem);
			max-height: 100%;
		}

		/* Blurbs run ~125-160 characters: 80ch gives two lines, and is the WCAG 1.4.8
		   line-length limit. Monospace, so 1ch is exactly one glyph */
		.story-text {
			max-width: 80ch;
		}
	}

	/* Short windows: tighter card padding everywhere. Short phones (SE, mini,
	   landscape) keep the mobile header/navbar offsets above */
	@media (max-height: 700px) {
		.modal-card {
			padding: 1.25rem 1rem;
		}

		.button-container {
			padding-top: 0.75rem;
		}
	}

	/* Short desktop windows (landscape laptops, split screens): smaller offsets too */
	@media (max-height: 700px) and (min-width: 769px) {
		.modal-container {
			top: 4rem;
			bottom: 6rem;
		}
	}
</style>
