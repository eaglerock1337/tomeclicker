<script lang="ts">
	import { tick } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import Disclosure from '#lib/components/Disclosure.svelte';
	import { formatValue, formatFine, formatFineRange } from '#lib/utils/format.ts';
	import { narrowScreen } from '#lib/utils/narrow.svelte.ts';

	let { game = $bindable() }: { game: Game } = $props();
	const zones = $derived(game.adventure.getZones());
	const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;
	let combatOpen = $state(!!wide);
	const status = $derived(game.adventure.getRunStatus());
	const stop = $derived(game.adventureStop);
	const researching = $derived(game.researchTookOver);

	const enemyName = $derived(
		status?.enemy ? game.adventure.getEnemyName(status.area.zoneId, status.enemy) : null
	);
	const runZoneName = $derived(zones.find((z) => z.id === status?.area.zoneId)?.name ?? '');

	function stopRun() {
		game.stopAdventure();
		game = game;
	}

	// Confirm before stopping (0006 §17). Component-local: nothing here is saved.
	let confirmOpen = $state(false);
	let returnButton = $state<HTMLButtonElement>();
	let keepButton = $state<HTMLButtonElement>();
	let confirmButton = $state<HTMLButtonElement>();

	async function openConfirm() {
		confirmOpen = true;
		await tick();
		// Land on the safe choice, so a stray Enter doesn't end the run
		keepButton?.focus();
	}

	async function closeConfirm() {
		confirmOpen = false;
		await tick();
		returnButton?.focus();
	}

	function confirmReturn() {
		confirmOpen = false;
		stopRun();
	}

	function confirmKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			closeConfirm();
		} else if (event.key === 'Tab') {
			// Two buttons: keep focus inside the modal dialog
			const first = confirmButton;
			const last = keepButton;
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last?.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first?.focus();
			}
		}
	}

	// The fight can end (a death, a win) while the dialog is up; there is nothing left to stop
	$effect(() => {
		if (confirmOpen && status?.phase !== 'fight') confirmOpen = false;
	});

	function percent(value: number): number {
		return value > 0 ? Math.min(100, Math.max(0, value * 100)) : 0;
	}

	// One decimal under 10: damage and HP can be fractional (formatFine)
	const fine = (value: number) => formatFine(value);

	// What a blow reads as, with the defense that cut it, if any (0023). Wording is the operator's
	function defenseText(hit: { defense?: string; absorbed?: number }): string {
		if (!hit.defense) return '';
		if (hit.defense === 'deflect') return 'deflected';
		const verb = hit.defense === 'parry' ? 'parried' : 'blocked';
		return `${verb} ${fine(hit.absorbed ?? 0)}`;
	}

	// Travel bar fill, 0..1: 0 -> 1 while preparing, 1 -> 0 while recovering; null while fighting
	const travel = $derived.by(() => {
		if (!status || status.phaseSecondsLeft === null || !status.phaseSecondsTotal) return null;
		const left = Math.min(1, Math.max(0, status.phaseSecondsLeft / status.phaseSecondsTotal));
		return status.phase === 'prepare' ? 1 - left : left;
	});

	// The whole trip home reads "returning", won or stopped; the longer post-defeat wait reads
	// "recovering" (0021 §2). A stopped run's trip banks nothing (0006 §15)
	const phaseLabel = { prepare: 'preparing', fight: 'fighting', recover: 'returning' } as const;
	const phaseText = $derived(
		status ? (status.defeated ? 'recovering' : phaseLabel[status.phase]) : ''
	);
</script>

