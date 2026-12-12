<script lang="ts">
    import { onDestroy, onMount } from 'svelte';
    import type { Game, Upgrade } from '#lib/game.ts';
    import type { Config } from '#lib/config.ts';
    import ViewLayout from '#lib/components/ViewLayout.svelte';
    import { formatCompact } from '#lib/utils/format.ts';
    import Switch from '#lib/components/Switch.svelte';
    import { Lock } from '@lucide/svelte';
    import { LEVEL_POWER_MULTIPLIER } from '#lib/constants/game.ts';
    import {
        getLevelLabel,
        getPerLevelLabel,
        getTotalLabel,
        isHiddenAsOwned,
        isCategoryDone,
        cardTapAction,
        isCategoryExpanded,
        toggleCollapsed
    } from '#lib/utils/upgrade-display.ts';

    export let game: Game;
    export let config: Config;

    let selectedUpgrade: Upgrade | null = null;
    let isLevelUpSelected = false;

    // Selecting the already-selected card deselects it: on desktop the details
    // panel has no close button, so this is the only way to clear it
    // Matches the CSS breakpoint where details become a sidebar instead of a popup
    function hasSidebar(): boolean {
        return typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;
    }

    function selectUpgrade(upgrade: Upgrade) {
        selectedUpgrade = selectedUpgrade?.id === upgrade.id ? null : upgrade;
        isLevelUpSelected = false;
    }

    function selectLevelUp() {
        selectedUpgrade = null;
        isLevelUpSelected = !isLevelUpSelected;
    }

    function purchaseSelected() {
        if (isLevelUpSelected) {
            // Handle level up
            if (game.levelUp()) {
                game = game; // Force reactive update across all components
                game.autoSave();
            }
        } else if (selectedUpgrade && game.purchaseUpgrade(selectedUpgrade.id)) {
            // Refresh the selected upgrade data
            selectedUpgrade = game.upgrades[selectedUpgrade.id];
            game = game; // Force reactive update across all components
            // Save progress
            game.autoSave();
        }
    }

    // Id of the card that was just bought via tap-to-buy (drives the brief flash)
    let flashId: string | null = null;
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

    // Close the details panel when the selected upgrade drops out of the list (e.g. just bought)
    $: if (selectedUpgrade && isHiddenAsOwned(game.upgrades[selectedUpgrade.id], config.showOwned)) {
        selectedUpgrade = null;
    }

    // Everything a card needs to render, so Level Up and upgrades share one template
    interface CardModel {
        id: string;
        name: string;
        level: string;
        effect: string;
        total: string | null;
        cost: string;
        affordable: boolean;
        maxed: boolean;
        label: string;
        onSelect: () => void;
        onBuy: () => void;
    }

    function upgradeCard(upgrade: Upgrade): CardModel {
        const cost = formatCost(game.getUpgradeCost(upgrade.id));
        const maxed = upgrade.currentLevel >= upgrade.maxLevel;
        return {
            id: upgrade.id,
            name: upgrade.name,
            // One-time cards carry no badge: they vanish once bought (MAX shows if "Show owned" is on)
            level: upgrade.maxLevel === 1 ? '' : getLevelLabel(upgrade),
            effect: getPerLevelLabel(upgrade),
            total: getTotalLabel(upgrade),
            cost,
            affordable: !maxed && game.canAffordUpgrade(upgrade.id),
            maxed,
            label: `${upgrade.name}. ${getLevelLabel(upgrade)}. ${maxed ? 'Maxed' : `Cost: ${cost} EXP`}`,
            onSelect: () => selectUpgrade(upgrade),
            // Buys without opening the details sheet
            onBuy: () => {
                if (game.purchaseUpgrade(upgrade.id)) {
                    // With a sidebar, show what was just bought (operator). On mobile it
                    // would open the popup, so only refresh an already-open selection
                    if (hasSidebar() || selectedUpgrade?.id === upgrade.id) {
                        selectedUpgrade = game.upgrades[upgrade.id];
                        isLevelUpSelected = false;
                    }
                    game = game; // Force reactive update across all components
                    game.autoSave();
                    flash(upgrade.id);
                }
            }
        };
    }

    // Takes game explicitly: in legacy mode a template call only re-runs when an argument changes
    function levelUpCard(_game: Game): CardModel {
        const cost = formatCost(game.getLevelUpCost());
        return {
            id: 'level-up',
            name: 'Level Up',
            level: `Lv ${game.level}→${game.level + 1}`,
            effect: `×${LEVEL_POWER_MULTIPLIER} all EXP`,
            total: null,
            cost,
            affordable: game.canLevelUp(),
            maxed: false,
            label: `Level Up. Level ${game.level} to ${game.level + 1}. Cost: ${cost} EXP`,
            onSelect: selectLevelUp,
            onBuy: () => {
                if (game.levelUp()) {
                    if (hasSidebar()) {
                        selectedUpgrade = null;
                        isLevelUpSelected = true;
                    }
                    game = game; // Force reactive update across all components
                    game.autoSave();
                    flash('level-up');
                }
            }
        };
    }

    // Tap-to-buy: affordable cards buy at once; unaffordable/maxed bodies do nothing (the strip opens details)
    function handleCardTap(card: CardModel) {
        const action = cardTapAction(config.tapToBuy, card.affordable, card.maxed);
        if (action === 'buy') card.onBuy();
        else if (action === 'details') card.onSelect();
    }

    function isSelected(id: string): boolean {
        return id === 'level-up' ? isLevelUpSelected : selectedUpgrade?.id === id;
    }

    function formatCost(cost: number): string {
        return formatCompact(cost, 1);
    }

    $: visibleCategories = game.getVisibleUpgradeCategories();
    // Reactive statement, so it re-runs whenever game is reassigned (EXP ticks, purchases)
    $: affordableCounts = game.getAffordableCountByCategory();
    $: discipline = game.upgrades['discipline'];
    // Other special upgrades (Breakthrough, Settled Mind, ...) sit beside Level Up and Discipline
    $: topRowSpecials = game
        .getUpgradesByCategory('special')
        .filter(u => u.id !== 'discipline' && (!u.minLevel || u.minLevel <= game.level))
        .filter(u => !isHiddenAsOwned(u, config.showOwned));

    // Persist the categories the player collapsed: anything not in the set is expanded,
    // so newly unlocked categories arrive open (operator, 2026-12-12)
    const COLLAPSED_KEY = 'tomeclicker-upgrade-collapsed';
    // The old key stored the expanded set instead, which left new categories closed
    const LEGACY_ACCORDION_KEY = 'tomeclicker-upgrade-accordion';
    let collapsedCategories: Set<string> = new Set();
    let accordionStateLoaded = false;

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

    $: if (accordionStateLoaded) {
        try {
            localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsedCategories]));
        } catch (e) {
            console.warn('Failed to save accordion state:', e);
        }
    }

    function toggleCategory(category: string) {
        collapsedCategories = toggleCollapsed(collapsedCategories, category);
    }

    function getCategoryDisplayName(category: string): string {
        switch (category) {
            case 'click': return 'Click Power';
            case 'research': return 'Research';
            case 'studying': return 'Studying';
            case 'special': return 'Special';
            default: return category;
        }
    }

    function getCategoryDescription(category: string): string {
        switch (category) {
            case 'click': return 'Enhance your active practice sessions';
            case 'research': return 'Improve your research and experience gain';
            case 'studying': return 'Prepare and improve stat development and training';
            case 'special': return 'Powerful universal bonuses';
            default: return '';
        }
    }

    function levelUp() {
        if (game.levelUp()) {
            game = game; // Force reactive update across all components
            game.autoSave(); // Save progress
        }
    }

