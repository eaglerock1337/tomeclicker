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

    .switch-track {
        position: relative;
        flex: 0 0 auto;
        width: 40px;
        height: 22px;
        border: 2px solid var(--text);
        border-radius: 999px;
        transition: background-color 0.2s ease;
    }

    .switch-track.on {
        background-color: var(--green);
        border-color: var(--green);
    }

    .switch-thumb {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background-color: var(--text);
        transition: transform 0.2s ease;
    }

    .switch-track.on .switch-thumb {
        background-color: var(--alt-bg);
        transform: translateX(18px);
    }
</style>
