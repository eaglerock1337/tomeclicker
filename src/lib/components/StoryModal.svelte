<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import type { StoryEntry } from '#lib/managers/story-manager.ts';
	import {
		INTERLUDE_BUTTON_DELAY_MS,
		INTERLUDE_LINE_MIN_MS,
		INTERLUDE_LINE_MS_PER_CHAR,
		STORY_BUTTON_DELAY_MS
	} from '#lib/constants/game.ts';

	/**
	 * Story Modal Component
	 *
	 * Displays story entry popups with:
	 * - JetBrains Mono fixed-width font
	 * - A delay before "Add to Journal" button appears
	 * - Smooth fade-in animations
	 * - No game pause (modal is non-blocking)
	 * - Act interludes (0019): the entry's lines fade in one after another, each
	 *   after a reading time or at once on a tap; the button follows the last line.
	 *   Reduced motion shows every line at once
	 * - A repeat after a retreat (0026): every line at once, and a shorter delay
	 * - The retreat scene plays over a blank screen, which fades out to the game
	 */

	interface Props {
		entry: StoryEntry;
		playerName?: string;
		/** The button's delay when the entry is a repeat (0026) */
		repeatDelay?: number;
		onAcknowledge: (entryId: string) => void;
	}

	let { entry, playerName = 'A Stranger', repeatDelay = 0, onAcknowledge }: Props = $props();

	// Read once, like the lines below: the modal is keyed to one entry
	const isRepeat = untrack(() => entry.repeat) ?? false;
	const curtain = untrack(() => entry.interlude?.curtain) ?? false;

	// State. A button with no delay is there from the first frame
	let showButton = $state(untrack(() => isRepeat && repeatDelay === 0));
	let modalElement = $state<HTMLDivElement>();
	let contentElement = $state<HTMLDivElement>();

	// An interlude's cutscene lines; an ordinary entry has none. Read once: the
	// modal is keyed to one entry for its whole life
	const lines = untrack(() => entry.lines) ?? [];
	const isCutscene = lines.length > 0;
	const reducedMotion =
		typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	const playsLines = isCutscene && !reducedMotion && !isRepeat;

	// The curtain falls quickly, so the reset game barely shows, and lifts slowly
	const CURTAIN_IN_MS = 300;
	const CURTAIN_OUT_MS = 1500;

	// How many lines are on the card so far
	let shown = $state(playsLines ? 1 : lines.length);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** How long a line stays the newest before the next one fades in */
	function readingTime(line: string): number {
		return Math.max(INTERLUDE_LINE_MIN_MS, line.length * INTERLUDE_LINE_MS_PER_CHAR);
	}

	/** Waits for the next step: the next line, or the button once every line is shown */
	function schedule() {
		clearTimeout(timer);
		if (shown < lines.length) {
			timer = setTimeout(showNextLine, readingTime(lines[shown - 1]));
		} else {
			const delay = isRepeat
				? repeatDelay
				: playsLines
					? INTERLUDE_BUTTON_DELAY_MS
					: STORY_BUTTON_DELAY_MS;
			timer = setTimeout(() => {
				showButton = true;
			}, delay);
		}
	}

	async function showNextLine() {
		if (shown >= lines.length) return;
		shown++;
		schedule();
		// On a short screen the card scrolls: keep the newest line in view
		await tick();
		const newest = contentElement?.querySelector('.story-line:last-child');
		newest?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
	}

	/** A tap on the card shows the next line now, instead of waiting */
	function handleCardClick(event: MouseEvent) {
		if ((event.target as HTMLElement).closest('button')) return;
		void showNextLine();
	}

	onMount(() => {
		schedule();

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
		// A key still held from the game must not dismiss a button that shows at once
		if (event.repeat) return;
		// Enter/Space shows the next cutscene line, then dismisses once the button is visible
		if (event.key === 'Enter' || event.key === ' ') {
			if (shown < lines.length) {
				event.preventDefault();
				void showNextLine();
			} else if (showButton) {
				event.preventDefault();
				handleDismiss();
			}
		}
		// Escape key always dismisses
		if (event.key === 'Escape') {
			event.preventDefault();
			handleDismiss();
		}
	}
</script>

<!-- Modal Container (no dimmed backdrop, except the retreat scene's curtain) -->
<div
	class="modal-container"
	class:curtain
	in:fade|global={{ duration: curtain && !reducedMotion ? CURTAIN_IN_MS : 0 }}
	out:fade|global={{ duration: curtain && !reducedMotion ? CURTAIN_OUT_MS : 0 }}
	role="dialog"
	aria-modal="true"
	aria-label="story"
	aria-describedby="story-text"
	bind:this={modalElement}
	tabindex="-1"
	onkeydown={handleKeydown}
>
	<!-- Modal Card. A tap shows the next cutscene line; keyboard users have Enter/Space -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="modal-card" onclick={handleCardClick}>
		<!-- Story Text -->
		<div class="modal-content" bind:this={contentElement}>
			{#if isCutscene}
				<div id="story-text" class="story-text story-lines" aria-live="polite">
					{#each lines.slice(0, shown) as line, i (i)}
						<p class="story-line" in:fade={{ duration: 800 }}>{interpolateText(line)}</p>
					{/each}
				</div>
			{:else}
				<p id="story-text" class="story-text">
					{interpolateText(entry.text)}
				</p>
			{/if}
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

	/* The retreat scene covers the whole game: he is asleep */
	.curtain {
		top: 0;
		bottom: 0;
		background: var(--bg);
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

	/* Cutscene: the lines stack as they arrive. The block is centred while it
	   fits; once it outgrows the card it scrolls, and margin auto keeps the top
	   reachable (plain centring would clip it) */
	.story-lines {
		margin: auto 0;
	}

	.story-line {
		margin: 0;
	}

	.story-line + .story-line {
		margin-top: 1.25em;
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
