<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import { formatValue, EXACT_COUNT, formatDuration, statExpLabel } from '#lib/utils/format.ts';
	import { onDestroy } from 'svelte';

	// Cost and reward share a row in halves: always the short suffix there
	const HALF_ROW = { narrow: true };
	import type { TrainingPauseReason } from '#lib/managers/idle-action-manager.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	// Bindable: the legacy parent passes `bind:game`, and startAction re-signals it (0011 §4).
	let { game = $bindable(), config = $bindable() }: Props = $props();

	// The nav badge flags an auto-paused stat until the player has been here to see why
	onDestroy(() => game.clearTrainingPause());

	// 'goal' has no pause text: the persistent goal badge on the card covers it
	const pauseText: Record<Exclude<TrainingPauseReason, 'goal'>, string> = {
		unaffordable: "paused: can't afford",
		cap: 'paused: at cap'
	};

	function startAction(actionId: string) {
		game.startIdleAction('studying', actionId);
		game = game;
	}

	// Filter actions by level - reactive to game.level changes
	const availableActions = $derived.by(() =>
		Object.values(game.studyingActions).filter((action) => {
			if (action.id === 'study-research') return game.level >= 2;
			if (action.trainsStat) return game.showStatTraining();
			return false;
		})
	);

	// Per-action runtime state is plain mutable data on the idle-action objects, which are the
	// same references every tick. A template read of `action.isActive` has no signal behind it and
	// goes stale, so read it here, through `game`, where the tick re-signals it.
	const runtime = $derived.by(() => {
		const state: Record<string, { isActive: boolean; progress: number }> = {};
		for (const a of availableActions) state[a.id] = { isActive: a.isActive, progress: a.progress };
		return state;
	});

	// Pulse only on an in-session off->on edge of "blocked", not for cards already blocked at mount.
	// The two maps are plain (non-reactive) bookkeeping that the derived updates while it
	// computes; it re-runs every tick because it reads `game`, and each run is idempotent per state.
	const wasBlocked: Record<string, boolean> = {};
	const pulsing: Record<string, boolean> = {};
	let firstEval = true;
	const pulseCard = $derived.by(() => {
		for (const a of availableActions) {
			const blocked = game.isStudyBlocked(a.id);
			if (!blocked) pulsing[a.id] = false;
			else if (!wasBlocked[a.id] && !firstEval) pulsing[a.id] = true;
			wasBlocked[a.id] = blocked;
		}
		firstEval = false;
		return { ...pulsing };
	});

	// A run holds the idle slot until the player is home (operator, 2026-12-15)
	const adventuring = $derived(game.isAdventuring());

	// Research after training (0034 §2): a switch once owned; until then an empty slot says so
	const autoResearch = $derived(game.getAutoResearchUpgrade());
	const ownsAutoResearch = $derived(game.ownsAutoResearch());
	const nothingRuns = $derived(
		!adventuring && !Object.values(game.studyingActions).some((a) => a.isActive)
	);

	function setAutoResearch(value: boolean) {
		config.autoResearch = value;
		config = config; // Force Svelte reactivity (page persists it)
		game.autoResearch = value;
	}

	// Get dynamic stat EXP gain with bonuses - reactive to upgrade changes
	const statExpGain = $derived(game.getStatExpGainPerStudying());
</script>

