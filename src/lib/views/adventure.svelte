<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { formatCompact, formatCondensed, formatPercent } from '#lib/utils/format.ts';
	import { narrowScreen, trackNarrowScreen } from '#lib/utils/narrow.svelte.ts';
	import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

	interface Props {
		game: Game;
	}

	let { game = $bindable() }: Props = $props();

	trackNarrowScreen();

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

	// Carousel choices. Null means "follow the run, else the selected area, else the first":
	// the effective values below drop a choice that is no longer on offer
	let zoneChoice = $state<string | null>(null);
	let areaChoice = $state<string | null>(null);
	let logOpen = $state(false);

	// Open zones, then the next closed one as "???" (no name, no areas), 0006 §14
	const zoneItems = $derived.by(() => {
		const items: { id: string; name: string | null }[] = [];
		for (const zone of zones) {
			if (game.adventure.isZoneOpen(zone.id)) {
				items.push({ id: zone.id, name: zone.name });
			} else {
				items.push({ id: zone.id, name: null });
				break;
			}
		}
		return items;
	});

	const zoneIndex = $derived.by(() => {
		const byChoice = zoneItems.findIndex((z) => z.id === zoneChoice);
		if (byChoice >= 0) return byChoice;
		const focus = status?.area.key ?? selected;
		const focusZone = zones.find((z) => z.areas.some((a) => a.key === focus));
		const byFocus = zoneItems.findIndex((z) => z.id === focusZone?.id);
		return Math.max(0, byFocus);
	});
	const zoneItem = $derived(zoneItems[zoneIndex]);
	const zone = $derived(zones.find((z) => z.id === zoneItem?.id));
	const openAreas = $derived(zoneItem?.name ? game.adventure.getOpenAreas(zoneItem.id) : []);

	const areaIndex = $derived.by(() => {
		const byChoice = openAreas.findIndex((a) => a.key === areaChoice);
		if (byChoice >= 0) return byChoice;
		const byFocus = openAreas.findIndex((a) => a.key === (status?.area.key ?? selected));
		return Math.max(0, byFocus);
	});
	const area = $derived(openAreas[areaIndex]);
	const isRunning = $derived(!!area && status?.area.key === area.key);

	// What opens the next area, phrased without naming it (0006 §14)
	const nextHint = $derived.by(() => {
		if (!area || !zone) return null;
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
	});

	function stepZone(by: number) {
		const to = zoneItems[zoneIndex + by];
		if (!to) return;
		zoneChoice = to.id;
		areaChoice = null;
	}

	function stepArea(by: number) {
		const to = openAreas[areaIndex + by];
		if (to) areaChoice = to.key;
	}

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

	function outcome(winner: 'player' | 'enemy' | 'none'): string {
		return winner === 'player' ? 'won' : winner === 'enemy' ? 'lost' : 'drawn';
	}

	// formatCompact floors under 1000, so a floor-damage hit of 0.4 would read "0":
	// show one decimal under 10 (damage and HP can be fractional)
	function fine(value: number): string {
		return value < 10 && !Number.isInteger(value)
			? (Math.floor(value * 10) / 10).toFixed(1)
			: formatCompact(value, 0);
	}

	// Travel bar fill, 0..1: 0 -> 1 while preparing, 1 -> 0 while recovering; null while fighting
	const travel = $derived.by(() => {
		if (!status || status.phaseSecondsLeft === null || !status.phaseSecondsTotal) return null;
		const left = Math.min(1, Math.max(0, status.phaseSecondsLeft / status.phaseSecondsTotal));
		return status.phase === 'prepare' ? 1 - left : left;
	});

	const phaseLabel = { prepare: 'preparing', fight: 'fighting', recover: 'recovering' } as const;
	// A stopped run's recover is the trip home without the chest (0006 §15)
	const phaseText = $derived(
		status ? (status.returning ? 'returning' : phaseLabel[status.phase]) : ''
	);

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

