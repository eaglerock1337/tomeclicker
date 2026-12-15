<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { formatCompact, formatDuration, formatPercent } from '#lib/utils/format.ts';
	import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

	interface Props {
		game: Game;
	}

	let { game = $bindable() }: Props = $props();

	// Derived reactive states
	let isUnlocked = $derived(game.adventureModeUnlocked);
	let meetsStatRequirements = $derived(
		game.stats.strength >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.agility >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.willpower >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.endurance >= ADVENTURE_STAT_REQUIREMENT
	);

	// Show identity requirement after first click, until adventure is unlocked
	let showIdentityRequirement = $derived(
		game.adventureUnlockAttempted && !game.adventureModeUnlocked
	);

	// Read through `game` every tick (0011 §2): the manager returns fresh objects or
	// memoized values, so these re-run with the tick signal
	const zones = $derived(game.adventure.getZones());
	const status = $derived(game.adventure.getRunStatus());
	const selected = $derived(game.adventure.getSelectedArea());
	const ap = $derived(game.adventure.getAp());
	const stop = $derived(game.adventureStop);
	const log = $derived([...game.adventure.getRunLog()].reverse());

	let logOpen = $state(false);

	function start(key: string) {
		if (game.startAdventure(key)) game = game;
	}

	function stopRun() {
		game.stopAdventure();
		game = game;
	}

	function percent(value: number): number {
		return value > 0 ? Math.min(100, Math.max(0, value * 100)) : 0;
	}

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

