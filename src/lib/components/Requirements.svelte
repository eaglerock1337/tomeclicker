<script lang="ts">
	interface Props {
		requirements: { label: string; current: number; required: number; met: boolean }[];
		wideFirst?: boolean;
		identity?: boolean;
	}
	let { requirements, wideFirst = false, identity }: Props = $props();
</script>

<div class="requirements">
	<div class="requirements-grid">
		{#each requirements as req, i (req.label)}
			<div class="requirement-item" class:met={req.met} class:wide={wideFirst && i === 0}>
				<span class="requirement-label">{req.label}:</span>
				<span class="requirement-value">
					{req.current} / {req.required}
					{#if req.met}✓{/if}
				</span>
				<span class="visually-hidden">{req.met ? '(done)' : '(not yet)'}</span>
			</div>
		{/each}
		{#if identity !== undefined}
			<div class="requirement-item identity-requirement" class:met={identity}>
				<span class="requirement-label">define your identity:</span>
				<span class="requirement-value">
					{identity ? '✓' : '✗'}
				</span>
			</div>
		{/if}
	</div>
</div>

<style>
	/* The grid follows its own width, not the viewport's: stacked on phones,
	   two columns once a box has room for its label and value (operator, 2026-12-13) */
	.requirements {
		container-type: inline-size;
		margin-bottom: 1rem;
	}

	.requirements-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	@container (min-width: 30rem) {
		.requirements-grid {
			/* minmax(0, …): the nowrap values mustn't push the grid past its edge */
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.wide {
		grid-column: 1 / -1;
	}

	.requirement-item {
		display: flex;
		flex-wrap: wrap; /* on very narrow phones the value drops under its label */
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
		transition: border-color 0.3s;
		font-size: 0.9rem;
	}

	/* Met requirements are green, as on the adventure unlock (operator, 2026-12-13) */
	.requirement-item.met {
		border-color: var(--green);
	}

	.requirement-label {
		min-width: 0;
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
	}

	.requirement-value {
		color: var(--text);
		font-family: var(--font-data);
		font-weight: 700;
		white-space: nowrap;
		margin-left: auto;
	}

	.requirement-item.met .requirement-value {
		color: var(--green);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	/* Waiting on a name: yellow (stalled, like the navbar's Adventure icon) with a red ✗,
	   so it's clear what holds adventure up (operator, 2026-12-13, 0003) */
	.identity-requirement:not(.met) {
		border-color: var(--yellow);
	}

	.identity-requirement:not(.met) .requirement-value {
		color: var(--red);
	}

	.identity-requirement {
		grid-column: 1 / -1; /* Span full width */
		justify-content: center;
		font-weight: 600;
	}
</style>
