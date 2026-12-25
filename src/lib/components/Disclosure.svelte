<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ChevronDown } from '@lucide/svelte';

	// The same disclosure the settings cards use (2b): the heading holds the one button, so the
	// section is reachable by heading and operable with Enter and Space. The body stays in the DOM
	// (hidden) so aria-controls always points at something.
	interface Props {
		title: string;
		id: string;
		/** Heading level, to fit the page's outline */
		level?: 2 | 3;
		open?: boolean;
		/** Extra class for the body, so a view can style or find its own */
		bodyClass?: string;
		children: Snippet;
	}

	let { title, id, level = 3, open = $bindable(false), bodyClass = '', children }: Props = $props();
</script>

<svelte:element this={`h${level}`} class="disclosure-head">
	<button
		type="button"
		class="log-toggle"
		aria-expanded={open}
		aria-controls={id}
		onclick={() => (open = !open)}
	>
		<span>{title}</span>
		<span class="chevron" class:open aria-hidden="true"><ChevronDown size={20} /></span>
	</button>
</svelte:element>
<div class="disclosure-body {bodyClass}" {id} hidden={!open}>
	{@render children()}
</div>

<style>
	.disclosure-head {
		margin: 0;
		font-family: var(--font-data);
		font-size: 1.1rem;
		font-weight: 400;
	}

	/* The whole heading row is the target: 44px tall, no tap flash, no double-tap zoom */
	.log-toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 44px;
		margin: 0;
		padding: 0;
		border: none;
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.log-toggle:focus-visible {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
	}

	.chevron {
		display: inline-flex;
		transition: transform 0.2s ease;
	}

	.chevron.open {
		transform: rotate(180deg);
	}

	.disclosure-body {
		max-height: 50vh;
		overflow-y: auto;
	}

	.disclosure-body[hidden] {
		display: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	@media (min-width: 1024px) {
		.disclosure-body {
			max-height: none;
			overflow: visible;
		}
	}
</style>
