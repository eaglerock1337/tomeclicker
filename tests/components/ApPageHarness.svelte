<script lang="ts">
	// The AP page and the bar under it sharing one `game`, as src/routes/+page.svelte does,
	// so a test sees a purchase on the page reach the bar.
	import type { Game } from '#lib/game.ts';
	import { Config } from '#lib/config.ts';
	import ApUpgrades from '#lib/views/ap-upgrades.svelte';
	import Navbar from '#lib/navbar.svelte';

	export let game: Game;
	export let config: Config = new Config();
</script>

<ApUpgrades bind:config bind:game />
<Navbar bind:config bind:game />
