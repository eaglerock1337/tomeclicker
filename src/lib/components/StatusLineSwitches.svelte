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
		label="show status line"
		onchange={(v) => onchange({ ...switches, show: v })}
	/>
	<Switch
		checked={switches.hideOnActivePage}
		label="hide on the page it is running on"
		onchange={(v) => onchange({ ...switches, hideOnActivePage: v })}
	/>
	<Switch
		checked={switches.showIdle}
		label="show when nothing is running"
		onchange={(v) => onchange({ ...switches, showIdle: v })}
	/>
</div>

<style>
	.status-line-switches {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}
</style>
