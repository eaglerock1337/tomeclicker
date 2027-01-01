<script lang="ts">
	import { X } from '@lucide/svelte';
	import { specialShare } from '#lib/adventure/gear.ts';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import {
		canLevelUpItem,
		isOwnedJewelry,
		type LoadoutSlot,
		type OwnedItem
	} from '#lib/adventure/arsenal.ts';
	import {
		bonusLabel,
		bonusText,
		combatStats,
		gearRules,
		itemIcon,
		jewelryLines,
		jewelryRules,
		refineScale,
		mainParts,
		regenText,
		dodgeText,
		SLOT_BONUS_NAME,
		bonusTypeLabel,
		slotLabel,
		specialValues,
		training,
		valueText
	} from '#lib/utils/gear-display.ts';
	import { isCharm } from '#lib/config/jewelry.ts';
	import { bonusType } from '#lib/adventure/slot-bonus.ts';
	import { formatPercent, formatValue } from '#lib/utils/format.ts';

	interface Props {
		owned: OwnedItem;
		/** What the slot bonus adds to its main stats, as worn or once equipped, as a share */
		slotBonus: number;
		zoneName: string;
		/** Floating over the page: phones, and desktop once the panel has scrolled away */
		docked: boolean;
		onclose: () => void;
		onrefine: () => void;
		onequip: (slot: LoadoutSlot) => void;
		onunequip: (slot: LoadoutSlot) => void;
	}
	let { owned, slotBonus, zoneName, docked, onclose, onrefine, onequip, onunequip }: Props =
		$props();

	// Floating, it is out of the reading order, so it takes focus and Escape closes it
	let panel = $state<HTMLElement>();
	$effect(() => {
		if (docked) panel?.focus({ preventScroll: true });
	});

	const MAX = gearRules.maxLevel;
	const item = $derived(owned.item);
	const maxed = $derived(owned.level === (isOwnedJewelry(owned) ? jewelryRules.maxLevel : MAX));
	const held = $derived(isOwnedJewelry(owned) ? 0 : owned.held);
	// Jewelry has no training: its specials grow with its level alone (0024 §5)
	const trained = $derived(isOwnedJewelry(owned) ? undefined : training(owned));
	type Line = {
		stat: string;
		label: string;
		value: string;
		power?: string;
		next?: string;
		max?: string;
	};
	// Values as text. A main stat's `value` is the item's own and `power` what the slot bonus adds;
	// `next` and `max` are what the held copies would raise the item's own value to
	const lines = $derived.by((): { main: Line[]; special: Line[] } => {
		if (isOwnedJewelry(owned)) return jewelryLines(owned.item, owned.level, slotBonus);
		const { item, level, mastery } = owned;
		const nextLevel = level + owned.held;
		const share = specialShare(level, mastery, gearRules);
		return {
			main: combatStats
				.filter(([stat]) => item.base[stat])
				.map(([stat, label]) => {
					const base = item.base[stat]! * refineScale(level);
					return {
						stat,
						label,
						// The two add up to what combat uses once worn
						...mainParts(base, base * (1 + slotBonus)),
						next: bonusText(item.base[stat]! * refineScale(nextLevel))
					};
				}),
			special: specialValues(item).map(({ stat, label, full, isPercent }) => ({
				stat,
				label,
				value: bonusText(full * share, isPercent),
				max: valueText((full * level) / MAX, isPercent),
				next: valueText((full * nextLevel) / MAX, isPercent)
			}))
		};
	});
	const trainingNote = $derived.by(() => {
		if (!trained) return maxed ? '' : 'levels up each time it drops.';
		if (trained.full) return maxed ? 'fully trained.' : 'full. level up to raise it.';
		const [exp, goal] = [trained.exp, trained.goal].map((n) => formatValue(n, { narrow: true }));
		return `${exp} / ${goal} EXP`;
	});
	// The chance alone doesn't say what it does
	const elementalNote = $derived.by(() => {
		const extra = isOwnedJewelry(owned) ? undefined : owned.item.special.elemental;
		return extra && `a ${extra.element} adds ${formatPercent(extra.share)} damage to the hit.`;
	});
	const regen = $derived(isOwnedJewelry(owned) ? regenText(owned.item, owned.level) : null);
	const dodge = $derived(isOwnedJewelry(owned) ? dodgeText(owned.item, owned.level) : null);
	const slots = $derived(owned.locked ? [] : owned.slots);
