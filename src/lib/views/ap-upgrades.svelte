<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import DetailsPanel from '#lib/components/DetailsPanel.svelte';
	import ApCell from '#lib/components/ApCell.svelte';
	import ScalerRow from '#lib/components/ScalerRow.svelte';
	import { formatCompact } from '#lib/utils/format.ts';
	import { cellStatusNote, scalerOpenNote } from '#lib/utils/ap-display.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	// Bindable like the other pages: handlers re-signal `game`/`config` so the root saves and
	// re-renders (0011 §4).
	let { game = $bindable(), config = $bindable() }: Props = $props();

	// Read through `game` every tick (0011 §2): the manager builds fresh views each call
	const grid = $derived(game.adventure.getApGrid());
	const scalers = $derived(game.adventure.getApScalers());
	const ap = $derived(game.adventure.getAp());
	const side = $derived(game.adventure.getExclusiveSide());

	// Columns and rows come from the data, so a new column needs no change here
	const columns = $derived([...new Set(grid.map((c) => c.column))]);
	const rows = $derived([...new Set(grid.map((c) => c.row))].sort((a, b) => a - b));
	const cellAt = (column: string, row: number) =>
		grid.find((c) => c.column === column && c.row === row);

	let selectedId = $state<string | null>(null);
	const selectedCell = $derived(grid.find((c) => c.id === selectedId));
	const selectedScaler = $derived(scalers.find((s) => s.id === selectedId));

	function select(id: string) {
		selectedId = selectedId === id ? null : id;
	}

	let flashId = $state<string | null>(null);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(flashTimer));

	// Matches the CSS breakpoint where details become a sidebar instead of a sheet
	function hasSidebar(): boolean {
		return typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;
	}

	function buy(id: string) {
		if (!game.buyApUpgrade(id)) return;
		// With a sidebar, show what was just bought; on a phone a tap-to-buy shouldn't open the sheet
		if (hasSidebar() || selectedId === id) selectedId = id;
		game = game;
		game.autoSave();
		flashId = id;
		clearTimeout(flashTimer);
		flashTimer = setTimeout(() => (flashId = null), 450);
	}

	function setTapToBuy(value: boolean) {
		config.tapToBuy = value;
		config = config; // Force Svelte reactivity (the page persists it)
	}

	const fmt = (n: number) => formatCompact(n, 1);
</script>

