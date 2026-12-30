<script lang="ts">
	import { TriangleAlert } from '@lucide/svelte';
	import type { Config } from '#lib/config.ts';
	import { fromGame } from '#lib/game-tick.svelte.ts';
	import type { Game } from '#lib/game.ts';

	// The early version banner (0029 §7): stays until the about page is opened
	let { game, config, onopen }: { game: Game; config: Config; onopen: () => void } = $props();

	const onAbout = $derived(fromGame(game, (g) => g.menu === 'about'));
	// The config isn't reactive; the game read re-runs this every tick
	const show = $derived(
		fromGame(game, (g) => g.showVersionNotice() && g.menu !== 'about' && !config.hints.aboutSeen)
	);
	$effect(() => {
		if (!onAbout || config.hints.aboutSeen) return;
		config.hints = { ...config.hints, aboutSeen: true };
		config.saveToLocalStorage();
	});
</script>

{#if show}
	<!-- The operator's words (0029 §9). Red normally means an error: this is his exception -->
	<button onclick={onopen}>
		<span class="icon"><TriangleAlert size={18} aria-hidden="true" /></span>
		<span class="short">pre-release version. learn more.</span>
		<span class="long">
			this game is a pre-release version and there will be changes. learn more here.
		</span>
	</button>
{/if}

<style>
	button {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2.75rem;
		border: 0;
		border-bottom: 1px solid var(--text);
		padding: 0.35rem 0.75rem;
		background: var(--alt-bg);
		color: var(--text);
		font: 0.85rem var(--font-data);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	button:focus-visible {
		outline: 2px solid var(--blue);
		outline-offset: -4px;
	}
	.icon {
		display: flex;
		color: var(--red);
	}
	.long {
		display: none;
	}
	@media (min-width: 800px) {
		.short {
			display: none;
		}
		.long {
			display: inline;
		}
	}
</style>
