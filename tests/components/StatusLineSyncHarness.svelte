<script lang="ts">
	// Legacy-mode parent like src/routes/+page.svelte: Adventure and Settings share the one config
	import Adventure from '#lib/views/adventure.svelte';
	import Settings from '#lib/views/settings.svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';

	export let game: Game;
	export let config: Config;
</script>

<Adventure bind:game bind:config />
<Settings bind:game bind:config />
