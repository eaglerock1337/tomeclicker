<script lang="ts">
	import { ArrowUp } from '@lucide/svelte';
	import type { Config } from '#lib/config.ts';
	import { fromGame, tick } from '#lib/game-tick.svelte.ts';
	import type { Game } from '#lib/game.ts';
	import { tutorialBar } from '#lib/utils/tutorial-bar.ts';

	// Says once, after the first retreat, that the tutorial bar can be hidden (0033 §3).
	// Opening Settings or dismissing it ends it for good
	let { game, config, onopen }: { game: Game; config: Config; onopen: () => void } = $props();

	const inSettings = $derived(
		fromGame(game, (g) => g.showTutorialSetting() && g.menu === 'settings')
	);
	// The config isn't reactive; the game read re-runs this every tick
	const show = $derived(
		fromGame(
			game,
			(g) =>
				g.showTutorialSetting() &&
				g.menu !== 'settings' &&
				config.tutorialBar &&
				!config.hints.tutorialSettingSeen &&
				tutorialBar(g) !== null
		)
	);
	$effect(() => {
		if (inSettings) seen();
	});

	function seen() {
		if (config.hints.tutorialSettingSeen) return;
		config.hints = { ...config.hints, tutorialSettingSeen: true };
		config.saveToLocalStorage();
	}

	function dismiss() {
		seen();
		tick.bump();
	}
</script>

{#if show}
	<!-- The operator's words (0033 §3). Everything left of the dismiss button opens Settings -->
	<div class="tutorial-notice">
		<button class="open" onclick={onopen}>
			<!-- At the bar it is about -->
			<ArrowUp size={16} aria-hidden="true" />
			<span>you can hide this in settings<span class="long">. tap for settings</span></span>
		</button>
		<button class="dismiss" onclick={dismiss}>dismiss</button>
	</div>
{/if}

<style>
	.tutorial-notice {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		box-sizing: border-box;
		min-height: 2.75rem;
		border-bottom: 1px solid var(--text);
		padding-right: 0.5rem;
		background: var(--alt-bg);
		color: var(--text);
		font: 0.85rem var(--font-data);
	}
	button {
		color: inherit;
		font: inherit;
		white-space: nowrap;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.open {
		flex: 1;
		align-self: stretch;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-width: 0;
		border: 0;
		padding: 0.35rem 0.5rem;
		background: none;
	}
	.dismiss {
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.3rem 0.75rem;
		background: var(--bg);
	}
	button:focus-visible {
		outline: 2px solid var(--blue);
		outline-offset: -2px;
	}
	.long {
		display: none;
	}
	/* Phones: still one line */
	@media (max-width: 429px) {
		.tutorial-notice {
			font-size: 0.75rem;
		}
		.open {
			gap: 0.25rem;
			padding: 0.35rem 0.25rem;
		}
		.dismiss {
			padding: 0.3rem 0.4rem;
		}
	}
	@media (max-width: 359px) {
		.tutorial-notice {
			padding-right: 0.25rem;
			font-size: 0.65rem;
		}
	}
	@media (min-width: 800px) {
		.long {
			display: inline;
		}
	}
</style>
