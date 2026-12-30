<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Info,
		Globe,
		ClipboardPen,
		ExternalLink,
		MessageSquare,
		TriangleAlert
	} from '@lucide/svelte';
	import GithubIcon from '#lib/components/icons/GithubIcon.svelte';
	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';
	import { version } from '$app/env';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { FEEDBACK_NOTE, feedbackUrl } from '#lib/utils/feedback.ts';

	interface Props {
		game: Game;
		config: Config;
		/** Opened from the early version banner: start at that note, with a glow */
		showEarlyNote?: boolean;
	}

	let { game = $bindable(), config = $bindable(), showEarlyNote = false }: Props = $props();

	let earlyNote: HTMLElement;
	onMount(() => {
		if (showEarlyNote) earlyNote.scrollIntoView?.({ block: 'center' });
	});
</script>

<ViewLayout title="about">
	<!-- Game Info Section -->
	<section class="about-section">
		<div class="section-header">
			<Info size={24} />
			<h2>tomeclicker</h2>
		</div>
		<div class="section-body">
			<p class="tagline">an incremental RPG clicker game that grows on you.</p>
			<div class="info-row">
				<span class="info-label">version:</span>
				<span class="info-value">{version}</span>
			</div>
			<div class="info-row">
				<span class="info-label">license:</span>
				<span class="info-value">BSD 3-Clause</span>
			</div>
			<div class="info-row">
				<span class="info-label">hosting:</span>
				<span class="info-value">
					<a
						href="https://marks.dev/#/hlc"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-link"
					>
						Happy Little Cloud
					</a>
				</span>
			</div>
		</div>
	</section>

	<!-- Early version note (operator, 2026-12-29), until 1.0 -->
	<section class="about-section early" class:pulse={showEarlyNote} bind:this={earlyNote}>
		<div class="section-header">
			<TriangleAlert size={24} />
			<h2>early version</h2>
		</div>
		<div class="section-body">
			<!-- The operator's words (0029 §9) -->
			<p class="credits-text">
				This is a pre-release version. Before 1.0, major mechanics can change and saves may be
				reset.
			</p>
			<p class="credits-text">
				From 1.0 forward, the game will be backwards-compatible and progress will never be lost with
				backups in place.
			</p>
			<p class="credits-text">
				Auto-backup and cloud save options coming in the future. Until then, periodically export
				your save under settings to keep a copy.
			</p>
		</div>
	</section>

	<!-- Feedback Section: form 1 (0.100.0). The link's words are the operator's (2026-12-30) -->
	<section class="about-section">
		<div class="section-header">
			<MessageSquare size={24} />
			<h2>feedback</h2>
		</div>
		<div class="section-body">
			<a
				href={feedbackUrl('general', game)}
				target="_blank"
				rel="external noopener noreferrer"
				class="link-item"
			>
				<ClipboardPen size={20} />
				<span>tell me what you think</span>
				<ExternalLink size={16} class="external-icon" />
			</a>
			<p class="credits-text">{FEEDBACK_NOTE}</p>
		</div>
	</section>

	<!-- Links Section -->
	<section class="about-section">
		<div class="section-header">
			<Globe size={24} />
			<h2>links</h2>
		</div>
		<div class="section-body">
			<a
				href="https://github.com/eaglerock1337/tomeclicker"
				target="_blank"
				rel="noopener noreferrer"
				class="link-item"
			>
				<GithubIcon size={20} />
				<span>GitHub repository</span>
				<ExternalLink size={16} class="external-icon" />
			</a>
			<a href="https://marks.dev" target="_blank" rel="noopener noreferrer" class="link-item">
				<Globe size={20} />
				<span>EagleRock's website</span>
				<ExternalLink size={16} class="external-icon" />
			</a>
		</div>
	</section>

	<!-- Credits Section -->
	<section class="about-section">
		<div class="section-header">
			<h2>credits</h2>
		</div>
		<div class="section-body">
			<p class="credits-text">
				Created by EagleRock with inspiration from classic incremental games like Cookie Clicker,
				Antimatter Dimensions, NGU Idle, Idling to Rule the Gods, Grimoire, and countless others in
				the genre. Also inspired by <a
					href="https://hlc.marks.dev/"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-link"
				>
					Bob Ross
				</a> and the joy of happy little accidents.
			</p>
			<p class="credits-text">
				Open source and built using <a
					href="https://svelte.dev/docs/kit"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-link"
				>
					SvelteKit
				</a>
				and the
				<a
					href="https://github.com/eaglerock1337/tomeclicker/tree/main/.claude/agents"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-link"
				>
					Boi Squad
				</a>.
			</p>
		</div>
	</section>
</ViewLayout>

<style>
	h2 {
		font-family: Lato, sans-serif;
		font-weight: 300;
		font-size: 1.2rem;
		margin: 0;
	}

	/* Section Styling */
	.about-section {
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 1.5rem;
		margin-bottom: 1.5rem;
	}

	/* The red of the banner that leads here */
	.early.pulse {
		--pulse-color: var(--red);
		animation-name: pulse-glow;
	}

	.section-header {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--text);
		opacity: 0.9;
	}

	.section-body {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	/* Game Info */
	.tagline {
		font-size: 1.05rem;
		line-height: 1.6;
		margin: 0;
		opacity: 0.95;
	}

	.info-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem;
		background-color: var(--bg);
		border-radius: 5px;
	}

	.info-label {
		font-weight: 400;
		opacity: 0.8;
	}

	.info-value {
		font-weight: 500;
	}

	/* Inline links within text */
	.inline-link {
		color: var(--blue);
		text-decoration: underline;
		font-weight: 400;
		transition: color 0.2s ease;
	}

	.inline-link:hover {
		color: var(--green);
		text-decoration: none;
	}

	.inline-link:focus {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
		border-radius: 2px;
	}

	/* Links */
	.link-item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		background-color: var(--bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		color: var(--text);
		text-decoration: none;
		transition: all 0.3s ease;
		position: relative;
		font-size: 1rem;
	}

	.link-item:hover {
		background-color: var(--text);
		color: var(--bg);
		transform: translateX(5px);
	}

	.link-item:focus {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
	}

	.link-item span {
		flex: 1;
	}

	.link-item :global(.external-icon) {
		opacity: 0.6;
		transition: opacity 0.3s ease;
	}

	.link-item:hover :global(.external-icon) {
		opacity: 1;
	}

	/* Credits */
	.credits-text {
		margin: 0;
		line-height: 1.6;
		opacity: 0.9;
	}

	/* Mobile Responsiveness */
	@media (max-width: 768px) {
		.about-section {
			padding: 1rem;
		}

		.section-header {
			gap: 0.5rem;
		}

		h2 {
			font-size: 1.1rem;
		}

		.tagline {
			font-size: 1rem;
		}

		.link-item {
			font-size: 0.95rem;
			padding: 0.65rem 0.85rem;
		}

		.link-item:hover {
			transform: translateX(3px);
		}
	}
</style>
