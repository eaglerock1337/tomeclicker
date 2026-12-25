<script lang="ts">
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import type { Game } from '#lib/game.ts';
	import { renderNoteText } from '#lib/data/notes-loader.ts';

	/**
	 * Notes Page (design 0004)
	 *
	 * Grimoire-style help: each act is a collapsible section of topic headers, and a
	 * topic expands its text inline. Open/closed state lives here only (not saved); which
	 * topics have been opened is saved (seenNotes) and drives the blue "new" look and badge.
	 */

	interface Props {
		game: Game;
	}

	let { game = $bindable() }: Props = $props();

	let acts = $derived(game.getNotesActs());
	// Acts open by default: the latest unlocked one. A toggle overrides that for the act.
	let latestActId = $derived(acts.length > 0 ? acts[acts.length - 1].id : null);
	let actToggled = $state<Record<string, boolean>>({});
	let topicOpen = $state<Record<string, boolean>>({});

	function isActOpen(id: string): boolean {
		return actToggled[id] ?? id === latestActId;
	}

	function toggleAct(id: string) {
		actToggled[id] = !isActOpen(id);
	}

	function toggleTopic(id: string) {
		topicOpen[id] = !topicOpen[id];
		if (topicOpen[id] && !game.isNoteSeen(id)) {
			game.markNoteSeen(id);
			game = game; // Force reactivity (navbar badge)
		}
	}
</script>

<ViewLayout title="notes" bottomFade>
	<div class="notes">
		{#each acts as act (act.id)}
			{@const open = isActOpen(act.id)}
			{@const unread = act.topics.filter((topic) => !game.isNoteSeen(topic.id)).length}
			<!-- A closed act hides its unread topics, so the act carries their cue -->
			<section class="act" data-cue-box={!open && unread > 0 ? 'blue' : undefined}>
				<button
					class="act-header"
					aria-expanded={open}
					aria-controls="act-{act.id}"
					onclick={() => toggleAct(act.id)}
				>
					<span class="act-name">{act.title}</span>
					{#if !open && unread > 0}<span class="unread-count">{unread} unread</span>{/if}
					<span class="toggle" aria-hidden="true">{open ? '−' : '+'}</span>
				</button>

				{#if open}
					<div class="topics" id="act-{act.id}">
						{#each act.topics as topic (topic.id)}
							{@const expanded = !!topicOpen[topic.id]}
							{@const fresh = !game.isNoteSeen(topic.id)}
							<div class="topic" data-cue-box={fresh ? 'blue' : undefined}>
								<button
									class="topic-header"
									class:expanded
									class:new={fresh}
									aria-expanded={expanded}
									aria-controls="topic-{topic.id}"
									onclick={() => toggleTopic(topic.id)}
								>
									<span class="topic-name">{topic.title}</span>
									{#if fresh}<span class="unread-dot" role="img" aria-label="unread"></span>{/if}
									<span class="toggle" aria-hidden="true">{expanded ? '−' : '+'}</span>
								</button>
								{#if expanded}
									<p class="topic-text" id="topic-{topic.id}">{renderNoteText(topic.text)}</p>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/each}
	</div>
</ViewLayout>

<style>
	.notes {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.act {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	button {
		width: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		color: var(--text);
		font-family: Lato, sans-serif;
		text-align: left;
		cursor: pointer;
		transition: background-color 0.3s ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.act-header {
		padding: 0.5rem 0.25rem;
		background: none;
		border: none;
		border-bottom: 2px solid var(--text);
		/* Headings in monospace for a reference-manual feel; the notes stay in
		   Lato for easy reading (operator, 2026-12-13) */
		font-family: var(--font-data);
		font-size: 1.25rem;
		font-weight: 700;
	}

	.topics {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.topic {
		border-radius: 8px;
		overflow: hidden;
		background-color: var(--alt-bg);
	}

	.topic-header {
		padding: 0.75rem 1rem;
		background-color: var(--alt-bg);
		border: none;
		font-family: var(--font-data);
		font-size: 1rem;
		font-weight: 400;
	}

	@media (hover: hover) {
		.topic-header:not(.expanded):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}
	}

	/* A dot, so unread isn't colour alone (0003) */
	.unread-dot {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		margin-left: auto;
		border-radius: 50%;
		background-color: var(--blue);
	}

	.unread-count {
		margin-left: auto;
		font-size: 0.85rem;
		font-weight: 400;
		white-space: nowrap;
	}

	.topic-header.expanded {
		background-color: var(--text);
		color: var(--bg);
	}

	.toggle {
		font-family: var(--font-data);
		font-size: 1.25rem;
		font-weight: 700;
		min-width: 2rem;
		text-align: center;
	}

	.topic-text {
		margin: 0;
		padding: 1rem;
		background-color: var(--bg);
		border: 2px solid var(--alt-bg);
		border-top: none;
		border-radius: 0 0 8px 8px;
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1rem;
		line-height: 1.55;
	}
</style>
