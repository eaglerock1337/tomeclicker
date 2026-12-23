<script lang="ts">
	import { specialShare } from '#lib/adventure/gear.ts';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import { gearRules, itemEffects, refineScale, slotLabel } from '#lib/utils/gear-display.ts';

	let { owned }: { owned: OwnedGear } = $props();
	const share = $derived(specialShare(owned.level, owned.mastery, gearRules));
	const special = $derived(
		[
			itemEffects(owned.item.special.flat ?? {}, share),
			itemEffects(owned.item.special.percent ?? {}, share, true)
		]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<p>{slotLabel(owned.item.slot)} · +{owned.level}</p>
<dl>
	<dt>base</dt>
	<dd>{itemEffects(owned.item.base, refineScale(owned.level))}</dd>
	<dt>magic</dt>
	<dd>{special}</dd>
	<dt>mastery</dt>
	<dd>{owned.mastery} of {owned.level}</dd>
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
