<script lang="ts">
	// Legacy-mode parent, like src/routes/+page.svelte, which re-signals the game each tick
	import Adventure from '#lib/views/adventure.svelte';
	import type { Game } from '#lib/game.ts';

	export let game: Game;
</script>

<Adventure bind:game />