</script>

<svelte:window
	onkeydown={(event) => {
		if (docked && event.key === 'Escape') onclose();
	}}
/>

<section
	class="details"
	class:docked
	data-cue-box={canLevelUpItem(owned) ? 'green' : undefined}
	aria-label="item details"
	tabindex="-1"
	bind:this={panel}
>
	<header>
		<ItemIcon name={itemIcon(item)} size="1.6rem" />
		<div class="title">
			<h2>{item.name}</h2>
			<small>
				{zoneName} · {bonusTypeLabel(bonusType(item))}{owned.equippedSlot
					? ' · equipped'
					: ''}{owned.locked ? ' · locked' : ''}
			</small>
		</div>
		<div class="level" class:maxed>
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
		{#each lines.main as line (line.stat)}
			<p class="main">
				<span>
					<strong>{line.label} {line.value}</strong>
					{#if line.power}
						<span class="power">{`(${line.power} ${SLOT_BONUS_NAME})`}</span>
					{/if}
				</span>
				<!-- The item's own value, to compare with the one before the arrow -->
				{#if held && line.next}
					<span class="gain" title="after level up">→ {line.next}</span>
				{/if}
			</p>
		{/each}
		<!-- One bar: every special of an item trains on the same EXP (0024 §1) -->
		<div class="special" class:full={trained?.full}>
			<h3>{bonusLabel(owned)}</h3>
			{#each lines.special as line (line.stat)}
				<p class="row">
					<strong>{line.label} {line.value}</strong>
					{#if line.max}
						<span>
							max {line.max}
							{#if held}<b class="gain" title="after level up">→ {line.next}</b>{/if}
						</span>
					{/if}
				</p>
			{/each}
			{#if elementalNote}<p>{elementalNote}</p>{/if}
			{#if regen}<p class="regen">{regen}</p>{/if}
			{#if dodge}<p class="dodge">{dodge}</p>{/if}
			{#if trained}
				<div class="bar"><i style:width="{trained.share * 100}%"></i></div>
				<p>{trainingNote}</p>
			{/if}
		</div>
		{#if !trained && trainingNote}<p class="note">{trainingNote}</p>{/if}
		{#if item.flavor}
			<!-- *word* is stressed: every other piece between the asterisks -->
			<p class="flavor">
				{#each item.flavor.split('*') as part, n (n)}{#if n % 2}<em>
							{part}
						</em>{:else}{part}{/if}{/each}
			</p>
		{/if}
	</div>

	<div class="actions">
		{#if trained}
			<button class="refine" disabled={!held} onclick={onrefine}>
				{maxed ? 'max level' : held ? `level up +${held}` : 'no copies to use'}
			</button>
		{/if}
		{#if owned.locked}
			<p class="locked">returns when it drops again.</p>
		{/if}
		{#if isCharm(item)}<p class="locked">always active.</p>{/if}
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
	/* The header's max level colour, as on a maxed tile */
	.level.maxed {
		color: var(--yellow);
	}
	.level.maxed small {
		font-weight: 700;
		opacity: 1;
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
	/* Like the +n badge: green text on the card's own background is too faint in some themes */
	.gain {
		padding: 0.05rem 0.35rem;
		border-radius: 6px;
		color: var(--bg);
		background: var(--green);
		font-size: 0.85rem;
		font-weight: 700;
	}
	.power {
		display: inline-block;
		margin-left: 0.35rem;
		font-size: 0.8em;
	}
	.special {
		margin: 0.3rem 0 0.6rem;
		padding: 0.6rem 0.75rem;
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 8px;
	}
	/* Prose, so Lato and larger than the figures (0024 §6) */
	.flavor {
		margin-bottom: 0.6rem;
		font:
			400 0.95rem/1.4 Lato,
			sans-serif;
	}
	.note {
		margin-bottom: 0.6rem;
		opacity: 0.8;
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
	.locked {
		flex: 1 1 8rem;
		align-self: center;
		font-size: 0.8rem;
		text-align: center;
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
			max-height: min(70dvh, 31rem);
			padding: 0.7rem 0.8rem;
		}
	}
</style>
