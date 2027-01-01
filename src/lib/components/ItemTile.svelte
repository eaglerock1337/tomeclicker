<script lang="ts">
	import { bonusType } from '#lib/adventure/slot-bonus.ts';
	import { Check, Lock } from '@lucide/svelte';
	import { isCharm } from '#lib/config/jewelry.ts';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import { isOwnedJewelry, type OwnedItem } from '#lib/adventure/arsenal.ts';
	import { formatPercent } from '#lib/utils/format.ts';
	import {
		ITEM_BONUS_NAME,
		gearRules,
		itemIcon,
		jewelryRules,
		bonusTypeLabel,
		training
	} from '#lib/utils/gear-display.ts';

	interface Props {
		/** null: not found yet, a dim "?" (0024 §3) */
		owned: OwnedItem | null;
		selected?: boolean;
		/** Set on the paper doll: the slot it is worn in. Its place already says it is equipped */
		wornIn?: string;
		onselect?: (key: string) => void;
	}
	let { owned, selected = false, wornIn, onselect }: Props = $props();

	const name = $derived(owned ? (owned.item.short ?? owned.item.name) : '');
	// Jewelry levels up by dropping: no copies to use and nothing to train (0024 §5)
	const gear = $derived(owned && !isOwnedJewelry(owned) ? owned : undefined);
	const held = $derived(gear?.held ?? 0);
	const maxed = $derived(owned?.level === (gear ? gearRules : jewelryRules).maxLevel);
	// A charm always counts, so it looks worn, without the mark of something you equipped
	const charm = $derived(!!owned && isCharm(owned.item));
	const trained = $derived(gear && training(gear));
	const label = $derived(
		owned
			? [
					wornIn ? `${wornIn}: ${owned.item.name}` : owned.item.name,
					wornIn ? '' : bonusTypeLabel(bonusType(owned.item)),
					owned.unseen ? 'new' : '',
					owned.locked ? 'locked' : '',
					`level ${owned.level}`,
					trained &&
						(trained.full
							? `${ITEM_BONUS_NAME} full`
							: `${ITEM_BONUS_NAME} ${formatPercent(trained.share)} trained`),
					!wornIn && owned.equippedSlot ? 'equipped' : '',
					charm ? 'always active' : '',
					held ? `${held} ready to level up` : ''
				]
					.filter(Boolean)
					.join(', ')
			: ''
	);
</script>