<ViewLayout title="adventure" maxWidth="44.44rem">
	{#if !isUnlocked}
		<!-- Locked State -->
		<div class="locked-content">
			<p class="locked-message">
				There's a whole world out there for you to explore, but you still don't feel like you're
				ready for action.
			</p>

			<div class="requirements-section">
				<h3>requirements</h3>
				<div class="requirements-grid">
					<div
						class="requirement-item"
						class:met={game.stats.strength >= ADVENTURE_STAT_REQUIREMENT}
					>
						<span class="requirement-label">strength:</span>
						<span class="requirement-value">
							{game.stats.strength} / {ADVENTURE_STAT_REQUIREMENT}
							{#if game.stats.strength >= ADVENTURE_STAT_REQUIREMENT}✓{/if}
						</span>
					</div>
					<div
						class="requirement-item"
						class:met={game.stats.agility >= ADVENTURE_STAT_REQUIREMENT}
					>
						<span class="requirement-label">agility:</span>
						<span class="requirement-value">
							{game.stats.agility} / {ADVENTURE_STAT_REQUIREMENT}
							{#if game.stats.agility >= ADVENTURE_STAT_REQUIREMENT}✓{/if}
						</span>
					</div>
					<div
						class="requirement-item"
						class:met={game.stats.willpower >= ADVENTURE_STAT_REQUIREMENT}
					>
						<span class="requirement-label">willpower:</span>
						<span class="requirement-value">
							{game.stats.willpower} / {ADVENTURE_STAT_REQUIREMENT}
							{#if game.stats.willpower >= ADVENTURE_STAT_REQUIREMENT}✓{/if}
						</span>
					</div>
					<div
						class="requirement-item"
						class:met={game.stats.endurance >= ADVENTURE_STAT_REQUIREMENT}
					>
						<span class="requirement-label">endurance:</span>
						<span class="requirement-value">
							{game.stats.endurance} / {ADVENTURE_STAT_REQUIREMENT}
							{#if game.stats.endurance >= ADVENTURE_STAT_REQUIREMENT}✓{/if}
						</span>
					</div>
					{#if showIdentityRequirement}
						<div class="requirement-item identity-requirement" class:met={game.nameChanged}>
							<span class="requirement-label">define your identity:</span>
							<span class="requirement-value">
								{game.nameChanged ? '✓' : '✗'}
							</span>
						</div>
					{/if}
				</div>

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
			{#if stop}
				<p class="stop-note" class:death={stop === 'death'} role="status">
					{#if stop === 'death'}
						the run ended in a death. nothing is running now, so pick an area to go again.
					{:else}
						you couldn't pay the next entry, so research took over.
					{/if}
				</p>
			{/if}

			{#if status}
				<section class="run" aria-label="run in progress">
					<h2>{status.area.name}</h2>
					<p class="run-line">
						fight {Math.min(status.fightsDone + 1, status.fights)} of {status.fights}:
						{#if status.travelling}
							travelling
						{:else}
							{status.enemy.name}
						{/if}
					</p>
					<div class="bar-row">
						<span class="bar-label">hp</span>
						<div
							class="bar hp"
							role="progressbar"
							aria-label="hp"
							aria-valuemin="0"
							aria-valuemax={status.maxHp}
							aria-valuenow={status.hp}
						>
							<div class="fill" style:width="{percent(status.hp / status.maxHp)}%"></div>
						</div>
						<span class="bar-value">
							{formatCompact(status.hp, 0)} / {formatCompact(status.maxHp, 0)}
						</span>
					</div>
					<div class="bar-row">
						<span class="bar-label">run</span>
						<div
							class="bar"
							role="progressbar"
							aria-label="run progress"
							aria-valuemin="0"
							aria-valuemax={status.totalSeconds}
							aria-valuenow={status.elapsedSeconds}
						>
							<div
								class="fill"
								style:width="{percent(status.elapsedSeconds / status.totalSeconds)}%"
							></div>
						</div>
						<span class="bar-value">
							{formatDuration(Math.floor(status.elapsedSeconds))} / {formatDuration(
								Math.ceil(status.totalSeconds)
							)}
						</span>
					</div>
					<p class="run-line">unspent AP: {formatCompact(ap, 0)}</p>
					<button class="stop-button" onclick={stopRun}>stop run</button>
					<p class="hint">stopping abandons the entry cost.</p>
				</section>
			{:else}
				<p class="run-line">no run going. unspent AP: {formatCompact(ap, 0)}</p>
			{/if}

			{#each zones as zone (zone.id)}
				<section class="zone">
					<h3>{zone.name}</h3>
					<ul class="areas">
						{#each zone.areas as area (area.key)}
							{@const open = game.adventure.isUnlocked(area.key)}
							{@const requirement = game.adventure.getUnlockRequirement(area.key)}
							{@const isRunning = status?.area.key === area.key}
							<li
								class="area"
								class:locked={!open}
								class:current={isRunning || (!status && selected === area.key)}
							>
								<div class="area-main">
									<span class="area-name">
										{area.name}
										{#if area.boss}<span class="tag">boss</span>{/if}
										{#if isRunning}<span class="tag now">running</span>{/if}
									</span>
									{#if open}
										<span class="area-stats">
											wins {game.adventure.getCompletions(area.key)} · cost {formatCompact(
												game.adventure.getEntryCost(area.key),
												1
											)} EXP · win chance {formatPercent(game.adventure.getWinChance(area.key))}
										</span>
									{:else if requirement}
										<span class="area-stats">
											{#if area.areaIndex === 0}
												beat the boss of {zones[area.zoneIndex - 1]?.name ?? 'the previous zone'} once
												to open.
											{:else}
												win {requirement.wins} runs of {requirement.previous.name} to open ({game.adventure.getCompletions(
													requirement.previous.key
												)} / {requirement.wins}).
											{/if}
										</span>
									{/if}
								</div>
								<button
									class="start-button"
									disabled={!game.canStartAdventure(area.key)}
									onclick={() => start(area.key)}
								>
									{isRunning ? 'restart' : 'start'}
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/each}

			<section class="log">
				<button class="log-toggle" aria-expanded={logOpen} onclick={() => (logOpen = !logOpen)}>
					{logOpen ? 'hide' : 'show'} fight log ({log.length})
				</button>
				{#if logOpen}
					{#if log.length === 0}
						<p class="hint">no fights yet.</p>
					{:else}
						<ul class="fights">
							{#each log as fight (fight.index)}
								<li>
									<details>
										<summary>
											#{fight.index + 1}
											{fight.enemy.name}:
											{fight.winner === 'player'
												? 'won'
												: fight.winner === 'enemy'
													? 'lost'
													: 'drawn'},
											{fight.rounds} rounds, hp {formatCompact(fight.hp, 0)}
										</summary>
										<ol class="rounds">
											{#each fight.log as entry, n (n)}
												<li>
													round {entry.round}: {entry.actor === 'player' ? 'you' : 'enemy'} hit for
													{formatCompact(entry.damage, 1)}, target at {formatCompact(
														entry.targetHp,
														1
													)}.
												</li>
											{/each}
										</ol>
									</details>
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
			</section>
		</div>
	{/if}
</ViewLayout>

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
	}

	.locked-message {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-size: 0.95rem;
		line-height: 1.4;
		margin-bottom: 1rem;
		text-align: center;
	}

	/* The grid follows its own width, not the viewport's: stacked on phones,
	   two columns once a box has room for its label and value (operator, 2026-12-13) */
	.requirements-section {
		margin-top: 1rem;
		container-type: inline-size;
	}

	.requirements-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	@container (min-width: 30rem) {
		.requirements-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	/* Waiting on a name: yellow (stalled, like the navbar's Adventure icon) with a red ✗,
	   so it's clear what holds adventure up (operator, 2026-12-13, 0003) */
	.identity-requirement:not(.met) {
		border-color: var(--yellow);
	}

	.identity-requirement:not(.met) .requirement-value {
		color: var(--red);
	}

	.identity-requirement {
		grid-column: 1 / -1; /* Span full width */
		justify-content: center;
		font-weight: 600;
	}

	.requirement-item {
		display: flex;
		justify-content: space-between;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
		transition: border-color 0.3s;
		font-size: 0.9rem;
	}

	.requirement-item.met {
		border-color: var(--green);
	}

	.requirement-label {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
	}

	.requirement-value {
		color: var(--text);
		font-family: 'JetBrains Mono', monospace;
		font-weight: 700;
	}

	.requirement-item.met .requirement-value {
		color: var(--green);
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

	/* Unlocked State Styles */
	.adventure {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		color: var(--text);
		font-family: Lato, sans-serif;
	}

	.adventure h2,
	.adventure h3 {
		margin: 0 0 0.5rem;
	}

	.run,
	.zone,
	.log {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 0.75rem;
	}

	.run {
		border-color: var(--green);
	}

	.run-line {
		margin: 0.25rem 0;
		font-size: 0.9rem;
	}

	.hint {
		margin: 0.25rem 0 0;
		font-size: 0.8rem;
		opacity: 0.8;
	}

	.stop-note {
		margin: 0;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--text);
		border-radius: 4px;
		background: var(--alt-bg);
		font-size: 0.9rem;
	}

	.stop-note.death {
		border-color: var(--red);
	}

	.bar-row {
		display: grid;
		grid-template-columns: 2.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		margin: 0.35rem 0;
		font-size: 0.85rem;
	}

	.bar-value {
		font-family: 'JetBrains Mono', monospace;
		font-size: 0.75rem;
	}

	.bar {
		height: 0.75rem;
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 4px;
		overflow: hidden;
	}

	.fill {
		height: 100%;
		background: var(--blue);
	}

	.bar.hp .fill {
		background: var(--green);
	}

	button.stop-button,
	button.start-button,
	button.log-toggle {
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

	.areas {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.area {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
	}

	.area.locked {
		opacity: 0.55;
		border-style: dashed;
	}

	.area.current {
		border-color: var(--accent);
	}

	.area-main {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
	}

	.area-name {
		font-weight: 700;
	}

	.area-stats {
		font-size: 0.8rem;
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

	.fights,
	.rounds {
		margin: 0.5rem 0 0;
		padding-left: 0;
		list-style: none;
		font-size: 0.85rem;
	}

	.fights > li {
		padding: 0.25rem 0;
		border-top: 1px solid var(--text);
	}

	summary {
		cursor: pointer;
		min-height: 1.75rem;
	}

	.rounds {
		padding-left: 1rem;
		font-family: 'JetBrains Mono', monospace;
		font-size: 0.75rem;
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