<ViewLayout title="adventure" maxWidth="72rem">
	{#if !isUnlocked}
		<!-- Locked State -->
		<div class="locked-content narrow">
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
		<div class="adventure" class:log-open={logOpen}>
			<section class="pickers" aria-label="zone and area">
				<div class="carousel" aria-label="zone">
					<button
						class="step"
						aria-label="previous zone"
						disabled={zoneIndex <= 0}
						onclick={() => stepZone(-1)}
					>
						&lsaquo;
					</button>
					<div class="slide" aria-live="polite">
						<span class="slide-kind">zone {zoneIndex + 1} of {zoneItems.length}</span>
						<h3 class="slide-name">{zoneItem?.name ?? '???'}</h3>
					</div>
					<button
						class="step"
						aria-label="next zone"
						disabled={zoneIndex >= zoneItems.length - 1}
						onclick={() => stepZone(1)}
					>
						&rsaquo;
					</button>
				</div>

				<!-- Only for an open zone: a closed one is "???" with no spoilers (0006 §14) -->
				{#if zoneItem?.name && zone?.description}
					<p class="zone-description">{zone.description}</p>
				{/if}

				{#if area}
					<div class="carousel" aria-label="area">
						<button
							class="step"
							aria-label="previous area"
							disabled={areaIndex <= 0}
							onclick={() => stepArea(-1)}
						>
							&lsaquo;
						</button>
						<div class="slide" aria-live="polite">
							<span class="slide-kind">area {areaIndex + 1} of {openAreas.length}</span>
							<h3 class="slide-name">
								{area.name}
								{#if area.boss}<span class="tag">boss</span>{/if}
								{#if isRunning}<span class="tag now">running</span>{/if}
							</h3>
						</div>
						<button
							class="step"
							aria-label="next area"
							disabled={areaIndex >= openAreas.length - 1}
							onclick={() => stepArea(1)}
						>
							&rsaquo;
						</button>
					</div>

					{#if area.description}
						<p class="area-description">{area.description}</p>
					{/if}

					<div class="area-card">
						<p class="area-stats">
							wins {game.adventure.getCompletions(area.key)} · cost {formatCondensed(
								game.adventure.getEntryCost(area.key),
								narrowScreen.value
							)} EXP · win chance {formatPercent(game.adventure.getWinChance(area.key))}
						</p>
						{#if nextHint}<p class="hint">{nextHint}</p>{/if}
						<button
							class="start-button"
							disabled={!game.canStartAdventure(area.key)}
							onclick={() => start(area.key)}
						>
							{isRunning ? 'restart' : 'start'}
						</button>
					</div>
				{:else}
					<p class="hint">nothing is known of this place yet.</p>
				{/if}
			</section>

			<section class="log" aria-label="fight log">
				<button
					class="log-toggle"
					aria-expanded={logOpen}
					aria-controls="fight-log-body"
					onclick={() => (logOpen = !logOpen)}
				>
					{logOpen ? 'hide' : 'show'} fight log ({log.length})
				</button>
				<div class="log-body" id="fight-log-body">
					{#if log.length === 0}
						<p class="hint">no fights yet.</p>
					{:else}
						<ul class="fights">
							{#each log as fight (fight.index)}
								{@const name = game.adventure.getEnemyName(fight.zoneId, fight.enemy)}
								<li>
									<details>
										<summary>
											#{fight.index + 1}
											{name}: {outcome(fight.winner)}, {fight.rounds} rounds, hp {fine(fight.hp)}
										</summary>
										<ol class="rounds">
											{#each fight.log as entry, n (n)}
												<li>
													round {entry.round}: {entry.actor === 'player' ? 'you' : name} hit for
													{fine(entry.damage)}, target at {fine(entry.targetHp)}.
												</li>
											{/each}
										</ol>
									</details>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</section>

			<section class="stage" aria-label="fight stage">
				{#if stop}
					<p class="stop-note" class:death={stop === 'death'} role="status">
						{#if stop === 'death'}
							the run ended in a death. nothing is running now, so pick an area to go again.
						{:else if stop === 'stopped'}
							you made it home. the chest stayed behind, so pick an area to go again.
						{:else}
							you couldn't pay the next entry, so research took over.
						{/if}
					</p>
				{/if}

				{#if status}
					{@const enemyName = status.enemy
						? game.adventure.getEnemyName(status.area.zoneId, status.enemy)
						: null}
					<div class="run" aria-label="run in progress">
						<h2>{status.area.name}</h2>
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
						<p class="run-line">
							fight {Math.min(status.fightIndex + 1, status.fights)} of {status.fights}
							· {status.fightsBeaten} beaten
						</p>

						<div class="duel">
							<div class="side">
								<span class="side-name">you</span>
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
									{fine(status.hp)} / {formatCompact(status.maxHp, 0)}
								</span>
							</div>
							<div class="side">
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
										{fine(status.enemyHp)} / {formatCompact(status.enemyMaxHp, 0)}
									{:else}
										&nbsp;
									{/if}
								</span>
							</div>
						</div>

						{#if status.hits.length > 0}
							<ol class="hits" aria-label="blows this fight">
								{#each [...status.hits].reverse() as hit, n (n)}
									<li class:foe-hit={hit.actor !== 'player'}>
										{hit.actor === 'player' ? 'you' : enemyName} hit for {fine(hit.damage)}.
									</li>
								{/each}
							</ol>
						{/if}

						{#if status.kills.length > 0}
							<ul class="kills" aria-label="enemies beaten this run">
								{#each status.kills as kill (kill.key)}
									<li>{kill.name} x{kill.count}</li>
								{/each}
							</ul>
						{/if}

						<p class="run-line">unspent AP: {formatCondensed(ap, narrowScreen.value)}</p>
						{#if status.phase === 'recover'}
							<p class="hint">
								{status.returning
									? 'heading home. the chest stays behind.'
									: 'heading home with the chest.'}
							</p>
						{:else if status.phase === 'fight'}
							<!-- Stop is offered only mid-fight (operator, 2026-12-15). An "are you sure"
							     prompt, toggleable in settings, is planned for it later. -->
							<button class="stop-button" onclick={stopRun}>stop run</button>
							<p class="hint">stopping heads home and keeps what you earned, but not the chest.</p>
						{/if}
					</div>
				{:else}
					<p class="run-line idle">
						no run going. unspent AP: {formatCondensed(ap, narrowScreen.value)}
					</p>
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
		max-width: 44.44rem;
		margin: 0 auto;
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

	/* Unlocked State Styles. Narrow: pickers, log panel, stage stacked. Wide (the upgrades
	   page's 1024px breakpoint): pickers left, stage middle, log docked right */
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

	.pickers,
	.run,
	.log {
		background: var(--alt-bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 0.75rem;
	}

	.pickers {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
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

	.carousel {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem;
		align-items: center;
		gap: 0.5rem;
	}

	.slide {
		text-align: center;
		min-width: 0;
	}

	.slide-kind {
		font-size: 0.75rem;
		opacity: 0.8;
	}

	.slide-name {
		margin: 0.1rem 0 0;
		font-size: 1.05rem;
		overflow-wrap: anywhere;
	}

	.zone-description,
	.area-description {
		margin: 0;
		padding: 0.5rem 0.75rem;
		min-height: 4.5em;
		font-size: 0.85rem;
		line-height: 1.5;
		background: var(--bg);
		border: 1px solid var(--text);
		border-radius: 4px;
	}

	.area-card {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.5rem;
		padding: 0.5rem;
		background: var(--bg);
		border: 2px solid var(--text);
		border-radius: 4px;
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

	.side {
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
		font-family: 'JetBrains Mono', monospace;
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

	.hits,
	.kills {
		list-style: none;
		margin: 0.5rem 0;
		padding: 0;
		font-size: 0.8rem;
	}

	.hits {
		max-height: 9rem;
		overflow-y: auto;
		font-family: 'JetBrains Mono', monospace;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.hits li.foe-hit {
		color: var(--red);
	}

	.kills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
	}

	button.stop-button,
	button.start-button,
	button.log-toggle,
	button.step {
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

	button.step {
		padding: 0;
		font-size: 1.5rem;
		line-height: 1;
	}

	button.step:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	button.start-button:not(:disabled) {
		border-color: var(--green);
		color: var(--green);
	}

	button.start-button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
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

	/* Narrow: the fight on top, the log panel under it, the pickers last */
	.adventure .stage {
		order: 1;
	}
	.adventure .log {
		order: 2;
	}
	.adventure .pickers {
		order: 3;
	}

	.log-body {
		display: none;
	}

	.log-open .log-body {
		display: block;
		max-height: 50vh;
		overflow-y: auto;
	}

	@media (min-width: 1024px) {
		.adventure {
			display: grid;
			grid-template-columns: 16rem minmax(0, 1fr) 18rem;
			align-items: start;
			gap: 1.5rem;
		}

		.adventure .pickers,
		.adventure .stage,
		.adventure .log {
			order: 0;
			grid-row: 1;
		}

		.adventure .pickers {
			grid-column: 1;
		}

		.adventure .stage {
			grid-column: 2;
		}

		.adventure .log {
			grid-column: 3;
		}

		.log {
			position: sticky;
			top: 0;
			max-height: calc(100dvh / var(--zoom, 1) - 9rem);
			overflow-y: auto;
		}

		/* Docked, so always open and nothing to toggle */
		.log-toggle {
			display: none;
		}

		.log-body,
		.log-open .log-body {
			display: block;
			max-height: none;
			overflow: visible;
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
