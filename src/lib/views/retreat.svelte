<script lang="ts">
	import { tick } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import GatePage from '#lib/components/GatePage.svelte';
	import { RETREAT_CAP_GAIN } from '#lib/constants/game.ts';
	import { calculateMaxStatLevel } from '#lib/utils/calculations.ts';
	import { afterRetreat, lifetimeBonuses } from '#lib/utils/knowledge-display.ts';
	import { getRetreatRequirements } from '#lib/utils/retreat.ts';

	interface Props {
		game: Game;
	}

	// Bindable only because the legacy parent still passes `bind:game` (0011 §4).
	let { game = $bindable() }: Props = $props();

	const showStats = $derived(game.showRetreatStats());
	// The teaser's two goals belong to the first reveal only; after it, the real gate
	const requirements = $derived.by(() => {
		const [level, ...stats] = getRetreatRequirements({
			level: game.level,
			levelCap: game.getLevelCap(),
			stats: game.stats,
			maxStatLevel: () => game.getRunStatCap()
		});
		if (!showStats) return [level, ...game.getRetreatGoals()];
		const gate = game.getRetreatGate();
		const journey = (label: string, current: number, required: number) => ({
			label,
			current,
			required,
			met: current >= required
		});
		return [
			level,
			...stats,
			journey('AP this journey', game.adventure.getJourneyAp(), gate.ap),
			journey('EXP this journey', game.journeyExp, gate.exp)
		];
	});

	const ready = $derived(showStats && game.meetsRetreatGate());

	/** "what the next retreat gives": [label, now, after] */
	const gains = $derived.by(() => {
		const cap = game.getLevelCap();
		const next = afterRetreat(game.knowledge, game.retreatCount);
		const now = lifetimeBonuses(game.knowledge.getEarned());
		const then = lifetimeBonuses(next.earned);
		return [
			['max level', cap, cap + RETREAT_CAP_GAIN],
			['max stats', game.getRunStatCap(), calculateMaxStatLevel(cap + RETREAT_CAP_GAIN)],
			['KP to spend', game.knowledge.getUnspent(), next.unspent],
			['character EXP bonus', now.charExp, then.charExp],
			['stat EXP bonus', now.statExp, then.statExp],
			['AP bonus', now.ap, then.ap]
		];
	});

	let confirming = $state(false);
	let askButton = $state<HTMLButtonElement>();
	let keepButton = $state<HTMLButtonElement>();

	async function ask() {
		confirming = true;
		await tick();
		// The safe choice takes focus
		keepButton?.focus();
	}

	async function keepGoing() {
		confirming = false;
		await tick();
		askButton?.focus();
	}

	async function retreat() {
		if (!game.retreat()) return keepGoing();
		confirming = false;
		game.menu = 'knowledge';
		game = game;
		await tick();
		// This page is gone: hand keyboard and screen reader focus to the next one
		document.querySelector<HTMLElement>('[data-kp-summary]')?.focus();
	}
</script>

<!-- Until the teaser reveals, the page's name stays hidden everywhere the player or a screen
     reader can see it (0021 §1): title, button and the nav's aria-label -->
<ViewLayout title={showStats ? 'retreat' : '???'}>
	<GatePage
		intro={showStats
			? 'The farther I go, the more I want to head home and rest up. It’ll put me right back where I started, but I’ll be all the stronger and wiser for it.'
			: 'I keep growing stronger, but I know I can’t keep this up forever...'}
		{requirements}
		wideFirst
	>
		{#if showStats}
			<section class="gains" data-cue-box={ready ? 'green' : undefined}>
				<h2 id="gains-title">what the next retreat gives</h2>
				<table aria-labelledby="gains-title">
					<thead>
						<tr>
							<td></td>
							<th scope="col">now</th>
							<th scope="col">after</th>
						</tr>
					</thead>
					<tbody>
						{#each gains as [label, now, after] (label)}
							<tr>
								<th scope="row">{label}</th>
								<td>{now}</td>
								<td class="after">{after}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				{#if confirming && ready}
					<div class="confirm" role="group" aria-labelledby="confirm-text">
						<p id="confirm-text">
							retreat now? your level, stats, upgrades and AP start over. you keep your items and
							their levels, but half of their expertise is lost, and you must find most of them
							again before you can use them.
						</p>
						<div class="choices">
							<button type="button" bind:this={keepButton} onclick={keepGoing}>keep going</button>
							<button type="button" class="go" aria-describedby="confirm-text" onclick={retreat}>
								retreat
							</button>
						</div>
					</div>
				{:else}
					<button
						type="button"
						class:go={ready}
						disabled={!ready}
						bind:this={askButton}
						onclick={ask}
					>
						retreat
					</button>
				{/if}
			</section>
		{:else}
			<button class="action-button" type="button" disabled>???</button>
		{/if}
	</GatePage>
</ViewLayout>

<style>
	.action-button {
		padding: 0.875rem 1.5rem;
		font-family: var(--font-data);
		font-size: 1rem;
		font-weight: 700;
		color: var(--text);
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		opacity: 0.55;
		cursor: not-allowed;
		-webkit-tap-highlight-color: transparent;
	}

	.gains {
		padding: 1rem 1.125rem 1.125rem;
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		color: var(--text);
		font-family: var(--font-data);
		font-size: 0.85rem;
	}

	h2 {
		margin: 0 0 0.6rem;
		font-size: 1rem;
		font-weight: 400;
	}

	table {
		width: 100%;
		margin-bottom: 0.9rem;
		border-collapse: collapse;
	}

	th,
	td {
		padding: 0.4rem 0.2rem;
		font-weight: 400;
		text-align: right;
	}

	tbody tr {
		border-top: 1px solid color-mix(in srgb, var(--text) 30%, transparent);
	}

	tbody th {
		text-align: left;
	}

	.after {
		color: var(--green);
		font-weight: 700;
	}

	p {
		margin: 0 0 0.7rem;
		line-height: 1.5;
	}

	.choices {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
	}

	.gains button {
		width: 100%;
		min-height: 44px;
		padding: 0.75rem;
		font-family: var(--font-data);
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--text);
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.gains button.go {
		color: var(--alt-bg);
		background: var(--green);
		border-color: var(--green);
	}

	.gains button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	@media (max-width: 768px) {
		.gains {
			padding: 0.625rem 0.75rem 0.875rem;
			font-size: 0.8rem;
		}

		h2 {
			margin-bottom: 0.4rem;
		}
	}
</style>
