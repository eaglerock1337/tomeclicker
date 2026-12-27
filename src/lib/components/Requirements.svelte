<script lang="ts">
	import { formatValue } from '#lib/utils/format.ts';

	interface Props {
		requirements: { label: string; current: number; required: number; met: boolean }[];
		wideFirst?: boolean;
		identity?: boolean;
		/** Opens the page where the name is set */
		onIdentity?: () => void;
	}
	let { requirements, wideFirst = false, identity, onIdentity }: Props = $props();
</script>

<div class="requirements">
	<div class="requirements-grid">
		{#each requirements as req, i (req.label)}
			<div class="requirement-item" class:met={req.met} class:wide={wideFirst && i === 0}>
				<span class="requirement-label">{req.label}:</span>
				<span class="requirement-value">
					{formatValue(req.current)} / {formatValue(req.required)}
					{#if req.met}✓{/if}
				</span>
				<span class="visually-hidden">{req.met ? '(done)' : '(not yet)'}</span>
				<!-- Decoration: the figures above already say it -->
				<span class="track" aria-hidden="true">
					<span class="fill" style:width="{Math.min(1, req.current / req.required) * 100}%"></span>
				</span>
			</div>
		{/each}
		{#if identity}
			<div class="requirement-item identity-requirement met">
				<span class="requirement-label">define your identity:</span>
				<span class="requirement-value">✓</span>
			</div>
		{:else if identity === false}
			<button type="button" class="requirement-item identity-requirement" onclick={onIdentity}>
				<span class="requirement-label">define your identity:</span>
				<span class="requirement-value">✗</span>
				<span class="where">go to settings to change your name</span>
			</button>
		{/if}
	</div>
</div>

<style>
	/* The grid follows its own width, not the viewport's: stacked on phones,
	   two columns once a box has room for its label and value (operator, 2026-12-13) */
	.requirements {
		container-type: inline-size;
	}

	.requirements-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.875rem 1.5rem;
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

	/* Rows with a thin bar rather than a box each: seven boxes filled a phone screen */
	.requirement-item {
		display: flex;
		flex-wrap: wrap; /* the bar takes its own line; on very narrow phones so does the value */
		justify-content: space-between;
		align-content: space-between; /* bars line up when only one of a pair wraps */
		gap: 0.375rem 0.5rem;
		color: var(--text);
		font-family: var(--font-data);
		font-size: 0.9rem;
	}

	.requirement-label {
		min-width: 0;
		font-weight: 400;
	}

	.requirement-value {
		font-weight: 700;
		white-space: nowrap;
		margin-left: auto;
	}

	.track {
		flex: 0 0 100%;
		height: 0.25rem;
		overflow: hidden;
		background: var(--bg);
		border-radius: 2px;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--text);
		border-radius: inherit;
	}

	/* Met requirements are green, as on the adventure unlock (operator, 2026-12-13) */
	.requirement-item.met .fill {
		background: var(--green);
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
	.identity-requirement {
		grid-column: 1 / -1; /* Span full width */
		justify-content: center;
		padding: 0.5rem;
		border: 1px solid var(--green);
		border-radius: 4px;
	}

	.identity-requirement:not(.met) {
		background: none;
		border-color: var(--yellow);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}

	.where {
		text-align: left;
		flex: 0 0 100%;
		color: var(--yellow);
		text-decoration: underline;
	}

	@media (hover: hover) {
		.identity-requirement:not(.met):hover {
			background: var(--bg);
		}
	}

	.identity-requirement:not(.met) .requirement-value {
		color: var(--red);
	}
</style>
