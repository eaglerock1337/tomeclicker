<script lang="ts">
	import { X } from '@lucide/svelte';
	import { specialShare } from '#lib/adventure/gear.ts';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import type { EquipmentSlot } from '#lib/config/gear.ts';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import {
		bonusText,
		combatStats,
		gearRules,
		itemIcon,
		refineScale,
		slotLabel,
		training,
		valueText
	} from '#lib/utils/gear-display.ts';
	import { formatValue } from '#lib/utils/format.ts';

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
	// What the held copies would raise it to
	const nextLevel = $derived(owned.level + owned.held);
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
	const trained = $derived(training(owned));
	const trainingNote = $derived.by(() => {
		if (trained.full) return maxed ? 'fully trained.' : 'full. level up to raise it.';
		const [exp, goal] = [trained.exp, trained.goal].map((n) => formatValue(n, { narrow: true }));
		return `${exp} / ${goal} EXP`;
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
			level {owned.level}
			{#if maxed}<small>max</small>{/if}
		</div>
		{#if docked}
			<button class="close" aria-label="close" onclick={onclose}>
				<X size="1.3rem" aria-hidden="true" />
			</button>
		{/if}
	</header>

	<div class="scroll">
		{#each mainStats as [stat, label] (stat)}
			<p class="main">
				<strong>{label} {bonusText(item.base[stat]! * refineScale(owned.level))}</strong>
				{#if owned.held}
					<span class="gain" title="after level up">
						→ {bonusText(item.base[stat]! * refineScale(nextLevel))}
					</span>
				{/if}
			</p>
		{/each}
		<!-- One bar: every special of an item trains on the same EXP (0024 §1) -->
		<div class="special" class:full={trained.full}>
			<h3>special {specials.length === 1 ? 'ability' : 'abilities'}</h3>
			{#each specials as { id, label, full, isPercent } (id)}
				<p class="row">
					<strong>{label} {bonusText(full * share, isPercent)}</strong>
					<span>
						max {valueText((full * owned.level) / MAX, isPercent)}
						{#if owned.held}
							<b class="gain" title="after level up">
								→ {valueText((full * nextLevel) / MAX, isPercent)}
							</b>
						{/if}
					</span>
				</p>
			{/each}
			<div class="bar"><i style:width="{trained.share * 100}%"></i></div>
			<p>{trainingNote}</p>
		</div>
	</div>

	<div class="actions">
		<button class="refine" disabled={!owned.held} onclick={onrefine}>
			{maxed ? 'max level' : owned.held ? `level up ×${owned.held}` : 'no copies to use'}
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
	.main,
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 0.75rem;
	}
	.main {
		padding: 0.4rem 0;
		font-size: 1.15rem;
	}
	.main:first-child {
		padding-top: 0.6rem;
		border-top: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
	}
	/* Like the ×n badge: green text on the card's own background is too faint in some themes */
	.gain {
		padding: 0.05rem 0.35rem;
		border-radius: 6px;
		color: var(--bg);
		background: var(--green);
		font-size: 0.85rem;
		font-weight: 700;
	}
	.special {
		margin: 0.3rem 0 0.6rem;
		padding: 0.6rem 0.75rem;
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 8px;
	}
	h3 {
		font:
			700 0.85rem Lato,
			sans-serif;
	}
	.row {
		margin-top: 0.3rem;
	}
	.row .gain {
		font-size: 0.72rem;
	}
	.row strong {
		font-size: 1rem;
	}
	.bar {
		height: 10px;
		margin: 0.4rem 0 0.3rem;
		overflow: hidden;
		border-radius: 5px;
		background: color-mix(in srgb, var(--text) 18%, transparent);
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--text);
	}
	.full .bar i {
		background: var(--green);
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