</script>

{#snippet card(c: CardModel)}
    <div
        class="card"
        class:selected={isSelected(c.id)}
        class:affordable={c.affordable}
        class:maxed={c.maxed}
        class:unaffordable={!c.affordable && !c.maxed}
        class:flash={flashId === c.id}
        class:has-strip={config.tapToBuy}
    >
        <button
            class="upgrade-btn"
            class:inert={config.tapToBuy && !c.affordable}
            on:click={() => handleCardTap(c)}
            aria-disabled={config.tapToBuy && !c.affordable ? 'true' : undefined}
            aria-label={!config.tapToBuy
                ? `Details for ${c.label}. ${c.effect}`
                : c.affordable
                  ? `Buy ${c.label}. ${c.effect}`
                  : `${c.name}, ${c.maxed ? 'maxed' : "can't afford yet"}`}>
            <span class="upgrade-name" class:wide={!c.level}>{c.name}</span>
            {#if c.level}<span class="upgrade-level">{c.level}</span>{/if}
            <span class="upgrade-benefit">
                {c.effect}{#if c.total}<span class="upgrade-total">{c.total}</span>{/if}
            </span>
            {#if c.maxed}
                <span class="upgrade-cost max-badge">MAX</span>
            {:else}
                <span class="upgrade-cost">{c.cost} EXP</span>
            {/if}
        </button>
        {#if config.tapToBuy}
            <button class="details-strip" on:click={c.onSelect} aria-label="Details for {c.name}">tap for details</button>
        {/if}
    </div>
{/snippet}

<ViewLayout title="Upgrades" maxWidth="66.67rem" bottomFade>
    <div class="upgrades-layout" class:details-open={selectedUpgrade || isLevelUpSelected}>
        <!-- Toggles + details share a column: above the grid on mobile (details is a
             popup there), a sticky sidebar on desktop so the cards start at the top -->
        <aside class="side-column">
        <div class="tap-mode-row">
            <Switch checked={config.showOwned} label="Show owned" onchange={setShowOwned} />
            <Switch checked={config.tapToBuy} label="Tap to buy" onchange={setTapToBuy} />
        </div>
        <div class="upgrade-details">
            {#if isLevelUpSelected}
                <div class="details-header">
                    <h2>Level Up</h2>
                    <button class="close-btn" on:click={() => isLevelUpSelected = false} aria-label="Close">×</button>
                </div>

                <div class="details-body">
                    <div class="details-content">
                        <p class="description">Advance to the next level and unlock greater power</p>
                        <p class="effect"><strong>Effect:</strong> {LEVEL_POWER_MULTIPLIER}x multiplier to all EXP gains</p>
                        <p class="cost"><strong>Cost:</strong> {formatCost(game.getLevelUpCost())} EXP</p>
                        <p class="level"><strong>Current Level:</strong> {game.level}</p>
                    </div>

                    <div class="details-actions">
                        <button
                            class="purchase-btn"
                            disabled={!game.canLevelUp()}
                            on:click={purchaseSelected}
                        >
                            {#if !game.canLevelUp()}
                                CANNOT AFFORD
                            {:else}
                                LEVEL UP
                            {/if}
                        </button>
                    </div>
                </div>
            {:else if selectedUpgrade}
                <div class="details-header">
                    <h2>{selectedUpgrade.name}</h2>
                    <button class="close-btn" on:click={() => selectedUpgrade = null} aria-label="Close">×</button>
                </div>

                <div class="details-body">
                    <div class="details-content">
                        <p class="description">{selectedUpgrade.description}</p>
                        <p class="effect"><strong>Effect:</strong> {selectedUpgrade.effect}</p>
                        <p class="cost"><strong>Cost:</strong> {formatCost(game.getUpgradeCost(selectedUpgrade.id))} EXP</p>
                        <p class="level"><strong>{selectedUpgrade.maxLevel === 1 ? 'Status' : 'Level'}:</strong> {selectedUpgrade.maxLevel === 1 ? getLevelLabel(selectedUpgrade) : `${selectedUpgrade.currentLevel}/${selectedUpgrade.maxLevel}`}</p>
                    </div>

                    <div class="details-actions">
                        <button
                            class="purchase-btn"
                            disabled={!game.canPurchaseUpgrade(selectedUpgrade.id)}
                            on:click={purchaseSelected}
                        >
                            {#if selectedUpgrade.currentLevel >= selectedUpgrade.maxLevel}
                                {selectedUpgrade.maxLevel === 1 ? 'OWNED' : 'MAX LEVEL'}
                            {:else if !game.canAffordUpgrade(selectedUpgrade.id)}
                                CANNOT AFFORD
                            {:else}
                                PURCHASE
                            {/if}
                        </button>
                    </div>
                </div>
            {:else}
                <p class="select-prompt">Select an upgrade to view details</p>
            {/if}
        </div>
        </aside>

        <div class="upgrade-grid">
        {@render card(levelUpCard(game))}
        {#if !isHiddenAsOwned(discipline, config.showOwned)}
            {@render card(upgradeCard(discipline))}
        {/if}
        {#each topRowSpecials as upgrade (upgrade.id)}
            {@render card(upgradeCard(upgrade))}
        {/each}

        <!-- Categorized Upgrades -->
        {#each visibleCategories.filter(cat => cat !== 'special') as category (category)}
            {@const categoryUpgrades = game.getUpgradesByCategory(category).filter(u => !u.minLevel || u.minLevel <= game.level)}
            {@const shownUpgrades = categoryUpgrades.filter(u => !isHiddenAsOwned(u, config.showOwned))}
            {#if categoryUpgrades.length > 0 && category === 'studying' && !game.areAllStatsUnlocked()}
                <!-- Teaser: the gate is all four stats trained, which is easy to forget -->
                <div class="category-section locked">
                    <div class="category-header">
                        <div class="category-info">
                            <div class="category-name">{getCategoryDisplayName(category)}</div>
                            <!-- Not .category-description: that line is hidden on mobile -->
                            <div class="lock-reason">
                                Reach one level in each stat to unlock ({game.getUnlockedStatCount()}/4)
                            </div>
                        </div>
                        <div class="category-toggle" aria-hidden="true"><Lock size={18} /></div>
                    </div>
                </div>
            {:else if categoryUpgrades.length > 0 && !isCategoryDone(categoryUpgrades, config.showOwned)}
                <!-- A finished category drops out like a maxed card; "Show owned" brings it back -->
                <div class="category-section">
                    <button
                        class="category-header"
                        class:expanded={isCategoryExpanded(collapsedCategories, category)}
                        on:click={() => toggleCategory(category)}
                    >
                        <div class="category-info">
                            <div class="category-name">
                                {getCategoryDisplayName(category)}{#if !isCategoryExpanded(collapsedCategories, category) && affordableCounts[category]}<span
                                        class="category-count"
                                        aria-label="{affordableCounts[category]} affordable"
                                        ><!-- Svelte 5 strips a tag's leading whitespace, so the space goes in an expression -->{' · '}{affordableCounts[category]}</span
                                    >{/if}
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
                        </div>
                    {/if}
                </div>
            {/if}
        {/each}
        </div>

    </div>
</ViewLayout>

<style>
    h2 {
        font-family: Lato, sans-serif;
        font-weight: 300;
        margin-bottom: 0.5rem;
    }

    .upgrades-layout {
        display: flex;
        flex-direction: column;
        max-width: 66.67rem;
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
        }

        /* Never taller than the window (minus header, nav, padding and the toggles), so
           the buy button stays reachable on short windows; it scrolls inside instead */
        .side-column .upgrade-details {
            max-height: calc(100dvh / var(--zoom, 1) - 15rem); /* --zoom: see utils/desktop-zoom.ts */
            overflow-y: auto;
        }
    }

    /* Tap-to-buy switch */
    .tap-mode-row {
        font-family: JetBrains Mono, monospace;
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
        max-width: 66.67rem;
        margin: 0 auto 0.75rem;
    }

    /* Compact card: wrapper owns border/state, the main button fills it */
    .card {
        display: flex;
        min-height: 4rem;
        background-color: var(--alt-bg);
        border: 2px solid var(--text);
        border-radius: 10px;
        overflow: hidden;
        transition: background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
    }

    .upgrade-btn {
        flex: 1;
        min-width: 0;
        display: grid;
        /* min-content: names wrap between words, never mid-word ("Disciplin/e") */
        grid-template-columns: minmax(min-content, 1fr) auto;
        grid-template-areas:
            'name level'
            'benefit cost';
        align-items: start;
        gap: 0.25rem 0.35rem;
        padding: 0.5rem 0.55rem;
        text-align: left;
        color: inherit;
        background: transparent;
        border: none;
        font-family: JetBrains Mono, monospace;
        font-weight: 300;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    .upgrade-name {
        grid-area: name;
        font-size: 0.8em;
        font-weight: 400;
        line-height: 1.2;
    }

    .upgrade-name.wide {
        grid-column: 1 / -1;
    }

    .upgrade-level {
        grid-area: level;
        justify-self: end;
        font-size: 0.75em;
        opacity: 0.8;
        white-space: nowrap;
    }

    .upgrade-benefit {
        grid-area: benefit;
        align-self: end;
        font-size: 0.75em;
        color: var(--green);
        line-height: 1.25;
    }

    .upgrade-total {
        display: block;
        opacity: 0.75;
    }

    .upgrade-cost {
        grid-area: cost;
        justify-self: end;
        align-self: end;
        font-size: 0.8em;
        font-weight: 400;
        padding: 0.1rem 0.45rem;
        border-radius: 999px;
        white-space: nowrap;
    }

    /* Tap mode: body on top, full-width details strip below */
    .card.has-strip {
        flex-direction: column;
    }

    .upgrade-btn.inert {
        cursor: default;
    }

    .details-strip {
        flex: 0 0 auto;
        min-height: 32px;
        padding: 0 0.5rem;
        color: var(--text);
        background: transparent;
        border: none;
        border-top: 1px solid color-mix(in srgb, var(--text) 40%, transparent);
        font-family: JetBrains Mono, monospace;
        font-size: 0.7rem;
        opacity: 0.8;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    /* States */
    .card.affordable {
        border-color: var(--green);
    }

    .card.affordable .upgrade-cost {
        background-color: var(--green);
        color: var(--alt-bg);
    }

    .card.unaffordable {
        opacity: 0.6;
    }

    .card.unaffordable .upgrade-cost {
        color: var(--text);
        opacity: 0.7;
    }

    .card.maxed {
        border-color: var(--yellow);
    }

    .max-badge {
        background-color: transparent;
        color: var(--text);
        border: 1px solid var(--yellow);
        letter-spacing: 0.05em;
    }

    .card.selected {
        background-color: var(--text);
        border-color: var(--text);
        color: var(--alt-bg);
        opacity: 1;
    }

    .card.selected .upgrade-benefit,
    .card.selected .details-strip {
        color: var(--alt-bg);
    }

    @media (hover: hover) {
        .card:not(.selected):not(:has(.inert)):hover {
            background-color: color-mix(in srgb, var(--text) 12%, var(--alt-bg));
        }

        .upgrade-btn:not(.inert):hover,
        .details-strip:hover {
            filter: brightness(1.1);
        }
    }

    /* Brief feedback for tap-to-buy */
    .card.flash {
        animation: buy-flash 0.45s ease-out;
    }

    @keyframes buy-flash {
        0% {
            box-shadow: 0 0 0 0 var(--green);
            transform: scale(0.96);
        }
        100% {
            box-shadow: 0 0 0 10px transparent;
            transform: scale(1);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .card.flash {
            animation: none;
            outline: 3px solid var(--green);
        }
    }

    .upgrade-details {
        background-color: var(--alt-bg);
        border: 2px solid var(--text);
        border-radius: 10px;
        padding: 1.5rem;
        text-align: left;
        display: flex;
        flex-direction: column;
        position: relative;
    }

    .details-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 1rem;
    }

    .close-btn {
        display: none; /* Hidden by default on desktop */
    }

    .details-body {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    .details-content {
        flex: 1;
        overflow-y: auto;
    }

    .details-actions {
        flex-shrink: 0;
        padding-top: 1rem;
        border-top: 2px solid var(--text);
        background-color: var(--alt-bg);
    }

    /* Mobile: Make details panel overlay just above navbar */
    @media (max-width: 1023px) {
        .upgrade-details {
            position: fixed;
            left: 0.5rem;
            right: 0.5rem;
            bottom: 180px; /* Well above navbar (allows for 2 rows + gap) */
            height: auto;
            max-height: 30vh;
            border-radius: 10px;
            border: 2px solid var(--text);
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
            z-index: 100;
            margin: 0;
            padding: 1rem;
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
        }

        /* Hide panel on mobile when nothing is selected */
        .upgrade-details:has(.select-prompt) {
            display: none;
        }

        .details-header {
            margin-bottom: 0;
        }

        .close-btn {
            display: flex;
            flex-shrink: 0;
            width: 28px;
            height: 28px;
            background-color: transparent;
            color: var(--text);
            border: none;
            border-radius: 5px;
            font-size: 1.6rem;
            line-height: 1;
            cursor: pointer;
            padding: 0;
            align-items: center;
            justify-content: center;
            transition: background-color 0.2s ease;
        }

        @media (hover: hover) {
            .close-btn:hover {
                background-color: var(--text);
                color: var(--bg);
            }
        }

        .close-btn:active {
            transform: scale(0.95);
        }

        .details-body {
            display: flex;
            flex-direction: row;
            gap: 0.75rem;
            align-items: stretch;
        }

        .details-content {
            flex: 1;
            overflow-y: visible;
            padding: 0;
            margin: 0;
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
        }

        .details-actions {
            flex: 0 0 auto;
            width: 120px;
            padding: 0;
            border-top: none;
            background-color: transparent;
            display: flex;
            align-items: center;
        }

        .details-actions .purchase-btn {
            width: 100%;
            margin-top: 0;
            padding: 1rem 0.5rem;
            font-size: 0.9rem;
            white-space: normal;
            word-wrap: break-word;
        }

        /* Room to scroll the last cards out from under the details panel, only while
           it's open. Always reserving it made the page scroll far past its content */
        .details-open .upgrade-grid {
            padding-bottom: calc(30vh + 200px); /* Space for popup + navbar + gap */
        }

        .details-header h2 {
            font-size: 1rem;
            margin: 0;
            font-weight: 400;
            flex: 1;
        }

        .details-content .description {
            font-size: 0.8rem;
            margin-bottom: 0.25rem;
            opacity: 0.8;
        }

        .details-content .effect,
        .details-content .cost,
        .details-content .level {
            font-size: 0.75rem;
            margin-bottom: 0.15rem;
            line-height: 1.3;
        }

        .details-content p {
            margin: 0;
        }
    }

    /* Extra small screens - even more compact */
    @media (max-width: 480px) {
        .upgrade-details {
            padding: 0.6rem;
            gap: 0.4rem;
        }

        .details-actions {
            width: 100px;
        }

        .details-actions .purchase-btn {
            padding: 0.75rem 0.4rem;
            font-size: 0.8rem;
        }

        .details-header h2 {
            font-size: 0.9rem;
        }

        .details-content .description {
            font-size: 0.75rem;
        }

        .details-content .effect,
        .details-content .cost,
        .details-content .level {
            font-size: 0.7rem;
        }

        .details-open .upgrade-grid {
            padding-bottom: calc(30vh + 190px);
        }
    }

    /* Very narrow screens: as many 150px+ columns as fit (2 at 320px if room, else 1) */
    @media (max-width: 380px) {
        .upgrade-grid {
            grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        }
    }

    .description {
        font-style: italic;
        margin-bottom: 1rem;
        opacity: 0.9;
    }

    .effect, .cost, .level {
        margin-bottom: 0.5rem;
    }

    .select-prompt {
        text-align: center;
        opacity: 0.7;
        font-style: italic;
    }

    .purchase-btn {
        color: var(--alt-bg);
        background-color: var(--green);
        font-family: JetBrains Mono, monospace;
        font-weight: 400;
        font-size: 1.1em;
        padding: 0.8rem 2rem;
        border: 2px solid var(--green);
        border-radius: 10px;
        cursor: pointer;
        width: 100%;
        margin-top: 1rem;
        transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }

    .purchase-btn:disabled {
        background-color: var(--alt-bg);
        color: var(--text);
        border-color: var(--text);
        opacity: 0.6;
        cursor: not-allowed;
    }

    @media (hover: hover) {
        .purchase-btn:not(:disabled):hover {
            background-color: var(--text);
            color: var(--bg);
            border-color: var(--text);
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
        font-family: Lato, sans-serif;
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
        font-family: 'JetBrains Mono', monospace;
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
