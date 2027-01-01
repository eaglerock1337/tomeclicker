<script lang="ts">
	import type { AdventureGoal } from '#lib/game.ts';

	/** The adventure page's one goal (0029 §2): what to do and where, and how far along it is */
	let { goal }: { goal: AdventureGoal } = $props();

	const count = $derived('need' in goal ? goal : null);
	const text = $derived.by(() => {
		switch (goal.kind) {
			case 'first-run':
				return { title: 'win your first run.', detail: `start at ${goal.where}.` };
			case 'open-area':
				return { title: `win at ${goal.where}.`, detail: `opens ${goal.name}.` };
			case 'boss': {
				// A boss named "the ..." brings its own article
				const the = goal.name.startsWith('the ') ? '' : 'the ';
				return { title: `beat ${the}${goal.name}.`, detail: `waiting at ${goal.where}.` };
			}
			case 'open-marathon':
				return { title: `win at ${goal.where}.`, detail: `opens "${goal.name}".` };
			case 'marathon':
				return { title: `${goal.name}.`, detail: `${goal.fights} fights, and HP carries over.` };
		}
	});
</script>

<section class="goal" aria-label="next goal">
	<p class="title">
		{text.title}
		{#if count}
			<span class="count" aria-hidden="true">{count.have}/{count.need}</span>
			<span class="visually-hidden">{count.have} of {count.need} wins.</span>
		{/if}
	</p>
	<p class="detail">{text.detail}</p>
	{#if count}
		<span class="track" aria-hidden="true">
			<span class="fill" style:width="{(count.have / count.need) * 100}%"></span>
		</span>
	{/if}
</section>

<style>
	/* Blue: the next goal, nothing to press here (0003) */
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
