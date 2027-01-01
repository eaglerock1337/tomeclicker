<script lang="ts">
	import type { Game } from '#lib/game.ts';
	import { DEFAULT_STATUS_LINE_SWITCHES, type StatusLineSwitches } from '#lib/config.ts';
	import RunBars from '#lib/components/RunBars.svelte';
	import TutorialBar from '#lib/components/TutorialBar.svelte';
	import { statusLineMode } from '#lib/utils/status-line.ts';
	import { tutorialBar } from '#lib/utils/tutorial-bar.ts';
	import type { MenuView } from '#lib/types/index.ts';
	import { fromGame } from '#lib/game-tick.svelte.ts';
	import { MAX_LEVEL_LABEL } from '#lib/utils/upgrade-display.ts';
	import {
		formatCost,
		formatPercent,
		formatValue,
		HEADER_CONDENSE_FROM,
		HEADER_AP_CONDENSE_FROM
	} from '#lib/utils/format.ts';
	import { narrowScreen, trackNarrowScreen } from '#lib/utils/narrow.svelte.ts';

	interface Props {
		game: Game;
		/** Settings: when the running-action line shows */
		switches?: StatusLineSwitches;
		/** Settings: whether the tutorial bar shows. Only offered after a retreat (0033) */
		tutorial?: boolean;
		/** Settings: the EXP line says what it fills toward, once its milestone is reached (0034 §7) */
		bigLine?: boolean;
		/** Opens the page the tutorial bar points to */
		onopen?: (menu: MenuView) => void;
	}

	let {
		game,
		switches = DEFAULT_STATUS_LINE_SWITCHES,
		tutorial = true,
		bigLine = false,
		onopen = () => {}
	}: Props = $props();

	trackNarrowScreen();

	// Measure the remaining space and the formatted amount independently. Keeping the
	// hidden amount measurable lets it return as soon as a shorter value fits.
	let slotWidth = $state(0);
	let amountWidth = $state(0);

	/**
	 * Progress toward the cheapest next major purchase: Level Up or any
	 * available special upgrade (Discipline, Breakthrough, Settled Mind, ...).
	 * Only shown at Level 2+ to avoid cluttering early game.
	 */
	const progressInfo = $derived.by(() => {
		if (game.level < 2) return null;

		const exp = game.exp;
		// At the cap there is no level-up target: the bar turns yellow (no further levels)
		// but still fills toward the next special upgrade, e.g. Discipline
		const capped = game.isAtLevelCap();

		let nextCost = capped ? Infinity : game.getLevelUpCost();
		let target: 'level' | 'special' = 'level';
		let name = `level ${game.level + 1}`;

		for (const [id, upgrade] of Object.entries(game.upgrades)) {
			if (upgrade.category !== 'special') continue;
			if ((upgrade.minLevel ?? 0) > game.level) continue;
			if (upgrade.currentLevel >= upgrade.maxLevel) continue;
			const cost = game.getUpgradeCost(id);
			if (cost < nextCost) {
				nextCost = cost;
				target = 'special';
				name = upgrade.name + (upgrade.maxLevel > 1 ? ` ${upgrade.currentLevel + 1}` : '');
			}
		}

		// Capped with every special upgrade bought: a full, calm bar
		if (capped && !Number.isFinite(nextCost))
			return { progress: 1, canAfford: false, target, capped, label: MAX_LEVEL_LABEL };
		if (!Number.isFinite(nextCost) || nextCost <= 0) return null;

		const progress = Math.min(exp / nextCost, 1);
		const amount = formatValue(exp, { narrow: narrowScreen.value });
		return {
			progress,
			canAfford: exp >= nextCost,
			target,
			capped,
			label: `${name}: ${amount}/${formatCost(nextCost)} EXP · ${Math.floor(progress * 100)}%`
		};
	});

	const big = $derived(bigLine && game.showProgressLineSetting());

	// The idle slot's activity, read through `game` every tick (0011 §2); null collapses the line
	const running = $derived(fromGame(game, (g) => g.runningActionSummary()));
	// Which page is up decides too: the Library and the fight pane already show their own action
	const lineMode = $derived(
		fromGame(game, (g) =>
			statusLineMode(switches, {
				revealed: g.adventureRevealed(),
				menu: g.menu,
				running: running?.kind ?? null
			})
		)
	);

	// The status line's place until adventure opens (0033)
	const guide = $derived(fromGame(game, (g) => (tutorial ? tutorialBar(g) : null)));

	// Edge-triggered: pulse when "can afford" turns on during play, never at page load
	// (design 0003 rule 2). The bar then stays solid via .full.
	let pulsing = $state(false);
	let wasAffordable: boolean | null = null;
	$effect(() => {
		const now = progressInfo?.canAfford ?? false;
		if (wasAffordable !== null && now && !wasAffordable) pulsing = true;
		if (!now) pulsing = false;
		wasAffordable = now;
	});
</script>

