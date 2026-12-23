<script lang="ts">
	import { X } from '@lucide/svelte';
	import { masteryCost, specialShare } from '#lib/adventure/gear.ts';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import type { EquipmentSlot } from '#lib/config/gear.ts';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import {
		bonusText,
		combatStats,
		formatCombatStat,
		gearRules,
		itemEffects,
		itemIcon,
		refineScale,
		slotLabel
	} from '#lib/utils/gear-display.ts';
	import { formatPercent, formatValue } from '#lib/utils/format.ts';

	interface Props {
		owned: OwnedGear;
		zoneName: string;
		/** Floating over the page: phones, and desktop once the panel has scrolled away */
		docked: boolean;
		onclose: () => void;
		onrefine: () => void;
		onequip: (slot: EquipmentSlot) => void;
		onunequip: (slot: EquipmentSlot) => void;
	}
	let { owned, zoneName, docked, onclose, onrefine, onequip, onunequip }: Props = $props();

	// Floating, it is out of the reading order, so it takes focus and Escape closes it
	let panel = $state<HTMLElement>();
	$effect(() => {
		if (docked) panel?.focus({ preventScroll: true });
	});

	const MAX = gearRules.maxLevel;
	const item = $derived(owned.item);
	const maxed = $derived(owned.level === MAX);
	// What the next refine gives: every held copy, or one more if none are held
	const nextLevel = $derived(owned.level + (owned.held || 1));
	const share = $derived(specialShare(owned.level, owned.mastery, gearRules));
	const mainStats = $derived(combatStats.filter(([stat]) => item.base[stat]));
	const specials = $derived(
		(['flat', 'percent'] as const).flatMap((kind) =>
			combatStats
				.filter(([stat]) => item.special[kind]?.[stat])
				.map(([stat, label]) => ({
					id: `${kind}-${stat}`,
					label,
					full: item.special[kind]![stat]!,
					isPercent: kind === 'percent'
				}))
		)
	);
	const missing = $derived(MAX - owned.level - owned.held);
	const masteryNote = $derived.by(() => {
		if (owned.mastery === MAX) return 'fully mastered.';
		const into = formatValue(owned.masteryInto, { narrow: true });
		if (owned.mastery === owned.level) {
			return owned.masteryInto > 0
				? `at the cap. ${into} EXP banked for the next refine.`
				: 'at the cap. refine it to raise the cap.';
		}
		const cost = formatValue(masteryCost(owned.mastery, gearRules), { narrow: true });
		return `${into} / ${cost} EXP to mastery ${owned.mastery + 1}.`;
	});
	const slots = $derived<EquipmentSlot[]>(
		item.slot === 'either-hand' ? ['main-hand', 'off-hand'] : [item.slot]
	);
</script>

<svelte:window
	onkeydown={(event) => {
		if (docked && event.key === 'Escape') onclose();
	}}
/>

