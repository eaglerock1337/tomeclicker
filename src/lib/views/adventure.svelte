<script lang="ts">
	import { tick } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import Requirements from '#lib/components/Requirements.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import StatusLineSwitches from '#lib/components/StatusLineSwitches.svelte';
	import type { StatusLineSwitches as Switches } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Disclosure from '#lib/components/Disclosure.svelte';
	import { formatValue, formatFine, formatPercent } from '#lib/utils/format.ts';
	import { isCategoryExpanded, toggleCollapsed } from '#lib/utils/upgrade-display.ts';
	import { narrowScreen, trackNarrowScreen } from '#lib/utils/narrow.svelte.ts';
	import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	// Bindable: the legacy parent passes `bind:config`, and the handler re-signals it
	// (`config = config`) so the root persists it and re-renders (0011 §4).
	let { game = $bindable(), config = $bindable() }: Props = $props();

	trackNarrowScreen();

	// Derived reactive states
	// Revealed, not just unlocked: the act II interlude's modal sits over this page, and the
	// playable page names zones and enemies (0021 §1). `game` is re-signalled every tick (0011 §2),
	// so dismissing the modal re-evaluates this.
	let isUnlocked = $derived(game.adventureRevealed());
	const requirements = $derived(
		(['strength', 'agility', 'willpower', 'endurance'] as const).map((label) => ({
			label,
			current: game.stats[label],
			required: ADVENTURE_STAT_REQUIREMENT,
			met: game.stats[label] >= ADVENTURE_STAT_REQUIREMENT
		}))
	);
	const meetsStatRequirements = $derived(requirements.every((req) => req.met));

	// Show identity requirement after first click, until adventure is unlocked
	let showIdentityRequirement = $derived(
		game.adventureUnlockAttempted && !game.adventureModeUnlocked
	);

	// Read through `game` every tick (0011 §2): the manager returns fresh objects or
	// memoized values, so these re-run with the tick signal
	const zones = $derived(game.adventure.getZones());
	const status = $derived(game.adventure.getRunStatus());
	const sessionRows = $derived.by(() => {
		const totals = game.getSessionLog();
		return [
			['runs', totals.runs],
			['wins', totals.won],
			['stopped', totals.stopped],
			['defeats', totals.died],
			['kills', totals.kills],
			['AP earned', totals.ap],
			['character levels', totals.levels],
			['stat levels', totals.statLevels],
			['purchases', totals.purchases]
		] as const;
	});
	const pastRuns = $derived(game.adventure.getPastRuns());
	const stop = $derived(game.adventureStop);

	// Which logs are open. Component-local on purpose: not saved, and a tick re-reads `game`
	// without touching this, so the player's choice survives combat.
	// The combat log starts open on desktop, where it always showed before 0021,
	// and closed on phones, where it would push the logs below off-screen
	const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches;
	let logs = $state({ combat: !!wide, journey: true, session: true });

	// Collapse state is component-local on purpose: unlike the upgrades page it is not
	// persisted, so no new saved field or migration. Anything not in the set is expanded
	// (same convention as the upgrade categories, so a new zone arrives open).
	let collapsedZones = $state.raw<Set<string>>(new Set());

	// Only open zones are listed, starting with zone 1; no "???" for the next (0006 §17)
	const openZones = $derived(zones.filter((z) => game.adventure.isZoneOpen(z.id)));

	const enemyName = $derived(
		status?.enemy ? game.adventure.getEnemyName(status.area.zoneId, status.enemy) : null
	);
	const runZoneName = $derived(zones.find((z) => z.id === status?.area.zoneId)?.name ?? '');

	function toggleZone(id: string) {
		collapsedZones = toggleCollapsed(collapsedZones, id);
	}

	// What opens the next area, phrased without naming it (0006 §14)
	function nextHint(zone: (typeof zones)[number], area: { key: string; areaIndex: number }) {
		const next = zone.areas[area.areaIndex + 1];
		if (next) {
			if (game.adventure.isUnlocked(next.key)) return null;
			const need = game.adventure.getUnlockRequirement(next.key);
			if (!need) return null;
			return `win ${need.wins} runs here to find the next area (${game.adventure.getCompletions(area.key)} / ${need.wins}).`;
		}
		const nextZone = zones[zone.areas[0].zoneIndex + 1];
		if (nextZone && !game.adventure.isZoneOpen(nextZone.id)) {
			return 'beat the boss here once to find the next zone.';
		}
		return null;
	}

	function start(key: string) {
		if (game.startAdventure(key)) game = game;
	}

	// The Game reads its own copy (it isn't saved); the root also syncs it from the config,
	// but setting it here makes the toggle take effect before the next render.
	function setAutoRetry(value: boolean) {
		config.autoRetry = value;
		config = config; // Force Svelte reactivity (page persists it)
		game.autoRetry = value;
	}

	function setStatusLine(next: Switches) {
		config.statusLineSwitches = next;
		config = config; // Force Svelte reactivity (root persists it, header and Settings follow)
	}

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
	// The journey log names the outcome in player words; the CSS class keeps the save-side key
	const resultLabel = { won: 'won', died: 'defeated', stopped: 'stopped' } as const;

	function unlockAdventure() {
		if (!meetsStatRequirements) return;

		// First click: Mark attempted, unlock name change, and trigger ch1-stats-unlocked story
		if (!game.adventureUnlockAttempted) {
			game.adventureUnlockAttempted = true;
			game.nameChangeUnlocked = true;

			// Check for story unlocks (this marks ch1-stats-unlocked as unlocked in the journal)
			game.checkStoryUnlocks();

			// Save the state
			game.autoSave();

			// Force reactivity
			game = game;

			// Manually show the story modal
			if (typeof window !== 'undefined' && window.showStory) {
				window.showStory('ch1-stats-unlocked');
			}

			return;
		}

		// Subsequent clicks: Only proceed if name is set
		if (!game.nameChanged) return;

		// All requirements met: unlock adventure
		if (!game.adventureModeUnlocked) {
			game.unlockAdventureMode();
			game = game;
		}
	}
