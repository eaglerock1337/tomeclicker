<script lang="ts">
	// Legacy-mode parent, like src/routes/+page.svelte: it only sees a config change when
	// the child reassigns config, never when the child mutates it in place (the 0.11 bug).
	import Settings from '#lib/views/settings.svelte';
	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';

	export let game: Game;
	export let config: Config;
	export let onTheme: (theme: string) => void;

	$: onTheme(config.getTheme());
</script>

<Settings bind:game bind:config />
