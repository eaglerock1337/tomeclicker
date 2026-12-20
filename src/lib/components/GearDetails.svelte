<script lang="ts">
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import { itemEffects, slotLabel } from '#lib/utils/gear-display.ts';

	let { owned }: { owned: OwnedGear } = $props();
	const special = (level: number) =>
		[
			itemEffects(owned.item.special.flat ?? {}, level),
			itemEffects(owned.item.special.percent ?? {}, level, true)
		]
			.filter(Boolean)
			.join(' · ');
</script>

<p>{slotLabel(owned.item.slot)} · level {owned.level}</p>
<dl>
	<dt>base</dt>
	<dd>{itemEffects(owned.item.base, owned.level)}</dd>
	<dt>magic</dt>
	<dd>{special(owned.level)}</dd>
</dl>

<style>
	p {
		margin: 0.25rem 0;
	}
	dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.15rem 0.75rem;
		margin: 0.5rem 0;
	}
	dd {
		margin: 0;
	}
</style>
