<script lang="ts">
    // Lucide icons (modern replacement for Font Awesome)
    import {
        BarChart3,
        Book,
        Bookmark,
        Copy,
        Settings,
        History,
        Clock,
        Info,
        List,
        MapPin,
        Map,
        MousePointer,
        HelpCircle,
        Shield,
        Workflow,
        Trophy,
        TrendingUp,
        Library,
        Brain,
        Compass
    } from '@lucide/svelte';

    import { onMount, tick } from 'svelte';
    import type { Game } from '#lib/game.ts';
    import { createElasticScroll, type ElasticScrollApi } from '#lib/utils/elastic-scroll.ts';
    import type { MenuView } from '#lib/types/index.ts';
    import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

    export let game: Game;

    // Check if any unlocked upgrades are affordable or level up is available
    // Force re-evaluation by accessing game properties directly
    $: hasAvailableUpgrades = game && game.exp >= 0 && game.hasAvailableUpgrades();

    // Check if active studying is blocked (at cap or can't afford)
    // Force re-evaluation by accessing game properties directly
    $: hasBlockedStudying = game && game.exp >= 0 && game.hasBlockedStudying();

    // First stat training is available but never started: point the player at the Library
    $: nudgeStatTraining = game && game.exp >= 0 && game.shouldNudgeStatTraining();

    // Check if there are unread journal entries
    // Force re-evaluation by accessing game properties directly
    $: hasUnreadJournalEntries = game && game.exp >= 0 && game.getUnreadStoryCount() > 0;

    // Check if name change is blocking progression (yellow badge: needs attention)
    // When adventure is unlocked but name hasn't been set, it's blocking story progression
    // Force re-evaluation by accessing game properties directly
    $: isNameChangeBlocking = game && game.exp >= 0 &&
        game.adventureModeUnlocked &&
        game.nameChangeUnlocked &&
        !game.nameChanged;

    // Check if name change is available but not blocking (blue badge: new to read)
    // Force re-evaluation by accessing game properties directly
    $: hasNameChangeOpportunity = game && game.exp >= 0 &&
        game.nameChangeUnlocked &&
        !game.nameChanged &&
        !game.adventureModeUnlocked;

    // Check if adventure is ready to progress (green badge)
    // Ready when stats are met but adventure is not yet unlocked
    // Force re-evaluation by accessing game properties directly
    $: isAdventureReadyToProgress = game && game.exp >= 0 &&
        game.stats.strength >= ADVENTURE_STAT_REQUIREMENT &&
        game.stats.agility >= ADVENTURE_STAT_REQUIREMENT &&
        game.stats.willpower >= ADVENTURE_STAT_REQUIREMENT &&
        game.stats.endurance >= ADVENTURE_STAT_REQUIREMENT &&
        !game.adventureModeUnlocked;

    // Next-goal cue (design 0003): one page the game wants you to head for.
    $: nextGoal = game && game.exp >= 0 ? game.nextGoal() : null;

    // The ring pulses (3 cycles) on load and when a goal first appears, then settles to
    // the steady .cue-ring. Visiting the target ends the pulse for that goal.
    let lastGoal: MenuView | null | undefined = undefined;
    let pulsingGoal: MenuView | null = null;
    $: if (nextGoal !== lastGoal) {
        lastGoal = nextGoal;
        pulsingGoal = nextGoal;
    }
    $: if (game && game.menu === pulsingGoal) pulsingGoal = null;

    // The nav scrolls sideways instead of wrapping (more pages are coming), with
    // iOS-style momentum and rubber band (utils/elastic-scroll). Edge fades show which
    // side has hidden buttons; the current page is kept in view.
    let menu: HTMLDivElement;
    let scroller: ElasticScrollApi | undefined;
    let moreLeft = false;
    let moreRight = false;

    onMount(() => {
        scroller = createElasticScroll(menu, {
            onEdges: (left, right) => {
                moreLeft = left;
                moreRight = right;
            }
        });
        return () => {
            scroller?.destroy();
            scroller = undefined;
        };
    });

    // Only when the page changes. `game` is invalidated on every tick, so keying this
    // on `game` alone would keep yanking the nav back to the current button
    let revealedMenu: string | undefined;
    async function revealCurrent(view: string) {
        if (view === revealedMenu) return;
        revealedMenu = view;
        await tick();
        const button = menu?.querySelector<HTMLElement>('button.current');
        if (scroller && button) scroller.reveal(button);
    }
    $: if (scroller && game) revealCurrent(game.menu);
