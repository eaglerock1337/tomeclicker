<script lang="ts">
	// Legacy-mode parent, like src/routes/+page.svelte: `bind:game` is what lets a page's
	// `game = game` re-render it, so a test sees the page update after a purchase.
	import type { Component } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import { Config } from '#lib/config.ts';

	export let page: Component<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
	export let game: Game;
	export let config: Config = new Config();
</script>

<svelte:component this={page} bind:config bind:game />
