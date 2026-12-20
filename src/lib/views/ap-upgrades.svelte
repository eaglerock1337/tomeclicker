<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import ApCell from '#lib/components/ApCell.svelte';
	import ScalerRow from '#lib/components/ScalerRow.svelte';
	import { Ban, Check } from '@lucide/svelte';
	import { formatValue } from '#lib/utils/format.ts';
	import { choiceRows } from '#lib/utils/ap-display.ts';

	interface Props {
		game: Game;
		config?: Config;
	}

	// Bindable like the other pages: a purchase re-signals `game` so the root saves and
	// re-renders (0011 §4). `config` is unused: every page gets one, and tap to buy
	// does not apply here, since every cell shows what it does and a click buys.
	let { game = $bindable(), config = $bindable() }: Props = $props();

	// Read through `game` every tick (0011 §2): the manager builds fresh views each call
	const grid = $derived(game.adventure.getApGrid());
	const scalers = $derived(game.adventure.getApScalers());
	const ap = $derived(game.adventure.getAp());
	const side = $derived(game.adventure.getExclusiveSide());
	// The retreat stays unnamed until its teaser reveals (0021 §1)
	const reopens = $derived(game.showRetreatStats() ? 'at the retreat' : 'later');

	// Columns and rows come from the data, so a new column needs no change here
	const columns = $derived([...new Set(grid.map((c) => c.column))]);
	const rows = $derived([...new Set(grid.map((c) => c.row))].sort((a, b) => a - b));
	const cellAt = (column: string, row: number) =>
		grid.find((c) => c.column === column && c.row === row);

	// Which slots form the active/passive choice comes from the data, like the grid itself
	const choice = choiceRows();
	const inChoice = (column: string, row: number) =>
		choice.columns.includes(column) && choice.rows.includes(row);
	const plainRows = (column: string) => rows.filter((r) => !inChoice(column, r));
	const choiceSlots = (column: string) => rows.filter((r) => inChoice(column, r));
	// One tint per column, from theme tokens so every theme and mode follows (0021 §5)
	const tints: Record<string, string> = {
		supplies: 'var(--blue)',
		training: 'var(--yellow)',
		active: 'var(--red)',
		passive: 'var(--green)'
	};

	let flashId = $state<string | null>(null);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(flashTimer));

	function buy(id: string) {
		if (!game.buyApUpgrade(id)) return;
		game = game;
		game.autoSave();
		flashId = id;
		clearTimeout(flashTimer);
		flashTimer = setTimeout(() => (flashId = null), 450);
	}

	const fmt = (n: number) => formatValue(n);
</script>

