<script lang="ts">
	import type { AdventureGoal } from '#lib/game.ts';
	import { whereAmI } from '#lib/data/where-am-i.ts';

	/** Where the character is and what they make of it (0029 §2), with the wins so far */
	let { goal }: { goal: AdventureGoal } = $props();

	const count = $derived('need' in goal ? goal : null);
	const words = $derived(whereAmI(goal));
</script>

<section class="goal" aria-label={words.title}>
	<p class="title">
		{words.title}
		{#if count}
			<span class="count" aria-hidden="true">{count.have}/{count.need}</span>
			<span class="visually-hidden">{count.have} of {count.need} wins.</span>
		{/if}
	</p>
	<p class="detail">{words.here} {words.line}</p>
	{#if count}
		<span class="track" aria-hidden="true">
			<span class="fill" style:width="{(count.have / count.need) * 100}%"></span>
		</span>
	{/if}
</section>

<style>
	/* Blue: the next step, nothing to press here (0003) */
	.goal {
		position: relative;
		overflow: hidden;
		margin: 0 0 1rem;
		padding: 0.6rem 0.75rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-inline-start: 4px solid var(--blue);
		border-radius: 8px;
		color: var(--text);
		font-family: var(--font-data);
	}

	p {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.title {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.95rem;
		font-weight: 700;
	}

	.count {
		flex: none;
	}

	.detail {
		margin-top: 0.15rem;
		font-size: 0.8rem;
	}

	.track {
		position: absolute;
		inset: auto 0 0;
		height: 4px;
		background: color-mix(in srgb, var(--text) 20%, transparent);
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--blue);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	/* As wide as the side column under it */
	@media (min-width: 1024px) {
		.goal {
			max-width: 22rem;
			box-sizing: border-box;
		}
	}
</style>
