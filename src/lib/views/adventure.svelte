<script lang="ts">
	import FightPane from '#lib/components/FightPane.svelte';
	import type { Game } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import OutOfContent from '#lib/components/OutOfContent.svelte';
	import GatePage from '#lib/components/GatePage.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import StatusLineSwitches from '#lib/components/StatusLineSwitches.svelte';
	import type { StatusLineSwitches as Switches } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Disclosure from '#lib/components/Disclosure.svelte';
	import { countLoot } from '#lib/utils/gear-display.ts';
	import { formatValue } from '#lib/utils/format.ts';
	import { isCategoryExpanded, toggleCollapsed } from '#lib/utils/upgrade-display.ts';
	import { isPhone, narrowScreen, trackNarrowScreen } from '#lib/utils/narrow.svelte.ts';
	import { ADVENTURE_GOAL_LEVEL, ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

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

	// The "?" page before it: what opens adventure, without naming it (0003)
	const isTeaser = $derived(game.showAdventureTeaser());
	const teaserRequirements = $derived([
		{
			label: 'one level in each stat',
			current: game.getUnlockedStatCount(),
			required: 4,
			met: game.areAllStatsUnlocked()
		},
		{
			label: 'character level',
			current: game.level,
			required: ADVENTURE_GOAL_LEVEL,
			met: game.level >= ADVENTURE_GOAL_LEVEL
		}
	]);
	const canTrainFirst = $derived(
		Object.keys(game.studyingActions).some((id) => game.isFirstTrainingReady(id))
	);

	// The first click asks for a name, and on the first journey a look at the themes (0035)
	const settingsSteps = $derived.by(() => {
		if (!game.adventureUnlockAttempted || game.adventureModeUnlocked) return [];
		const steps = [
			{
				label: 'define your identity',
				where: 'go to settings to change your name',
				met: game.nameChanged
			}
		];
		if (game.asksForTheme()) {
			steps.push({
				label: 'choose your colors',
				where: 'go to settings to open the color themes',
				met: game.themeSeen
			});
		}
		return steps;
	});

	// The button goes away until they are done
	const canUnlock = $derived(meetsStatRequirements && game.adventureWaitsOn() === null);
	const lockedNote = $derived.by(() => {
		if (!meetsStatRequirements) {
			return "You really want to get out there, but know it's best to keep training.";
		}
		if (canUnlock) {
			return "Your training has finally paid off. You know it's time to fulfill your destiny.";
		}
		// DRAFT for the operator: the theme step's line
		return game.adventureWaitsOn() === 'theme'
			? "I've got a name, but what are my colors? I should see what's out there before I go."
			: "Check it. I need a handle, man. I mean, I don't have an identity until I have a handle.";
	});

	// Read through `game` every tick (0011 §2): the manager returns fresh objects or
	// memoized values, so these re-run with the tick signal
	const zones = $derived(game.adventure.getZones());
	const goal = $derived(game.getAdventureGoal());
	// Plain for now; the operator's words (0029 §9). A boss named "the ..." brings its own article
	const goalLine = $derived.by(() => {
		if (!goal) return null;
		if (goal.kind === 'first-run') return 'win your first run.';
		if (goal.kind === 'open-area') return `open ${goal.name}.`;
		if (goal.kind === 'marathon') return `${goal.name}.`;
		return `beat ${goal.name.startsWith('the ') ? '' : 'the '}${goal.name}.`;
	});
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
	// Which logs are open. Component-local on purpose: not saved, and a tick re-reads `game`
	// without touching this, so the player's choice survives combat. Closed on phones, where
	// they push the areas down (0029 §5)
	const phone = isPhone();
	let logs = $state({ journey: !phone, session: !phone });

	// Auto-farm level 2 (0018): what to go back to once research has paid for it
	const autoFarm = $derived(game.adventure.getAutoFarm());
	const farmPause = $derived(game.farmPause);

	// Collapse state is component-local on purpose: unlike the upgrades page it is not
	// persisted, so no new saved field or migration. Anything not in the set is expanded
	// (same convention as the upgrade categories, so a new zone arrives open).
	let collapsedZones = $state.raw<Set<string>>(new Set());

	// Only open zones are listed, starting with zone 1; no "???" for the next (0006 §17)
	const openZones = $derived(zones.filter((z) => game.adventure.isZoneOpen(z.id)));

	const farmAreas = $derived(openZones.flatMap((z) => game.adventure.getOpenAreas(z.id)));
	// A pick a waiting marathon holds (0027): auto-farm sits it out
	const farmHeld = $derived(
		config.farmArea !== null && game.adventure.isHeld(config.farmArea)
			? marathonNameFor(config.farmArea)
			: null
	);
	// A pick from an earlier journey can name an area that isn't open yet
	const farmClosed = $derived(
		config.farmArea !== null && !farmAreas.some((a) => a.key === config.farmArea)
	);

	function marathonNameFor(areaKey: string) {
		const zone = zones.find((z) => areaKey.startsWith(`${z.id}/`));
		return zone && game.adventure.getMarathon(zone.id)?.area.name;
	}

	// The waiting marathon's one line (0027 §3). The metrocard is named only once found
	function marathonLine(zoneId: string, fights: number, challenge: string) {
		const amulet = game.adventure
			.getOwnedJewelry()
			.find((o) => o.item.id === `${zoneId}/amulet` && o.item.regen);
		const help = !amulet
			? ''
			: amulet.equippedSlot
				? ` the ${amulet.item.name} can heal you on the way.`
				: ` wear the ${amulet.item.name} and it can heal you on the way.`;
		return `one run of ${fights} fights, and HP carries over. ${challenge}${help}`;
	}

	function setFarmArea(value: string) {
		config.farmArea = value || null;
		config = config; // Force Svelte reactivity (page persists it)
		game.setFarmArea(config.farmArea);
		game = game;
	}

	function resumeFarm() {
		game.resumeFarm();
		game = game;
	}

	function toggleZone(id: string) {
		collapsedZones = toggleCollapsed(collapsedZones, id);
	}

	function winChanceLabel(percent: number) {
		if (percent < 25) return 'very unlikely';
		if (percent < 50) return 'risky';
		if (percent < 75) return 'fair';
		return 'good';
	}

	// The last zone's boss is beaten: nothing further is built, so the end of content notice
	// stands where the next zone would. Wins, not lifetime kills: after a retreat the boss has
	// to fall again. If that zone has a marathon, it has to be won too, once ever (0027)
	const atTheEnd = $derived.by(() => {
		const zone = zones.at(-1);
		const last = zone?.areas.at(-1);
		if (!zone || !last || game.adventure.getCompletions(last.key) === 0) return false;
		return game.adventure.getMarathon(zone.id)?.won ?? true;
	});

	// What opens the next area, phrased without naming it (0006 §14)
	function nextHint(zone: (typeof zones)[number], area: { key: string; areaIndex: number }) {
		if (game.adventure.isHeld(area.key)) {
			return `${game.adventure.getMarathon(zone.id)?.area.name} to run these again.`;
		}
		const completions = game.adventure.getCompletions(area.key);
		const count = (need: number) => `(${completions} / ${need})`;
		const next = zone.areas[area.areaIndex + 1];
		if (next) {
			if (game.adventure.isUnlocked(next.key)) return null;
			const need = game.adventure.getUnlockRequirement(next.key);
			if (!need) return null;
			return `win ${need.wins} runs here to unlock the next area ${count(need.wins)}.`;
		}
		const nextZone = zones[zone.areas[0].zoneIndex + 1];
		if (nextZone && game.adventure.isZoneOpen(nextZone.id)) return null;
		// A zone with a marathon (0027): its wins, then the marathon
		const marathon = game.adventure.getMarathon(zone.id);
		if (marathon && (nextZone || !marathon.won)) {
			if (marathon.available) return `win "${marathon.area.name}" below to go on.`;
			const need = game.adventure.getUnlockCompletions();
			return `win ${need} runs here to go on ${count(need)}.`;
		}
		return atTheEnd ? null : 'beat the boss here once to find the next zone.';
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

	// The journey log names the outcome in player words; the CSS class keeps the save-side key
	const resultLabel = { won: 'won', died: 'defeated', stopped: 'stopped' } as const;

	function openSettings() {
		game.menu = 'settings';
		game = game;
	}

	function openLibrary() {
		game.menu = 'library';
		game = game;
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

		// Subsequent clicks: only once the name and the theme are done
		if (game.adventureWaitsOn()) return;

		// All requirements met: unlock adventure
		if (!game.adventureModeUnlocked) {
			game.unlockAdventureMode();
			game = game;
		}
	}
</script>

<ViewLayout title={isTeaser ? '???' : 'adventure'} width="dashboard">
	{#if isTeaser}
		<!-- The operator's words (0029 §9) -->
		<div class="locked-content">
			<GatePage
				intro="I feel like I'm supposed to go somewhere, but I don't think I'm ready yet."
				requirements={teaserRequirements}
				note={game.areAllStatsUnlocked()
					? 'I feel like I am ready to head out, but I could still use a bit of practice before I leave.'
					: 'Can I really get in shape by reading about it? Only one way to find out.'}
				actionable={canTrainFirst}
			>
				{#if !game.areAllStatsUnlocked()}
					<button class="unlock-button" class:quiet={!canTrainFirst} onclick={openLibrary}>
						go to the library
					</button>
				{/if}
			</GatePage>
		</div>
	{:else if !isUnlocked}
		<!-- Locked State -->
		<div class="locked-content">
			<GatePage
				intro="There's a whole world out there for you to explore, but you still don't feel like you're ready for action."
				{requirements}
				steps={settingsSteps}
				onStep={openSettings}
				note={lockedNote}
				ready={canUnlock}
				actionable={game.adventureUnlockCue() === 'green'}
			>
				{#if canUnlock}
					<button class="unlock-button" onclick={unlockAdventure}>unlock adventure</button>
				{/if}
			</GatePage>
		</div>
	{:else}
		{#if goalLine}
			<p class="goal-line">goal: {goalLine}</p>
		{/if}
		<div class="adventure">
			<div class="side">
				<FightPane bind:game />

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
										{#if past.loot}
											<ul class="loot" aria-label="found">
												{#each countLoot(past.loot) as [item, count] (item)}
													<li>{item}{count > 1 ? ` ×${count}` : ''}</li>
												{/each}
											</ul>
										{/if}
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
				{#if autoFarm.level >= 2}
					<div class="auto-farm">
						<label for="farm-area">when idle, go to:</label>
						<select
							id="farm-area"
							value={config.farmArea ?? ''}
							onchange={(e) => setFarmArea(e.currentTarget.value)}
						>
							<option value="">research</option>
							{#each farmAreas as area (area.key)}
								{@const held = game.adventure.isHeld(area.key)}
								<option value={area.key} disabled={held}>
									{area.name}{held ? ' (waiting)' : ''}
								</option>
							{/each}
							{#if farmClosed}
								<option value={config.farmArea} disabled>an area not open yet</option>
							{/if}
						</select>
						<p class="hint">
							research first, then farm the area once you can pay {autoFarm.entries} entries.
						</p>
						{#if farmHeld}
							<p class="farm-held" role="status">
								waiting to farm: {farmHeld} to run that area again.
							</p>
						{/if}
						{#if farmPause}
							<div class="farm-paused" role="status">
								<p>
									{farmPause === 'defeats'
										? `paused after ${autoFarm.defeatLimit} defeats in a row.`
										: 'paused because you returned home.'}
								</p>
								<button class="resume-button" onclick={resumeFarm}>resume</button>
							</div>
						{/if}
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
									{@const winChance = Math.round(game.adventure.getWinChance(area.key) * 100)}
									{@const odds = winChanceLabel(winChance)}
									{@const chanceId = `win-chance-${area.key}`}
									<div
										class="area-card"
										class:running={isRunning}
										class:held={game.adventure.isHeld(area.key)}
									>
										<h3 class="area-name">
											{area.name}
											{#if area.boss}<span class="tag">boss</span>{/if}
											{#if isRunning}<span class="tag now">running</span>{/if}
										</h3>
										{#if area.description}
											<p class="area-description">{area.description}</p>
										{/if}
										{#if game.showFirstWinHint(area.key)}
											<!-- The operator's words (0029 §9) -->
											<p class="area-description first-win-hint">
												I may get my butt kicked on Flatbush Avenue, but I should learn more out
												there than practicing indoors.
											</p>
										{/if}
										<p class="area-stats">
											wins {game.adventure.getCompletions(area.key)} · cost {formatValue(
												game.adventure.getEntryCost(area.key),
												{ narrow: narrowScreen.value }
											)} EXP · ~{formatValue(game.adventure.getExpectedRunAp(area.key), {
												narrow: narrowScreen.value
											})} AP a run
										</p>
										{#if hint}<p id={`hint-${area.key}`} class="hint">{hint}</p>{/if}
										<div class="area-actions">
											<p id={chanceId} class="win-chance" data-odds={odds}>
												win chance <strong>{winChance}%</strong>
												<span>{odds}</span>
											</p>
											<button
												class="start-button"
												aria-describedby={game.adventure.isHeld(area.key)
													? `hint-${area.key} ${chanceId}`
													: chanceId}
												disabled={!!status || !game.canStartAdventure(area.key)}
												onclick={() => start(area.key)}
											>
												{isRunning ? 'running' : 'start'}
											</button>
										</div>
									</div>
								{/each}
								<!-- The marathon (0027): listed only while it waits to be won -->
								{#if game.adventure.getMarathon(zone.id)?.available}
									{@const area = game.adventure.getMarathon(zone.id)!.area}
									{@const isRunning = status?.area.key === area.key}
									{@const winChance = Math.round(game.adventure.getWinChance(area.key) * 100)}
									{@const odds = winChanceLabel(winChance)}
									{@const chanceId = `win-chance-${area.key}`}
									<div class="area-card marathon" class:running={isRunning}>
										<h3 class="area-name">
											{area.name}
											{#if isRunning}<span class="tag now">running</span>{/if}
										</h3>
										<p class="area-stats">
											{marathonLine(
												zone.id,
												area.marathon!.fights,
												game.adventure.getMarathonChallenge(zone.id)
											)}
										</p>
										<p class="area-stats">
											cost {formatValue(game.adventure.getEntryCost(area.key), {
												narrow: narrowScreen.value
											})} EXP · ~{formatValue(game.adventure.getExpectedRunAp(area.key), {
												narrow: narrowScreen.value
											})} AP a run
										</p>
										<div class="area-actions">
											<p id={chanceId} class="win-chance" data-odds={odds}>
												win chance <strong>{winChance}%</strong>
												<span>{odds}</span>
											</p>
											<button
												class="start-button"
												aria-describedby={chanceId}
												disabled={!!status || !game.canStartAdventure(area.key)}
												onclick={() => start(area.key)}
											>
												{isRunning ? 'running' : 'start'}
											</button>
										</div>
									</div>
								{/if}
							</div>
						{/if}
					</div>
				{/each}
				{#if atTheEnd}
					<OutOfContent {game} next="zone {zones.length + 1}" />
				{/if}
			</section>
		</div>
	{/if}
</ViewLayout>

<style>
	h3 {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		margin-bottom: 0.75rem;
		font-size: 1.1rem;
	}

	.unlock-button {
		padding: 0.875rem 1.5rem;
		color: var(--bg);
		background: var(--green);
		border: none;
		border-radius: 8px;
		font-family: var(--font-data);
		font-size: 1rem;
		font-weight: 700;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}

	/* A way there, not something to act on yet */
	.unlock-button.quiet {
		color: var(--text);
		background: var(--alt-bg);
		border: 1px solid var(--text);
	}

	@media (hover: hover) {
		.unlock-button:not(.quiet):hover {
			background: var(--text);
		}
	}

	.goal-line {
		margin: 0 0 1rem;
		font: 0.9rem var(--font-data);
		color: var(--text);
	}

	.first-win-hint {
		font-style: italic;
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
	.hint,
	.area-stats,
	.past,
	.auto-retry,
	.auto-farm,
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
	.past-list > li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 0 0.75rem;
	}

	.past-list .area {
		overflow-wrap: anywhere;
	}

	.past-list .earned {
		min-width: 4.5rem;
		text-align: right;
	}

	/* Blue, like the arsenal's badge for finds. Green and red are the run's outcome */
	.past-list .loot {
		grid-column: 1 / -1;
		list-style: none;
		margin: 0;
		padding: 0 0 0.15rem 1rem;
		color: var(--blue);
	}

	.past-list .loot li {
		position: relative;
		padding-left: 1.2em;
		overflow-wrap: anywhere;
	}

	.past-list .loot li::before {
		content: '+';
		position: absolute;
		left: 0;
	}

	.past-list .won .result {
		color: var(--green);
	}

	.past-list .died .result {
		color: var(--red);
	}

	.adventure h3 {
		margin: 0 0 0.5rem;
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

	.auto-retry,
	.auto-farm {
		padding: 0 0.25rem;
	}

	.auto-farm {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.35rem;
		font-size: 0.85rem;
	}

	.auto-farm select {
		min-height: 44px;
		width: 100%;
		max-width: 22rem;
		padding: 0 0.5rem;
		background: var(--bg);
		color: var(--text);
		border: 2px solid var(--text);
		border-radius: 4px;
		font: inherit;
	}

	.farm-paused {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		color: var(--yellow);
	}

	.farm-paused p {
		margin: 0;
	}

	.resume-button {
		min-height: 44px;
		padding: 0 1rem;
		background: var(--bg);
		color: var(--text);
		border: 2px solid var(--text);
		border-radius: 4px;
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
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

	/* Waiting on the marathon (0027): greyed, except the line that says why */
	.area-card.held > :not(.hint) {
		opacity: 0.55;
	}

	.area-card.marathon {
		grid-column: 1 / -1;
	}

	.farm-held {
		margin: 0;
		color: var(--yellow);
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

	.area-stats,
	.hint {
		margin: 0;
		font-size: 0.8rem;
	}

	.hint {
		opacity: 0.8;
	}

	.area-card.held .hint {
		opacity: 1;
	}

	.area-actions {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(5rem, 1fr);
		gap: 0.75rem;
	}

	.win-chance {
		--odds-color: var(--green);
		margin: 0;
		padding: 0.25rem 0 0.25rem 0.5rem;
		border-inline-start: 0.25rem solid var(--odds-color);
		font: 0.95rem var(--font-data);
	}

	.win-chance[data-odds='very unlikely'] {
		--odds-color: var(--win-chance-low);
	}

	/* The existing error cue is orange across the theme palettes. */
	.win-chance[data-odds='risky'] {
		--odds-color: var(--red);
	}

	.win-chance[data-odds='fair'] {
		--odds-color: var(--yellow);
	}

	.win-chance strong {
		color: var(--odds-color);
		font-size: 1.2rem;
	}

	.win-chance span {
		display: block;
		font-size: 0.8rem;
	}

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

	.tag {
		margin-left: 0.35rem;
		padding: 0 0.35rem;
		border: 1px solid var(--text);
		border-radius: 3px;
		font-size: 0.7rem;
		font-weight: 400;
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
		h3 {
			font-size: 1rem;
		}
	}
</style>
