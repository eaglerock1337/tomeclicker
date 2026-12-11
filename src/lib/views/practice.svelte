<script module lang="ts">
    // Level baseline for the hold tip's "next level-up" rule. Module scope so it
    // survives remounts: level-ups happen on the Upgrades page while Practice is
    // unmounted. It is set on the first real tap or hold, never at mount, so the
    // save loading after Practice mounts doesn't look like a level-up.
    let tipLevelBaseline: number | null = null;
</script>

<script lang="ts">
    import { MousePointer } from 'lucide-svelte';
    import { onMount } from 'svelte';

    import type { Config } from '$lib/config';
    import { HOLD_CLICK_INTERVAL_MS } from '$lib/constants/game';
    import type { Game } from '$lib/game';
    import {
        createHoldTipState,
        holdTipStep,
        type HoldTipEvent,
        type HoldTipState
    } from '$lib/hints/hold-tip';
    import { createHoldClicker, type HoldState } from '$lib/utils/hold-clicker';

    interface Props {
        game: Game;
        config: Config;
    }

    let { game = $bindable(), config = $bindable() }: Props = $props();

    // At most this many floating crit numbers at once; the oldest is dropped.
    const MAX_CRIT_FLOATS = 4;

    let clickText = $derived(game ? game.updateClickText() : 'Loading...');
    let showCrit = $state(false);
    let critFloats = $state<{ id: number; text: string }[]>([]);
    let nextFloatId = 0;
    let critTimer: ReturnType<typeof setTimeout> | null = null;
    let holdState = $state<HoldState>('idle');

    // Hold tip (design 0003). Runtime state is lazy so it resumes from hints loaded after mount.
    let tipState: HoldTipState | null = null;
    let tipVisible = $state(false);
    let holdStartedAt: number | null = null;

    function sendTip(event: HoldTipEvent) {
        if (!game || !config) return;
        tipState ??= createHoldTipState(config.hints);
        if (tipLevelBaseline === null && event.type !== 'tick' && event.type !== 'levelUp') {
            tipLevelBaseline = game.level;
        }
        const result = holdTipStep(tipState, config.hints, event, {
            studyingUnlocked: game.areAllStatsUnlocked()
        });
        tipState = result.state;
        tipVisible = result.visible;
        if (result.hintsChanged) {
            config.hints = result.hints;
            // The +page auto-save doesn't watch hints, so save here.
            config.saveToLocalStorage();
        }
    }

    function onHoldStateChange(s: HoldState) {
        const prev = holdState;
        holdState = s;
        if (prev === 'idle' && s === 'charging') {
            holdStartedAt = Date.now();
        } else if (s === 'idle' && holdStartedAt !== null) {
            const now = Date.now();
            sendTip({ type: 'hold', at: now, durationMs: now - holdStartedAt });
            holdStartedAt = null;
        }
    }

    $effect(() => {
        const level = game ? game.level : 0;
        if (tipLevelBaseline !== null && level > tipLevelBaseline) {
            tipLevelBaseline = level;
            sendTip({ type: 'levelUp', at: Date.now() });
        }
    });

    function clickMe() {
        if (!game) return;

        // Auto-clicks fire while the hold is 'active'; everything else is a real tap.
        if (holdState !== 'active') sendTip({ type: 'tap', at: Date.now() });

        let clickValue = game.getClickValue();

        // Roll for crit
        const isCrit = Math.random() < game.critChance;
        if (isCrit) {
            clickValue *= (1 + game.critDamage);
            showCrit = true;
            // One timer handle, replaced on each crit, so timers never pile up.
            if (critTimer !== null) clearTimeout(critTimer);
            critTimer = setTimeout(() => {
                showCrit = false;
                critTimer = null;
            }, 300);
            critFloats = [
                ...critFloats,
                { id: nextFloatId++, text: `+${Math.floor(clickValue).toLocaleString()}` }
            ].slice(-MAX_CRIT_FLOATS);
        }

        game.addClickExp(clickValue);
        game = game;
    }

    const hold = createHoldClicker({
        onClick: clickMe,
        onStateChange: onHoldStateChange
    });

    function onPointerDown(e: PointerEvent) {
        if (e.button !== 0) return; // primary button / touch / pen only
        // Keep pointerup/cancel coming to the button even if the finger drifts.
        try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
            // Unsupported or already released; hold still works without capture.
        }
        hold.start();
    }

    function removeFloat(id: number) {
        critFloats = critFloats.filter((f) => f.id !== id);
    }

    onMount(() => {
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') hold.stop();
        };
        document.addEventListener('visibilitychange', onVisibility);
        // Lets an ignored tip expire even when the player does nothing.
        const tipTick = setInterval(() => sendTip({ type: 'tick', at: Date.now() }), 1000);
        return () => {
            clearInterval(tipTick);
            document.removeEventListener('visibilitychange', onVisibility);
            hold.stop();
            if (critTimer !== null) clearTimeout(critTimer);
        };
    });
</script>

