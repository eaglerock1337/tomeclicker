<script lang="ts">
	import Disclosure from '#lib/components/Disclosure.svelte';
	import ItemIcon from '#lib/components/icons/ItemIcon.svelte';
	import type { OwnedJewelry } from '#lib/managers/adventure-manager.ts';
	import { charmLines, itemIcon } from '#lib/utils/gear-display.ts';

	interface Props {
		charms: OwnedJewelry[];
		selectedKey: string | null;
		onselect: (key: string) => void;
	}
	let { charms, selectedKey, onselect }: Props = $props();
	let open = $state(true);
</script>

<!-- Charms have no slot: every one found always counts (0024 §6) -->
<section class="charms" aria-label="charms">
	<Disclosure title="charms" id="charms-body" level={2} bind:open>
		<p>charms are always active. they level up each time they drop.</p>
		<ul>
			{#each charms as charm (charm.key)}
				<li>
					<button
						class:selected={charm.key === selectedKey}
						class:unseen={charm.unseen}
						aria-pressed={charm.key === selectedKey}
						onclick={() => onselect(charm.key)}
					>
						<ItemIcon name={itemIcon(charm.item)} size="1.9rem" />
						<span class="text">
							<span class="head">
								<strong>{charm.item.name}</strong>
								{#if charm.unseen}<span class="new">new</span>{/if}
								<span class="level">level {charm.level}</span>
							</span>
							<span class="lines">
								{#each charmLines(charm) as line (line.stat)}
									<span>{line.label} <b>{line.value}</b></span>
								{/each}
							</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</Disclosure>
</section>

<style>
	.charms {
		min-width: 0;
		padding: 0.25rem 0.75rem;
		background: var(--alt-bg);
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 10px;
	}
	.charms :global(.disclosure-head) {
		font:
			700 1.05rem Lato,
			sans-serif;
	}
	.charms :global(.disclosure-body) {
		max-height: none;
	}
	p {
		margin: 0 0 0.5rem;
		font-size: 0.7rem;
		opacity: 0.8;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 21rem), 1fr));
		gap: 0.5rem;
		margin: 0 0 0.5rem;
		padding: 0;
		list-style: none;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		padding: 0.55rem 0.7rem;
		color: var(--text);
		background: var(--bg);
		border: 1px solid color-mix(in srgb, var(--text) 55%, transparent);
		border-radius: 8px;
		font-family: var(--font-data);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.unseen {
		border: 2px solid var(--green);
	}
	.selected {
		outline: 2px solid var(--text);
		outline-offset: 1px;
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	.head {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		font-size: 0.85rem;
	}
	.level {
		margin-left: auto;
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.new {
		padding: 2px 5px;
		border-radius: 9px;
		font-size: 0.62rem;
		font-weight: 700;
		color: var(--bg);
		background: var(--green);
	}
	.lines {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.1rem 1rem;
		margin-top: 0.3rem;
		font-size: 0.72rem;
	}
	.lines span {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	b {
		font-variant-numeric: tabular-nums;
	}
</style>
