<!--
	Everyone with a save from before format 3.0 starts over (0028). Up from the first load that finds
	an old save, or an import of one, until the player answers. Nothing is saved
	meanwhile, so closing the tab only brings it back.
-->
<script lang="ts">
	import type { FreshStart } from '#lib/managers/save-manager.ts';
	import { downloadFile } from '#lib/utils/download.ts';

	interface Props {
		old: FreshStart;
		onstart: () => void;
		/** Back to the game an import interrupted */
		oncancel: () => void;
	}

	let { old, onstart, oncancel }: Props = $props();

	function openModal(dialog: HTMLDialogElement) {
		dialog.showModal();
	}

	// Escape can only take the way out that loses nothing
	function escape(event: Event) {
		event.preventDefault();
		if (old.imported) oncancel();
	}
</script>

<!-- The operator's words (0028, 2026-12-30), except the import's own line -->
<dialog aria-labelledby="fresh-start-title" {@attach openModal} oncancel={escape}>
	<h2 id="fresh-start-title">a fresh start</h2>
	<div class="body">
		<p>
			the game plays very differently now, so everyone starts over with this version. you can export
			your old save first, as a keepsake. it can't be continued.
		</p>
		{#if old.credit > 0}
			<p>
				thank you for playing early. when the time comes, you will get a bonus {old.credit} KP. what is
				KP? you'll have to play to find out!
			</p>
		{/if}
		{#if old.imported}
			<p><strong>starting over replaces the game you are playing now.</strong></p>
		{/if}
	</div>
	<div class="buttons">
		{#if old.imported}
			<button type="button" onclick={oncancel}>cancel</button>
		{/if}
		<button type="button" onclick={() => downloadFile(old.raw, 'tomeclicker-old-save.json')}>
			export old save
		</button>
		<button type="button" class="go" onclick={onstart}>start over</button>
	</div>
</dialog>

<style>
	dialog[open] {
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		width: min(30rem, 100% - 2rem);
		max-width: none;
		max-height: calc(100vh / var(--zoom, 1) - 2rem);
		max-height: calc(100dvh / var(--zoom, 1) - 2rem);
		margin: auto;
		padding: 1.5rem;
		border: 2px solid var(--text);
		border-radius: 10px;
		background-color: var(--alt-bg);
		color: var(--text);
		font-family: Lato, sans-serif;
		line-height: 1.5;
	}
	dialog::backdrop {
		background-color: rgba(0, 0, 0, 0.7);
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.3rem;
	}
	.body {
		min-height: 0;
		overflow-y: auto;
	}
	p {
		margin: 0 0 0.75rem;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		flex-shrink: 0;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
	button {
		flex: 1 1 9rem;
		min-height: 2.75rem;
		border: 1px solid var(--text);
		border-radius: 6px;
		padding: 0.5rem 1rem;
		background: var(--bg);
		color: var(--text);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
	}
	.go {
		border-color: var(--green);
		background: var(--green);
		color: var(--alt-bg);
	}
</style>
