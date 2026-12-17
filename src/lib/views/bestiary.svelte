<script lang="ts">
	import { untrack } from 'svelte';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import DetailsPanel from '#lib/components/DetailsPanel.svelte';
	import {
		entryNumber,
		formatBonusMultiplier,
		formatEntryBonus,
		rankLabel,
		tierProgress
	} from '#lib/utils/bestiary-display.ts';

	interface Props {
		game: Game;
	}

	// Bindable like the other pages: reading a story re-signals `game` so the root saves and
	// the nav badge updates (0011 §4).
	let { game = $bindable() }: Props = $props();

	// Unmet enemies stay hidden entirely (operator, 2026-12-16)
	const entries = $derived(game.adventure.getBestiary().filter((e) => e.met));
	const multiplier = $derived(game.adventure.getBestiaryMultiplier());

	// Starts on the first unread entry, else the first one, and is then pinned: reading that
	// entry must not move the card to the next unread one
	let selectedKey = $state<string | null>(
		untrack(() => (entries.find((e) => e.unlocked && !e.read) ?? entries[0])?.key ?? null)
	);
	const index = $derived(
		Math.max(
			entries.findIndex((e) => e.key === selectedKey),
			0
		)
	);
	const entry = $derived(entries[index]);
	const progress = $derived(entry ? tierProgress(entry) : null);

	let storyKey = $state<string | null>(null);
	const storyEntry = $derived(entries.find((e) => e.key === storyKey && e.story !== null));

	function go(to: number) {
		const next = entries[to];
		if (!next) return;
		selectedKey = next.key;
		storyKey = null; // The story belongs to the card it was opened from
	}

	function toggleStory() {
		if (!entry || entry.story === null) return;
		if (storyKey === entry.key) {
			storyKey = null;
			return;
		}
		storyKey = entry.key;
		if (!entry.read) {
			game.markBestiaryRead(entry.key);
			game = game; // Re-signal so the nav badge drops
			game.autoSave();
		}
	}
</script>