<div class="practice-container">
    <div class="thebutton">
        <button
            onclick={hold.click}
            onpointerdown={onPointerDown}
            onpointerup={hold.stop}
            onpointerleave={hold.stop}
            onpointercancel={hold.stop}
            onkeydown={hold.keyDown}
            onkeyup={hold.keyUp}
            onblur={hold.stop}
            oncontextmenu={(e) => e.preventDefault()}
            aria-label="Practice to gain experience points"
        >
            <div class="icon-container">
                {#if showCrit}
                    <div class="crit-text">CRIT!</div>
                {/if}
                <div class="item">
                    <div class="icon-wrap">
                        <svg class="hold-ring" class:charging={holdState === 'charging'} class:active={holdState === 'active'} style="--hold-ms: {HOLD_CLICK_INTERVAL_MS}ms" viewBox="0 0 80 80" aria-hidden="true">
                            <circle cx="40" cy="40" r="36" pathLength="100" />
                        </svg>
                        <MousePointer size={48}/>
                        {#each critFloats as f (f.id)}
                            <div class="crit-float" onanimationend={() => removeFloat(f.id)}>{f.text}</div>
                        {/each}
                    </div>
                    <div class="click-text" class:level-up-available={game.canLevelUp() || game.getAffordableSpecialUpgrade()}>
                        {#if game.canLevelUp()}
                            level up available
                        {:else if game.getAffordableSpecialUpgrade()}
                            check upgrades
                        {:else if tipVisible}
                            hold for steady practice
                        {:else}
                            {clickText}
                        {/if}
                    </div>
                </div>
            </div>
        </button>
    </div>
</div>

<style>
    .practice-container {
        height: 100%;
        width: 100%;
        display: flex;
        flex-direction: column;
        padding: 0;
        box-sizing: border-box;
        /* Prevent any touch gestures from being interpreted as scrolling */
        touch-action: none;
    }

    /* The Button */

    .thebutton {
        flex: 1;
        width: 100%;
    }

    .thebutton button {
        color: var(--text);
        background-color: var(--bg);
        border: none;
        margin: 0;
        padding: 0;
        font-family: JetBrains Mono, monospace;
        font-weight: 400;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        font-size: 1em;
        touch-action: none;
        transition: color 1s cubic-bezier(0,.5,0,1),
                    background-color 1s cubic-bezier(0,.5,0,1);
        /* Prevent text selection during rapid clicking */
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        -khtml-user-select: none;
        -moz-user-select: none;
        -ms-user-select: none;
        user-select: none;
        outline: none;
        border-radius: 0;
        /* Prevent iOS flash on tap */
        -webkit-tap-highlight-color: transparent;
        /* Prevent accidental highlighting */
        -webkit-highlight: none;
    }

    .icon-container {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .item {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 0.5rem;
        transition: scale 0.1s;
    }

    .item:hover {
        scale: 1.05;
    }

    .item:active {
        scale: 0.95;
    }

    .click-text {
        font-family: JetBrains Mono, monospace;
        font-weight: 400;
        font-size: 1em;
        color: var(--text);
        transition: color 0.3s ease;
    }

    .click-text.level-up-available {
        color: var(--green);
        font-weight: 700;
    }

    .crit-text {
        position: absolute;
        top: -60px; /* Fixed offset above icon */
        left: 50%;
        transform: translateX(-50%);
        font-size: 2em;
        font-weight: 700;
        color: var(--yellow);
        text-shadow: 0 0 10px var(--yellow);
        animation: critPulse 0.3s ease-out;
        pointer-events: none;
        white-space: nowrap;
    }

    @keyframes critPulse {
        0% {
            transform: translateX(-50%) scale(0.5);
            opacity: 0;
        }
        50% {
            transform: translateX(-50%) scale(1.2);
            opacity: 1;
        }
        100% {
            transform: translateX(-50%) scale(1);
            opacity: 0;
        }
    }

    .icon-wrap {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 80px;
        height: 80px;
    }

    /* Hold ring: neutral var(--text) because green means "you can act here"
       and this is feedback, not a cue. Fills while charging, solid once auto-clicking. */
    .hold-ring {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
        pointer-events: none;
        opacity: 0;
    }

    .hold-ring circle {
        fill: none;
        stroke: var(--text);
        stroke-width: 3;
        stroke-linecap: round;
        stroke-dasharray: 100;
        stroke-dashoffset: 100;
    }

    .hold-ring.charging {
        opacity: 1;
    }

    .hold-ring.charging circle {
        animation: holdFill var(--hold-ms) linear forwards;
    }

    .hold-ring.active {
        opacity: 1;
    }

    .hold-ring.active circle {
        stroke-dashoffset: 0;
    }

    @keyframes holdFill {
        from { stroke-dashoffset: 100; }
        to { stroke-dashoffset: 0; }
    }

    .crit-float {
        position: absolute;
        top: 0;
        left: 50%;
        transform: translateX(-50%);
        font-weight: 700;
        color: var(--text);
        pointer-events: none;
        white-space: nowrap;
        animation: critFloat 0.8s ease-out forwards;
    }

    @keyframes critFloat {
        from { transform: translate(-50%, 0); opacity: 1; }
        to { transform: translate(-50%, -48px); opacity: 0; }
    }

    @media (prefers-reduced-motion: reduce) {
        .hold-ring.charging circle {
            animation: none;
            stroke-dashoffset: 0;
        }

        .crit-float {
            animation-name: critFade;
        }

        @keyframes critFade {
            from { opacity: 1; }
            to { opacity: 0; }
        }
    }
</style>
