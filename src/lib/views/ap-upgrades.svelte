<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import ApCell from '#lib/components/ApCell.svelte';
	import ScalerRow from '#lib/components/ScalerRow.svelte';
	import { Check } from '@lucide/svelte';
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
	// Desktop grid lines. The two choice columns sit either side of one narrow middle track
	// that carries the divider, so every other column keeps its own line. This assumes the
	// choice columns are adjacent and the choice rows are the last rows (true of the data).
	const choiceStart = $derived((columns as string[]).indexOf(choice.columns[0]));
	const lineOf = (column: string) => {
		const i = (columns as string[]).indexOf(column);
		return i + 1 + (i > choiceStart ? 1 : 0);
	};
	const firstChoiceRow = $derived(rows.findIndex((r) => choice.rows.includes(r)));
	const choiceLabel = $derived(`choose one: ${choice.columns.join(' or ')}`);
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
				<section
					class="group"
					aria-label={column}
					style:--tint={tints[column] ?? 'var(--text)'}
					style:--line={lineOf(column)}
					style:--span={1 + plainRows(column).length}
				>
					<div class="col-head">{column}</div>
					{#each plainRows(column) as row (row)}
						{@render slot(column, row)}
					{/each}
				</section>
			{/each}

			<!-- The choice is one region across both columns: its halves sit on the columns' own
			     grid lines (desktop) or stack (phone), with the label between them -->
			<div
				class="choice"
				class:chosen={!!side}
				role="group"
				aria-label={choiceLabel}
				style:--line={lineOf(choice.columns[0])}
				style:--start={firstChoiceRow + 2}
				style:--span={choice.rows.length}
			>
				{#each choice.columns as column, i (column)}
					<div
						class="half"
						class:out={side && side !== column}
						class:second={i > 0}
						role="group"
						aria-label="{column} side"
						style:--tint={tints[column] ?? 'var(--text)'}
					>
						<!-- Phone only: the halves stack away from their column headings, so name them -->
						<div class="half-name" aria-hidden="true">{column}</div>
						{#each choiceSlots(column) as row (row)}
							{@render slot(column, row)}
						{/each}
					</div>
					{#if i === 0}
						<div class="choice-label">
							<span class="badge">
								{#if !side}
									choose one
								{:else}
									<Check size={14} aria-hidden="true" />
									{side} chosen
								{/if}
							</span>
						</div>
					{/if}
				{/each}
			</div>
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

	/* The choice: one brighter region over both halves. It lifts the page colour toward the
	   text colour, so it is lighter in a dark theme and stronger in a light one, and a heavy
	   border sets it apart from the tinted columns. Which side is which stays on the cards
	   and the column headings; the region only says that these two are one decision. */
	.choice {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.4rem;
		padding: 0.4rem;
	}

	.choice::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border: 2px solid color-mix(in srgb, var(--text) 70%, var(--bg));
		border-radius: 10px;
		background-color: color-mix(in srgb, var(--text) 20%, var(--bg));
	}

	.half {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
	}

	.half-name {
		grid-column: 1 / -1;
		font-size: 0.8rem;
		letter-spacing: 0.05em;
		border-bottom: 2px solid var(--tint);
	}

	/* Between the halves: a rule either side of the label on a phone */
	.choice-label {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.05em;
	}

	.choice-label::before,
	.choice-label::after {
		content: '';
		flex: 1;
		height: 2px;
		background-color: color-mix(in srgb, var(--text) 70%, var(--bg));
	}

	.badge {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.15rem 0.7rem;
		border: 2px solid var(--text);
		border-radius: 999px;
		background-color: var(--bg);
		color: var(--text);
		white-space: nowrap;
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
		/* Four columns plus one narrow middle track between active and passive; it only holds
		   the choice divider, so the cards above and below keep their own column lines */
		.grid {
			--mid: 1.5rem;
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr)) var(--mid) minmax(0, 1fr);
			gap: 0.6rem;
		}

		/* Heading plus the plain rows: subgrid lets a tall cell stretch its whole row */
		.group {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: subgrid;
			grid-column: var(--line);
			grid-row: span var(--span);
			gap: 0.6rem;
		}

		/* Rows 3-4 of active and passive: one subgrid across both columns and the middle track
		   (columns and rows both), so its cards share lines with the columns above. Cards are
		   inset exactly as in a column group (0.4rem), and the frame grows 0.4rem up into
		   the row gap so it stays clear of the groups above. */
		.choice {
			grid-column: var(--line) / span 3;
			grid-row: var(--start) / span var(--span);
			grid-template-columns: subgrid;
			grid-template-rows: subgrid;
			gap: 0.6rem;
			padding: 0;
		}

		.choice::before {
			inset: -0.4rem 0 0;
		}

		.half {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: subgrid;
			grid-row: 1 / -1;
			gap: 0.6rem;
			margin: 0 0.4rem 0.4rem;
		}

		.half-name {
			display: none;
		}

		.half.second {
			grid-column: 3;
		}

		/* The middle track: a vertical rule with the label centred on it, in the frame's
		   vertical middle (the negative margin covers the 0.4rem the frame grew upward) */
		.choice-label {
			grid-column: 2;
			grid-row: 1 / -1;
			justify-content: center;
			margin-top: -0.4rem;
			background: linear-gradient(
					color-mix(in srgb, var(--text) 70%, var(--bg)),
					color-mix(in srgb, var(--text) 70%, var(--bg))
				)
				center / 2px 100% no-repeat;
		}

		.choice-label::before,
		.choice-label::after {
			display: none;
		}

		.badge {
			writing-mode: vertical-rl;
			padding: 0.7rem 0.15rem;
			gap: 0.3rem;
		}

		.col-head {
			text-align: center;
			border-bottom: 0;
		}
	}
</style>
