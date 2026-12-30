<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { Game, Upgrade } from '#lib/game.ts';
	import type { Config } from '#lib/config.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import { formatValue, COST_PILL } from '#lib/utils/format.ts';
	import Switch from '#lib/components/Switch.svelte';
	import DetailsPanel from '#lib/components/DetailsPanel.svelte';
	import UpgradeCard, { type CardModel } from '#lib/components/UpgradeCard.svelte';
	import { Lock } from '@lucide/svelte';
	import { LEVEL_POWER_MULTIPLIER, UPGRADE_PREVIEW_LEVEL } from '#lib/constants/game.ts';
	import {
		getLevelLabel,
		getPerLevelLabel,
		getTotalLabel,
		isHiddenAsOwned,
		isCategoryDone,
		isCategoryExpanded,
		toggleCollapsed,
		MAX_LEVEL_LABEL,
		getLevelCardState,
		getPreviewUpgrades,
		getPreviewCategories,
		getUnlockLabel
	} from '#lib/utils/upgrade-display.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	// Bindable: the legacy parent passes `bind:game`/`bind:config`, and the handlers re-signal
	// them (`game = game`, `config = config`) so the root autosaves and re-renders (0011 §4).
	let { game = $bindable(), config = $bindable() }: Props = $props();

	// The id, not the Upgrade: the object is the same reference every tick, so a plain read of
	// `selectedUpgrade.currentLevel` would have no signal behind it. `details` below re-reads it.
	let selectedId = $state<string | null>(null);
	let isLevelUpSelected = $state(false);

	// Selecting the already-selected card deselects it: on desktop the details
	// panel has no close button, so this is the only way to clear it
	// Matches the CSS breakpoint where details become a sidebar instead of a popup
	function hasSidebar(): boolean {
		return typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;
	}

	function selectUpgrade(upgrade: Upgrade) {
		selectedId = selectedId === upgrade.id ? null : upgrade.id;
		isLevelUpSelected = false;
	}

	function selectLevelUp() {
		selectedId = null;
		isLevelUpSelected = !isLevelUpSelected;
	}

	function purchaseSelected() {
		if (isLevelUpSelected) {
			// Handle level up
			if (game.levelUp()) {
				game = game; // Force reactive update across all components
				game.autoSave();
			}
		} else if (selectedId && game.purchaseUpgrade(selectedId)) {
			game = game; // Force reactive update across all components
			// Save progress
			game.autoSave();
		}
	}

	// Id of the card that was just bought via tap-to-buy (drives the brief flash)
	let flashId = $state<string | null>(null);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;

	function flash(id: string) {
		flashId = id;
		clearTimeout(flashTimer);
		flashTimer = setTimeout(() => (flashId = null), 450);
	}
	onDestroy(() => clearTimeout(flashTimer));

	function setTapToBuy(value: boolean) {
		config.tapToBuy = value;
		config = config; // Force Svelte reactivity (page persists it)
	}

	function setShowOwned(value: boolean) {
		config.showOwned = value;
		config = config; // Force Svelte reactivity (page persists it)
	}

	// Close the details panel when the selected upgrade drops out of the list (e.g. just bought).
	// Runs before render, and only writes when the selection actually changes. It stays a one-way
	// close (not a derived mask) so toggling "Show owned" back on doesn't reopen a stale panel.
	$effect.pre(() => {
		if (selectedId && isHiddenAsOwned(game.upgrades[selectedId], config.showOwned)) {
			selectedId = null;
		}
	});

	// What the details panel shows, as primitives read through `game` every tick (0011 §2): the
	// upgrade object itself never changes identity, so the template can't track its fields.
	const details = $derived.by(() => {
		const u = selectedId ? game.upgrades[selectedId] : undefined;
		if (!u) return null;
		return {
			name: u.name,
			description: u.description,
			effect: u.effect,
			maxLevel: u.maxLevel,
			perLevel: getPerLevelLabel(u),
			total: getTotalLabel(u)?.replace(/ total$/, '') ?? 'none yet',
			cost: formatCost(game.getUpgradeCost(u.id)),
			// Shown only for multi-level upgrades
			status: `${u.currentLevel}/${u.maxLevel}`,
			owned: u.currentLevel >= u.maxLevel,
			canPurchase: game.canPurchaseUpgrade(u.id),
			canAfford: game.canAffordUpgrade(u.id)
		};
	});

	function upgradeCard(upgrade: Upgrade): CardModel {
		const rawCost = game.getUpgradeCost(upgrade.id);
		const cost = formatCost(rawCost);
		const maxed = upgrade.currentLevel >= upgrade.maxLevel;
		return {
			id: upgrade.id,
			name: upgrade.name,
			// One-time cards carry no badge: they vanish once bought (MAX shows if "Show owned" is on)
			level: upgrade.maxLevel === 1 ? '' : getLevelLabel(upgrade),
			effect: getPerLevelLabel(upgrade),
			total: getTotalLabel(upgrade),
			// The pill is nowrap on cards as small as ~171px, so it gets the compact form
			cost: formatValue(rawCost, COST_PILL),
			costFull: cost,
			affordable: !maxed && game.canAffordUpgrade(upgrade.id),
			maxed,
			label: `${upgrade.name}. ${getLevelLabel(upgrade)}. ${maxed ? 'maxed' : `cost: ${cost} EXP`}`,
			onSelect: () => selectUpgrade(upgrade),
			// Buys without opening the details sheet
			onBuy: () => {
				if (game.purchaseUpgrade(upgrade.id)) {
					// With a sidebar, show what was just bought (operator). On mobile it
					// would open the popup, so only refresh an already-open selection
					if (hasSidebar() || selectedId === upgrade.id) {
						selectedId = upgrade.id;
						isLevelUpSelected = false;
					}
					game = game; // Force reactive update across all components
					game.autoSave();
					flash(upgrade.id);
				}
			}
		};
	}

	function levelUpCard(): CardModel {
		const rawCost = game.getLevelUpCost();
		const cost = formatCost(rawCost);
		const state = getLevelCardState(game.isAtLevelCap(), game.canLevelUp());
		const capped = state === 'capped';
		return {
			id: 'level-up',
			name: 'level up',
			level: capped ? `lv ${game.level}` : `lv ${game.level}→${game.level + 1}`,
			effect: `×${LEVEL_POWER_MULTIPLIER} EXP`,
			total: null,
			cost: formatValue(rawCost, COST_PILL),
			costFull: cost,
			affordable: state === 'affordable',
			maxed: capped,
			capped,
			label: capped
				? `level up. ${MAX_LEVEL_LABEL}, level ${game.level}`
				: `level up. level ${game.level} to ${game.level + 1}. cost: ${cost} EXP`,
			onSelect: selectLevelUp,
			onBuy: () => {
				if (game.levelUp()) {
					if (hasSidebar()) {
						selectedId = null;
						isLevelUpSelected = true;
					}
					game = game; // Force reactive update across all components
					game.autoSave();
					flash('level-up');
				}
			}
		};
	}

	function isSelected(id: string): boolean {
		return id === 'level-up' ? isLevelUpSelected : selectedId === id;
	}

	// Full precision for the details panel and aria text
	function formatCost(cost: number): string {
		return formatValue(cost, { narrow: true });
	}

	const visibleCategories = $derived(game.getVisibleUpgradeCategories());
	// Derived through `game`, so it re-runs whenever game is re-signalled (EXP ticks, purchases)
	const affordableCounts = $derived(game.getAffordableCountByCategory());
	// The upgrade object is the same reference every tick; read through `game` so ownership changes land
	const discipline = $derived(game.upgrades['discipline']);
	const disciplineHidden = $derived(isHiddenAsOwned(game.upgrades['discipline'], config.showOwned));
	// Other special upgrades (Breakthrough, Settled Mind, ...) sit beside Level Up and Discipline
	const topRowSpecials = $derived(
		game
			.getUpgradesByCategory('special')
			.filter((u) => u.id !== 'discipline' && (!u.minLevel || u.minLevel <= game.level))
			.filter((u) => !isHiddenAsOwned(u, config.showOwned))
	);

	// Next level's greyed look-ahead: normal upgrades only, none at the cap (design 0002 round 3)
	const previewUpgrades = $derived(
		getPreviewUpgrades(
			Object.values(game.upgrades),
			game.level,
			game.getLevelCap(),
			UPGRADE_PREVIEW_LEVEL
		)
	);
	const previewCategories = $derived(
		getPreviewCategories(
			Object.values(game.upgrades),
			game.level,
			game.getLevelCap(),
			UPGRADE_PREVIEW_LEVEL
		)
	);

	// Persist the categories the player collapsed: anything not in the set is expanded,
	// so newly unlocked categories arrive open (operator, 2026-12-12)
	const COLLAPSED_KEY = 'tomeclicker-upgrade-collapsed';
	// The old key stored the expanded set instead, which left new categories closed
	const LEGACY_ACCORDION_KEY = 'tomeclicker-upgrade-accordion';
	// Replaced, never mutated (toggleCollapsed returns a new Set), so no proxy
	let collapsedCategories = $state.raw<Set<string>>(new Set());
	let accordionStateLoaded = $state(false);

	onMount(() => {
		try {
			localStorage.removeItem(LEGACY_ACCORDION_KEY);
			const saved = localStorage.getItem(COLLAPSED_KEY);
			if (saved) collapsedCategories = new Set(JSON.parse(saved));
		} catch (e) {
			console.warn('Failed to load accordion state:', e);
		}
		accordionStateLoaded = true;
	});

	$effect(() => {
		if (!accordionStateLoaded) return;
		try {
			localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsedCategories]));
		} catch (e) {
			console.warn('Failed to save accordion state:', e);
		}
	});

	function toggleCategory(category: string) {
		collapsedCategories = toggleCollapsed(collapsedCategories, category);
	}

	function getCategoryDisplayName(category: string): string {
		switch (category) {
			case 'click':
				return 'click power';
			case 'research':
				return 'research';
			case 'studying':
				return 'studying';
			case 'special':
				return 'special';
			default:
				return category;
		}
	}

	function getCategoryDescription(category: string): string {
		switch (category) {
			case 'click':
				return 'enhance your active practice sessions';
			case 'research':
				return 'improve your research and experience gain';
			case 'studying':
				return 'improve your stat development and studying';
			case 'special':
				return 'powerful universal bonuses';
			default:
				return '';
		}
	}
