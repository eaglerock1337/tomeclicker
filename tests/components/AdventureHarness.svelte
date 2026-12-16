<script lang="ts">
	// Legacy-mode parent, like src/routes/+page.svelte, which re-signals the game each tick
	import Adventure from '#lib/views/adventure.svelte';
	import type { Game } from '#lib/game.ts';
	import { Config } from '#lib/config.ts';

	export let game: Game;
	export let config: Config = new Config();
</script>

<Adventure bind:config bind:game />