</script>

<div class="navbar">
    <div class="page-name">
        <span>{game.menu}</span>
    </div>
    <div
        class="menu"
        class:more-left="{moreLeft}"
        class:more-right="{moreRight}"
        bind:this="{menu}"
    >
        <div class="track">
        <button
            class:current="{game.menu === 'practice'}"
            aria-current="{game.menu === 'practice' ? 'page' : undefined}"
            on:click="{() => game.menu = 'practice'}">
            <p><MousePointer size={24}/></p>
        </button>
        {#if game.showUpgrades()}
            <button
            class:current="{game.menu === 'upgrades'}"
            aria-current="{game.menu === 'upgrades' ? 'page' : undefined}"
            on:click="{() => game.menu = 'upgrades'}">
                <p
                    class:green="{game.menu !== 'upgrades' && hasAvailableUpgrades}"
                >
                    <TrendingUp size={24}/>
                </p>
            </button>
        {/if}
        {#if game.showTraining()}
            <button
            class:current="{game.menu === 'library'}"
            aria-current="{game.menu === 'library' ? 'page' : undefined}"
            on:click="{() => game.menu = 'library'}">
                <p
                    class:green="{game.menu !== 'library' && nudgeStatTraining}"
                >
                    <Library size={24}/>
                    {#if hasBlockedStudying}
                        <span class="notification-badge">!</span>
                    {/if}
                </p>
            </button>
        {/if}
        {#if game.showMeditation()}
            <button
            class:current="{game.menu === 'meditation'}"
            aria-current="{game.menu === 'meditation' ? 'page' : undefined}"
            on:click="{() => game.menu = 'meditation'}">
                <p><Brain size={24}/></p>
            </button>
        {/if}
        {#if game.showAdventure()}
            <button
            class:current="{game.menu === 'adventure'}"
            aria-current="{game.menu === 'adventure' ? 'page' : undefined}"
            class:goal="{nextGoal === 'adventure' && game.menu !== 'adventure'}"
            class:cue-ring="{nextGoal === 'adventure' && game.menu !== 'adventure'}"
            class:pulse="{pulsingGoal === 'adventure'}"
            on:click="{() => game.menu = 'adventure'}">
                <p
                    class:green="{game.menu !== 'adventure' && isAdventureReadyToProgress}"
                >
                    <Compass size={24}/>
                </p>
            </button>
        {/if}
        <button
            class:current="{game.menu === 'journal'}"
            aria-current="{game.menu === 'journal' ? 'page' : undefined}"
            on:click="{() => game.menu = 'journal'}">
            <p>
                <Book size={24}/>
                {#if hasUnreadJournalEntries}
                    <span class="notification-badge journal-badge">{game.getUnreadStoryCount()}</span>
                {/if}
            </p>
        </button>
        <!-- Temporarily hidden until fleshed out
        <button
            class:current="{game.menu === 'help'}"
            aria-current="{game.menu === 'help' ? 'page' : undefined}"
            on:click="{() => game.menu = 'help'}">
            <p><HelpCircle size={24}/></p>
        </button>
        -->
        {#if game.showStats()}
            <button
            class:current="{game.menu === 'stats'}"
            aria-current="{game.menu === 'stats' ? 'page' : undefined}"
            on:click="{() => game.menu = 'stats'}">
                <p><BarChart3 size={24}/></p>
            </button>
        {/if}
        <button
            class:current="{game.menu === 'settings'}"
            aria-current="{game.menu === 'settings' ? 'page' : undefined}"
            on:click="{() => game.menu = 'settings'}">
            <p>
                <Settings size={24}/>
                {#if isNameChangeBlocking}
                    <span class="notification-badge">!</span>
                {:else if hasNameChangeOpportunity}
                    <span class="notification-badge new-badge">!</span>
                {/if}
            </p>
        </button>
        <button
            class:current="{game.menu === 'about'}"
            aria-current="{game.menu === 'about' ? 'page' : undefined}"
            on:click="{() => game.menu = 'about'}">
            <p><Info size={24}/></p>
        </button>
        </div>
    </div>
</div>

<style>
    .navbar {
        display: flex;
        flex-direction: column;
        flex-shrink: 0;
        background-color: var(--bg);
        border-top: 1px solid var(--text);
        width: 100%;
    }

    .menu {
        color: var(--text);
        background-color: var(--bg);
        font-family: JetBrains Mono, monospace;
        font-weight: 400;
        /* Gestures are handled in JS (elastic-scroll): no native horizontal panning */
        overflow: hidden;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        /* Room above for the next-goal ring (up to 6px) so the scroller doesn't clip it */
        padding: 4px 0 0;
        transition: color 1s cubic-bezier(0,.5,0,1), background-color 1s cubic-bezier(0,.5,0,1);
    }

    /* The track is what moves. At least as wide as the nav so the spacers can centre it */
    .track {
        display: flex;
        align-items: center;
        flex-flow: row nowrap;
        position: relative;
        width: max-content;
        min-width: 100%;
        will-change: transform;
    }

    /* Spacers at both ends: auto margins centre the row while it fits, and give 6px
       of edge room once it overflows */
    .track::before,
    .track::after {
        content: '';
        flex: 0 0 6px;
        margin: auto;
    }

    .menu.more-left {
        -webkit-mask-image: linear-gradient(to right, transparent, #000 2rem);
        mask-image: linear-gradient(to right, transparent, #000 2rem);
    }

    .menu.more-right {
        -webkit-mask-image: linear-gradient(to left, transparent, #000 2rem);
        mask-image: linear-gradient(to left, transparent, #000 2rem);
    }

    .menu.more-left.more-right {
        -webkit-mask-image: linear-gradient(to right, transparent, #000 2rem, #000 calc(100% - 2rem), transparent);
        mask-image: linear-gradient(to right, transparent, #000 2rem, #000 calc(100% - 2rem), transparent);
    }

    .menu button {
        flex-shrink: 0;
        color: var(--text);
        background-color: var(--alt-bg);
        font-size: 1.2em;
        font-family: JetBrains Mono, monospace;
        font-weight: 400;
        margin: 2px 2px 4px;
        padding: 5px 10px;
        max-width: 55px;
        min-width: 50px;
        min-height: 50px;
        display: inline-flex;
        justify-content: center;
        align-items: center;
        transition: color 1s cubic-bezier(0,.5,0,1), background-color 1s cubic-bezier(0,.5,0,1);
        border: 2px solid var(--text);
        border-radius: 5px;
    }

    .page-name {
        color: var(--text);
        background-color: var(--bg);
        font-family: JetBrains Mono, monospace;
        font-weight: 300;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.5rem;
        transition: color 1s cubic-bezier(0,.5,0,1), background-color 1s cubic-bezier(0,.5,0,1);
    }

    @media (max-height: 760px) {
        .page-name {
            padding: 0.25rem;
        }
    }

    .page-name span {
        font-size: 1em;
        opacity: 0.8;
    }

    p {
        padding: 0px 0px;
        margin: 4px 2px;
        position: relative;
    }

    /* Neutral "you are here" marker: bar + aria-current, no cue colour. Instant, not the 1s theme fade. */
    .menu button.current {
        position: relative;
        transition: none;
    }

    .menu button.current::after {
        content: '';
        position: absolute;
        left: 4px;
        right: 4px;
        bottom: 1px;
        height: 3px;
        border-radius: 2px;
        background-color: var(--text);
    }

    /* Next goal: accent ring (.pulse / .cue-ring come from app.css) */
    .menu button.goal {
        --pulse-color: var(--accent);
    }

    .green {
        color: var(--green);
        font-weight: 700;
        transition: color 1s cubic-bezier(0,.5,0,1), background-color 1s cubic-bezier(0,.5,0,1);
    }

    .notification-badge {
        position: absolute;
        top: -6px;
        right: -6px;
        width: 16px;
        height: 16px;
        background-color: var(--yellow);
        color: var(--bg);
        border-radius: 50%;
        font-size: 0.65rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid var(--bg);
    }

    /* Blue = something new to read (journal entries, name-change opportunity) */
    .journal-badge,
    .new-badge {
        background-color: var(--blue);
        color: var(--bg);
    }

</style>