<ViewLayout title="AP upgrades" maxWidth="66.67rem" bottomFade>
	<div class="ap-layout" class:details-open={selectedId}>
		<aside class="side-column">
			<div class="balance" aria-live="polite">
				<span>AP</span>
				<strong data-testid="ap-balance">{fmt(ap)}</strong>
			</div>
			<div class="tap-mode-row">
				<Switch checked={config.tapToBuy} label="tap to buy" onchange={setTapToBuy} />
			</div>
			{#if selectedCell}
				{@const c = selectedCell}
				<DetailsPanel title={c.name} onclose={() => (selectedId = null)}>
					<p class="description">{c.description}</p>
					<p class="level"><strong>level:</strong> {c.level}/{c.maxLevel}</p>
					<p class="cost">
						<strong>cost:</strong>
						{c.nextCost === null ? 'maxed' : `${fmt(c.nextCost)} AP`}
					</p>
					{#if cellStatusNote(c.status)}
						<p class="effect">{cellStatusNote(c.status)}</p>
					{/if}
					{#snippet actions()}
						<button class="purchase-btn" disabled={!c.affordable} onclick={() => buy(c.id)}>
							{#if c.status === 'maxed'}
								max level
							{:else if c.status !== 'open'}
								{c.status}
							{:else if !c.affordable}
								cannot afford
							{:else}
								purchase
							{/if}
						</button>
					{/snippet}
				</DetailsPanel>
			{:else if selectedScaler}
				{@const s = selectedScaler}
				<DetailsPanel title={s.name} onclose={() => (selectedId = null)}>
					<p class="description">{s.description}</p>
					<p class="level"><strong>level:</strong> {s.level}</p>
					<p class="cost"><strong>cost:</strong> {fmt(s.nextCost)} AP</p>
					{#if !s.open}
						<p class="effect">{scalerOpenNote(s.opensWith)}</p>
					{/if}
					{#snippet actions()}
						<button class="purchase-btn" disabled={!s.affordable} onclick={() => buy(s.id)}>
							{#if !s.open}
								locked
							{:else if !s.affordable}
								cannot afford
							{:else}
								purchase
							{/if}
						</button>
					{/snippet}
				</DetailsPanel>
			{:else}
				<DetailsPanel emptyText="select an upgrade to view details" />
			{/if}
		</aside>

		<div class="main-column">
			<div class="grid" role="group" aria-label="AP upgrade grid">
				{#each columns as column (column)}
					<div class="col-head">{column}</div>
				{/each}
				{#each rows as row (row)}
					{#each columns as column (column)}
						{@const cell = cellAt(column, row)}
						{#if cell}
							<ApCell
								{cell}
								selected={selectedId === cell.id}
								flash={flashId === cell.id}
								tapToBuy={config.tapToBuy}
								onselect={() => select(cell.id)}
								onbuy={() => buy(cell.id)}
							/>
						{:else}
							<!-- A slot the design leaves empty: shown so the grid stays square -->
							<div class="empty" aria-hidden="true"></div>
						{/if}
					{/each}
				{/each}
			</div>
			<p class="note">
				{#if side}
					you took the {side} side of the choice. the other side is excluded and reopens at the retreat.
				{:else}
					rows 3 and 4 of active and passive are a choice: taking one side excludes the other, which
					reopens at the retreat.
				{/if}
			</p>

			<h2 class="scalers-title">permanent scalers</h2>
			<div class="scalers">
				{#each scalers as scaler (scaler.id)}
					<ScalerRow
						{scaler}
						selected={selectedId === scaler.id}
						flash={flashId === scaler.id}
						tapToBuy={config.tapToBuy}
						onselect={() => select(scaler.id)}
						onbuy={() => buy(scaler.id)}
					/>
				{/each}
			</div>
		</div>
	</div>
</ViewLayout>

<style>
	.ap-layout {
		display: flex;
		flex-direction: column;
		max-width: 66.67rem;
		margin: 0 auto;
		font-family:
			JetBrains Mono,
			monospace;
	}

	.balance {
		display: flex;
		justify-content: center;
		align-items: baseline;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		font-size: 1.1rem;
	}

	.balance strong {
		font-weight: 700;
	}

	.tap-mode-row {
		display: flex;
		justify-content: flex-end;
		margin-bottom: 0.75rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.4rem;
	}

	.col-head {
		text-align: center;
		font-size: 0.7rem;
		letter-spacing: 0.05em;
		opacity: 0.7;
	}

	.empty {
		min-height: 4.5rem;
		border: 2px dashed color-mix(in srgb, var(--text) 25%, transparent);
		border-radius: 8px;
		opacity: 0.5;
	}

	.note {
		margin: 0.75rem 0 1.25rem;
		font-size: 0.75rem;
		opacity: 0.75;
		text-align: center;
	}

	.scalers-title {
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
		margin-bottom: 0.5rem;
	}

	.scalers {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	@media (min-width: 1024px) {
		.ap-layout {
			flex-direction: row;
			align-items: flex-start;
			gap: 2rem;
		}

		.main-column {
			flex: 1;
		}

		.col-head {
			font-size: 0.8rem;
		}

		.grid {
			gap: 0.6rem;
		}

		.empty {
			min-height: 5.5rem;
		}

		.side-column {
			order: 2; /* after the grid visually; first in the DOM for the mobile order */
			flex: 0 0 18.33rem;
			position: sticky;
			top: 0;
			margin-left: 1rem;
			/* The balance and the toggle sit above the panel: DetailsPanel's max-height reads this */
			--details-offset: 20rem;
		}
	}

	/* Room to scroll the last rows out from under the details sheet, only while it's open */
	@media (max-width: 1023px) {
		.details-open .main-column {
			padding-bottom: calc(45vh + 200px);
		}
	}

	@media (max-width: 480px) {
		.details-open .main-column {
			padding-bottom: calc(45vh + 190px);
		}
	}
</style>
