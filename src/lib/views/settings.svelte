<script lang="ts">
	import { Download, Upload, TriangleAlert, CircleCheck, ChevronDown } from '@lucide/svelte';
	import type { Config, StatusLineSwitches as Switches } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';
	import { getThemeNames, getThemeDisplayName } from '#lib/constants/themes.ts';
	import { STORY_POPUPS, type StoryPopups } from '#lib/managers/story-manager.ts';
	import { NUMBER_NOTATIONS, type NumberNotation } from '#lib/utils/format.ts';

	/** 12,345,678 in each notation. Static, so the example can't lag the setting. */
	const NOTATION_EXAMPLES: Record<NumberNotation, string> = {
		suffix: '12.3M',
		'suffix-long': '12.3 million',
		scientific: '1.2e7',
		engineering: '12.3e6'
	};
	const NOTATION_LABELS: Record<NumberNotation, string> = {
		suffix: 'short suffix',
		'suffix-long': 'long suffix',
		scientific: 'scientific',
		engineering: 'engineering'
	};
	const STORY_POPUP_LABELS: Record<StoryPopups, string> = {
		all: 'show all',
		new: 'new only',
		none: 'none'
	};
	import { downloadFile } from '#lib/utils/download.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import StatusLineSwitches from '#lib/components/StatusLineSwitches.svelte';

	interface Props {
		game: Game;
		config: Config;
	}

	let { game = $bindable(), config = $bindable() }: Props = $props();

	const availableThemes = getThemeNames();

	// The same green as the Settings nav badge (0003)
	const nameOffered = $derived(game.nameChangeCue() === 'green');

	// The theme step before adventure (0035): opening the list is enough, so keeping the current one counts
	const themeWanted = $derived(game.themeWanted());
	let themeSelect = $state<HTMLSelectElement>();
	function seeThemes() {
		if (config.hints.themeSeen) return;
		config.hints = { ...config.hints, themeSeen: true };
		config = config; // Force Svelte reactivity (page persists it)
		game.themeSeen = true;
		game = game;
	}

	// Name change state
	let newName = $state(game.name);

	// While a name or a theme is wanted, open on its box, and go on to the theme once the name is
	// saved, so one trip does both (operator, 2026-12-31): on a phone one can be off the screen
	let nameInput = $state<HTMLInputElement>();
	const wantedStep = $derived(nameOffered ? 'name' : themeWanted ? 'theme' : null);
	$effect(() => {
		const wanted = wantedStep === 'name' ? nameInput : wantedStep === 'theme' ? themeSelect : null;
		wanted?.scrollIntoView?.({ block: 'center' });
	});

	// Save management state
	let importText = $state('');
	let message = $state('');
	let messageType = $state<'success' | 'warning' | 'error'>('success');
	let showMessage = $state(false);
	let showResetConfirm = $state(false);
	let showFinalReset = $state(false);
	let showSettingsResetConfirm = $state(false);

	// Which cards are open. Component-local on purpose: not persisted, so nothing to migrate.
	let open = $state({ display: true, numbers: true, save: true, gameplay: true, danger: true });
	// Shown inside the save card too, so a failed import is seen without scrolling to the top
	let importError = $state('');

	// Read-only save details. Migration history and storage keys stay hidden until real
	// save management (0010) (operator, 2026-12-13).
	const saveInfo = $derived(game.getSaveInfo());
	const saveProblem = $derived(game.saveProblem);
	const oldSave = $derived(game.getOldSave());

	// Game isn't reactive on its own, so poll the last-saved time while this page is open
	let lastSavedAt = $state<number | null>(game.lastSavedAt);
	$effect(() => {
		const id = setInterval(() => (lastSavedAt = game.lastSavedAt), 1000);
		return () => clearInterval(id);
	});

	function showMessageFor(msg: string, type: 'success' | 'warning' | 'error', duration = 3000) {
		message = msg;
		messageType = type;
		showMessage = true;
		setTimeout(() => {
			showMessage = false;
		}, duration);
	}

	async function exportSaveData() {
		let saveData: string;
		try {
			saveData = game.exportSave();
			downloadFile(saveData, 'tomeclicker-save.json');
		} catch {
			showMessageFor('failed to export save.', 'error');
			return;
		}
		// The clipboard can be missing or refused, and the file is already on its way
		try {
			await navigator.clipboard.writeText(saveData);
			showMessageFor('save exported and copied to clipboard.', 'success');
		} catch {
			showMessageFor("save exported as a file, but it couldn't be copied.", 'warning');
		}
	}

	/** The import is from before save 3.0: the page's notice takes over (0028) */
	function askFreshStart() {
		importText = '';
		game = game; // Force reactivity
	}

	function failImport(msg: string) {
		importError = msg;
		open.save = true; // A card collapsed since the attempt must not hide the error
		showMessageFor(msg, 'error');
	}

	function importSave() {
		importError = '';
		if (!importText.trim()) {
			failImport('please paste save data first.');
			return;
		}

		const result = game.importSave(importText.trim());
		if (result.freshStart) return askFreshStart();

		if (result.success) {
			showMessageFor(
				result.warning || 'save imported successfully.',
				result.warning ? 'warning' : 'success'
			);
			importText = '';
			game = game; // Force reactivity to update UI
			game.autoSave(); // Auto-save after successful import
		} else {
			failImport(result.error || 'failed to import save.');
		}
	}

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		importError = '';

		if (!file) {
			return;
		}

		const reader = new FileReader();
		reader.onload = (e) => {
			const content = e.target?.result as string;
			if (content) {
				const result = game.importSave(content.trim());
				if (result.freshStart) return askFreshStart();

				if (result.success) {
					showMessageFor(
						result.warning || 'save file imported successfully.',
						result.warning ? 'warning' : 'success'
					);
					game = game; // Force reactivity to update UI
					game.autoSave(); // Auto-save after successful import
				} else {
					failImport(result.error || 'failed to import save file.');
				}
			}
		};
		reader.onerror = () => {
			failImport('failed to read file.');
		};
		reader.readAsText(file);

		// Clear the input so the same file can be selected again
		target.value = '';
	}

	function openModal(dialog: HTMLDialogElement) {
		dialog.showModal();
	}

	function confirmHardReset() {
		showResetConfirm = true;
	}

	// The second, separate check (operator, 2026-12-27)
	function askOnceMore() {
		showResetConfirm = false;
		showFinalReset = true;
	}

	function cancelReset() {
		showResetConfirm = false;
		showFinalReset = false;
	}

	function performHardReset() {
		try {
			// The game's hard reset removes every save key (and nothing else)
			game.hardReset(false); // Don't preserve name

			// As on a first visit (operator, 2026-12-31): tips, notices and settings are config, not save
			config.resetToDefaults();
			config = config; // Force Svelte reactivity

			// Force Svelte reactivity
			game = game;

			showFinalReset = false;
			showMessageFor('game has been completely reset.', 'success');
		} catch {
			showMessageFor('failed to reset game.', 'error');
		}
	}

	function confirmSettingsReset() {
		showSettingsResetConfirm = true;
	}

	function cancelSettingsReset() {
		showSettingsResetConfirm = false;
	}

	// Settings only: the game save is not touched, and nothing here removes it
	function performSettingsReset() {
		config.resetToDefaults();
		config = config; // Force Svelte reactivity
		showSettingsResetConfirm = false;
		showMessageFor('settings reset to their defaults.', 'success');
	}

	function showTipsAgain() {
		config.resetHints();
		config.saveToLocalStorage();
		config = config; // Force Svelte reactivity
		showMessageFor('tips will show again.', 'success');
	}

	function setStatusLine(next: Switches) {
		config.statusLineSwitches = next;
		config = config; // Force Svelte reactivity (root persists it, header and Adventure follow)
	}

	function handleNameChange() {
		const trimmedName = newName.trim();
		if (!trimmedName || trimmedName === game.name) {
			showMessageFor('please enter a different name.', 'error');
			return;
		}

		// Change the name (this will trigger story event and dismiss badge)
		game.changePlayerName(trimmedName);

		// Force reactivity immediately after name change
		game = game;

		// Check for story unlocks (this marks ch1-name-set as unlocked in the journal if conditions are met)
		game.checkStoryUnlocks();

		// Save the state
		game.autoSave();

		// Force reactivity again after story check
		game = game;

		// Verify the story was unlocked and show it
		const nameSetStory = game.getStoryEntry('ch1-name-set');

		if (nameSetStory && nameSetStory.unlocked) {
			// Manually show the story modal
			if (typeof window !== 'undefined' && window.showStory) {
				window.showStory('ch1-name-set');
			}
		}

		showMessageFor('name changed successfully.', 'success');
	}