{#if owned}
	<button
		class="tile"
		class:worn={charm || (owned.equippedSlot && !wornIn)}
		class:on-doll={wornIn}
		class:maxed
		class:ready={held > 0}
		class:unseen={owned.unseen}
		class:locked={owned.locked}
		class:selected
		aria-label={label}
		aria-pressed={selected}
		onclick={() => onselect?.(owned.key)}
	>
		{#if owned.equippedSlot && !wornIn}
			<span class="mark"><Check size="0.7rem" strokeWidth={2.5} aria-hidden="true" /></span>
		{/if}
		{#if owned.unseen}<span class="new">new</span>{/if}
		{#if owned.locked}
			<span class="lock"><Lock size="0.75rem" aria-hidden="true" /></span>
		{/if}
		{#if held > 0}<span class="held">+{held}</span>{/if}
		<!-- Where it goes, since the drawing is of the item (operator, 2026-12-27). The doll
		     says it by place, and captions the hands -->
		{#if !wornIn}<span class="slot">{bonusTypeLabel(bonusType(owned.item))}</span>{/if}
		<ItemIcon name={itemIcon(owned.item)} size={wornIn ? '1.4rem' : '1.7rem'} />
		<span class="name">{name}</span>
		<span class="level">level {owned.level}</span>
		{#if trained}
			<span class="bar"><i style:width="{trained.share * 100}%"></i></span>
		{/if}
	</button>
{:else}
	<div class="tile unfound" role="img" aria-label="not found yet"><span>?</span></div>
{/if}

<style>
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		height: 6rem;
		/* The badges hang over the top edge, above the slot label */
		padding: 9px 2px 9px;
		color: var(--text);
		background: var(--alt-bg);
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 8px;
		font-family: var(--font-data);
	}
	button.tile {
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.on-doll {
		height: 100%;
		padding: 2px 2px 8px;
		background: var(--bg);
	}
	.worn {
		border: 2px solid var(--text);
		background: color-mix(in srgb, var(--text) 14%, var(--alt-bg));
	}
	.maxed {
		border: 2px solid var(--yellow);
	}
	/* Green: something to do now (0003). New items add the tint, so they still stand out */
	.ready {
		border: 2px solid var(--green);
	}
	.unseen {
		border: 2px solid var(--green);
		background: color-mix(in srgb, var(--green) 18%, var(--alt-bg));
	}
	/* Not found again since the retreat (0024 §2): dashed, faded and marked, as a locked
	   AP cell is, so colour is never the only cue (0003 rule 5) */
	.locked {
		border-style: dashed;
	}
	.locked > :global(:not(.lock, .new, .held)) {
		opacity: 0.45;
	}
	.lock {
		position: absolute;
		top: 40%;
		left: 3px;
		display: flex;
	}
	.selected {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}
	.slot {
		flex: none;
		font-size: 0.58rem;
		line-height: 1.1;
		letter-spacing: -0.03em;
		white-space: nowrap;
		opacity: 0.8;
	}
	.name {
		flex: none;
		max-width: 100%;
		font:
			400 0.72rem/1.25 Lato,
			sans-serif;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.level {
		font-size: 0.66rem;
		font-weight: 700;
		line-height: 1.1;
		white-space: nowrap;
	}
	.maxed .level {
		color: var(--yellow);
	}
	/* How far its specials are trained, of what its level allows */
	.bar {
		position: absolute;
		left: 6px;
		right: 6px;
		bottom: 4px;
		height: 5px;
		border-radius: 3px;
		background: color-mix(in srgb, var(--text) 18%, transparent);
	}
	.bar i {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 3px;
		background: var(--text);
	}
	.mark {
		position: absolute;
		/* The corner "new" uses: wearing an item clears its "new" */
		z-index: 2;
		top: -7px;
		left: -5px;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 4px;
		color: var(--bg);
		background: var(--text);
	}
	.held {
		position: absolute;
		z-index: 2;
		top: -9px;
		right: -5px;
		padding: 3px 5px;
		border: 1px solid var(--bg);
		border-radius: 9px;
		font-size: 0.62rem;
		font-weight: 700;
		line-height: 1;
		color: var(--bg);
		background: var(--green);
	}
	.new {
		position: absolute;
		z-index: 2;
		top: -9px;
		left: -5px;
		padding: 3px 5px;
		border: 1px solid var(--bg);
		border-radius: 9px;
		font-size: 0.62rem;
		font-weight: 700;
		line-height: 1;
		color: var(--bg);
		background: var(--green);
	}
	.unfound {
		padding: 0;
		border-color: color-mix(in srgb, var(--text) 22%, transparent);
		font:
			700 1.3rem Lato,
			sans-serif;
	}
	.unfound span {
		opacity: 0.4;
	}
	/* Four digits still fit where tiles are narrow */
	@media (max-width: 1149px) {
		.level {
			letter-spacing: -0.07em;
		}
	}
	@media (max-width: 700px) {
		.tile:not(.on-doll) {
			height: 5.6rem;
			padding: 9px 1px 9px;
		}
		.slot {
			font-size: 0.52rem;
			letter-spacing: -0.06em;
		}
		.name,
		.level {
			font-size: 0.6rem;
		}
		.bar {
			left: 4px;
			right: 4px;
		}
		.held {
			right: -3px;
		}
	}
	@media (max-width: 349px) {
		.slot {
			font-size: 0.44rem;
		}
		.level {
			font-size: 0.52rem;
		}
		.name {
			font-size: 0.5rem;
		}
	}
</style>