</script>

<ViewLayout title="adventure" width="dashboard">
	{#if !isUnlocked}
		<!-- Locked State -->
		<div class="locked-content narrow">
			<div class="locked-intro">
				<p class="locked-message">
					There's a whole world out there for you to explore, but you still don't feel like you're
					ready for action.
				</p>
			</div>

			<div class="requirements-section">
				<h3>requirements</h3>
				<Requirements
					{requirements}
					identity={showIdentityRequirement ? game.nameChanged : undefined}
				/>

				{#if meetsStatRequirements && !showIdentityRequirement}
					<div class="unlock-ready">
						<p>
							<em>
								Your training has finally paid off. You know it's time to fulfill your destiny.
							</em>
						</p>
						<button class="unlock-button" onclick={unlockAdventure}> unlock adventure </button>
					</div>
				{:else if meetsStatRequirements && showIdentityRequirement && !game.nameChanged}
					<div class="training-hint">
						<p>
							<em>
								Check it. I need a handle, man. I mean, I don't have an identity until I have a
								handle.
							</em>
						</p>
					</div>
				{:else if meetsStatRequirements && showIdentityRequirement && game.nameChanged}
					<div class="unlock-ready">
						<p>
							<em>
								Your training has finally paid off. You know it's time to fulfill your destiny.
							</em>
						</p>
						<button class="unlock-button" onclick={unlockAdventure}> unlock adventure </button>
					</div>
				{:else}
					<div class="training-hint">
						<p>
							<em>You really want to get out there, but know it's best to keep training.</em>
						</p>
					</div>
				{/if}
			</div>
		</div>
	{:else}
		<div class="adventure">
			<div class="side">
				<section class="stage" aria-label="fight stage">
					{#if stop}
						<p class="stop-note" class:death={stop === 'death'} role="status">
							{#if stop === 'death'}
								you were defeated. nothing is running now, so pick an area to go again.
							{:else if stop === 'finished'}
								the run is done and auto-retry is off. pick an area to go again.
							{:else if stop === 'stopped'}
								you made it home. the run paid no AP, so pick an area to go again.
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
								</div>
								<div class="duel-side">
									<span class="side-name">{enemyName ?? '...'}</span>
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
					     what the run has beaten and what each dropped. Gear joins the drops once it exists. -->
					<Disclosure
						title="combat log"
						id="combat-log-body"
						bodyClass="log-body"
						bind:open={logs.combat}
					>
						{#if status && status.hits.length > 0}
							<!-- One blow a row, newest first, in the column of whoever struck -->
							<div class="hits">
								<div class="hit-heads" aria-hidden="true">
									<span>{game.name}</span>
									<span>{enemyName ?? '...'}</span>
								</div>
								<ol class="hit-rows" aria-label="blows this fight">
									{#each [...status.hits].reverse() as hit, n (n)}
										{@const mine = hit.actor === 'player'}
										<li
											class:foe-hit={!mine}
											aria-label={`${mine ? game.name : enemyName} dealt ${fine(hit.damage)} damage`}
										>
											<span class="blow">{fine(hit.damage)} dmg </span>
										</li>
									{/each}
								</ol>
							</div>
						{/if}

						{#if status && status.kills.length > 0}
							<ul class="kills" aria-label="enemies beaten this run">
								{#each status.kills as kill (kill.key)}
									<li>{kill.name} x{kill.count}</li>
								{/each}
							</ul>
						{/if}

						{#if !status || (status.hits.length === 0 && status.kills.length === 0)}
							<p class="hint">no fights yet.</p>
						{/if}
					</Disclosure>
				</section>

				<!-- Apart from the combat log: runs already over, kept in memory only (0006 §18) -->
				<section class="past" aria-label="journey log">
					<Disclosure title="journey log" id="journey-log-body" bind:open={logs.journey}>
						{#if pastRuns.length > 0}
							<ol class="past-list">
								{#each pastRuns as past, n (n)}
									<li class={past.result}>
										<span class="area">{past.areaName}</span>
										<span class="result">{resultLabel[past.result]}</span>
										<span class="earned">
											{formatValue(past.ap, { narrow: narrowScreen.value })} AP
										</span>
									</li>
								{/each}
							</ol>
						{:else}
							<p class="hint">no runs yet.</p>
						{/if}
					</Disclosure>
				</section>
				<section class="past" aria-label="session log">
					<Disclosure title="session log" id="session-log-body" bind:open={logs.session}>
						<p class="hint">since this window opened.</p>
						<dl class="session">
							{#each sessionRows as [label, count] (label)}
								<div>
									<dt>{label}</dt>
									<dd>{formatValue(count, { narrow: narrowScreen.value })}</dd>
								</div>
							{/each}
						</dl>
					</Disclosure>
				</section>
			</div>

			<section class="zones" aria-label="zones">
				<!-- auto-retry is an AP cell (0018 A1): the toggle shows once it's bought -->
				{#if game.adventure.hasAutoRetry()}
					<div class="auto-retry">
						<Switch checked={config.autoRetry} label="auto-retry" onchange={setAutoRetry} />
						<p class="hint">repeat the area after a won run.</p>
					</div>
				{/if}
				<div class="status-line-setting">
					<StatusLineSwitches switches={config.statusLineSwitches} onchange={setStatusLine} />
				</div>
				{#each openZones as zone (zone.id)}
					{@const expanded = isCategoryExpanded(collapsedZones, zone.id)}
					<div class="zone-section">
						<button
							class="zone-header"
							class:expanded
							aria-expanded={expanded}
							onclick={() => toggleZone(zone.id)}
						>
							<div class="zone-info">
								<div class="zone-name">{zone.name}</div>
								{#if zone.description}
									<div class="zone-description">{zone.description}</div>
								{/if}
							</div>
							<div class="zone-toggle" aria-hidden="true">{expanded ? '−' : '+'}</div>
						</button>

						{#if expanded}
							<div class="zone-areas">
								{#each game.adventure.getOpenAreas(zone.id) as area (area.key)}
									{@const isRunning = status?.area.key === area.key}
									{@const hint = nextHint(zone, area)}
									<div class="area-card" class:running={isRunning}>
										<h3 class="area-name">
											{area.name}
											{#if area.boss}<span class="tag">boss</span>{/if}
											{#if isRunning}<span class="tag now">running</span>{/if}
										</h3>
										{#if area.description}
											<p class="area-description">{area.description}</p>
										{/if}
										<p class="area-stats">
											wins {game.adventure.getCompletions(area.key)} · cost {formatValue(
												game.adventure.getEntryCost(area.key),
												{ narrow: narrowScreen.value }
											)} EXP · win chance {formatPercent(game.adventure.getWinChance(area.key))} · ~{formatValue(
												game.adventure.getExpectedRunAp(area.key),
												{ narrow: narrowScreen.value }
											)} AP a run
										</p>
										{#if hint}<p class="hint">{hint}</p>{/if}
										<button
											class="start-button"
											disabled={!!status || !game.canStartAdventure(area.key)}
											onclick={() => start(area.key)}
										>
											{isRunning ? 'running' : 'start'}
										</button>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				{/each}
			</section>
		</div>
	{/if}
</ViewLayout>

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
	h2 {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin-bottom: 0.75rem;
		font-size: 1.5rem;
	}

	h3 {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		margin-bottom: 0.75rem;
		font-size: 1.1rem;
	}

	/* Locked State Styles */
	.locked-content {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 1.25rem;
		max-width: 44.44rem;
		margin: 0 auto;
	}

	.locked-intro {
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.75rem 1rem;
	}

	.locked-message {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-size: 0.95rem;
		line-height: 1.4;
		margin: 0;
		text-align: center;
	}

	.requirements-section {
		margin-top: 1rem;
	}

	.unlock-ready,
	.training-hint {
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		padding: 0.75rem;
		margin-top: 0.75rem;
	}

	.unlock-ready {
		border-color: var(--green);
		text-align: center;
	}

	.unlock-ready p,
	.training-hint p {
		color: var(--text);
		font-family: Lato, sans-serif;
		margin: 0 0 0.75rem 0;
		font-size: 0.9rem;
	}

	.unlock-ready p {
		color: var(--green);
	}

	.unlock-button {
		background: var(--green);
		color: var(--bg);
		border: none;
		padding: 0.625rem 1.5rem;
		font-family: Lato, sans-serif;
		font-size: 1rem;
		font-weight: 700;
		border-radius: 4px;
		cursor: pointer;
		transition: all 0.3s;
	}

	.unlock-button:hover {
		background: var(--text);
		transform: scale(1.05);
	}

	.unlock-button:active {
		transform: scale(0.95);
	}

	/* Unlocked State Styles, the upgrades page mirrored (0006 §17). Narrow: the fight, the log
	   panel, then the zone list, stacked. Wide (the upgrades page's 1024px breakpoint): the
	   fight and log docked on the left, the zone list on the right */
	.adventure {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		color: var(--text);
		font-family: Lato, sans-serif;
	}

	/* Fixed width for anything stats-wise and for helper text (operator, 2026-12-17);
	   Lato stays for real prose: the area and zone descriptions */
	.run-line,
	.hint,
	.stop-note,
	.area-stats,
	.kills,
	.past,
	.auto-retry,
	.tag {
		font-family: var(--font-data);
	}

	.past {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 0.75rem;
	}

	.session {
		margin: 0.5rem 0 0;
		font-size: 0.85rem;
	}
	.session div {
		display: flex;
		justify-content: space-between;
	}
	.session dd {
		margin: 0;
	}

	.past-list {
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.8rem;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	/* area, outcome and AP earned on one row; the area name wraps before the figures do */
	.past-list li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 0.75rem;
	}

	.past-list .area {
		overflow-wrap: anywhere;
	}

	.past-list .earned {
		min-width: 4.5rem;
		text-align: right;
	}

	.past-list .won .result {
		color: var(--green);
	}

	.past-list .died .result {
		color: var(--red);
	}

	.adventure h2,
	.adventure h3 {
		margin: 0 0 0.5rem;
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
	.run {
		border-color: var(--green);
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

	.side {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}

	/* Zone headers and area tiles borrow the upgrades page's category accordion */
	.zones {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}

	.auto-retry {
		padding: 0 0.25rem;
	}

	.status-line-setting {
		padding: 0 0.25rem;
		font-family: var(--font-data);
	}

	.zone-section {
		border: 1px solid var(--text);
		border-radius: 8px;
		overflow: hidden;
	}

	.zone-header {
		width: 100%;
		padding: 0.75rem;
		background-color: var(--alt-bg);
		color: var(--text);
		border: none;
		cursor: pointer;
		display: flex;
		justify-content: space-between;
		align-items: center;
		text-align: left;
		transition: background-color 0.3s ease;
		font-family: inherit;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	@media (hover: hover) {
		.zone-header:not(.expanded):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}
	}

	.zone-header.expanded {
		background-color: var(--text);
		color: var(--bg);
	}

	.zone-info {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25rem;
		min-width: 0;
	}

	.zone-name {
		font-size: 1rem;
	}

	.zone-description {
		font-size: 0.85rem;
		opacity: 0.8;
	}

	.zone-toggle {
		font-family: var(--font-data);
		font-size: 1.25rem;
		font-weight: 700;
		min-width: 2rem;
		text-align: center;
	}

	.zone-areas {
		padding: 0.5rem;
		background-color: var(--bg);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}

	/* A tile like an upgrade card. Its container query lets two tiles sit side by side
	   only when the zone body is wide enough, whatever the viewport or root font size */
	.zone-areas {
		container-type: inline-size;
	}

	@container (min-width: 36rem) {
		.zone-areas {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.area-card {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.5rem;
		padding: 0.75rem;
		background: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
	}

	.area-card.running {
		border-color: var(--green);
	}

	.area-card .area-name {
		margin: 0;
		font-size: 1.05rem;
		overflow-wrap: anywhere;
	}

	.area-description {
		margin: 0;
		font-size: 0.85rem;
		line-height: 1.5;
	}

	.area-stats {
		margin: 0;
		font-size: 0.8rem;
	}

	/* Two bars side by side: yours, then the enemy's */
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

	.side-name {
		font-weight: 700;
		font-size: 0.85rem;
		overflow-wrap: anywhere;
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

	.hit-rows,
	.kills {
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
		font-size: 0.8rem;
	}

	.hits {
		margin: 0 0 0.5rem;
		font-size: 0.8rem;
		max-height: 9rem;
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
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.hits li.foe-hit .blow {
		grid-column: 2;
		color: var(--red);
	}

	/* The summary, set apart from the blow rows: boxed, with its own fill */
	.kills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		margin-top: 0.5rem;
		padding: 0.4rem 0.5rem;
		border: 1px solid var(--green);
		border-radius: 4px;
		background: var(--bg);
		font-weight: 700;
	}

	button.stop-button,
	button.start-button {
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

	button.start-button:not(:disabled) {
		border-color: var(--green);
		color: var(--green);
	}

	button.start-button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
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

	.tag {
		margin-left: 0.35rem;
		padding: 0 0.35rem;
		border: 1px solid var(--text);
		border-radius: 3px;
		font-size: 0.7rem;
		font-weight: 400;
	}

	.tag.now {
		border-color: var(--green);
		color: var(--green);
	}

	@media (min-width: 1024px) {
		.adventure {
			display: grid;
			grid-template-columns: 22rem minmax(0, 1fr);
			align-items: start;
			gap: 1.5rem;
		}

		/* Docked like the upgrades page's side column: stays in view while the list scrolls,
		   never taller than the window (--zoom: see utils/desktop-zoom.ts) */
		.side {
			position: sticky;
			top: 0;
			max-height: calc(100dvh / var(--zoom, 1) - 9rem);
			overflow-y: auto;
		}

		.zone-header {
			padding: 0.75rem 1rem;
		}
	}

	/* Mobile optimizations */
	@media (max-width: 768px) {
		.locked-content {
			padding: 1rem;
		}

		h2 {
			font-size: 1.25rem;
		}

		h3 {
			font-size: 1rem;
		}
	}
</style>
