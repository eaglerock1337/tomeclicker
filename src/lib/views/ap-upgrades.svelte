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
	const badgeText = $derived(side ? `${side} chosen` : 'choose one');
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
					class:joined={choice.columns.includes(column)}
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
				style:--tint-a={tints[choice.columns[0]] ?? 'var(--text)'}
				style:--tint-b={tints[choice.columns[1]] ?? 'var(--text)'}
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
								{#if side}
									<Check size={14} aria-hidden="true" />
								{/if}
								<span class="words">{badgeText}</span>
								<!-- Desktop: upright letters, one per line. The words above stay for
								     screen readers, which would otherwise spell these out -->
								<span class="stack" aria-hidden="true">
									{#each badgeText.split(' ') as word, w (w)}
										<span class="word">
											{#each [...word] as letter, l (l)}<span>{letter}</span>{/each}
										</span>
									{/each}
								</span>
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

	/* The choice: one framed region, each half in a brighter mix of its own column's tint, so
	   it reads as the columns continuing into a single decision. On a phone the halves stack,
	   with a neutral seam for the label between them. */
	.choice {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		border: 2px solid var(--frame);
		border-radius: 10px;
		overflow: hidden;
		--frame: color-mix(in srgb, var(--text) 70%, var(--bg));
		--bright-a: color-mix(in srgb, var(--tint-a) 34%, var(--bg));
		--bright-b: color-mix(in srgb, var(--tint-b) 34%, var(--bg));
	}

	.half {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem;
		padding: 0.4rem;
		background-color: var(--bright-a);
	}

	.half.second {
		background-color: var(--bright-b);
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
		padding: 0.25rem 0;
		background-color: var(--bg);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.05em;
	}

	.choice-label::before,
	.choice-label::after {
		content: '';
		flex: 1;
		height: 2px;
		background-color: var(--frame);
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

	.stack {
		display: none;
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

		/* A column that runs into the choice: its tint reaches halfway down the row gap, where
		   the region's frame takes over. The margin and padding cancel, so the last card ends
		   on its row line and the next card is exactly one row gap below, as within a column */
		.group.joined {
			margin-bottom: -0.3rem;
			padding-bottom: 0.3rem;
			border-radius: 10px 10px 0 0;
		}

		/* Rows 3-4 of active and passive: one subgrid across both columns and the middle track
		   (columns and rows both), so its cards share lines with the columns above. Cards are
		   inset exactly as in a column group (0.4rem). The frame and the two tints are drawn
		   by the pseudo-element, which grows up into the row gap to meet the columns. */
		.choice {
			position: relative;
			isolation: isolate;
			grid-column: var(--line) / span 3;
			grid-row: var(--start) / span var(--span);
			grid-template-columns: subgrid;
			grid-template-rows: subgrid;
			gap: 0.6rem;
			border: 0;
			border-radius: 0;
			overflow: visible;
		}

		.choice::before {
			content: '';
			position: absolute;
			inset: -0.3rem 0 0;
			z-index: -1;
			border: 2px solid var(--frame);
			border-radius: 0 0 10px 10px;
			/* The outer tracks are equal, so the tints meet on the middle lane's centre */
			background: linear-gradient(to right, var(--bright-a) 50%, var(--bright-b) 50%);
		}

		.half,
		.half.second {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: subgrid;
			grid-row: 1 / -1;
			gap: 0.6rem;
			margin: 0 0.4rem 0.4rem;
			padding: 0;
			background: none;
		}

		.half-name {
			display: none;
		}

		.half.second {
			grid-column: 3;
		}

		/* The middle lane: a vertical rule on the tints' seam with the label centred on it, in
		   the frame's vertical middle (the negative margin covers what the frame grew upward) */
		.choice-label {
			grid-column: 2;
			grid-row: 1 / -1;
			justify-content: center;
			margin-top: -0.3rem;
			padding: 0.4rem 0;
			background: linear-gradient(var(--frame), var(--frame)) center / 2px 100% no-repeat;
		}

		.choice-label::before,
		.choice-label::after {
			display: none;
		}

		.badge {
			position: relative;
			flex-direction: column;
			padding: 0.6rem 0.2rem;
			min-width: 1.4rem;
			line-height: 1.1;
		}

		/* Still read aloud, just not drawn: the stacked letters stand in for it */
		.words {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}

		.stack,
		.word {
			display: flex;
			flex-direction: column;
			align-items: center;
		}

		.stack {
			gap: 0.55rem;
		}

		.col-head {
			text-align: center;
			border-bottom: 0;
		}
	}
</style>
