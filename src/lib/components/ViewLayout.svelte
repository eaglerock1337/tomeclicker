<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string; // Page title (optional)
		titleLevel?: 1 | 2; // h1 (default) or h2
		titleAlign?: 'left' | 'center'; // Default: 'center'
		maxWidth?: string; // Content max-width (default: '800px')
		noPadding?: boolean; // Disable all padding (for special cases like practice)
		bottomFade?: boolean; // Fade the bottom edge while more content is below (opt-in)
		children: Snippet; // Content slot
	}

	let {
		title,
		titleLevel = 1,
		titleAlign = 'center',
		maxWidth = '800px',
		noPadding = false,
		bottomFade = false,
		children
	}: Props = $props();

	let scroller: HTMLDivElement | undefined = $state();
	let content: HTMLDivElement | undefined = $state();
	let moreBelow = $state(false);

	function updateFade() {
		if (!scroller) return;
		moreBelow = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 1;
	}

	// Content size changes (accordion toggles, new cards) and viewport resizes both
	// move the scroll extent without firing a scroll event, so observe both boxes
	$effect(() => {
		if (!bottomFade || !scroller || !content) return;
		updateFade();
		const observer = new ResizeObserver(updateFade);
		observer.observe(scroller);
		observer.observe(content);
		return () => observer.disconnect();
	});
</script>

<div
	class="view-layout"
	class:no-padding={noPadding}
	bind:this={scroller}
	onscroll={bottomFade ? updateFade : undefined}
>
	{#if title}
		{#if titleLevel === 1}
			<h1 class="view-title" class:title-left={titleAlign === 'left'} class:title-center={titleAlign === 'center'}>
				{title}
			</h1>
		{:else}
			<h2 class="view-title" class:title-left={titleAlign === 'left'} class:title-center={titleAlign === 'center'}>
				{title}
			</h2>
		{/if}
	{/if}

	<div class="view-content" style:max-width={maxWidth} bind:this={content}>
		{@render children()}
	</div>

	{#if bottomFade}
		<!-- Sticky + negative margin: pinned to the scrollport bottom, takes no layout space -->
		<div class="bottom-fade" class:visible={moreBelow} aria-hidden="true"></div>
	{/if}
</div>

<style>
	.view-layout {
		height: 100%;
		width: 100%;
		background-color: var(--bg);
		color: var(--text);
		font-family: JetBrains Mono, monospace;
		font-weight: 300;
		overflow-y: auto;
		overflow-x: hidden;
		-webkit-overflow-scrolling: touch;
		box-sizing: border-box;
		/* Vars so .bottom-fade can cancel the padding it would otherwise sit inside */
		--pad-y: 1.5rem;
		--pad-x: 1rem;
		padding: var(--pad-y) var(--pad-x);
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	.view-layout.no-padding {
		--pad-y: 0px;
		--pad-x: 0px;
	}

	.view-title {
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin: 0 0 1.5rem 0;
		color: var(--text);
	}

	.view-title.title-center {
		text-align: center;
	}

	.view-title.title-left {
		text-align: left;
	}

	h1.view-title {
		font-size: 1.75rem;
	}

	h2.view-title {
		font-size: 1.5rem;
	}

	.bottom-fade {
		/* Sticky insets are measured from the scroller's padding edge, so bottom: 0
		   would leave a padding-high strip of content showing below the fade */
		position: sticky;
		bottom: calc(-1 * var(--pad-y));
		height: 3rem;
		margin: -3rem calc(-1 * var(--pad-x)) 0;
		background: linear-gradient(to bottom, transparent, var(--bg));
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s ease;
	}

	.bottom-fade.visible {
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.bottom-fade {
			transition: none;
		}
	}

	.view-content {
		width: 100%;
		margin: 0 auto;
	}

	/* Short windows (landscape laptops, split screens): the title and padding cost
	   too much of the height */
	@media (max-height: 760px) {
		.view-layout {
			--pad-y: 0.75rem;
		}

		.view-title {
			margin-bottom: 0.75rem;
		}

		h1.view-title {
			font-size: 1.5rem;
		}
	}

	/* Mobile responsive padding */
	@media (max-width: 768px) {
		.view-layout {
			--pad-y: 1rem;
			--pad-x: 0.5rem;
		}

		h1.view-title {
			font-size: 1.5rem;
			margin-bottom: 1rem;
		}

		h2.view-title {
			font-size: 1.25rem;
			margin-bottom: 1rem;
		}
	}
</style>
