<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { LEVEL_CAP } from '#lib/constants/game.ts';
	import { calculateMaxStatLevel } from '#lib/utils/calculations.ts';
	import Requirements from '#lib/components/Requirements.svelte';
	import { getRetreatRequirements } from '#lib/utils/retreat.ts';

	interface Props {
		game: Game;
	}

	// Bindable only because the legacy parent still passes `bind:game` (0011 §4).
	let { game = $bindable() }: Props = $props();

	const showStats = $derived(game.showRetreatStats());
	const requirements = $derived.by(() => {
		const [level, ...stats] = getRetreatRequirements({
			level: game.level,
			levelCap: LEVEL_CAP,
			stats: game.stats,
			maxStatLevel: () => calculateMaxStatLevel(LEVEL_CAP)
		});
		return [level, ...game.getRetreatGoals(), ...(showStats ? stats : [])];
	});
</script>

<ViewLayout title="retreat">
	{#if showStats}
		<p class="intro">
			The farther I go, the more I want to head home and rest up. It’ll put me right back where I
			started, but I’ll be all the stronger and wiser for it.
		</p>
	{:else}
		<p class="intro">I keep growing stronger, but I know I can’t keep this up forever...</p>
	{/if}
	<h2>requirements</h2>
	<Requirements {requirements} wideFirst />
</ViewLayout>

<style>
	.intro {
		font-family: Lato, sans-serif;
		font-size: 1.05rem;
		line-height: 1.5;
		margin: 0 0 1.5rem;
	}

	h2 {
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
		margin: 0 0 0.75rem;
	}
</style>
