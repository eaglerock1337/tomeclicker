<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Requirements from '#lib/components/Requirements.svelte';

	/**
	 * A page that waits on a checklist: adventure before it unlocks, and retreat. One layout,
	 * so the two read the same: what the character thinks, what's needed, then the button.
	 */
	interface Props extends ComponentProps<typeof Requirements> {
		intro: string;
		/** The character's line on where things stand, under the checklist */
		note?: string;
		/** The checklist is done: the note turns green */
		ready?: boolean;
		/** The button can be used now and the nav says so: it moves into the green box (0003) */
		actionable?: boolean;
		/** The button, when there is one */
		children?: Snippet;
	}

	let { intro, note, ready = false, actionable = false, children, ...checklist }: Props = $props();
</script>

<div class="gate">
	<p class="voice intro">{intro}</p>
	<section class="checklist">
		<h2>requirements</h2>
		<Requirements {...checklist} />
	</section>
	{#if note}
		<div class="voice note" class:ready data-cue-box={actionable ? 'green' : undefined}>
			<p>{note}</p>
			{#if actionable}{@render children?.()}{/if}
		</div>
	{/if}
	{#if !actionable || !note}{@render children?.()}{/if}
</div>

<style>
	.gate {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: var(--width-text);
		margin: 0 auto;
	}

	/* Fixed width, in a box (operator, 2026-12-24): Lato at its light weight on the bare
	   page read as leftover text */
	.voice {
		margin: 0;
		padding: 1rem 1.125rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-left-width: 4px;
		border-radius: 8px;
		color: var(--text);
		font-family: var(--font-data);
		font-size: 0.9rem;
		font-weight: 400;
		line-height: 1.6;
	}

	.note {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.note p {
		margin: 0;
	}

	.note.ready {
		border-color: var(--green);
		color: var(--green);
	}

	.checklist {
		padding: 1rem 1.125rem 1.125rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
	}

	h2 {
		margin: 0 0 0.875rem;
		color: var(--text);
		font-family: var(--font-data);
		font-size: 1rem;
		font-weight: 400;
	}

	/* Phones: tight enough that the button shares the first screen with the checklist */
	@media (max-width: 768px) {
		.gate {
			gap: 0.75rem;
		}

		.voice {
			padding: 0.625rem 0.75rem;
			font-size: 0.8rem;
			line-height: 1.5;
		}

		.checklist {
			padding: 0.625rem 0.75rem 0.875rem;
		}

		h2 {
			margin-bottom: 0.5rem;
		}
	}
</style>