<ViewLayout title="bestiary" maxWidth="66.67rem" bottomFade>
	<div class="bestiary-layout" class:details-open={storyEntry}>
		<aside class="side-column">
			{#if storyEntry}
				<DetailsPanel title={storyEntry.name} onclose={() => (storyKey = null)}>
					<p class="story">{storyEntry.story}</p>
				</DetailsPanel>
			{:else}
				<DetailsPanel emptyText="read an entry's story to see it here" />
			{/if}
		</aside>

		<div class="main-column">
			<p class="bonus" data-testid="bestiary-bonus">
				bestiary bonus <strong>{formatBonusMultiplier(multiplier)}</strong> to stat EXP and AP
			</p>

			{#if entry && progress}
				<div class="nav-row">
					<button
						class="step"
						aria-label="previous entry"
						disabled={index === 0}
						onclick={() => go(index - 1)}
					>
						<ChevronLeft size={20} aria-hidden="true" />
					</button>
					<select
						aria-label="jump to an entry"
						value={entry.key}
						onchange={(e) => go(entries.findIndex((x) => x.key === e.currentTarget.value))}
					>
						{#each entries as e (e.key)}
							<option value={e.key}>{entryNumber(e.number)} {e.name}</option>
						{/each}
					</select>
					<button
						class="step"
						aria-label="next entry"
						disabled={index === entries.length - 1}
						onclick={() => go(index + 1)}
					>
						<ChevronRight size={20} aria-hidden="true" />
					</button>
				</div>

				<article class="card" aria-label={entry.name}>
					<header>
						<span class="number">{entryNumber(entry.number)}</span>
						<h2>{entry.name}</h2>
					</header>
					<p class="meta">{entry.zoneName} · {rankLabel(entry.rank)}</p>
					<p class="defeats"><strong>defeats:</strong> {entry.defeats}</p>
					<div
						class="bar"
						role="progressbar"
						aria-label="progress to the next tier"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={Math.round(progress.fill * 100)}
					>
						<div class="fill" style:width="{progress.fill * 100}%"></div>
					</div>
					<p class="tier">{progress.label}</p>
					<p class="entry-bonus">
						<strong>bonus:</strong>
						{entry.unlocked ? formatEntryBonus(entry.bonus) : 'none until it unlocks'}
					</p>
					{#if entry.story !== null}
						<button class="story-btn" onclick={toggleStory}>
							{storyKey === entry.key ? 'close story' : 'read its story'}
							{#if !entry.read}<span class="unread" role="img" aria-label="unread"></span>{/if}
						</button>
					{:else}
						<p class="locked-story">its story unlocks when you bring a win home safe.</p>
					{/if}
				</article>
			{:else}
				<p class="empty">no entries yet.</p>
			{/if}
		</div>
	</div>
</ViewLayout>

<style>
	.bestiary-layout {
		display: flex;
		flex-direction: column;
		max-width: 66.67rem;
		margin: 0 auto;
		font-family:
			JetBrains Mono,
			monospace;
	}

	.bonus {
		text-align: center;
		margin-bottom: 1rem;
		font-size: 0.9rem;
	}

	.nav-row {
		display: flex;
		gap: 0.5rem;
		align-items: stretch;
		margin-bottom: 1rem;
	}

	.step,
	select {
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		font-family: inherit;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.step {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 2.75rem;
		min-height: 2.75rem;
		cursor: pointer;
	}

	.step:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	select {
		flex: 1;
		min-width: 0;
		/* 16px: iOS zooms the page when a smaller select is focused */
		font-size: max(16px, 0.9rem);
		padding: 0 0.5rem;
	}

	.card {
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 1rem;
		text-align: left;
	}

	.card header {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		margin-bottom: 0.25rem;
	}

	.number {
		opacity: 0.7;
	}

	h2 {
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.3rem;
	}

	.meta {
		opacity: 0.75;
		margin-bottom: 0.75rem;
		font-size: 0.85rem;
	}

	.defeats,
	.entry-bonus,
	.tier {
		font-size: 0.85rem;
		margin-bottom: 0.4rem;
	}

	.bar {
		height: 0.6rem;
		margin: 0.5rem 0;
		border: 1px solid var(--text);
		border-radius: 999px;
		overflow: hidden;
	}

	.fill {
		height: 100%;
		background-color: var(--text);
	}

	.story-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.75rem;
		padding: 0.6rem 1rem;
		color: var(--text);
		background: transparent;
		border: 2px solid var(--text);
		border-radius: 8px;
		font-family: inherit;
		font-size: 0.9rem;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	/* Blue = something new to read (0003); the dot is a shape too, not colour alone */
	.unread {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background-color: var(--blue);
	}

	.locked-story,
	.empty {
		margin-top: 0.75rem;
		font-size: 0.85rem;
		opacity: 0.7;
		font-style: italic;
	}

	.empty {
		text-align: center;
	}

	/* Prose in the details panel: Lato for reading, as the journal does, with the line length capped */
	.story {
		font-family: Lato, sans-serif;
		font-size: 1rem;
		line-height: 1.5;
		white-space: pre-line;
		max-width: 65ch;
	}

	@media (min-width: 1024px) {
		.bestiary-layout {
			flex-direction: row;
			align-items: flex-start;
			gap: 2rem;
		}

		.main-column {
			flex: 1;
		}

		.side-column {
			/* Details on the right, like Upgrades (operator): after the card visually, first in the DOM for the mobile order */
			order: 2;
			flex: 0 0 24rem;
			position: sticky;
			top: 0;
			--details-offset: 8rem;
		}
	}

	/* Room to scroll the card out from under the sheet, only while it's open */
	@media (max-width: 1023px) {
		.details-open .main-column {
			padding-bottom: calc(45vh + 200px);
		}
	}

	@media (max-width: 480px) {
		.story {
			font-size: 0.9rem;
			line-height: 1.4;
		}
	}

	/* The operator's pick for the prose (2026-12-17), trying mono first */
	.story {
		font-family: 'JetBrains Mono', monospace;
		line-height: 1.6;
	}
</style>