<header>
	<div class="container">
		<div class="item">
			EXP: {formatValue(game.exp, {
				exactBelow: HEADER_CONDENSE_FROM,
				narrow: narrowScreen.value
			})}
		</div>
		{#if game.showApUpgrades()}
			<div class="ap-slot" bind:clientWidth={slotWidth}>
				<span
					class="item ap"
					data-testid="header-ap"
					bind:offsetWidth={amountWidth}
					class:concealed={!amountWidth || amountWidth > slotWidth}
				>
					AP: {formatValue(game.adventure.getAp(), {
						exactBelow: HEADER_AP_CONDENSE_FROM,
						narrow: narrowScreen.value
					})}
				</span>
			</div>
		{/if}
		<!-- At the cap the label itself says so, in the yellow of a maxed upgrade -->
		<div class="item" class:capped={game.isAtLevelCap()}>
			{#if narrowScreen.value}
				<!-- EXP and AP need the room, so at the cap only the colour says so (0029 §3) -->
				lv: {game.level}
				{#if game.isAtLevelCap()}<span class="visually-hidden">({MAX_LEVEL_LABEL})</span>{/if}
			{:else}
				{game.isAtLevelCap() ? MAX_LEVEL_LABEL : 'level'}: {game.level}
			{/if}
		</div>
	</div>
	<!-- Under the EXP it tracks, and the running action's bar under its own line, so each bar
	     reads with the text above it (operator, 2026-12-28) -->
	{#if progressInfo}
		<div class="progress-container" class:big>
			<div
				class="progress-bar"
				class:special={progressInfo.target === 'special'}
				class:capped={progressInfo.capped}
				class:full={progressInfo.canAfford}
				class:pulse={pulsing}
				style="width: {progressInfo.progress * 100}%"
			></div>
			{#if big}
				<span class="goal" data-testid="progress-goal">{progressInfo.label}</span>
				<!-- The same words in the page color, cut off where the fill ends -->
				<span
					class="goal over"
					aria-hidden="true"
					style:clip-path="inset(0 {(1 - progressInfo.progress) * 100}% 0 0)"
				>
					{progressInfo.label}
				</span>
			{/if}
		</div>
	{/if}
	<!-- 0020 §2: a thin line, not a cue (0003): it says what is happening, the nav points to the page -->
	<!-- On the road there is no fight to show, so one bar takes the whole width -->
	{#if running?.shortDetail && lineMode === 'action'}
		<div class="running fight-line"><RunBars run={running} /></div>
	{:else if running && lineMode === 'action'}
		<div class="running" class:travel-line={running.kind === 'adventure'}>
			<span class="running-text">
				{#if running.training}
					{@const t = running.training}
					<span class="wide sep-after">{running.label}</span>
					<span>{t.stat} <span class="medium">level&nbsp;</span>{t.level}/{t.cap}</span>
					<span class="sep-before">
						{formatValue(t.exp, { narrow: narrowScreen.value })}/{formatValue(t.required, {
							narrow: narrowScreen.value
						})} EXP
					</span>
				{:else if running.researchPayout !== undefined}
					<span>{running.label}</span>
					<span class="sep-before">
						last +{formatValue(running.researchPayout, {
							narrow: narrowScreen.value
						})} EXP
					</span>
				{:else}
					<span>{running.label}</span>
					{#if running.detail}<span class="sep-before">{running.detail}</span>{/if}
				{/if}
				<!-- One more centred segment; phones show the number alone, wider screens say what it is -->
				<span class="sep-before running-percent">
					{#if running.kind === 'study'}<span class="medium">cycle&nbsp;</span>{/if}{formatPercent(
						running.progress
					)}
				</span>
			</span>
			<div class="running-track" aria-hidden="true">
				<div class="running-fill" style="width: {running.progress * 100}%"></div>
			</div>
		</div>
	{/if}
	{#if lineMode === 'idle'}
		<div class="running idle" data-testid="status-idle">
			<!-- The operator's words (0029 §3) -->
			<span class="running-text">sitting idle, wasting time.</span>
		</div>
	{/if}
	{#if guide}
		<TutorialBar bar={guide} bright={progressInfo?.target === 'level'} {onopen} />
	{/if}
	{#if game.lastSaveError}
		<!-- Visible outside Settings; clears when a later save succeeds (Game.recordSaveResult) -->
		<div class="save-warning" role="alert">save failed: go to settings to back up your save</div>
	{/if}
</header>

<style>
	header {
		--bar-height: 3px; /* both progress bars */
		background-color: var(--alt-bg);
		padding: 2px 2px;
		font-size: 1.2em;
		font-weight: 400;
		font-family: var(--font-data);
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		align-items: center;
		color: var(--text);
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
		position: relative;
	}

	.container {
		container-type: inline-size;
		width: 100%;
		display: flex;
		flex-direction: row;
		justify-content: space-between;
		align-items: center;
	}

	.item {
		/* Reserve one line for the longest exact EXP and max-level label on small phones. */
		font-size: min(1em, 5.25cqw);
		min-width: 50px;
		display: inline-flex;
		padding: 0px 5px;
		text-align: center;
	}

	.ap-slot {
		display: flex;
		justify-content: center;
		flex: 1 1 0;
		min-width: 0;
		overflow: clip;
	}

	/* Its own colour, so it reads apart from EXP when the two almost touch (0029 §3) */
	.ap {
		flex: none;
		color: var(--blue);
		white-space: nowrap;
	}

	.concealed {
		visibility: hidden;
	}

	.progress-container {
		align-self: stretch;
		flex: none;
		margin: 0 -2px; /* edge to edge, past the header's padding */
		height: var(--bar-height);
		background-color: rgba(0, 0, 0, 0.1);
		overflow: hidden;
	}

	/* As tall as the tutorial bar, with its text size (0034 §7) */
	.big {
		position: relative;
		height: auto;
		font-size: 0.65em;
	}

	.big .progress-bar {
		position: absolute;
		inset: 0 auto 0 0;
	}

	.goal {
		position: relative;
		display: block;
		padding: 2px 5px 3px;
		overflow: hidden;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Moves with the fill */
	.over {
		position: absolute;
		inset: 0;
		color: var(--bg);
		transition: clip-path 0.3s cubic-bezier(0.4, 0, 0.2, 1);
	}

	/* Nothing under it: flush with the header's edge */
	.progress-container:last-child {
		margin-bottom: -2px;
	}

	.progress-bar {
		height: 100%;
		--bar-color: var(--green);
		background-color: var(--bar-color);
		transition:
			width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
			box-shadow 0.3s ease;
		box-shadow: 0 0 4px var(--bar-color);
	}

	.progress-bar.special {
		--bar-color: var(--blue);
	}

	.progress-bar.special.capped,
	.progress-bar.capped {
		--bar-color: var(--yellow);
	}

	.item.capped {
		color: var(--yellow);
	}

	/* One thin line: truncates rather than wrapping, so it costs ~1 line of height at 375px */
	.running {
		width: 100%;
		display: flex;
		justify-content: center;
		padding: 0 5px 3px;
		font-size: 0.65em;
		color: var(--text);
		opacity: 0.85;
		box-sizing: border-box;
	}

	/* A fight's three bars sit where the one bar does, over the header's own bottom padding, so
	   the line is as tall in a fight as on the road or in training */
	.running.fight-line {
		padding-bottom: 0;
		margin-bottom: -2px;
	}

	/* One row on the smallest phones too: the area's name gives way */
	.travel-line .running-text {
		flex-wrap: nowrap;
	}

	.travel-line .running-text > :first-child {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* A flex row: the gap spaces the segments, so source whitespace never matters and a
	   display:none segment takes its own separator with it. Wraps (centred) rather than overflowing. */
	.running-text {
		min-width: 0;
		max-width: 100%;
		white-space: nowrap;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		column-gap: 1ch;
	}

	.running-text > * {
		flex: none;
	}

	.running-text .sep-before::before {
		content: '·';
		margin-right: 1ch;
	}

	.running-text .sep-after::after {
		content: '·';
		margin-left: 1ch;
	}

	/* Phones: tighter separators so the line stays on one row at 375px */
	@media (max-width: 767px) {
		.running-text {
			column-gap: 0.6ch;
		}

		.running-text .sep-before::before {
			margin-right: 0.6ch;
		}
	}

	/* Wider screens spell more of it out */
	.running-text .medium,
	.running-text .wide {
		display: none;
	}

	@media (min-width: 768px) {
		.running-text .medium {
			display: inline;
		}
	}

	/* Big screens: same size as the EXP / level row above, and thicker bars to match */
	@media (min-width: 1024px) {
		header {
			--bar-height: 5px;
		}

		.running {
			padding-bottom: 5px;
			font-size: 1em;
		}

		.running-text .wide {
			display: inline;
		}

		.big {
			font-size: 1em;
		}
	}

	.running-percent {
		font-variant-numeric: tabular-nums;
	}

	.running-track {
		position: absolute;
		left: 0;
		right: 0;
		/* Anchored to the header, not this box, so it spans the full width like the
		   EXP bar (the header's 2px padding would inset it) */
		bottom: 0;
		height: var(--bar-height);
		background-color: rgba(0, 0, 0, 0.1);
	}

	/* Blue like the special-upgrade EXP bar: neither the orange nor the yellow cue colours (0003) */
	.running-fill {
		height: 100%;
		background-color: var(--blue);
		transition: width 0.3s linear;
	}

	@media (prefers-reduced-motion: reduce) {
		.running-fill {
			transition: none;
		}
	}

	.save-warning {
		font-size: 0.65em;
		color: var(--red);
		padding: 0 5px 3px;
	}

	/* Affordable: solid glow. The shared .pulse (app.css) fires once on the edge. */
	.progress-bar {
		--pulse-color: var(--bar-color);
	}

	.progress-bar.full {
		box-shadow:
			0 0 8px var(--bar-color),
			0 0 16px var(--bar-color);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