</script>

{#snippet card(c: CardModel)}
	<UpgradeCard
		card={c}
		selected={isSelected(c.id)}
		flash={flashId === c.id}
		tapToBuy={config.tapToBuy}
	/>
{/snippet}

<ViewLayout title="upgrades" width="dashboard" bottomFade>
	<div class="upgrades-layout" class:details-open={selectedId || isLevelUpSelected}>
		<!-- Toggles + details share a column: above the grid on mobile (details is a
             popup there), a sticky sidebar on desktop so the cards start at the top -->
		<aside class="side-column">
			<div class="tap-mode-row">
				<Switch checked={config.showOwned} label="show owned" onchange={setShowOwned} />
				<Switch checked={config.tapToBuy} label="tap to buy" onchange={setTapToBuy} />
			</div>
			{#if isLevelUpSelected}
				<DetailsPanel
					title="level up"
					cue={game.canLevelUp() ? 'green' : undefined}
					onclose={() => (isLevelUpSelected = false)}
				>
					<p class="description">advance to the next level and unlock greater power</p>
					<p class="effect">
						<strong>effect:</strong>
						{LEVEL_POWER_MULTIPLIER}x multiplier to character EXP gains
					</p>
					{#if game.isAtLevelCap()}
						<p class="cost"><strong>{MAX_LEVEL_LABEL}</strong></p>
					{:else}
						<p class="cost"><strong>cost:</strong> {formatCost(game.getLevelUpCost())} EXP</p>
					{/if}
					<p class="level"><strong>current level:</strong> {game.level}</p>
					{#snippet actions()}
						<button class="purchase-btn" disabled={!game.canLevelUp()} onclick={purchaseSelected}>
							{#if game.isAtLevelCap()}
								{MAX_LEVEL_LABEL}
							{:else if !game.canLevelUp()}
								cannot afford
							{:else}
								level up
							{/if}
						</button>
					{/snippet}
				</DetailsPanel>
			{:else if details}
				<DetailsPanel
					title={details.name}
					cue={details.canPurchase ? 'green' : undefined}
					onclose={() => (selectedId = null)}
				>
					<p class="description">{details.description}</p>
					<p class="effect"><strong>effect:</strong> {details.effect}</p>
					{#if details.maxLevel > 1}
						<!-- Same numbers as the card, which the panel covers on mobile -->
						<p class="effect">
							<strong>per level:</strong>
							{details.perLevel}
						</p>
						<p class="effect">
							<strong>total:</strong>
							{details.total}
						</p>
					{/if}
					<p class="cost">
						<strong>cost:</strong>
						{details.cost} EXP
					</p>
					<!-- One-level upgrades skip the status row: the button already says owned (0002) -->
					{#if details.maxLevel > 1}
						<p class="level">
							<strong>level:</strong>
							{details.status}
						</p>
					{/if}
					{#snippet actions()}
						<button class="purchase-btn" disabled={!details.canPurchase} onclick={purchaseSelected}>
							{#if details.owned}
								{details.maxLevel === 1 ? 'owned' : 'max level'}
							{:else if !details.canAfford}
								cannot afford
							{:else}
								purchase
							{/if}
						</button>
					{/snippet}
				</DetailsPanel>
			{:else}
				<DetailsPanel />
			{/if}
		</aside>

		<div class="upgrade-grid">
			{@render card(levelUpCard())}
			{#if !disciplineHidden}
				{@render card(upgradeCard(discipline))}
			{/if}
			{#each topRowSpecials as upgrade (upgrade.id)}
				{@render card(upgradeCard(upgrade))}
			{/each}

			<!-- Categorized Upgrades -->
			{#each visibleCategories.filter((cat) => cat !== 'special') as category (category)}
				{@const categoryUpgrades = game
					.getUpgradesByCategory(category)
					.filter((u) => !u.minLevel || u.minLevel <= game.level)}
				{@const shownUpgrades = categoryUpgrades.filter(
					(u) => !isHiddenAsOwned(u, config.showOwned)
				)}
				{#if categoryUpgrades.length > 0 && category === 'studying' && !game.areAllStatsUnlocked()}
					<!-- Teaser: the gate is all four stats trained, which is easy to forget -->
					<div class="category-section locked">
						<div class="category-header">
							<div class="category-info">
								<div class="category-name">{getCategoryDisplayName(category)}</div>
								<!-- Not .category-description: that line is hidden on mobile -->
								<div class="lock-reason">
									reach one level in each stat to unlock ({game.getUnlockedStatCount()}/4)
								</div>
							</div>
							<div class="category-toggle" aria-hidden="true"><Lock size={18} /></div>
						</div>
					</div>
				{:else if categoryUpgrades.length > 0 && (!isCategoryDone(categoryUpgrades, config.showOwned) || previewUpgrades.some((u) => u.category === category))}
					<!-- A finished category drops out like a maxed card; "Show owned" brings it back.
					     It stays while the next level adds to it, so its previews still show -->
					<div
						class="category-section"
						data-cue-box={affordableCounts[category] ? 'green' : undefined}
					>
						<button
							class="category-header"
							class:expanded={isCategoryExpanded(collapsedCategories, category)}
							onclick={() => toggleCategory(category)}
						>
							<div class="category-info">
								<div class="category-name">
									{getCategoryDisplayName(
										category
									)}{#if !isCategoryExpanded(collapsedCategories, category) && affordableCounts[category]}<span
											class="category-count"
											aria-label="{affordableCounts[category]} affordable"
										>
											<!-- eslint-disable-line svelte/no-useless-mustaches -- Svelte 5 strips a tag's leading whitespace, so the space goes in an expression -->{' · '}{affordableCounts[
												category
											]}
										</span>{/if}
								</div>
								<div class="category-description">{getCategoryDescription(category)}</div>
							</div>
							<div class="category-toggle">
								{isCategoryExpanded(collapsedCategories, category) ? '−' : '+'}
							</div>
						</button>

						{#if isCategoryExpanded(collapsedCategories, category)}
							<div class="category-upgrades">
								{#each shownUpgrades as upgrade (upgrade.id)}
									{@render card(upgradeCard(upgrade))}
								{/each}
								{#each previewUpgrades.filter((u) => u.category === category) as upgrade (upgrade.id)}
									<UpgradeCard
										preview={{ name: upgrade.name, label: getUnlockLabel(upgrade.minLevel ?? 0) }}
									/>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			{/each}

			<!-- A category that first appears at the next level: header only, no cards -->
			{#each previewCategories as preview (preview.category)}
				<div class="category-section locked preview-category">
					<div class="category-header">
						<div class="category-info">
							<div class="category-name">{getCategoryDisplayName(preview.category)}</div>
							<div class="lock-reason">{getUnlockLabel(preview.level)}</div>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</div>
</ViewLayout>

<style>
	.upgrades-layout {
		display: flex;
		flex-direction: column;
		margin: 0 auto;
	}

	.upgrade-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr); /* 2 columns on mobile */
		gap: 1rem;
	}

	/* Tablet layout */
	@media (min-width: 768px) {
		.upgrade-grid {
			grid-template-columns: repeat(3, 1fr); /* 3 columns on tablet */
		}
	}

	/* Desktop layout */
	@media (min-width: 1024px) {
		.upgrades-layout {
			flex-direction: row;
			align-items: flex-start;
			gap: 2rem;
		}

		/* As many columns as fit beside the sidebar: a fixed 4 clipped costs at 1024px */
		.upgrade-grid {
			flex: 1;
			grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		}

		.side-column {
			order: 2; /* after the grid visually; first in the DOM for the mobile order */
			flex: 0 0 18.33rem; /* Fixed width sidebar (330px at the 18px base), wide enough for both toggles on one row */
			position: sticky;
			top: 0;
			margin-left: 1rem;
		}

		.side-column .tap-mode-row {
			justify-content: space-between;
			flex-wrap: nowrap;
			column-gap: 0.5rem;
			white-space: nowrap;
		}
	}

	/* Tap-to-buy switch */
	.tap-mode-row {
		font-family: var(--font-data);
		display: flex;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		margin: 0 auto 0.75rem;
	}

	.preview-category {
		border-style: dashed;
		opacity: 0.6;
	}

	/* Room to scroll the last cards out from under the details sheet, only while it's open.
	   Always reserving it made the page scroll far past its content */
	@media (max-width: 1023px) {
		.details-open .upgrade-grid {
			padding-bottom: calc(45vh + 200px); /* Space for popup + navbar + gap */
		}
	}

	@media (max-width: 480px) {
		.details-open .upgrade-grid {
			padding-bottom: calc(45vh + 190px);
		}
	}

	/* Very narrow screens: as many 150px+ columns as fit (2 at 320px if room, else 1) */
	@media (max-width: 380px) {
		.upgrade-grid {
			grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		}
	}

	/* Category Accordion Styles */
	/* No margin: the grid gap alone spaces categories, the same as above the first one */
	.category-section {
		width: 100%;
		border: 1px solid var(--text);
		border-radius: 8px;
		overflow: hidden;
		grid-column: 1 / -1; /* Span full width of grid */
	}

	.category-header {
		width: 100%;
		padding: 1rem;
		background-color: var(--alt-bg);
		border: none;
		cursor: pointer;
		display: flex;
		justify-content: space-between;
		align-items: center;
		transition: background-color 0.3s ease;
		font-family: inherit;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	@media (hover: hover) {
		.category-header:not(.expanded):hover {
			background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
		}
	}

	.lock-reason {
		color: var(--text);
		font-family: var(--font-data); /* carries a level or a count */
		font-size: 0.85rem;
		opacity: 0.8;
		text-align: left;
	}

	.locked .category-header {
		box-sizing: border-box; /* a div, unlike the button headers */
		cursor: default;
		opacity: 0.75;
	}

	.category-header.expanded {
		background-color: var(--text);
		color: var(--bg);
	}

	.category-info {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25rem;
	}

	.category-name {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 400;
		font-size: 1.1rem;
	}

	.category-header.expanded .category-name {
		color: var(--bg);
	}

	.category-count {
		color: var(--green);
		font-weight: 700;
	}

	.category-description {
		color: var(--text);
		font-family: Lato, sans-serif;
		font-size: 0.85rem;
		opacity: 0.7;
	}

	.category-header.expanded .category-description {
		color: var(--bg);
		opacity: 0.9;
	}

	.category-toggle {
		color: var(--text);
		font-family: var(--font-data);
		font-size: 1.5rem;
		font-weight: 700;
		min-width: 2rem;
		text-align: center;
	}

	.category-header.expanded .category-toggle {
		color: var(--bg);
	}

	.category-upgrades {
		padding: 0.5rem;
		background-color: var(--bg);
		display: grid;
		grid-template-columns: repeat(2, 1fr); /* Start with 2 columns like main grid */
		gap: 0.5rem;
	}

	/* Responsive breakpoints for category upgrades (match main grid) */
	@media (min-width: 768px) {
		.category-upgrades {
			grid-template-columns: repeat(3, 1fr); /* 3 columns on tablet */
		}
	}

	@media (min-width: 1024px) {
		.category-upgrades {
			grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		}

		/* Wide enough for name and description on one line: halves the header height */
		.category-header {
			padding: 0.75rem 1rem;
		}

		.category-info {
			flex-direction: row;
			align-items: baseline;
			gap: 0.75rem;
			text-align: left;
		}
	}

	/* Mobile optimizations for categories: shorter headers, no description line */
	@media (max-width: 767px) {
		.category-description {
			display: none;
		}

		.category-header {
			padding: 0.75rem;
		}

		.category-name {
			font-size: 1rem;
		}

		.category-toggle {
			font-size: 1.25rem;
		}
	}

	@media (max-width: 380px) {
		.category-upgrades {
			grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		}
	}
</style>
