<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import type { Game } from '#lib/game.ts';
	import { isStoryUnread as canMark, type BestiaryEntry } from '#lib/adventure/bestiary.ts';
	import type { OwnedItem } from '#lib/adventure/arsenal.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import DetailsPanel from '#lib/components/DetailsPanel.svelte';
	import CountBadge from '#lib/components/CountBadge.svelte';
	import GearReceipt from '#lib/components/GearReceipt.svelte';
	import { loadAdventure } from '#lib/config/config-loader.ts';
	import { pickBadge } from '#lib/utils/nav-cues.ts';
	import { formatFine, formatFineRange } from '#lib/utils/format.ts';
	import {
		entryNumber,
		formatBonusMultiplier,
		formatEntryBonus,
		levelNote,
		rankLabel,
		tierProgress
	} from '#lib/utils/bestiary-display.ts';

	interface Props {
		game: Game;
		initialEntryKey?: string;
	}

	// Bindable like the other pages: marking a story read re-signals `game` so the root saves
	// and the nav badge updates (0011 §4).
	let { game = $bindable(), initialEntryKey }: Props = $props();

	// Enemies with no kill yet stay hidden entirely (0021 §4)
	const entries = $derived(game.adventure.getDiscoveredBestiary());
	const multiplier = $derived(game.adventure.getBestiaryMultiplier());
	const levelGrowth = $derived(game.adventure.getEnemyLevelGrowth());
	// The kill counts that unlock each intel tier, from adventure.yaml
	const intelAt = loadAdventure().bestiaryIntel;

	// The same breakpoint where the details panel becomes a sidebar (DetailsPanel.svelte)
	const QUERY = '(min-width: 1024px)';
	let wide = $state(typeof matchMedia === 'function' && matchMedia(QUERY).matches);
	$effect(() => {
		if (typeof matchMedia !== 'function') return;
		const query = matchMedia(QUERY);
		const update = () => (wide = query.matches);
		update();
		query.addEventListener?.('change', update);
		return () => query.removeEventListener?.('change', update);
	});

	// The reward notice supplies an initial entry; normal visits start at the first unread
	// story, open story or entry. The selection stays with the player after opening.
	let selectedKey = $state<string | null>(
		untrack(
			() =>
				(
					entries.find((e) => e.key === initialEntryKey && e.gearPickupAvailable) ??
					entries.find((e) => canMark(e)) ??
					entries.find((e) => e.storyAvailable) ??
					entries[0]
				)?.key ?? null
		)
	);
	const index = $derived(
		Math.max(
			entries.findIndex((e) => e.key === selectedKey),
			0
		)
	);
	const entry = $derived(entries[index]);
	// What waits each way, so the arrows lead to the entry the nav badge is about
	const badgeFor = (side: BestiaryEntry[]) =>
		pickBadge(
			{ count: side.filter((e) => e.gearPickupAvailable).length, label: 'gear available' },
			{ count: side.filter(canMark).length, label: 'unread' }
		);
	const before = $derived(badgeFor(entries.slice(0, index)));
	const after = $derived(badgeFor(entries.slice(index + 1)));
	const progress = $derived(entry ? tierProgress(entry) : null);
	let pickupButton = $state<HTMLButtonElement>();
	onMount(() => {
		if (entry?.key === initialEntryKey) pickupButton?.focus();
	});

	// Phones only: the sheet opened from the card's story button
	let storyKey = $state<string | null>(null);
	const sheetEntry = $derived(
		wide ? undefined : entries.find((e) => e.key === storyKey && e.story !== null)
	);
	// Wide screens: the pane follows the selected card
	const paneEntry = $derived(wide ? entry : undefined);

	/** The next intel threshold the entry has not reached, or null at full intel */
	function nextIntel(e: BestiaryEntry): number | null {
		return e.intel === 1 ? intelAt.stats : e.intel === 2 ? intelAt.sheet : null;
	}

	let reward = $state.raw<OwnedItem>();

	function pickUp(key: string) {
		const item = game.claimBestiaryGear(key);
		if (item) {
			reward = item;
			storyKey = null;
			game = game;
		}
	}

	function go(to: number) {
		const next = entries[to];
		if (!next) return;
		selectedKey = next.key;
		reward = undefined;
		storyKey = null; // The story belongs to the card it was opened from
	}

	function toggleStory() {
		if (!entry || entry.story === null) return;
		storyKey = storyKey === entry.key ? null : entry.key;
	}

	// The only thing that clears unread
	function markRead(e: BestiaryEntry) {
		game.markBestiaryRead(e.key);
		game = game; // Re-signal so the nav badge drops
		game.autoSave();
	}
