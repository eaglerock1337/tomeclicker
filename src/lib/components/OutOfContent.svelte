<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import { FEEDBACK_NOTE, feedbackUrl } from '#lib/utils/feedback.ts';

	interface Props {
		game: Game;
		/** What the player is ready for that isn't built yet, such as "zone 3" */
		next: string;
		/** The same for the form, where "tier 2" alone wouldn't say of what */
		formName?: string;
	}

	let { game, next, formName = next }: Props = $props();
</script>

<!-- The operator's words (2026-12-30, design/drafts/sharing-words.md §2) -->
<div class="out-of-content">
	<p>
		you're ready for {next}, but the developer isn't. maybe you should
		<a href={feedbackUrl('end', game, formName)} target="_blank" rel="external noopener noreferrer">
			bug him and let him know
		</a>.
	</p>
	<p class="note">{FEEDBACK_NOTE}</p>
</div>

<style>
	.out-of-content {
		padding: 1rem;
		border: 1px dashed var(--text);
		border-radius: 8px;
		font: 0.9rem/1.45 var(--font-data);
		color: var(--text);
	}

	p {
		margin: 0;
	}

	.note {
		margin-top: 0.5rem;
		font-size: 0.8rem;
		opacity: 0.8;
	}

	a {
		color: var(--blue);
	}
</style>