<section class="fight-pane" aria-label="live combat">
	<section class="stage" aria-label="fight stage">
		{#if stop}
			<p class="stop-note" class:death={stop === 'death'} role="status">
				{#if stop === 'death'}
					{researching
						? 'you were defeated. research took over.'
						: 'you were defeated. nothing is running now, so pick an area to go again.'}
				{:else if stop === 'finished'}
					{researching
						? 'the run is done and auto-retry is off. research took over.'
						: 'the run is done and auto-retry is off. pick an area to go again.'}
				{:else if stop === 'stopped'}
					{researching
						? 'you made it home. the run paid no AP. research took over.'
						: 'you made it home. the run paid no AP, so pick an area to go again.'}
				{:else}
					you couldn't pay the next entry, so research took over.
				{/if}
			</p>
		{/if}

		{#if status}
			<div class="run" aria-label="run in progress">
				<h2>{status.area.name}</h2>
				<p class="run-line zone-line">{runZoneName}</p>
				<p class="run-line phase">{phaseText}</p>
				{#if travel !== null}
					<!-- Going out fills left to right; coming home drains back the way it came -->
					<div
						class="bar travel"
						role="progressbar"
						aria-label={phaseText}
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={Math.round(travel * 100)}
					>
						<div class="fill" style:width="{travel * 100}%"></div>
					</div>
				{/if}
				<p class="run-line potential">
					this run: {formatValue(status.potentialAp, { narrow: narrowScreen.value })} AP so far
				</p>
				<p class="run-line">
					fight {Math.min(status.fightIndex + 1, status.fights)} of {status.fights}
					· {status.fightsBeaten} beaten
				</p>

				<div class="duel">
					<div class="duel-side">
						<span class="side-name">{game.name}</span>
						<div
							class="bar hp"
							role="progressbar"
							aria-label="your hp"
							aria-valuemin="0"
							aria-valuemax={status.maxHp}
							aria-valuenow={status.hp}
						>
							<div class="fill" style:width="{percent(status.hp / status.maxHp)}%"></div>
						</div>
						<span class="bar-value">
							{fine(status.hp)} / {formatFine(status.maxHp, { narrow: narrowScreen.value })}
						</span>
						{#if status.damageRange}
							<span
								class="bar-value hit-range"
								data-low={status.damageRange.low}
								data-high={status.damageRange.high}
							>
								hits {formatFineRange(status.damageRange.low, status.damageRange.high)}
							</span>
						{/if}
					</div>
					<div class="duel-side">
						<span class="side-name">
							{enemyName ?? '...'}
							{#if status.enemy?.level}
								<span class="level" title="level {status.enemy.level}">L.{status.enemy.level}</span>
							{/if}
						</span>
						<div
							class="bar foe"
							role="progressbar"
							aria-label="enemy hp"
							aria-valuemin="0"
							aria-valuemax={status.enemyMaxHp}
							aria-valuenow={status.enemyHp}
						>
							<div
								class="fill"
								style:width="{percent(
									status.enemyMaxHp > 0 ? status.enemyHp / status.enemyMaxHp : 0
								)}%"
							></div>
						</div>
						<span class="bar-value">
							{#if status.enemy}
								{fine(status.enemyHp)} / {formatFine(status.enemyMaxHp, {
									narrow: narrowScreen.value
								})}
							{:else}
								&nbsp;
							{/if}
						</span>
					</div>
				</div>

				{#if status.phase === 'recover'}
					<p class="hint">
						{status.defeated
							? 'recovering from defeat. this run pays nothing and the slot stays held.'
							: status.returning
								? 'returning home. this run pays no AP.'
								: 'returning home.'}
					</p>
				{:else if status.phase === 'fight'}
					<!-- Stopping is offered only mid-fight (operator, 2026-12-15) and asks first
					     (2026-12-16). Making the prompt toggleable in settings is planned for later. -->
					<button class="stop-button" bind:this={returnButton} onclick={openConfirm}>
						return home
					</button>
					<p class="hint">returning home now forfeits this run's AP.</p>
				{/if}
			</div>
		{:else}
			<p class="run-line idle">no run going.</p>
		{/if}
	</section>

	<!-- Each log is its own disclosure; the choice lives here, so a tick never resets it -->
	<section class="log" aria-label="combat log">
		<!-- Two things only (operator, 2026-12-16, 0006 §17): this fight's blows, then
	     what the run has beaten. -->
		<Disclosure title="combat log" id="combat-log-body" bodyClass="log-body" bind:open={combatOpen}>
			{#if status && (status.hits.length > 0 || status.phase === 'fight')}
				<!-- One blow a row, newest first, in the column of whoever struck. A defense sits
				     in the defender's column on the same row (operator, 2026-12-21). The box keeps
				     one height and scrolls, holding only the current fight. -->
				<div class="hits">
					<div class="hit-heads" aria-hidden="true">
						<span>{game.name}</span>
						<span>{enemyName ?? '...'}</span>
					</div>
					<ol class="hit-rows" aria-label="blows this fight">
						{#each [...status.hits].reverse() as hit, n (n)}
							{@const mine = hit.actor === 'player'}
							{@const defended = defenseText(hit)}
							{@const striker = mine ? game.name : enemyName}
							{@const defender = mine ? enemyName : game.name}
							<li
								class:foe-hit={!mine}
								class:follow-up={hit.followUp}
								aria-label={`${striker} ${hit.followUp ? 'followed up for' : 'dealt'} ${fine(hit.damage)} damage${defended ? `, ${defender} ${defended}` : ''}`}
							>
								{#snippet blow()}
									<span class="blow">
										{#if hit.followUp}<span class="tag">follow-up</span>{/if}
										<span class="amount">{fine(hit.damage)} dmg</span>
									</span>
								{/snippet}
								{#snippet defense()}
									<span class="defense">
										{#if defended}<span class="tag" data-defense={hit.defense}>
												{defended}
											</span>{/if}
									</span>
								{/snippet}
								{#if mine}
									{@render blow()}
									{@render defense()}
								{:else}
									{@render defense()}
									{@render blow()}
								{/if}
							</li>
						{/each}
					</ol>
				</div>
			{/if}

			{#if status && status.kills.length > 0}
				<!-- A row per enemy (operator, 2026-12-25). A defeat loses the run's drops, so
				     the column says so rather than showing them as kept. -->
				<table class="kills" aria-label="enemies beaten this run">
					<thead>
						<tr>
							<th scope="col">enemy</th>
							<th scope="col" class="figure">beaten</th>
							<th scope="col" class="figure">{status.defeated ? 'items lost' : 'items'}</th>
						</tr>
					</thead>
					<tbody>
						{#each status.kills as kill (kill.key)}
							<tr>
								<th scope="row">{kill.name}</th>
								<td class="figure">{kill.count}</td>
								<td class="figure" class:none={kill.items === 0}>{kill.items}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}

			{#if !status || (status.hits.length === 0 && status.kills.length === 0)}
				<p class="hint">no fights yet.</p>
			{/if}
		</Disclosure>
	</section>
</section>

{#if confirmOpen}
	<div
		class="confirm-backdrop"
		role="alertdialog"
		aria-modal="true"
		aria-labelledby="confirm-title"
		aria-describedby="confirm-body"
		tabindex="-1"
		onkeydown={confirmKeydown}
	>
		<div class="confirm-card">
			<h2 id="confirm-title">return home?</h2>
			<p id="confirm-body">
				you keep what you've earned so far, but lose your progress in this area.
			</p>
			<div class="confirm-actions">
				<button class="confirm-yes" bind:this={confirmButton} onclick={confirmReturn}>
					return home
				</button>
				<button class="confirm-no" bind:this={keepButton} onclick={closeConfirm}>keep going</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.fight-pane {
		display: grid;
		gap: 1rem;
		min-width: 0;
		color: var(--text);
		font-family: Lato, sans-serif;
	}
	h2 {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin: 0 0 0.5rem;
	}
	@media (max-width: 768px) {
		h2 {
			font-size: 1.25rem;
		}
	}
	.run,
	.log {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 0.75rem;
	}

	.log {
		width: 100%;
		min-width: min(19rem, 100%);
		box-sizing: border-box;
	}
	.run-line,
	.hint,
	.stop-note,
	.kills {
		font-family: var(--font-data);
	}

	.run-line {
		margin: 0.25rem 0;
		font-size: 0.9rem;
	}

	.run-line.phase {
		font-weight: 700;
		color: var(--accent);
	}

	.hint {
		margin: 0.25rem 0 0;
		font-size: 0.8rem;
		opacity: 0.8;
	}

	.stop-note {
		margin: 0 0 1rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--text);
		border-radius: 4px;
		background: var(--alt-bg);
		font-size: 0.9rem;
	}

	.stop-note.death {
		border-color: var(--red);
	}

	.duel {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin: 0.5rem 0;
	}

	.duel-side {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	/* Wraps the enemy's level under a long name, with no indent there */
	.side-name {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.6rem;
		font-weight: 700;
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}

	/* Beside the name, on its own line where the column is narrow; never split */
	.side-name .level {
		font-family: var(--font-data);
		font-weight: 400;
		font-size: 0.65rem;
		white-space: nowrap;
	}

	.bar-value {
		font-family: var(--font-data);
		font-size: 0.75rem;
	}

	.bar {
		height: 0.9rem;
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		overflow: hidden;
	}

	.bar.travel {
		margin-bottom: 0.5rem;
	}

	.fill {
		height: 100%;
		background: var(--blue);
		transition: width 0.25s ease;
	}

	/* Linear so the bar tracks the clock instead of easing between ticks */
	.bar.travel .fill {
		transition-timing-function: linear;
	}

	.bar.hp .fill {
		background: var(--green);
	}

	.bar.foe .fill {
		background: var(--red);
	}

	@media (prefers-reduced-motion: reduce) {
		.fill {
			transition: none;
		}
	}

	.hit-rows {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		font-size: 0.8rem;
	}

	.hits {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		/* One height for the whole fight: the rows scroll, the page never moves */
		height: 9rem;
		overflow-y: auto;
		font-family: var(--font-data);
	}

	.hit-rows {
		margin: 0;
	}

	.hits li,
	.hit-heads {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
	}

	/* Stays put while the rows scroll under it */
	.hit-heads {
		position: sticky;
		top: 0;
		background: var(--alt-bg);
		margin: 0 0 0.25rem;
		font-family: var(--font-data);
		font-size: 0.75rem;
		font-weight: 700;
		border-bottom: 1px solid var(--text);
		padding-bottom: 0.15rem;
	}

	.hit-heads span {
		overflow-wrap: anywhere;
	}

	.hits li {
		padding: 0.1rem 0;
	}

	/* The blow sits in its striker's column: yours left, the enemy's right */
	.hits .blow {
		min-width: 0;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}

	/* The figure never breaks; a follow-up tag beside it may wrap under it on a narrow screen */
	.hits .amount {
		white-space: nowrap;
	}

	.hits .tag {
		font-size: 0.7rem;
		opacity: 0.8;
	}

	/* A follow-up hangs under the hit it follows: smaller and indented */
	.hits li.follow-up {
		font-size: 0.7rem;
	}

	.hits li.follow-up .blow {
		padding-left: 0.75rem;
	}

	.hits li.foe-hit .blow {
		color: var(--red);
	}

	.hits .defense {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	/* The summary, set apart from the blow rows: boxed, with its own fill */
	.kills {
		width: 100%;
		margin: 0.5rem 0;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--text);
		border-radius: 4px;
		border-spacing: 0;
		background: var(--bg);
		font-size: 0.8rem;
		text-align: left;
	}

	.kills th,
	.kills td {
		padding: 0.15rem 0;
		vertical-align: top;
	}

	.kills thead th {
		font-size: 0.75rem;
		border-bottom: 1px solid var(--text);
	}

	/* The name takes the spare width and wraps; the figures never do */
	.kills tr > :first-child {
		overflow-wrap: anywhere;
	}

	.kills .figure {
		width: 1%;
		padding-left: 0.75rem;
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.kills .none {
		font-weight: 400;
		opacity: 0.6;
	}

	button.stop-button {
		min-height: 2.75rem;
		padding: 0.4rem 1rem;
		font-family: Lato, sans-serif;
		font-size: 0.9rem;
		font-weight: 700;
		border-radius: 4px;
		cursor: pointer;
		border: 2px solid var(--text);
		background: var(--bg);
		color: var(--text);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}
	/* Same dim-and-card look as the tab-lock overlay (z-index below it) */
	.confirm-backdrop {
		position: fixed;
		inset: 0;
		z-index: 9999;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem;
		box-sizing: border-box;
		background-color: color-mix(in srgb, var(--bg) 70%, transparent);
		color: var(--text);
		font-family: Lato, sans-serif;
		text-align: center;
		touch-action: manipulation;
	}

	.confirm-card {
		max-width: 28rem;
		padding: 1.5rem 1.25rem;
		background-color: var(--alt-bg);
		border: 3px solid var(--text);
		border-radius: 12px;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
	}

	.confirm-card h2 {
		margin: 0 0 0.75rem;
	}

	.confirm-card p {
		margin: 0 0 1.25rem;
		font-size: 1.05rem;
		line-height: 1.5;
	}

	.confirm-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		justify-content: center;
	}

	.confirm-actions button {
		min-height: 2.75rem;
		padding: 0.4rem 1rem;
		font-family: Lato, sans-serif;
		font-size: 0.9rem;
		font-weight: 700;
		border-radius: 4px;
		cursor: pointer;
		border: 2px solid var(--text);
		background: var(--bg);
		color: var(--text);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.confirm-actions .confirm-no {
		border-color: var(--green);
		color: var(--green);
	}
</style>
