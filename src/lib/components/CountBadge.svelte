<script lang="ts">
	import type { CountBadge } from '#lib/utils/nav-cues.ts';

	// A count on the top right corner of its (positioned) parent. The parent button points
	// at `id` with aria-describedby, since its own label hides this text from screen readers
	let { id, badge }: { id: string; badge: CountBadge | undefined } = $props();
</script>

{#if badge}
	<span {id} class="notification-badge" class:green={badge.tone === 'green'}>
		{badge.count} <span class="what">{badge.label}</span>
	</span>
{/if}

<style>
	.notification-badge {
		position: absolute;
		top: -6px;
		right: -6px;
		box-sizing: border-box;
		min-width: 20px;
		height: 20px;
		padding: 0 3px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 2px solid var(--bg);
		border-radius: 10px;
		font: 700 0.65rem/1 var(--font-data);
		color: var(--bg);
		background: var(--blue);
	}
	.green {
		background: var(--green);
	}
	.what {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