<ViewLayout title="library" width="dashboard">
	{#if adventuring}
		<p class="away-hint">you're out adventuring. the library waits until you're home.</p>
	{/if}
	{#if ownsAutoResearch}
		<div class="auto-research">
			<Switch checked={config.autoResearch} label="auto-research" onchange={setAutoResearch} />
			<p>start research when studying a stat ends.</p>
		</div>
	{:else if autoResearch && nothingRuns && game.showStatTraining()}
		<p class="away-hint">
			{#if game.level >= (autoResearch.minLevel ?? 0)}
				nothing is running. {autoResearch.name}, in upgrades, starts research when studying a stat
				ends.
			{:else}
				nothing is running. research won't start by itself yet, so start it before you leave.
			{/if}
		</p>
	{/if}
	<div class="actions-grid">
		{#each availableActions as action (action.id)}
			<!-- Reactive calculations that update when game state changes -->
			{@const isActive = runtime[action.id].isActive}
			{@const cost =
				action.id === 'study-research'
					? 0
					: action.trainsStat
						? game.getStatStudyingCost(action.trainsStat)
						: 0}
			{@const canAfford =
				action.id === 'study-research' || (action.trainsStat ? game.exp >= cost : true)}
			{@const progress = isActive ? runtime[action.id].progress : 0}
			{@const duration = game.getStudyingDuration(action.id)}
			{@const currentStatExp = action.trainsStat ? game.getStatExp(action.trainsStat) : 0}
			{@const requiredStatExp = action.trainsStat ? game.getStatExpRequired(action.trainsStat) : 0}
			{@const statLevel = action.trainsStat ? game.stats[action.trainsStat] : 0}
			{@const maxStatLevel = action.trainsStat ? game.getMaxStatLevel(action.trainsStat) : 0}
			{@const atCap = action.trainsStat ? statLevel >= maxStatLevel : false}
			{@const isBlocked = game.isStudyBlocked(action.id)}
			{@const unstartable = game.isStudyUnstartable(action.id)}
			{@const pauseReason =
				action.trainsStat &&
				game.trainingPause?.stat === action.trainsStat &&
				game.trainingPause.reason !== 'goal'
					? game.trainingPause.reason
					: null}
			{@const goalReached =
				!!action.trainsStat && !game.adventureModeUnlocked && statLevel >= game.getStatGoal()}
			<!-- Read unconditionally: the derived must evaluate every tick to see the blocked edge -->
			{@const pulse = pulseCard[action.id]}

			<button
				class="action-card"
				class:research={action.id === 'study-research'}
				class:active={isActive && !isBlocked}
				class:blocked-active={isBlocked}
				class:pulse={isBlocked && pulse}
				class:blocked={(unstartable || adventuring) && !isActive}
				data-cue-box={game.isFirstTrainingReady(action.id) ? 'green' : undefined}
				onclick={() => startAction(action.id)}
				disabled={isActive || unstartable || adventuring}
			>
				<div class="action-header">
					<div class="action-name">
						{action.name}
						{#if action.id === 'study-research' && game.isFocused()}
							<span
								class="focused-badge"
								title="research pays {game.getIdleFocusUpgrade()?.effectValue ??
									2}× while you're not practising"
							>
								focused
							</span>
						{/if}
					</div>
					{#if action.trainsStat && !game.isStatLocked(action.trainsStat)}
						<div class="stat-info">
							<div class="stat-name">
								{game.getStatDisplayName(action.trainsStat)}
							</div>
							<div class="stat-level">
								level {statLevel}/{maxStatLevel}
							</div>
						</div>
					{/if}
				</div>
				{#if pauseReason || goalReached}
					<!-- Own row so the pills sit side by side and wrap whole, across the card, not squeezed into the name column -->
					<div class="badge-row">
						{#if pauseReason}
							<span class="focused-badge pause-badge">
								{pauseText[pauseReason]}
							</span>
						{/if}
						{#if goalReached}
							<span
								class="focused-badge goal-badge"
								title="this stat is where it needs to be for now. studying past it still helps."
							>
								<span class="goal-dot" aria-hidden="true"></span>goal reached
							</span>
						{/if}
					</div>
				{/if}

				<div class="action-description">{action.description}</div>

				<!-- Stat EXP Progress Bar (v0.1.5+) -->
				{#if action.trainsStat && !atCap}
					<div class="stat-exp-progress">
						<div class="stat-exp-bar-container">
							<div
								class="stat-exp-bar"
								style="width: {Math.min(100, (currentStatExp / requiredStatExp) * 100)}%"
							></div>
						</div>
						<div class="stat-exp-text">
							{formatValue(currentStatExp, EXACT_COUNT)} / {formatValue(
								requiredStatExp,
								EXACT_COUNT
							)}
							{statExpLabel(action.trainsStat, game.isStatLocked(action.trainsStat))}
						</div>
					</div>
				{:else if atCap}
					<div class="stat-exp-progress capped">
						<div class="stat-exp-text capped-text">
							max level (reach character level {game.level + 1} to continue)
						</div>
					</div>
				{/if}

				<div class="action-details">
					<!-- Row 1: Cost + Duration -->
					<div class="detail-row">
						<div class="detail-half">
							<span class="detail-label">cost:</span>
							{#if cost > 0}
								<span class="detail-value cost-value" class:cannot-afford={!canAfford}>
									{formatValue(cost, HALF_ROW)} EXP
								</span>
							{:else}
								<span class="detail-value">free</span>
							{/if}
						</div>
						<div class="detail-half">
							<span class="detail-label">duration:</span>
							<span class="detail-value">
								{formatDuration(duration / 1000)}
							</span>
						</div>
					</div>

					<!-- Row 2: Reward -->
					<div class="detail-row">
						<div class="detail-half">
							<span class="detail-label">reward:</span>
							{#if action.id === 'study-research'}
								<span class="detail-value reward-value">
									+{formatValue(game.getRuminateReward(), HALF_ROW)} EXP
								</span>
							{:else if action.trainsStat && !game.isStatLocked(action.trainsStat)}
								<span class="detail-value reward-value">
									+{formatValue(statExpGain, HALF_ROW)}
									{statExpLabel(action.trainsStat)}
								</span>
							{:else if action.trainsStat}
								<span class="detail-value reward-value mystery"> ??? </span>
							{/if}
						</div>
					</div>

					<!-- Row 3: Crit (if applicable) -->
					{#if action.trainsStat && !game.isStatLocked(action.trainsStat) && game.studyingCritChance > 0}
						<div class="detail-row">
							<div class="detail-full">
								<span class="detail-label">crit:</span>
								<span class="detail-value crit-value">
									{(game.studyingCritChance * 100).toFixed(0)}% chance for {(
										1 + game.getStudyingCritDamage()
									).toFixed(1)}x
								</span>
							</div>
						</div>
					{/if}
				</div>

				{#if isActive}
					<div class="progress-container">
						<div class="progress-bar" style="width: {Math.min(progress * 100, 100)}%"></div>
						<div class="progress-text">{Math.floor(Math.min(progress * 100, 100))}%</div>
					</div>
				{/if}
			</button>
		{/each}
	</div>
</ViewLayout>

<style>
	/* Same font and size as the name, so the em-sized pills render as they did inline */
	.badge-row {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-size: 1.1rem;
		transition: color 0.2s;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-top: 0.3rem;
	}

	/* Slightly tighter than the inline pill so two fit on one line in a ~200px card */
	.badge-row .focused-badge {
		margin-left: 0;
		padding: 0 0.3rem;
	}

	.focused-badge.pause-badge {
		color: var(--yellow);
		cursor: default;
	}

	/* Pill stays currentColor for contrast on the filled active card; the dot carries the yellow */
	.goal-dot {
		display: inline-block;
		width: 0.55em;
		height: 0.55em;
		margin-right: 0.3em;
		border-radius: 50%;
		background-color: var(--yellow);
		vertical-align: middle;
	}

	.focused-badge {
		display: inline-block;
		margin-left: 0.4rem;
		padding: 0 0.4rem;
		font-size: 0.65em;
		font-weight: 400;
		vertical-align: middle;
		/* currentColor: the active card is filled, so a fixed green would lose contrast */
		color: inherit;
		border: 1px solid currentColor;
		border-radius: 999px;
		white-space: nowrap;
		cursor: help;
	}

	/* Research is a different kind of action (free, no stat, no progress bar), so it
       gets a full-width strip. The cards below flow into as many columns as fit, so
       the grid takes new Library actions without layout changes (operator plans more).
       The old fixed 3 columns left an empty slot and stretched Research */
	.away-hint {
		margin: 0 0 1rem;
		font-size: 0.9rem;
		opacity: 0.8;
	}

	.auto-research {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.5rem;
		margin-bottom: 0.75rem;
	}

	.auto-research p {
		margin: 0;
		font-size: 0.8rem;
		opacity: 0.8;
	}

	.actions-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 1rem;
	}

	/* Desktop: cards wide enough for a title such as "study athletics" on one line (0029 §6) */
	@media (min-width: 1024px) {
		.actions-grid {
			grid-template-columns: repeat(auto-fill, minmax(24rem, 1fr));
		}

		.action-card:not(.research) {
			min-height: 0;
			padding: 1rem;
		}
	}

	.action-card.research {
		grid-column: 1 / -1;
		min-height: 0;
	}

	/* Wide strip: name and description on the left, cost/duration/reward on the right */
	@media (min-width: 640px) {
		.action-card.research:not(.active) {
			display: grid;
			grid-template-columns: 1fr auto;
			column-gap: 2rem;
			align-items: center;
		}

		.action-card.research:not(.active) .action-details {
			grid-column: 2;
			grid-row: 1 / span 2;
			min-width: 20rem;
		}

		/* Size cost and duration to their text so neither truncates. The shared
		   flex ratio cut the duration to "13.…" at laptop widths. */
		.action-card.research:not(.active) .detail-row {
			gap: 1.5rem;
		}

		.action-card.research:not(.active) .detail-half {
			flex: 0 0 auto;
		}
	}

	.action-card {
		color: var(--text);
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 8px;
		padding: 1.5rem;
		cursor: pointer;
		transition: all 0.2s;
		text-align: left;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 240px;
		font-family: inherit;
		width: 100%;
		box-sizing: border-box;
		container: action-card / inline-size;
	}

	.action-card:hover:not(:disabled):not(.active) {
		transform: translateY(-2px);
		box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
		background-color: var(--text);
	}

	.action-card:hover:not(:disabled):not(.active) .action-name,
	.action-card:hover:not(:disabled):not(.active) .badge-row,
	.action-card:hover:not(:disabled):not(.active) .action-description,
	.action-card:hover:not(:disabled):not(.active) .stat-level,
	.action-card:hover:not(:disabled):not(.active) .stat-name {
		color: var(--bg);
	}

	.action-card.active {
		background-color: var(--text);
		border-color: var(--text);
		cursor: default;
	}

	.action-card.active .action-name,
	.action-card.active .badge-row,
	.action-card.active .action-description,
	.action-card.active .stat-level,
	.action-card.active .stat-name {
		color: var(--bg);
	}

	/* Needs attention (yellow): shared .pulse (app.css) rings on the edge, then the steady ring stays */
	.action-card.blocked-active {
		background-color: var(--alt-bg);
		border-color: var(--yellow);
		border-width: 3px;
		cursor: default;
		--pulse-color: var(--yellow);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--yellow) 40%, transparent);
	}

	.action-card.blocked-active .action-name,
	.action-card.blocked-active .badge-row,
	.action-card.blocked-active .action-description,
	.action-card.blocked-active .stat-level,
	.action-card.blocked-active .stat-name {
		color: var(--text);
	}

	.action-card.blocked {
		opacity: 0.5;
	}

	.action-card:disabled {
		cursor: default;
	}

	.action-header {
		display: flex;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
		width: 100%;
		box-sizing: border-box;
	}

	.action-name {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
		transition: color 0.2s;
		flex: 1 1 auto;
		min-width: 0;
		word-wrap: break-word;
	}

	.stat-info {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.25rem;
		flex-shrink: 0;
	}

	.stat-name {
		color: var(--text);
		font-family: var(--font-data);
		font-weight: 400;
		font-size: 0.9rem;
		opacity: 0.8;
		transition: color 0.2s;
	}

	.stat-level {
		color: var(--text);
		font-family: var(--font-data);
		font-weight: 700;
		font-size: 0.9rem;
		white-space: nowrap;
		transition: color 0.2s;
	}

	.action-card.active .stat-level,
	.action-card.active .stat-name {
		color: var(--bg);
	}

	.reward-value.mystery {
		color: var(--text);
		opacity: 0.3;
		font-style: italic;
	}

	.action-description {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-size: 0.9rem;
		opacity: 0.8;
		transition: color 0.2s;
		width: 100%;
		box-sizing: border-box;
	}

	/* Stat EXP Progress Bar */
	.stat-exp-progress {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.5rem 0;
		width: 100%;
		box-sizing: border-box;
	}

	.stat-exp-progress.capped {
		justify-content: center;
		align-items: center;
	}

	.stat-exp-bar-container {
		width: 100%;
		height: 6px;
		background-color: rgba(0, 0, 0, 0.2);
		border-radius: 3px;
		overflow: hidden;
		box-sizing: border-box;
	}

	.stat-exp-bar {
		height: 100%;
		background-color: var(--text);
		transition: width 0.3s ease;
	}

	.action-card.active .stat-exp-bar {
		background-color: var(--bg);
	}

	.action-card.blocked-active .stat-exp-bar {
		background-color: var(--text);
	}

	.stat-exp-text {
		font-family: var(--font-data);
		font-size: 0.75rem;
		color: var(--text);
		opacity: 0.8;
		transition: color 0.2s;
	}

	.stat-exp-text.capped-text {
		color: var(--yellow);
		font-weight: 600;
		opacity: 1;
	}

	.action-card.active .stat-exp-text {
		color: var(--bg);
		opacity: 0.9;
	}

	.action-card.blocked-active .stat-exp-text {
		color: var(--text);
		opacity: 0.9;
	}

	/* Action Details */
	.action-details {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin-top: auto;
		padding-top: 0.5rem;
		border-top: 1px solid rgba(128, 128, 128, 0.2);
		width: 100%;
		box-sizing: border-box;
	}

	.detail-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
	}

	.detail-half {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex: 1 1 0%;
		min-width: 0; /* Allow flex items to shrink */
	}

	/* Narrow cards (4 across at laptop widths, or more as the Library grows): stack
       cost and duration instead of truncating them. Sized by the card, not the window */
	@container action-card (max-width: 20rem) {
		.detail-row {
			flex-wrap: wrap;
			gap: 0.5rem;
		}

		.detail-half,
		.detail-half:first-child {
			flex: 1 1 100%;
		}
	}

	.detail-half:first-child {
		flex: 1.3 1 0%; /* Give cost side more space */
	}

	/* "5% chance for 1.5x" is longer than one line of a narrow card: wrap it
	   instead of truncating, like cost and duration stack (see above) */
	.detail-value.crit-value {
		white-space: normal;
	}

	.detail-full {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
	}

	.detail-label {
		font-family: Lato, sans-serif;
		font-size: 0.85rem;
		color: var(--text);
		opacity: 0.7;
		transition:
			color 0.2s,
			opacity 0.2s;
		min-width: 60px; /* Consistent label width for alignment */
		flex-shrink: 0;
	}

	.action-card.active .detail-label {
		color: var(--alt-bg);
		opacity: 1;
		font-weight: 500;
	}

	.action-card.blocked-active .detail-label {
		color: var(--text);
		opacity: 1;
		font-weight: 500;
	}

	.action-card:hover:not(:disabled):not(.active) .detail-label {
		color: var(--bg);
		opacity: 0.9;
	}

	.detail-value {
		font-family: var(--font-data);
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text);
		transition: color 0.2s;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.action-card.active .detail-value {
		color: var(--bg);
		font-weight: 700;
	}

	.action-card.blocked-active .detail-value {
		color: var(--yellow);
		font-weight: 700;
	}

	.action-card:hover:not(:disabled):not(.active) .detail-value {
		color: var(--bg);
	}

	.cost-value.cannot-afford {
		color: var(--text);
		opacity: 0.7;
	}

	.action-card.active .cost-value.cannot-afford {
		color: var(--bg);
		opacity: 0.7;
	}

	.action-card.blocked-active .cost-value.cannot-afford {
		color: var(--yellow);
		opacity: 1;
		font-weight: 700;
	}

	.progress-container {
		position: relative;
		width: 100%;
		height: 24px;
		background-color: rgba(0, 0, 0, 0.2);
		border-radius: 4px;
		overflow: hidden;
		margin-top: 0.5rem;
		box-sizing: border-box;
	}

	.progress-bar {
		position: absolute;
		top: 0;
		left: 0;
		height: 100%;
		background-color: var(--bg);
		transition: width 0.1s linear;
	}

	.progress-text {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text);
		font-family: var(--font-data);
		font-weight: 700;
		font-size: 0.8rem;
		z-index: 1;
		text-shadow:
			0 0 4px var(--bg),
			0 0 4px var(--bg),
			0 0 8px var(--bg),
			0 0 8px var(--bg),
			1px 1px 2px var(--bg),
			-1px -1px 2px var(--bg),
			1px -1px 2px var(--bg),
			-1px 1px 2px var(--bg);
	}

	/* Mobile optimizations */
	@media (max-width: 768px) {
		.action-card {
			padding: 1rem;
			min-height: 220px;
		}

		.action-header {
			gap: 0.75rem;
		}

		.action-name,
		.badge-row {
			font-size: 1rem;
		}

		.stat-name {
			font-size: 0.8rem;
		}

		.stat-level {
			font-size: 0.85rem;
		}

		.detail-row {
			gap: 0.5rem;
		}

		.detail-label {
			font-size: 0.75rem;
			min-width: 50px;
		}

		.detail-value {
			font-size: 0.75rem;
		}

		.stat-exp-text {
			font-size: 0.7rem;
		}
	}
</style>