<ViewLayout title="AP upgrades" width="dashboard" bottomFade>
	<div class="ap-layout">
		<div class="balance" aria-live="polite">
			<span>AP</span>
			<strong data-testid="ap-balance">{fmt(ap)}</strong>
		</div>

		<!-- One group per column: two cells across under each heading on a phone, four groups
		     side by side from 900px, where subgrid keeps each row level across the groups -->
		{#snippet slot(column: string, row: number)}
			{@const cell = cellAt(column, row)}
			{#if cell}
				<ApCell
					{cell}
					flash={flashId === cell.id}
					retreatNamed={game.showRetreatStats()}
					onbuy={() => buy(cell.id)}
				/>
			{:else}
				<!-- A slot the design leaves empty: shown so the grid stays square -->
				<div class="empty" aria-hidden="true"></div>
			{/if}
		{/snippet}

		<div class="grid" role="group" aria-label="AP upgrade grid">
			{#each columns as column (column)}
				<section class="group" aria-label={column} style:--tint={tints[column] ?? 'var(--text)'}>
					<div class="col-head">{column}</div>
					{#each plainRows(column) as row (row)}
						{@render slot(column, row)}
					{/each}
					{#if choiceSlots(column).length}
						<div class="choice" class:chosen={side === column} class:out={side && side !== column}>
							<div class="choice-label" class:bridge={column === choice.columns[0]}>
								{#if !side}<span class="prompt">choose one</span>{/if}
								{#if side === column}
									<span class="mark"><Check size={14} aria-hidden="true" /> chosen</span>
								{:else if side}
									<span class="mark"><Ban size={14} aria-hidden="true" /> excluded</span>
								{/if}
							</div>
							{#each choiceSlots(column) as row (row)}
								{@render slot(column, row)}
							{/each}
						</div>
					{/if}
				</section>
			{/each}
		</div>
		<p class="note">
			{#if side}
				you took the {side} side of the choice. the other side is excluded and reopens {reopens}.
			{:else}
				rows 3 and 4 of active and passive are a choice: taking one side excludes the other, which
				reopens {reopens}.
			{/if}
		</p>

		<h2 class="scalers-title">permanent scalers</h2>
		<div class="scalers">
			{#each scalers as scaler (scaler.id)}
				<ScalerRow {scaler} flash={flashId === scaler.id} onbuy={() => buy(scaler.id)} />
			{/each}
		</div>
	</div>
</ViewLayout>

<style>
	.ap-layout {
		margin: 0 auto;
		font-family: var(--font-data);
	}

	.balance {
		display: flex;
		justify-content: center;
		align-items: baseline;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
		font-size: 1.1rem;
	}

	.balance strong {
		font-weight: 700;
	}

	.grid {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	/* Phone: two cells across, so each is wide enough to read its description */
	.group {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
		padding: 0.4rem;
		border-radius: 10px;
		background-color: color-mix(in srgb, var(--tint) 14%, var(--bg));
	}

	/* Rows 3-4 of active and passive: a deeper tint inside lines, so the choice reads as a
	   unit. The label carries the state in words and icons, never colour alone */
	.choice {
		position: relative;
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
		padding: 0.4rem;
		margin: 0 -0.2rem;
		border-block: 2px solid color-mix(in srgb, var(--tint) 75%, var(--text));
		border-radius: 6px;
		background-color: color-mix(in srgb, var(--tint) 28%, var(--bg));
	}

	.choice.out {
		border-style: dashed;
	}

	.choice-label {
		grid-column: 1 / -1;
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.05em;
	}

	.mark {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
	}

	.col-head {
		grid-column: 1 / -1;
		font-size: 0.8rem;
		letter-spacing: 0.05em;
		opacity: 0.7;
		border-bottom: 1px solid color-mix(in srgb, var(--text) 25%, transparent);
	}

	.empty {
		min-height: 5rem;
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

	/* One card across on a phone, two from 600px, four from 1100px */
	.scalers {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}

	@media (min-width: 600px) {
		.scalers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (min-width: 1100px) {
		.scalers {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}

	@media (min-width: 900px) {
		.grid {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 0.6rem;
		}

		/* Heading plus four rows: subgrid lets a tall cell stretch its whole row */
		.group {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: subgrid;
			grid-row: span 5;
			gap: 0.6rem;
		}

		/* Rows 3-4 stay on the parent's rows so cells line up across groups; the label sits
		   in the frame's top padding rather than taking a row of its own */
		.choice {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: subgrid;
			grid-row: span 2;
			gap: 0.6rem;
			padding-top: 1.5rem;
		}

		.choice-label {
			position: absolute;
			top: 0.3rem;
			left: 0.5rem;
			right: 0.5rem;
		}

		/* The two inner margins and the grid gap leave 1rem between the frames.
   Carry both tints over it and center a single label across the choice. */
		.choice-label.bridge::before {
			content: '';
			position: absolute;
			top: 0;
			left: calc(100% + 0.4rem);
			width: 1.2rem;
			height: 1rem;
			background: linear-gradient(
				to right,
				color-mix(in srgb, var(--red) 28%, var(--bg)),
				color-mix(in srgb, var(--green) 28%, var(--bg))
			);
		}
		.choice-label:not(.bridge) .prompt {
			display: none;
		}
		.bridge .prompt {
			position: absolute;
			left: calc(100% + 1rem);
			transform: translateX(-50%);
			white-space: nowrap;
			z-index: 1;
		}
		.col-head {
			text-align: center;
			border-bottom: 0;
		}
	}
</style>