<section class="details" class:docked aria-label="item details" tabindex="-1" bind:this={panel}>
	<header>
		<ItemIcon name={itemIcon(item)} size="1.6rem" />
		<div class="title">
			<h2>{item.name}</h2>
			<small>
				{zoneName} · {slotLabel(item.slot)}{owned.equippedSlot ? ' · equipped' : ''}
			</small>
		</div>
		<div class="level">
			+{owned.level}
			{#if owned.held}<small>×{owned.held} held</small>{/if}
		</div>
		{#if docked}
			<button class="close" aria-label="close" onclick={onclose}>
				<X size="1.3rem" aria-hidden="true" />
			</button>
		{/if}
	</header>

	<div class="scroll">
		<div class="columns">
			<div>
				<div class="part">
					<h3>
						main stats <span>×{formatCombatStat(refineScale(owned.level))} at +{owned.level}</span>
					</h3>
					{#each mainStats as [stat, label] (stat)}
						<p class="row">
							<span>{label}</span>
							<strong>{bonusText(item.base[stat]! * refineScale(owned.level))}</strong>
							<span class="next">
								{maxed
									? 'maxed'
									: `${bonusText(item.base[stat]! * refineScale(nextLevel))} at +${nextLevel}`}
							</span>
						</p>
					{/each}
				</div>
				<div class="part">
					<h3>
						mastery {owned.mastery}
						{#if !maxed}<span>cap {owned.level}, set by refine</span>{/if}
					</h3>
					<div class="bar">
						<i style:width="{(owned.mastery / MAX) * 100}%"></i>
						{#if !maxed}<b style:left="{(owned.level / MAX) * 100}%"></b>{/if}
					</div>
					<p class="note">{masteryNote}</p>
				</div>
			</div>
			<div>
				<div class="part">
					<h3>special <span>{formatPercent(share)} of full</span></h3>
					{#each specials as { id, label, full, isPercent } (id)}
						<p class="row">
							<span>{label}</span>
							<strong>{bonusText(full * share, isPercent)}</strong>
							<span class="next">full {bonusText(full, isPercent)}</span>
						</p>
					{/each}
				</div>
				<div class="part">
					<h3>
						refine
						<span>+{owned.level} of {MAX}{owned.held ? ` · ${owned.held} held` : ''}</span>
					</h3>
					<div class="bar">
						<em style:width="{((owned.level + owned.held) / MAX) * 100}%"></em>
						<i style:width="{(owned.level / MAX) * 100}%"></i>
					</div>
					<p class="note">
						{#if maxed}
							fully refined.
						{:else}
							at +{MAX}: {itemEffects(item.base, refineScale(MAX))}.
							{missing
								? `${missing} more ${missing === 1 ? 'copy' : 'copies'} needed.`
								: 'every copy is held.'}
						{/if}
					</p>
				</div>
			</div>
		</div>
	</div>

	<div class="actions">
		<button class="refine" disabled={!owned.held} onclick={onrefine}>
			{#if maxed}
				max +{MAX}
			{:else if owned.held}
				refine ×{owned.held} → +{nextLevel}
			{:else}
				refine: no copies held
			{/if}
		</button>
		{#each slots as slot (slot)}
			{#if owned.equippedSlot === slot}
				<button aria-label="unequip {slotLabel(slot)}" onclick={() => onunequip(slot)}>
					unequip
				</button>
			{:else}
				<button onclick={() => onequip(slot)}>
					{slots.length === 1 ? 'equip' : `equip in ${slotLabel(slot)}`}
				</button>
			{/if}
		{/each}
	</div>
</section>

<style>
	/* Size containment: beside the doll the panel takes the height that is left and scrolls
	   inside, so choosing another item never moves the page */
	.details {
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		height: 100%;
		padding: 0.85rem 1rem;
		overflow: hidden;
		container-type: size;
		color: var(--text);
		background: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
	}
	.details:focus {
		outline: none;
	}
	.docked {
		position: fixed;
		z-index: 100;
		right: 1rem;
		bottom: 7.4rem;
		width: 25rem;
		height: auto;
		max-height: calc(100dvh / var(--zoom, 1) - 11rem);
		container-type: inline-size;
		box-shadow: 0 4px 24px rgba(0, 0, 0, 0.5);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	header > :global(svg) {
		flex: none;
	}
	.title {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	h2 {
		font:
			300 1.25rem Lato,
			sans-serif;
	}
	small {
		display: block;
		font-size: 0.68rem;
		font-weight: 300;
		opacity: 0.8;
	}
	.level {
		margin-left: auto;
		font-size: 1.15rem;
		font-weight: 700;
		text-align: right;
		white-space: nowrap;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		margin-top: 0.6rem;
		overflow-y: auto;
		font-size: 0.74rem;
	}
	.part {
		padding: 0.5rem 0;
		border-top: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
	}
	h3 {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.3rem;
		font:
			700 0.72rem Lato,
			sans-serif;
	}
	h3 span {
		font: 300 0.68rem var(--font-data);
		opacity: 0.8;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 7.5em;
		gap: 0.15rem 0.9rem;
	}
	.next {
		text-align: right;
		opacity: 0.8;
	}
	.bar {
		position: relative;
		height: 10px;
		margin: 0.15rem 0 0.35rem;
		border-radius: 5px;
		background: color-mix(in srgb, var(--text) 18%, transparent);
	}
	.bar i,
	.bar em {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 5px;
		background: var(--text);
	}
	.bar em {
		background: color-mix(in srgb, var(--text) 35%, transparent);
	}
	.bar b {
		position: absolute;
		top: -3px;
		bottom: -3px;
		width: 3px;
		margin-left: -1.5px;
		background: var(--text);
	}
	.note {
		font-size: 0.68rem;
		line-height: 1.45;
		opacity: 0.85;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		padding-top: 0.55rem;
		border-top: 2px solid var(--text);
	}
	button {
		color: var(--text);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.actions button {
		flex: 1 1 8rem;
		min-height: 44px;
		font-size: 0.8rem;
		font-weight: 400;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 10px;
	}
	.actions .refine {
		flex-basis: 100%;
		font-weight: 700;
		color: var(--alt-bg);
		background: var(--green);
		border-color: var(--green);
	}
	.actions .refine:disabled {
		color: var(--text);
		background: var(--alt-bg);
		border-color: var(--text);
		opacity: 0.6;
		cursor: not-allowed;
	}
	.close {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		margin: -8px -10px -8px 0;
		padding: 0;
		background: none;
		border: 0;
	}
	@container (min-width: 28rem) {
		.columns {
			display: grid;
			grid-template-columns: 1fr 1fr;
			column-gap: 1.5rem;
			font-size: 0.8rem;
		}
		.part {
			padding: 0.75rem 0;
		}
		.actions {
			flex-wrap: nowrap;
		}
		.actions .refine {
			flex: 2 1 14rem;
		}
	}
	@media (max-width: 1023px) {
		.docked {
			left: 0.5rem;
			right: 0.5rem;
			bottom: 118px;
			width: auto;
			max-height: min(60dvh, 31rem);
			padding: 0.7rem 0.8rem;
		}
	}
</style>