</script>

<!-- A blocked story is only a greyed-out button: no prose and no hint of what it says
     until the earlier entries are filled in (operator, 2026-12-19). The title names the
     first missing number, never its name. -->
{#snippet lockedStory(e: BestiaryEntry)}
	{#if e.storyBlockedBy !== null}
		<button
			class="story-btn locked"
			disabled
			title={`defeat enemy ${entryNumber(e.storyBlockedBy)} first.`}
		>
			unlock previous enemies
		</button>
	{:else}
		<!-- Nothing blocks it: the operator hasn't written it yet -->
		<p class="no-story">no story yet.</p>
	{/if}
{/snippet}

{#snippet storyBody(e: BestiaryEntry)}
	{#if e.story !== null}
		<p class="story">{e.story}</p>
	{:else}
		{@render lockedStory(e)}
	{/if}
{/snippet}

{#snippet panel(e: BestiaryEntry)}
	{#if canMark(e)}
		<!-- canMark is from the kill on, safe return or not (0007) -->
		<DetailsPanel reading title={e.name} cue="blue" onclose={() => (storyKey = null)}>
			{@render storyBody(e)}
			{#snippet actions()}
				<button class="purchase-btn read-btn" onclick={() => markRead(e)}>mark as read</button>
			{/snippet}
		</DetailsPanel>
	{:else}
		<DetailsPanel reading title={e.name} onclose={() => (storyKey = null)}>
			{@render storyBody(e)}
		</DetailsPanel>
	{/if}
{/snippet}

<ViewLayout title="bestiary" width="dashboard" bottomFade>
	<p class="bonus" data-testid="bestiary-bonus">
		bestiary bonus <strong>{formatBonusMultiplier(multiplier)}</strong> to stat EXP and AP
	</p>
	<div class="bestiary-layout" class:details-open={sheetEntry}>
		<aside class="side-column">
			{#if paneEntry}
				{@render panel(paneEntry)}
			{:else if sheetEntry}
				{@render panel(sheetEntry)}
			{:else}
				<DetailsPanel emptyText="read an entry's story to see it here" />
			{/if}
		</aside>

		<div class="main-column">
			{#if entry && progress}
				<div class="nav-row">
					<button
						class="step"
						aria-label="previous entry"
						aria-describedby={before ? 'bestiary-before' : undefined}
						disabled={index === 0}
						onclick={() => go(index - 1)}
					>
						<ChevronLeft size={20} aria-hidden="true" />
						<CountBadge id="bestiary-before" badge={before} />
					</button>
					<select
						aria-label="jump to an entry"
						value={entry.key}
						onchange={(e) => go(entries.findIndex((x) => x.key === e.currentTarget.value))}
					>
						{#each entries as e (e.key)}
							<option value={e.key}>
								{`${entryNumber(e.number)} ${e.name}${e.gearPickupAvailable ? ' · gear available' : canMark(e) ? ' · unread' : ''}`}
							</option>
						{/each}
					</select>
					<button
						class="step"
						aria-label="next entry"
						aria-describedby={after ? 'bestiary-after' : undefined}
						disabled={index === entries.length - 1}
						onclick={() => go(index + 1)}
					>
						<ChevronRight size={20} aria-hidden="true" />
						<CountBadge id="bestiary-after" badge={after} />
					</button>
				</div>

				<article class="card" aria-label={entry.name} data-cue-box={badgeFor([entry])?.tone}>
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

					<div class="intel" data-testid="bestiary-intel">
						{#if entry.stats}
							{#if entry.level !== null}
								<p class="level-note">
									{levelNote(entry.level, levelGrowth, entry.sheet !== null)}
								</p>
							{/if}
							<dl>
								<dt>max hp</dt>
								<dd data-stat="maxHp">{formatFine(entry.stats.maxHp)}</dd>
								<dt>attack</dt>
								<dd data-stat="attack">{formatFine(entry.stats.attack)}</dd>
								<dt>defense</dt>
								<dd data-stat="defense">{formatFine(entry.stats.defense)}</dd>
								<dt>speed</dt>
								<dd data-stat="speed">{formatFine(entry.stats.speed)}</dd>
								<dt>you deal</dt>
								<dd data-stat="damageDealt">
									{formatFineRange(entry.stats.damageDealt.low, entry.stats.damageDealt.high)} per hit
								</dd>
								<dt>it deals</dt>
								<dd data-stat="damageTaken">
									{formatFineRange(entry.stats.damageTaken.low, entry.stats.damageTaken.high)} per hit
								</dd>
							</dl>
						{/if}
						{#if entry.sheet}
							<p class="sheet-title"><strong>per defeat:</strong></p>
							<dl>
								<dt>stat EXP</dt>
								<dd data-stat="statExp">{formatFine(entry.sheet.statExp)}</dd>
								<dt>char EXP</dt>
								<dd data-stat="charExp">{formatFine(entry.sheet.charExp)}</dd>
								<dt>AP</dt>
								<dd data-stat="ap">{formatFine(entry.sheet.ap)}</dd>
							</dl>
						{/if}
						{#if nextIntel(entry) !== null}
							<p class="intel-hint">more intel at {nextIntel(entry)} defeats.</p>
						{/if}
					</div>

					<div class="entry-actions">
						{#if entry.gearPickupAvailable}
							<button class="pickup-btn" bind:this={pickupButton} onclick={() => pickUp(entry.key)}>
								pick up gear
							</button>
						{/if}
						{#if !wide}
							{#if entry.story !== null}
								<button class="story-btn" onclick={toggleStory}>
									{storyKey === entry.key ? 'close story' : 'read its story'}
									{#if canMark(entry)}<span class="unread" role="img" aria-label="unread"
										></span>{/if}
								</button>
							{:else}
								{@render lockedStory(entry)}
							{/if}
						{:else if canMark(entry)}
							<p class="unread-line">
								<span class="unread" role="img" aria-label="unread"></span> story unread
							</p>
						{/if}
					</div>
					{#if reward}
						<GearReceipt bind:game {reward} onclose={() => (reward = undefined)} />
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
		margin: 0 auto;
		font-family: var(--font-data);
	}

	.bonus {
		font-family: var(--font-data);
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
		position: relative;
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

	/* Phones: the menu takes its own row, so a long name and its note aren't clipped */
	@media (max-width: 600px) {
		.nav-row {
			flex-wrap: wrap;
			justify-content: space-between;
		}

		select {
			order: -1;
			flex-basis: 100%;
			min-height: 2.75rem;
			font-family: Lato, sans-serif;
		}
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
		font-weight: 700;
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

	.entry-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.5rem;
		align-items: center;
	}

	.story-btn.locked {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.story-btn,
	.pickup-btn {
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

	.pickup-btn {
		border-color: var(--green);
	}

	/* Blue = something new to read (0003); the dot is a shape too, not colour alone */
	.unread {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background-color: var(--blue);
	}

	.intel {
		margin-top: 0.5rem;
		font-size: 0.85rem;
	}

	.intel dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.2rem 1rem;
		margin-bottom: 0.4rem;
	}

	.intel dd {
		text-align: right;
	}

	.intel-hint {
		font-size: 0.85rem;
		opacity: 0.7;
		font-style: italic;
	}

	.level-note {
		font-size: 0.85rem;
		margin: 0 0 0.4rem;
	}

	.no-story {
		margin: 0;
		font-size: 0.9rem;
	}

	.unread-line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.75rem;
		font-size: 0.85rem;
	}

	/* The card beside or behind it already shows the name: keep the heading for screen readers. */
	.bestiary-layout :global(.details-header h2) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		margin: 0;
	}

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
			flex: 1 1 0;
			min-width: 0;
		}

		.side-column {
			/* Details on the right, like Upgrades (operator): after the card visually, first in the DOM for the mobile order */
			order: 2;
			flex: 1 1 0;
			min-width: 0;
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
		font-family: var(--font-data);
		line-height: 1.6;
	}
</style>