</script>

{#snippet cardHead(key: keyof typeof open, title: string)}
	<!-- A disclosure: the heading holds the one button, so the cards are navigable by heading and
	     the button is keyboard operable (Enter and Space) -->
	<h2>
		<button
			type="button"
			class="card-toggle"
			aria-expanded={open[key]}
			aria-controls="card-{key}"
			onclick={() => (open[key] = !open[key])}
		>
			<span>{title}</span>
			{#if key === 'gameplay' && nameOffered}
				<span class="head-mark" role="img" aria-label="name can be changed">!</span>
			{:else if key === 'display' && themeWanted}
				<span class="head-mark" role="img" aria-label="choose a color theme">!</span>
			{/if}
			<span class="chevron" class:open={open[key]} aria-hidden="true">
				<ChevronDown size={20} />
			</span>
		</button>
	</h2>
{/snippet}

<ViewLayout title="settings" width="dashboard">
	{#if showMessage}
		<div class="message {messageType}">
			{#if messageType === 'success'}
				<CircleCheck size={20} />
			{:else if messageType === 'warning'}
				<TriangleAlert size={20} />
			{:else}
				<TriangleAlert size={20} />
			{/if}
			{message}
		</div>
	{/if}

	{#if saveProblem}
		<!-- The stored save was left untouched and saving is paused (0009 §4, §5) -->
		<section class="settings-card danger-card problem-card">
			<h2>your save could not be loaded</h2>
			<p>{saveProblem.message}</p>
			{#if saveProblem.kind !== 'newer-major'}
				<p>
					your stored save was not changed, and saving is paused so it can't be overwritten. export
					it to keep a copy or send it in, or import a save to carry on.
				</p>
			{/if}
			<button class="export-btn" onclick={exportSaveData}>
				<Download size={20} /> export save
			</button>
		</section>
	{/if}

	<div class="settings-container">
		<div class="settings-column">
			<section class="settings-card" data-cue-box={themeWanted ? 'green' : undefined}>
				{@render cardHead('display', 'display')}
				<div class="card-body" id="card-display" hidden={!open.display}>
					<h3>color theme</h3>
					<!-- Not bind:value: mutating config in place doesn't reach the legacy root page, which
					     applies and saves the theme. Reassign config like the other settings do. -->
					<div class="theme-picker">
						<select
							bind:this={themeSelect}
							id="theme-select"
							class="theme-select"
							class:wanted={themeWanted}
							onfocus={seeThemes}
							onclick={seeThemes}
							value={config.theme}
							onchange={(e) => {
								config.setTheme(e.currentTarget.value);
								config = config; // Force Svelte reactivity
							}}
						>
							{#each availableThemes as themeName (themeName)}
								<option value={themeName}>
									{getThemeDisplayName(themeName)}
								</option>
							{/each}
						</select>
						<ChevronDown size={24} aria-hidden="true" />
					</div>

					<h3>display mode</h3>
					<div class="mode-selector">
						<button
							class="mode-btn"
							class:active={config.displayMode === 'light'}
							onclick={() => {
								config.setDisplayMode('light');
								config = config; // Force Svelte reactivity
							}}
							aria-label="light mode"
						>
							light
						</button>
						<button
							class="mode-btn"
							class:active={config.displayMode === 'system'}
							onclick={() => {
								config.setDisplayMode('system');
								config = config; // Force Svelte reactivity
							}}
							aria-label="system preference"
						>
							system
						</button>
						<button
							class="mode-btn"
							class:active={config.displayMode === 'dark'}
							onclick={() => {
								config.setDisplayMode('dark');
								config = config; // Force Svelte reactivity
							}}
							aria-label="dark mode"
						>
							dark
						</button>
					</div>

					{#if game.showTutorialSetting()}
						<!-- Not before the first retreat: it is how a new player finds the way (0033) -->
						<Switch
							checked={config.tutorialBar}
							label="tutorial bar"
							onchange={(v) => {
								config.tutorialBar = v;
								config = config; // Force Svelte reactivity
							}}
						/>
					{/if}
					{#if game.showProgressLineSetting()}
						<Switch
							checked={config.bigProgressLine}
							label="bigger progress line"
							onchange={(v) => {
								config.bigProgressLine = v;
								config = config; // Force Svelte reactivity
							}}
						/>
					{/if}
					<!-- Same gate as the header's line, so the switches never name it early (0021 §3) -->
					{#if game.adventureRevealed()}
						<StatusLineSwitches switches={config.statusLineSwitches} onchange={setStatusLine} />
					{/if}
				</div>
			</section>
			<section class="settings-card">
				{@render cardHead('numbers', 'number format')}
				<div class="card-body" id="card-numbers" hidden={!open.numbers}>
					<!-- One row per notation, full width: the name on the left, what 12,345,678
					     looks like on the right, so the choice explains itself (operator, 2026-12-14) -->
					<div class="mode-selector notation-selector">
						{#each NUMBER_NOTATIONS as notation (notation)}
							<button
								class="mode-btn notation-btn"
								class:active={config.numberNotation === notation}
								aria-pressed={config.numberNotation === notation}
								onclick={() => {
									config.numberNotation = notation;
									config = config; // Force Svelte reactivity
								}}
								aria-label="{NOTATION_LABELS[notation]} notation"
							>
								<span>{NOTATION_LABELS[notation]}</span>
								<span>{NOTATION_EXAMPLES[notation]}</span>
							</button>
						{/each}
					</div>
				</div>
			</section>
			<section class="settings-card" data-cue-box={nameOffered ? 'green' : undefined}>
				{@render cardHead('gameplay', 'gameplay')}
				<div class="card-body" id="card-gameplay" hidden={!open.gameplay}>
					{#if game.nameChangeUnlocked || game.adventureModeUnlocked}
						<h3>player name</h3>
						<input
							type="text"
							bind:this={nameInput}
							bind:value={newName}
							placeholder="enter your name"
							maxlength="20"
							class="name-input"
							class:name-available={!game.nameChanged}
						/>
						<button
							class="name-save-btn"
							onclick={handleNameChange}
							disabled={!newName.trim() || newName.trim() === game.name}
						>
							save name
						</button>
					{/if}

					<h3>upgrade taps</h3>
					<Switch
						checked={config.tapToBuy}
						label="tap an upgrade to buy it"
						onchange={(v) => {
							config.tapToBuy = v;
							config = config; // Force Svelte reactivity
						}}
					/>
					<Switch
						checked={config.showOwned}
						label="show owned upgrades"
						onchange={(v) => {
							config.showOwned = v;
							config = config; // Force Svelte reactivity
						}}
					/>

					{#if game.showStorySetting()}
						<!-- From the third retreat (0026) -->
						<h3>story pop-ups</h3>
						<div class="mode-selector">
							{#each STORY_POPUPS as choice (choice)}
								<button
									class="mode-btn"
									class:active={config.storyPopups === choice}
									aria-pressed={config.storyPopups === choice}
									onclick={() => {
										config.storyPopups = choice;
										config = config; // Force Svelte reactivity
									}}
								>
									{STORY_POPUP_LABELS[choice]}
								</button>
							{/each}
						</div>
					{/if}

					<h3>tips</h3>
					<button class="name-save-btn" onclick={showTipsAgain}>show tips again</button>
				</div>
			</section>
		</div>
		<div class="settings-column">
			<section class="settings-card">
				{@render cardHead('save', 'save')}
				<div class="card-body" id="card-save" hidden={!open.save}>
					<h3>export save</h3>
					<p class="description">download your save file to backup or transfer between devices.</p>
					<button class="export-btn" onclick={exportSaveData}>
						<Download size={20} /> export save
					</button>
					{#if oldSave}
						<h3>old save</h3>
						<p class="description">
							your save from before the fresh start, as a keepsake. it can't be continued.
						</p>
						<button
							class="export-btn"
							onclick={() => downloadFile(oldSave, 'tomeclicker-old-save.json')}
						>
							<Download size={20} /> export old save
						</button>
					{/if}
					<h3>save details</h3>
					<div class="save-info stacked">
						<div class="info-row">
							<span class="label">save version:</span>
							<span class="value">{saveInfo.saveVersion}</span>
						</div>
						<div class="info-row">
							<span class="label">game version:</span>
							<span class="value">{saveInfo.appVersion}</span>
						</div>
						<div class="info-row">
							<span class="label">started on:</span>
							<span class="value">
								{saveInfo.firstVersion.appVersion}{saveInfo.firstVersion.exact ? '' : ' or earlier'}
							</span>
						</div>
						{#if game.lastSaveError}
							<div class="info-row">
								<span class="label">last save failed:</span>
								<span class="value">{game.lastSaveError}</span>
							</div>
						{/if}
						<div class="info-row">
							<span class="label">saved:</span>
							<span class="value">
								{lastSavedAt ? new Date(lastSavedAt).toLocaleString() : 'never'}
							</span>
						</div>
						<div class="info-row">
							<span class="label">character:</span>
							<span class="value">{game.name}</span>
						</div>
						<!-- Saves have no names of their own until profiles (0010); the storage key is it -->
						<div class="info-row">
							<span class="label">storage key:</span>
							<span class="value">{saveInfo.liveKey}</span>
						</div>
					</div>
					<h3>import save</h3>
					<p>upload a save file or paste save data below.</p>

					<!-- File upload option -->
					<input
						type="file"
						accept=".json,application/json"
						onchange={handleFileSelect}
						style="display: none;"
						id="save-file-input"
					/>
					<label for="save-file-input" class="file-upload-label">
						<Upload size={20} /> select save file
					</label>

					<!-- Or paste option -->
					<p class="or-divider"></p>
					<textarea bind:value={importText} placeholder="paste your save data here..." rows="4"
					></textarea>
					<button class="import-btn" onclick={importSave} disabled={!importText.trim()}>
						<Upload size={20} /> import from text
					</button>
					{#if importError}
						<p class="import-error" role="alert">{importError}</p>
					{/if}
				</div>
			</section>
			<section class="settings-card danger-card">
				{@render cardHead('danger', 'danger')}
				<div class="card-body" id="card-danger" hidden={!open.danger}>
					<h3>reset settings</h3>
					<button class="name-save-btn" onclick={confirmSettingsReset}>reset settings</button>
					<h3>hard reset</h3>
					<p>
						permanently delete all game progress and start over as if you had never played. your
						settings go back to their defaults too. every save and backup copy in this browser is
						deleted, so export first if you want one.
					</p>
					<button class="danger-btn" onclick={confirmHardReset}>
						<TriangleAlert size={20} /> hard reset
					</button>
				</div>
			</section>
		</div>
	</div>
	{#if showResetConfirm}
		<dialog
			class="modal"
			aria-labelledby="hard-reset-title"
			{@attach openModal}
			oncancel={cancelReset}
		>
			<h3 id="hard-reset-title">confirm hard reset</h3>
			<div class="modal-body">
				<p>
					this deletes all your progress, with every save and backup copy in this browser. your
					settings go back to their defaults, and every story, tip and notice shows again.
				</p>
				{#if saveProblem}
					<p>
						<strong>your stored save could not be loaded, and this deletes it.</strong>
					</p>
				{/if}
				<p>to keep a copy, use export save first.</p>
				<p><strong>this action cannot be undone.</strong></p>
			</div>
			<div class="modal-buttons">
				<button class="cancel-btn" onclick={cancelReset}>cancel</button>
				<button class="confirm-reset-btn" onclick={askOnceMore}>
					<TriangleAlert size={20} /> confirm reset
				</button>
			</div>
		</dialog>
	{/if}

	{#if showFinalReset}
		<dialog
			class="modal"
			aria-labelledby="final-reset-title"
			{@attach openModal}
			oncancel={cancelReset}
		>
			<h3 id="final-reset-title">are you really sure?</h3>
			<div class="modal-body">
				<p>last chance. everything you've done here is about to be gone for good.</p>
			</div>
			<!-- Swapped, so a double tap on "confirm reset" can't land on the real button -->
			<div class="modal-buttons swapped">
				<button class="cancel-btn" onclick={cancelReset}>never mind</button>
				<button class="confirm-reset-btn" onclick={performHardReset}>
					<TriangleAlert size={20} /> away with you
				</button>
			</div>
		</dialog>
	{/if}

	{#if showSettingsResetConfirm}
		<dialog
			class="modal"
			aria-labelledby="settings-reset-title"
			{@attach openModal}
			oncancel={cancelSettingsReset}
		>
			<h3 id="settings-reset-title">confirm reset settings</h3>
			<div class="modal-body">
				<p>
					this puts your theme, display mode, upgrade taps and tips back to their defaults. your
					save and your progress are not touched.
				</p>
			</div>
			<div class="modal-buttons">
				<button class="cancel-btn" onclick={cancelSettingsReset}>cancel</button>
				<button class="confirm-reset-btn" onclick={performSettingsReset}> confirm reset </button>
			</div>
		</dialog>
	{/if}
</ViewLayout>

<style>
	.settings-card h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0.5rem;
	}
	.card-body > h3:first-child {
		margin-top: 0;
	}
	/* Collapsed bodies stay mounted (aria-controls resolves, import inputs survive) */
	.card-body[hidden] {
		display: none;
	}

	.card-body {
		display: flex;
		flex-direction: column;
		padding-top: 1rem;
	}
	h2 {
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin: 0;
		font-size: 1.2rem;
	}

	/* The whole heading row is the target: 44px tall, no tap flash, no double-tap zoom */
	.settings-card .card-toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 44px;
		margin: 0;
		padding: 0;
		border: none;
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.card-toggle:focus-visible {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
	}

	.chevron {
		display: inline-flex;
		transition: transform 0.2s ease;
	}

	.chevron.open {
		transform: rotate(180deg);
	}

	.import-error {
		color: var(--red);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	.settings-container {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 25rem), 1fr));
		max-width: 70rem;
		margin-inline: auto;
		gap: 1.5rem;
	}
	.settings-column {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.settings-card {
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 1rem 1.5rem;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
	}

	.settings-card p {
		margin: 0.5rem 0;
		opacity: 0.9;
		line-height: 1.5;
		font-size: 0.95rem;
	}

	.description {
		margin-top: 0.5rem;
		font-size: 0.9rem;
	}

	/* Export Card Save Info */

	.save-info {
		background-color: var(--bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 1rem;
		margin-bottom: 1rem;
		font-family: var(--font-data);
		font-size: 0.9rem;
	}

	.info-row {
		display: flex;
		justify-content: space-between;
		margin-bottom: 0.5rem;
		gap: 1rem;
	}

	.info-row:last-child {
		margin-bottom: 0;
	}

	.info-row .label {
		opacity: 0.7;
		flex-shrink: 0;
	}

	/* Label above value, for rows whose values are long (dates, storage keys) */
	.stacked .info-row {
		flex-direction: column;
		gap: 0.15rem;
	}

	.stacked .info-row .value {
		text-align: left;
	}

	.info-row .value {
		text-align: right;
		font-weight: 500;
		word-break: break-word;
	}

	/* Message Display */
	.message {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 1rem;
		border-radius: 10px;
		margin-bottom: 1.5rem;
	}

	.message.success {
		background-color: var(--green);
		color: var(--bg);
	}

	.message.warning {
		background-color: var(--yellow);
		color: var(--bg);
	}

	.message.error {
		background-color: var(--red);
		color: var(--bg);
	}

	/* Theme Selector */
	/* Its own arrow: the browser's sits tight against the edge and is easy to miss (operator) */
	.theme-picker {
		position: relative;
	}

	.theme-picker :global(svg) {
		position: absolute;
		right: 0.75rem;
		top: 50%;
		transform: translateY(-50%);
		pointer-events: none;
	}

	.theme-select {
		appearance: none;
		color: var(--text);
		background-color: var(--bg);
		font-family: var(--font-data);
		font-weight: 400;
		font-size: 1rem;
		padding: 0.5rem 3rem 0.5rem 1rem;
		border: 2px solid var(--text);
		border-radius: 10px;
		cursor: pointer;
		transition: all 0.3s ease;
		width: 100%;
		box-sizing: border-box;
	}

	.theme-select.wanted {
		border-color: var(--green);
	}

	.theme-select:hover {
		background-color: var(--alt-bg);
	}

	.theme-select:focus {
		outline: 2px solid var(--blue);
		outline-offset: 2px;
	}

	/* Display Mode Selector */
	.mode-selector {
		display: flex;
		gap: 0.5rem;
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 0.25rem;
		background-color: var(--bg);
	}

	.mode-btn {
		color: var(--text);
		background-color: transparent;
		font-family: var(--font-data);
		font-weight: 400;
		font-size: 0.9rem;
		padding: 0.5rem 0.875rem; /* Adjusted for better proportions */
		border: none;
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.3s ease;
		min-width: 70px;
		line-height: 1; /* Match text size */
		flex: 1; /* Equal width buttons */
	}

	/* Number format: stacked full-width rows instead of three across */
	.notation-selector {
		flex-direction: column;
		gap: 0.25rem;
	}

	.notation-btn {
		display: flex;
		justify-content: space-between;
		text-align: left;
	}

	.mode-btn:hover {
		background-color: var(--alt-bg);
	}

	.mode-btn.active {
		background-color: var(--text);
		color: var(--bg);
		font-weight: 500;
	}

	/* Action Buttons */
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		font-family: var(--font-data);
		font-weight: 400;
		padding: 0.75rem 1rem;
		border: 2px solid;
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.3s ease;
		width: 100%;
		margin-top: auto; /* Push to bottom of card */
	}

	.export-btn {
		background-color: var(--green);
		color: var(--bg);
		border-color: var(--green);
	}

	.export-btn:hover {
		background-color: var(--text);
		border-color: var(--text);
	}

	.import-btn {
		background-color: var(--text);
		color: var(--bg);
		border-color: var(--text);
	}

	.import-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.import-btn:not(:disabled):hover {
		background-color: var(--green);
		border-color: var(--green);
	}

	.file-upload-label {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		font-family: var(--font-data);
		font-weight: 400;
		padding: 0.75rem 1rem;
		border: 2px solid;
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.3s ease;
		width: 100%;
		margin-top: 0.75rem;
		background-color: var(--blue);
		color: var(--bg);
		border-color: var(--blue);
		box-sizing: border-box;
	}

	.file-upload-label:hover {
		background-color: var(--text);
		border-color: var(--text);
	}

	.or-divider {
		margin: 1.5rem 0 0 0;
	}

	textarea {
		width: 100%;
		min-height: 100px;
		padding: 0.75rem;
		font-family: var(--font-data);
		font-size: 0.9em;
		background-color: var(--bg);
		color: var(--text);
		border: 2px solid var(--text);
		border-radius: 8px;
		resize: vertical;
		box-sizing: border-box;
		margin: 0.5rem 0 0.75rem;
	}

	/* The save that failed to load sits above the settings groups */
	.problem-card {
		margin-bottom: 1.5rem;
	}

	.problem-card h2 {
		margin-bottom: 1rem;
	}

	/* Danger Zone */
	.danger-card {
		border-color: var(--red) !important;
	}

	.danger-card h2 {
		color: var(--red);
	}

	.danger-btn {
		background-color: var(--red);
		color: var(--bg);
		border-color: var(--red);
	}

	.danger-btn:hover {
		background-color: var(--text);
		border-color: var(--text);
	}

	/* A native modal dialog: the top layer isn't clipped by the page's scroller,
	   which on iOS cut a fixed overlay off at the header and nav bar. Only the text
	   scrolls, so the buttons always stay on screen */
	.modal[open] {
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		width: min(27.78rem, 100% - 2rem);
		max-width: none;
		max-height: calc(100vh / var(--zoom, 1) - 2rem);
		max-height: calc(100dvh / var(--zoom, 1) - 2rem);
		margin: auto;
		padding: 2rem;
		border: 2px solid var(--red);
		border-radius: 10px;
		background-color: var(--alt-bg);
		color: var(--text);
		text-align: left;
	}

	.modal::backdrop {
		background-color: rgba(0, 0, 0, 0.7);
	}

	.modal-body {
		min-height: 0;
		overflow-y: auto;
	}

	.modal h3 {
		color: var(--red);
		margin-bottom: 1rem;
		font-size: 1.3rem;
		margin-top: 0;
	}

	.modal-buttons {
		display: flex;
		flex-shrink: 0;
		gap: 1rem;
		margin-top: 1rem;
	}

	.modal-buttons.swapped {
		flex-direction: row-reverse;
	}

	.cancel-btn {
		background-color: var(--text);
		color: var(--bg);
		border-color: var(--text);
		flex: 1;
		margin-top: 0;
	}

	.confirm-reset-btn {
		background-color: var(--red);
		color: var(--bg);
		border-color: var(--red);
		flex: 1;
		margin-top: 0;
	}

	.cancel-btn:hover {
		background-color: var(--green);
		border-color: var(--green);
	}

	.confirm-reset-btn:hover {
		background-color: var(--text);
		border-color: var(--text);
	}

	/* Name Change Section */
	.name-input {
		width: 100%;
		padding: 0.5rem 1rem;
		border-radius: 10px;
		border: 2px solid var(--text);
		background: var(--bg);
		color: var(--text);
		font-family: var(--font-data);
		font-size: 1rem;
		transition: all 0.3s ease;
		margin-bottom: 0.5rem;
		box-sizing: border-box;
	}

	.name-input.name-available {
		border-color: var(--green);
		box-shadow: 0 0 10px rgba(16, 185, 129, 0.2);
	}

	/* Neutral: focus is no cue, and green must mean something to do (0003) */
	.name-input:focus {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}

	/* The nav badge's "!", so the boxed card isn't marked by colour alone */
	.head-mark {
		margin-left: auto;
		margin-right: 0.75rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background-color: var(--green);
		color: var(--bg);
		font: 700 0.75rem/1.25rem var(--font-data);
		text-align: center;
	}

	.name-save-btn {
		width: 100%;
		padding: 0.75rem 1rem;
		border-radius: 10px;
		background-color: var(--text);
		color: var(--bg);
		border: 2px solid var(--text);
		font-family: var(--font-data);
		font-weight: 400;
		cursor: pointer;
		transition: all 0.3s ease;
		margin-top: 0; /* Override default button margin */
		margin-bottom: 0.5rem;
	}

	.name-save-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.name-save-btn:not(:disabled):hover {
		background-color: var(--green);
		border-color: var(--green);
		color: white;
	}

	/* Mobile Responsiveness */
	@media (max-width: 768px) {
		.settings-card {
			padding: 0.5rem 1rem 1rem;
		}

		.name-input {
			font-size: 0.9rem;
			padding: 0.4rem 0.75rem;
		}

		.name-save-btn {
			font-size: 0.9rem;
			padding: 0.6rem 0.75rem;
		}

		.theme-select {
			font-size: 0.9rem;
		}

		.mode-selector {
			gap: 0.25rem;
			padding: 0.2rem;
		}

		.mode-btn {
			font-size: 0.85rem;
			padding: 0.4rem 0.5rem; /* Compact but proportional on mobile */
			min-width: 60px;
			line-height: 1;
		}

		.modal[open] {
			padding: 1.5rem;
		}

		.modal-buttons {
			flex-direction: column;
		}

		.modal-buttons.swapped {
			flex-direction: column-reverse;
		}
	}
</style>
