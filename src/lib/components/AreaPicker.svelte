<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import StartRow from '#lib/components/StartRow.svelte';
	import { formatValue } from '#lib/utils/format.ts';
	import { narrowScreen } from '#lib/utils/narrow.svelte.ts';
	import { winOdds } from '#lib/utils/win-chance.ts';

	/**
	 * Starts a run from where the fight will be, without scrolling to the area's card
	 * (operator, 2026-12-31, 0029 §5). Offers the farthest area that
	 * can be paid for with a decent win chance.
	 */
	interface Props {
		game: Game;
		/** The player's own choice; null follows the offer */
		picked: string | null;
		/** How the last run ended, when that isn't plain */
		note?: string | null;
		defeated?: boolean;
	}
	let { game = $bindable(), picked = $bindable(), note = null, defeated = false }: Props = $props();

	const groups = $derived(
		game.adventure
			.getZones()
			.filter((zone) => game.adventure.isZoneOpen(zone.id))
			.map((zone) => {
				const marathon = game.adventure.getMarathon(zone.id);
				const areas = game.adventure.getOpenAreas(zone.id);
				return { zone, areas: marathon?.available ? [...areas, marathon.area] : areas };
			})
	);
	const runnable = $derived(
		groups.flatMap((g) => g.areas).filter((a) => !game.adventure.isHeld(a.key))
	);
	const chance = (key: string) => game.adventure.getWinChance(key);
	const isDecent = (key: string) => ['fair', 'good'].includes(winOdds(chance(key)).odds);
	// The farthest decent one; with none, the best odds. With nothing affordable, the
	// cheapest: the first one that will be
	const suggested = $derived.by(() => {
		const affordable = runnable.filter((a) => game.canStartAdventure(a.key));
		if (affordable.length === 0) {
			const cost = (key: string) => game.adventure.getEntryCost(key);
			return runnable.toSorted((a, b) => cost(a.key) - cost(b.key))[0];
		}
		return (
			affordable.findLast((a) => isDecent(a.key)) ??
			affordable.toSorted((a, b) => chance(b.key) - chance(a.key))[0]
		);
	});
	// A choice can close: a marathon won, or an area it now holds
	const area = $derived(runnable.find((a) => a.key === picked) ?? suggested);
	const short = $derived(game.adventure.getEntryCost(area.key) - game.exp);
	const format = (n: number) => formatValue(n, { narrow: narrowScreen.value });
</script>

<div class="picker">
	{#if note}<p class="stop-note" class:death={defeated} role="status">{note}</p>{/if}
	<label for="quick-area">next run</label>
	<select id="quick-area" bind:value={() => area.key, (key) => (picked = key)}>
		{#each groups as { zone, areas } (zone.id)}
			<optgroup label={zone.name}>
				{#each areas as option (option.key)}
					{@const held = game.adventure.isHeld(option.key)}
					<option value={option.key} disabled={held}>
						{option.name}{held ? ' (waiting)' : ''}
					</option>
				{/each}
			</optgroup>
		{/each}
	</select>
	<p class="stats">
		cost {format(game.adventure.getEntryCost(area.key))} EXP · ~{format(
			game.adventure.getExpectedRunAp(area.key)
		)} AP a run
	</p>
	<StartRow bind:game area={area.key} hintId={short > 0 ? 'quick-short' : undefined} />
	<!-- Under the button, so it doesn't move when the line goes -->
	{#if short > 0}
		<p id="quick-short" class="stats">you need {format(short)} more EXP.</p>
	{/if}
</div>

<style>
	.picker {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		font-family: var(--font-data);
		font-size: 0.9rem;
	}

	/* 1rem: iOS zooms the page into a smaller field */
	select {
		width: 100%;
		min-height: 44px;
		padding: 0 0.5rem;
		background: var(--bg);
		color: var(--text);
		border: 2px solid var(--text);
		border-radius: 4px;
		font: 1rem var(--font-data);
	}

	.stop-note {
		margin: 0;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
	}

	.stop-note.death {
		border-color: var(--red);
	}

	.stats {
		margin: 0;
		font-size: 0.8rem;
	}
</style>
