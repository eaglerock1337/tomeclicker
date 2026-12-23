<script lang="ts">
	import { Check } from '@lucide/svelte';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import type { OwnedGear } from '#lib/managers/adventure-manager.ts';
	import { gearRules, itemIcon } from '#lib/utils/gear-display.ts';

	interface Props {
		/** null: not found yet, a dim "?" (0024 §3) */
		owned: OwnedGear | null;
		selected?: boolean;
		/** Set on the paper doll: the slot it is worn in. Its place already says it is equipped */
		wornIn?: string;
		onselect?: (key: string) => void;
	}
	let { owned, selected = false, wornIn, onselect }: Props = $props();

	const name = $derived(owned ? (owned.item.short ?? owned.item.name) : '');
	const maxed = $derived(owned?.level === gearRules.maxLevel);
	const percent = (level: number) => (level / gearRules.maxLevel) * 100;
	const label = $derived(
		owned
			? [
					wornIn ? `${wornIn}: ${owned.item.name}` : owned.item.name,
					`+${owned.level}`,
					`mastery ${owned.mastery}`,
					!wornIn && owned.equippedSlot ? 'equipped' : '',
					owned.held ? `${owned.held} ready to refine` : ''
				]
					.filter(Boolean)
					.join(', ')
			: ''
	);
</script>

{#if owned}
	<button
		class="tile"
		class:worn={owned.equippedSlot && !wornIn}
		class:on-doll={wornIn}
		class:maxed
		class:selected
		aria-label={label}
		aria-pressed={selected}
		onclick={() => onselect?.(owned.key)}
	>
		{#if owned.equippedSlot && !wornIn}
			<span class="mark"><Check size="0.7rem" strokeWidth={2.5} aria-hidden="true" /></span>
		{/if}
		{#if owned.held > 0}<span class="held">×{owned.held}</span>{/if}
		<ItemIcon name={itemIcon(owned.item)} />
		<span class="name">{name}</span>
		<span class="level">+{owned.level}</span>
		<span class="bar">
			<i style:width="{percent(owned.mastery)}%"></i>
			{#if !maxed}<b style:left="{percent(owned.level)}%"></b>{/if}
		</span>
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
		height: 4.5rem;
		padding: 4px 2px 9px;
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
	.selected {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}
	.name {
		flex: none;
		max-width: 100%;
		font:
			400 0.72rem/1.1 Lato,
			sans-serif;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.level {
		font-size: 0.66rem;
		font-weight: 700;
		line-height: 1.1;
	}
	.maxed .level {
		color: var(--yellow);
	}
	/* Mastery, with a tick at the refine that caps it */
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
	.bar b {
		position: absolute;
		top: -2px;
		bottom: -2px;
		width: 2px;
		margin-left: -1px;
		border-radius: 1px;
		background: var(--text);
	}
	.mark {
		position: absolute;
		top: 3px;
		left: 3px;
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
		top: -6px;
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
	.unfound {
		padding: 0;
		background: transparent;
		border-color: color-mix(in srgb, var(--text) 22%, transparent);
		font:
			700 1.3rem Lato,
			sans-serif;
	}
	.unfound span {
		opacity: 0.4;
	}
	/* Ten to a row on a tablet: the tightest tiles */
	@media (min-width: 701px) and (max-width: 1023px) {
		.name {
			font-size: 0.6rem;
		}
	}
	@media (max-width: 700px) {
		.tile:not(.on-doll) {
			height: 4.3rem;
			padding: 3px 1px 9px;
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
		.name {
			font-size: 0.5rem;
		}
	}
</style>
