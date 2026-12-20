<script lang="ts">
	import type { StatusLineSwitches } from '#lib/config.ts';
	import Switch from '#lib/components/Switch.svelte';

	interface Props {
		switches: StatusLineSwitches;
		/** Called with the whole new set. The parent writes it to the config and re-signals it. */
		onchange: (next: StatusLineSwitches) => void;
	}

	let { switches, onchange }: Props = $props();
</script>

<!-- Shared by Settings and Adventure: both write the one config, so each reflects the other -->
<div class="status-line-switches">
	<Switch
		checked={switches.show}
		label="status line"
		onchange={(v) => onchange({ ...switches, show: v })}
	/>
	<Switch
		checked={switches.hideOnActivePage}
		label="hide on active"
		onchange={(v) => onchange({ ...switches, hideOnActivePage: v })}
	/>
	<Switch
		checked={switches.showIdle}
		label="show idle"
		onchange={(v) => onchange({ ...switches, showIdle: v })}
	/>
</div>

<style>
	.status-line-switches {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.5rem;
		--switch-size: 0.75rem;
		--switch-width: 34px;
		--switch-height: 20px;
		--switch-thumb: 12px;
		align-items: flex-start;
	}
</style>
