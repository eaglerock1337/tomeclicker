<script lang="ts">
	import { bonusType } from '#lib/adventure/slot-bonus.ts';
	import { specialShare } from '#lib/adventure/gear.ts';
	import { isOwnedJewelry, type OwnedItem } from '#lib/adventure/arsenal.ts';
	import {
		bonusLabel,
		bonusText,
		gearRules,
		itemEffects,
		jewelryLines,
		refineScale,
		regenText,
		dodgeText,
		specialValues,
		bonusTypeLabel
	} from '#lib/utils/gear-display.ts';

	let { owned }: { owned: OwnedItem } = $props();
	const effects = $derived.by(() => {
		if (isOwnedJewelry(owned)) {
			const { main, special } = jewelryLines(owned.item, owned.level);
			const text = (lines: typeof main) =>
				lines.map(({ label, value }) => `${value} ${label}`).join(' · ');
			return { main: text(main), special: text(special) };
		}
		const { item, level, mastery } = owned;
		const share = specialShare(level, mastery, gearRules);
		return {
			main: itemEffects(item.base, refineScale(level)),
			special: specialValues(item)
				.map(({ full, isPercent, label }) => `${bonusText(full * share, isPercent)} ${label}`)
				.join(' · ')
		};
	});
</script>

<p>{bonusTypeLabel(bonusType(owned.item))} · level {owned.level}</p>
<dl>
	<dt>main</dt>
	<dd>{effects.main}</dd>
	<dt>{bonusLabel(owned)}</dt>
	<dd>{effects.special}</dd>
</dl>
{#if isOwnedJewelry(owned) && owned.item.regen}<p>{regenText(owned.item, owned.level)}</p>{/if}
{#if isOwnedJewelry(owned) && owned.item.dodge}<p>{dodgeText(owned.item, owned.level)}</p>{/if}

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
