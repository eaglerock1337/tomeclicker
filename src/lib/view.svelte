<script lang="ts">
	import Practice from '#lib/views/practice.svelte';
	import Upgrades from '#lib/views/upgrades.svelte';
	import ApUpgrades from '#lib/views/ap-upgrades.svelte';
	import Knowledge from '#lib/views/knowledge.svelte';
	import Bestiary from '#lib/views/bestiary.svelte';
	import Arsenal from '#lib/views/arsenal.svelte';
	import Library from '#lib/views/library.svelte';
	import Stats from '#lib/views/stats.svelte';
	import Meditation from '#lib/views/meditation.svelte';
	import Adventure from '#lib/views/adventure.svelte';
	import Settings from '#lib/views/settings.svelte';
	import Retreat from '#lib/views/retreat.svelte';
	import Milestones from '#lib/views/milestones.svelte';
	import Journal from '#lib/views/journal.svelte';
	import Notes from '#lib/views/notes.svelte';
	import About from '#lib/views/about.svelte';

	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';

	interface Props {
		config: Config;
		game: Game;
		bestiaryEntryKey?: string;
		showEarlyNote?: boolean;
	}

	// Bindable: this only forwards `bind:` to the pages and the legacy root still binds to it,
	// so every page's `game = game` reaches the root (0011 §4).
	let {
		config = $bindable(),
		game = $bindable(),
		bestiaryEntryKey,
		showEarlyNote
	}: Props = $props();

	// A primitive: the {#key} remounts the page only when the menu changes, not every tick
	const currentMenu = $derived(game?.menu);
</script>

<div class="view">
	{#key currentMenu}
		{#if game && (game.menu === 'practice' || (game.menu === 'retreat' && !game.showRetreat()) || (game.menu === 'knowledge' && !game.showKnowledge()))}
			<Practice bind:config bind:game />
		{:else if game && game.menu === 'upgrades'}
			<Upgrades bind:config bind:game />
		{:else if game && game.menu === 'ap-upgrades'}
			<ApUpgrades bind:config bind:game />
		{:else if game && game.menu === 'knowledge'}
			<Knowledge bind:game />
		{:else if game && game.menu === 'bestiary'}
			<Bestiary bind:game initialEntryKey={bestiaryEntryKey} />
		{:else if game && game.menu === 'arsenal'}
			<Arsenal bind:game />
		{:else if game && game.menu === 'library'}
			<Library bind:game bind:config />
		{:else if game && game.menu === 'stats'}
			<Stats bind:game />
		{:else if game && game.menu === 'meditation'}
			<Meditation bind:game />
		{:else if game && game.menu === 'adventure'}
			<Adventure bind:config bind:game />
		{:else if game && game.menu === 'retreat'}
			<Retreat bind:game />
		{:else if game && game.menu === 'milestones'}
			<Milestones {game} bind:config />
		{:else if game && game.menu === 'journal'}
			<Journal bind:game />
		{:else if game && game.menu === 'settings'}
			<Settings bind:config bind:game />
		{:else if game && game.menu === 'notes'}
			<Notes bind:game />
		{:else if game && game.menu === 'about'}
			<About bind:config bind:game {showEarlyNote} />
		{:else if !game}
			<div class="placeholder">
				<h1>loading...</h1>
			</div>
		{:else}
			<h1>
				???????????????????????????<br />???????????????????????????<br
				/>???????????????????????????<br />???????????????????????????<br
				/>???????????????????????????<br />???????????????????????????
			</h1>
		{/if}
	{/key}
</div>

<style>
	.view {
		display: flex;
		flex-direction: column;
		height: 100%;
		width: 100%;
	}

	.placeholder {
		color: var(--text);
		background-color: var(--bg);
		font-family: var(--font-data);
		text-align: center;
		padding: 2rem;
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	.placeholder h1 {
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin-bottom: 1rem;
	}
</style>
