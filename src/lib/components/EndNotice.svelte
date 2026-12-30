<script lang="ts">
	import { END_FORM, feedbackLink, type FeedbackForm } from '#lib/constants/feedback.ts';

	// Stands where the next zone would be, once there is nothing more to open
	let {
		version,
		progress,
		form = END_FORM
	}: { version: string; progress: string; form?: FeedbackForm | null } = $props();
</script>

<section class="end-notice" aria-label="end of the adventure for now">
	<!-- The operator's words (2026-12-30), in the character's voice. No newline before the period -->
	<p>
		I'm ready for the next stage, but apparently, the developer isn't. Maybe I should
		{#if form}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an outside page -->
			<a href={feedbackLink(form, version, progress)} target="_blank" rel="noopener noreferrer">
				bug him and let him know
			</a>.
		{:else}
			bug him and let him know.
		{/if}
	</p>
	{#if form}
		<p class="small">
			the form opens with your game version and progress filled in. you can see and change them
			before sending.
		</p>
	{/if}
</section>

<style>
	.end-notice {
		border: 2px dashed var(--text);
		border-radius: 8px;
		padding: 1rem;
		text-align: center;
	}

	p {
		margin: 0;
		line-height: 1.5;
	}

	a {
		color: var(--blue);
		font-weight: 700;
	}

	.small {
		margin-top: 0.5rem;
		font-size: 0.85rem;
		opacity: 0.85;
	}
</style>
