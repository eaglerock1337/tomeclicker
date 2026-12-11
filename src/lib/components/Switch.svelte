<script lang="ts">
    export let checked: boolean;
    export let label: string;
    /** Called with the new value when the user toggles. The parent owns the state. */
    export let onchange: (checked: boolean) => void;
</script>

<button class="switch" role="switch" aria-checked={checked} on:click={() => onchange(!checked)}>
    <span class="switch-track" class:on={checked}><span class="switch-thumb"></span></span>
    <span class="switch-label">{label}</span>
</button>

<style>
    .switch {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        min-height: 44px;
        padding: 0 0.25rem;
        background: transparent;
        border: none;
        color: var(--text);
        font-family: inherit;
        font-size: 0.85rem;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    /* Geometry is derived from these vars so the thumb is centred by construction */
    .switch-track {
        --track-w: 44px;
        --track-h: 24px;
        --border: 2px;
        --thumb: 16px;
        --inset: 2px;
        --inner-w: calc(var(--track-w) - 2 * var(--border));
        --travel: calc(var(--inner-w) - var(--thumb) - 2 * var(--inset));

        box-sizing: border-box;
        position: relative;
        flex: 0 0 auto;
        width: var(--track-w);
        height: var(--track-h);
        border: var(--border) solid var(--text);
        border-radius: 999px;
        background-color: color-mix(in srgb, var(--text) 15%, transparent);
        transition:
            background-color 0.2s ease,
            border-color 0.2s ease;
    }

    .switch-track.on {
        background-color: var(--green);
        border-color: var(--green);
    }

    .switch-thumb {
        box-sizing: border-box;
        position: absolute;
        top: var(--inset);
        left: var(--inset);
        width: var(--thumb);
        height: var(--thumb);
        border-radius: 50%;
        background-color: var(--text);
        box-shadow: 0 1px 3px color-mix(in srgb, var(--text) 40%, transparent);
        transition:
            transform 0.2s ease,
            background-color 0.2s ease;
    }

    .switch-track.on .switch-thumb {
        background-color: var(--alt-bg);
        transform: translateX(var(--travel));
    }

    .switch:focus-visible {
        outline: 2px solid var(--blue);
        outline-offset: 2px;
        border-radius: 999px;
    }

    @media (prefers-reduced-motion: reduce) {
        .switch-track,
        .switch-thumb {
            transition: none;
        }
    }
</style>
