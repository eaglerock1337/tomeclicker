<script lang="ts">
	import { Shield, Sword } from '@lucide/svelte';
	import type { ItemIconName } from '#lib/utils/gear-display.ts';

	let { name, size = '1.15rem' }: { name: ItemIconName; size?: string } = $props();

	// Lucide has no armor glyphs: these are drawn in its 24px stroke style (0024 mockup)
	const DRAWN: Partial<Record<ItemIconName, string[]>> = {
		helm: ['M4 20v-8a8 8 0 0 1 16 0v8h-5v-6H9v6z', 'M12 4v7'],
		gauntlets: [
			'M7 21v-4l-3-4V9a1.5 1.5 0 0 1 3 0v2V5a1.5 1.5 0 0 1 3 0v5-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v6c0 3-1 4-2 5v3z',
			'M7 17.5h9'
		],
		breastplate: ['M8 3 3 6l2 5h1v10h12V11h1l2-5-5-3c-1 3-7 3-8 0z', 'M12 9v12'],
		legs: ['M6 3h12l2 18h-6l-2-11-2 11H4z', 'M6 7h12'],
		boots: ['M7 3h7v10l5 3a3 3 0 0 1 2 3v1H5v-6l2-3z', 'M5 17h16'],
		offhand: ['M9 15 19 3h2v2L11 16', 'm6 13 5 5', 'm8 16-4 4']
	};
</script>

{#if name === 'weapon'}
	<Sword {size} strokeWidth={1.75} aria-hidden="true" />
{:else if name === 'shield'}
	<Shield {size} strokeWidth={1.75} aria-hidden="true" />
{:else}
	<svg
		viewBox="0 0 24 24"
		width={size}
		height={size}
		fill="none"
		stroke="currentColor"
		stroke-width="1.75"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#each DRAWN[name] ?? [] as d (d)}
			<path {d} />
		{/each}
	</svg>
{/if}
