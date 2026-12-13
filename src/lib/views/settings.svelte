<script lang="ts">
	import { Download, Upload, TriangleAlert, CircleCheck, ChevronDown } from '@lucide/svelte';
	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';
	import { getThemeNames, getThemeDisplayName } from '#lib/constants/themes.ts';
	import ViewLayout from '#lib/components/ViewLayout.svelte';
	import Switch from '#lib/components/Switch.svelte';

	interface Props {
		game: Game;
		config: Config;
	}

	let { game = $bindable(), config = $bindable() }: Props = $props();

	const availableThemes = getThemeNames();

	// Name change state
	let newName = $state(game.name);

	// Save management state
	let importText = $state('');
	let message = $state('');
	let messageType = $state<'success' | 'warning' | 'error'>('success');
	let showMessage = $state(false);
	let showResetConfirm = $state(false);
	let showSettingsResetConfirm = $state(false);

	// Read-only: the save version, its migration history and the pre-migration copy
	const saveInfo = $derived(game.getSaveInfo());
	const saveProblem = $derived(game.saveProblem);

	// Collapsed unless something is wrong; the player can still toggle it either way
	let detailsToggled = $state<boolean | null>(null);
	const detailsOpen = $derived(detailsToggled ?? (!!saveProblem || !!game.lastSaveError));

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

	function exportSaveData() {
		try {
			const saveData = game.exportSave();
			navigator.clipboard.writeText(saveData);
			downloadFile(saveData, 'tomeclicker-save.json');
			showMessageFor('Save exported and copied to clipboard!', 'success');
		} catch {
			showMessageFor('Failed to export save', 'error');
		}
	}

	function downloadFile(content: string, filename: string) {
		const blob = new Blob([content], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}

	function importSave() {
		if (!importText.trim()) {
			showMessageFor('Please paste save data first', 'error');
			return;
		}

		const result = game.importSave(importText.trim());

		if (result.success) {
			showMessageFor(
				result.warning || 'Save imported successfully!',
				result.warning ? 'warning' : 'success'
			);
			importText = '';
			game = game; // Force reactivity to update UI
			game.autoSave(); // Auto-save after successful import
		} else {
			showMessageFor(result.error || 'Failed to import save', 'error');
		}
	}

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];

		if (!file) {
			return;
		}

		const reader = new FileReader();
		reader.onload = (e) => {
			const content = e.target?.result as string;
			if (content) {
				const result = game.importSave(content.trim());

				if (result.success) {
					showMessageFor(
						result.warning || 'Save file imported successfully!',
						result.warning ? 'warning' : 'success'
					);
					game = game; // Force reactivity to update UI
					game.autoSave(); // Auto-save after successful import
				} else {
					showMessageFor(result.error || 'Failed to import save file', 'error');
				}
			}
		};
		reader.onerror = () => {
			showMessageFor('Failed to read file', 'error');
		};
		reader.readAsText(file);

		// Clear the input so the same file can be selected again
		target.value = '';
	}

	function confirmHardReset() {
		showResetConfirm = true;
	}

	function cancelReset() {
		showResetConfirm = false;
	}

	function performHardReset() {
		try {
			// The game's hard reset removes the live save keys (and nothing else)
			game.hardReset(false); // Don't preserve name

			// A fresh game re-teaches: tips are config, not save, so reset them here
			config.resetHints();
			config.saveToLocalStorage();
			config = config; // Force Svelte reactivity

			// Force Svelte reactivity
			game = game;

			showResetConfirm = false;
			showMessageFor('Game has been completely reset!', 'success');
		} catch {
			showMessageFor('Failed to reset game', 'error');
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
		showMessageFor('Settings reset to their defaults', 'success');
	}

	function showTipsAgain() {
		config.resetHints();
		config.saveToLocalStorage();
		config = config; // Force Svelte reactivity
		showMessageFor('Tips will show again', 'success');
	}

	function handleNameChange() {
		const trimmedName = newName.trim();
		if (!trimmedName || trimmedName === game.name) {
			showMessageFor('Please enter a different name', 'error');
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
			if (typeof window !== 'undefined' && (window as any).showStory) {
				(window as any).showStory('ch1-name-set');
			}
		}

		showMessageFor('Name changed successfully!', 'success');
	}
</script>

<ViewLayout title="Settings" maxWidth="66.67rem">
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
					Your stored save was not changed, and saving is paused so it can't be overwritten. Export
					it to keep a copy or send it in, or import a save to carry on.
				</p>
			{/if}
			<button class="export-btn" onclick={exportSaveData}>
				<Download size={20} /> Export Save
			</button>
		</section>
	{/if}

	<div class="settings-container">
		<!-- Left Column: Settings -->
		<div class="settings-column">
			<section class="settings-card">
				{#if game.nameChangeUnlocked}
					<h2>player name</h2>
					<input
						type="text"
						bind:value={newName}
						placeholder="Enter your name"
						maxlength="20"
						class="name-input"
						class:name-available={!game.nameChanged}
					/>
					<button
						class="name-save-btn"
						onclick={handleNameChange}
						disabled={!newName.trim() || newName.trim() === game.name}
					>
						Save Name
					</button>
				{/if}

				<h2 style="margin-top: {game.nameChangeUnlocked ? '1.5rem' : '0'};">color theme</h2>
				<!-- Not bind:value: mutating config in place doesn't reach the legacy root page, which
				     applies and saves the theme. Reassign config like the other settings do. -->
				<select
					id="theme-select"
					class="theme-select"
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

				<h2 style="margin-top: 1.5rem;">upgrade taps</h2>
				<Switch
					checked={config.tapToBuy}
					label="Tap an upgrade to buy it"
					onchange={(v) => {
						config.tapToBuy = v;
						config = config; // Force Svelte reactivity
					}}
				/>
				<Switch
					checked={config.showOwned}
					label="Show owned upgrades"
					onchange={(v) => {
						config.showOwned = v;
						config = config; // Force Svelte reactivity
					}}
				/>

				<h2 style="margin-top: 1.5rem;">tips</h2>
				<button class="name-save-btn" onclick={showTipsAgain}>Show tips again</button>

				<h2 style="margin-top: 1.5rem;">display mode</h2>
				<div class="mode-selector">
					<button
						class="mode-btn"
						class:active={config.displayMode === 'light'}
						onclick={() => {
							config.setDisplayMode('light');
							config = config; // Force Svelte reactivity
						}}
						aria-label="Light mode"
					>
						Light
					</button>
					<button
						class="mode-btn"
						class:active={config.displayMode === 'system'}
						onclick={() => {
							config.setDisplayMode('system');
							config = config; // Force Svelte reactivity
						}}
						aria-label="System preference"
					>
						System
					</button>
					<button
						class="mode-btn"
						class:active={config.displayMode === 'dark'}
						onclick={() => {
							config.setDisplayMode('dark');
							config = config; // Force Svelte reactivity
						}}
						aria-label="Dark mode"
					>
						Dark
					</button>
				</div>

				<h2 style="margin-top: 1.5rem;">reset settings</h2>
				<button class="name-save-btn" onclick={confirmSettingsReset}>Reset settings</button>
			</section>
		</div>

		<!-- Middle Column: Export Save -->
		<div class="settings-column">
			<section class="settings-card export-card">
				<h2>export save</h2>
				<div class="save-info">
					<div class="info-row">
						<span class="label">Last saved:</span>
						<span class="value">
							{lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString() : 'not yet this session'}
						</span>
					</div>
				</div>
				<p class="description">Download your save file to backup or transfer between devices.</p>
				<button class="export-btn" onclick={exportSaveData}>
					<Download size={20} /> Export Save
				</button>
			</section>

			<section class="settings-card export-card">
				<button
					class="details-toggle"
					aria-expanded={detailsOpen}
					aria-controls="save-details"
					onclick={() => (detailsToggled = !detailsOpen)}
				>
					<span>Save details</span>
					<span class="chevron" class:open={detailsOpen}><ChevronDown size={20} /></span>
				</button>
				{#if detailsOpen}
					<div id="save-details" class="details-body">
						<div class="save-info stacked">
							<div class="info-row">
								<span class="label">Save version:</span>
								<span class="value">{saveInfo.saveVersion}</span>
							</div>
							{#if game.lastSaveError}
								<div class="info-row">
									<span class="label">Last save failed:</span>
									<span class="value">{game.lastSaveError}</span>
								</div>
							{/if}
							{#each saveInfo.migrations as migration, i (i)}
								<div class="info-row">
									<span class="label">Converted {migration.from} → {migration.to}:</span>
									<span class="value">
										{new Date(migration.at).toLocaleString()}{migration.appVersion
											? ` (${migration.appVersion})`
											: ''}
									</span>
								</div>
							{/each}
							<div class="info-row">
								<span class="label key">Live save:</span>
								<span class="value">{saveInfo.liveKey}</span>
							</div>
							<!-- Only what this browser actually holds: an absent key is not worth a row -->
							{#each saveInfo.legacySaves.filter((s) => s.exists) as legacy (legacy.key)}
								<div class="info-row">
									<span class="label key">
										{legacy.key} (older format; not read once a 2.0 save exists):
									</span>
									<span class="value">present</span>
								</div>
							{/each}
							{#each saveInfo.premigrationCopies.filter((c) => c.exists) as copy (copy.key)}
								<div class="info-row">
									<span class="label key">{copy.key}:</span>
									<span class="value">kept</span>
								</div>
							{/each}
						</div>
						{#if saveInfo.legacySaves.some((s) => s.exists) || saveInfo.premigrationCopies.some((c) => c.exists)}
							<p class="description">
								A new save format is written under a new key and your old save is left as it was, so
								an older version of the game still finds it. A copy of the original is also kept
								until a hard reset.
							</p>
						{/if}
					</div>
				{/if}
			</section>
		</div>

		<!-- Right Column: Import & Danger Zone -->
		<div class="settings-column">
			<section class="settings-card import-card">
				<h2>import save</h2>
				<p>Upload a save file or paste save data below.</p>

				<!-- File upload option -->
				<input
					type="file"
					accept=".json,application/json"
					onchange={handleFileSelect}
					style="display: none;"
					id="save-file-input"
				/>
				<label for="save-file-input" class="file-upload-label">
					<Upload size={20} /> Select Save File
				</label>

				<!-- Or paste option -->
				<p class="or-divider"></p>
				<textarea bind:value={importText} placeholder="Paste your save data here..." rows="4"
				></textarea>
				<button class="import-btn" onclick={importSave} disabled={!importText.trim()}>
					<Upload size={20} /> Import from Text
				</button>
			</section>

			<section class="settings-card danger-card">
				<h2>danger zone</h2>
				<p>
					Permanently delete all game progress and start over from the beginning. Your settings
					stay. Every save and backup copy in this browser is deleted, so export first if you want
					one.
				</p>
				<button class="danger-btn" onclick={confirmHardReset}>
					<TriangleAlert size={20} /> Hard Reset
				</button>
			</section>
		</div>
	</div>

	{#if showResetConfirm}
		<div class="modal-overlay">
			<div class="modal">
				<h3>Confirm Hard Reset</h3>
				<p>This will permanently delete ALL your progress, including:</p>
				<ul>
					<li>All EXP and levels</li>
					<li>All upgrades</li>
					<li>Every save of every version, and the backup copies of old saves</li>
				</ul>
				{#if saveProblem}
					<p>
						<strong>Your stored save could not be loaded, and this deletes it.</strong>
						Use Export Save at the top of this page first if you want to keep a copy.
					</p>
				{/if}
				<p>
					This deletes the current save and any older-format save and backup copy kept in this
					browser. Your settings are kept, but tips will show again. To keep a copy, use Export Save
					first.
				</p>
				<p><strong>This action cannot be undone!</strong></p>
				<div class="modal-buttons">
					<button class="cancel-btn" onclick={cancelReset}>Cancel</button>
					<button class="confirm-reset-btn" onclick={performHardReset}>
						<TriangleAlert size={20} /> Confirm Reset
					</button>
				</div>
			</div>
		</div>
	{/if}

	{#if showSettingsResetConfirm}
		<div class="modal-overlay">
			<div class="modal">
				<h3>Confirm Reset Settings</h3>
				<p>
					This puts your theme, display mode, upgrade taps and tips back to their defaults. Your
					save and your progress are not touched.
				</p>
				<div class="modal-buttons">
					<button class="cancel-btn" onclick={cancelSettingsReset}>Cancel</button>
					<button class="confirm-reset-btn" onclick={performSettingsReset}> Confirm Reset </button>
				</div>
			</div>
		</div>
	{/if}
</ViewLayout>

<style>
	h2 {
		font-family: Lato, sans-serif;
		font-weight: 300;
		margin-bottom: 1rem;
		font-size: 1.2rem;
	}

	/* 3-Column Layout Container */
	.settings-container {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	/* Desktop: 3 columns side by side */
	@media (min-width: 1024px) {
		.settings-container {
			flex-direction: row;
			align-items: flex-start;
		}

		.settings-column {
			flex: 1;
			min-width: 0; /* Allow flex items to shrink below content size */
		}
	}

	.settings-column {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.settings-card {
		background-color: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 10px;
		padding: 1.5rem;
		display: flex;
		flex-direction: column;
		min-height: 180px;
		transition: all 0.3s ease;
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
	.export-card {
		min-height: auto;
	}

	.save-info {
		background-color: var(--bg);
		border: 1px solid var(--text);
		border-radius: 8px;
		padding: 1rem;
		margin-bottom: 1rem;
		font-family:
			JetBrains Mono,
			monospace;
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

	.info-row .label.key {
		word-break: break-all;
	}

	.info-row .value {
		text-align: right;
		font-weight: 500;
		word-break: break-word;
	}

	/* Save details toggle: a full-width header button */
	.details-toggle {
		justify-content: space-between;
		margin-top: 0;
		background-color: transparent;
		color: var(--text);
		border-color: transparent;
		padding: 0;
		font-size: 1.2rem;
		font-family: Lato, sans-serif;
		font-weight: 300;
	}

	.details-toggle:focus-visible {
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

	.details-body {
		margin-top: 1rem;
	}

	/* Import/Danger cards in right column */
	.import-card {
		flex: 1;
	}

	.danger-card {
		min-height: auto;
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
	.theme-select {
		color: var(--text);
		background-color: var(--bg);
		font-family:
			JetBrains Mono,
			monospace;
		font-weight: 400;
		font-size: 1rem;
		padding: 0.5rem 1rem;
		border: 2px solid var(--text);
		border-radius: 10px;
		cursor: pointer;
		transition: all 0.3s ease;
		min-width: 200px;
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
		font-family:
			JetBrains Mono,
			monospace;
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
		font-family:
			JetBrains Mono,
			monospace;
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
		font-family:
			JetBrains Mono,
			monospace;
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
		font-family:
			JetBrains Mono,
			monospace;
		font-size: 0.9em;
		background-color: var(--bg);
		color: var(--text);
		border: 2px solid var(--text);
		border-radius: 8px;
		resize: vertical;
		box-sizing: border-box;
		margin: 0.5rem 0 0.75rem;
	}

	/* The save that failed to load sits above the three columns */
	.problem-card {
		margin-bottom: 1.5rem;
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

	/* Modal */
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-color: rgba(0, 0, 0, 0.7);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 1000;
	}

	.modal {
		background-color: var(--alt-bg);
		border: 2px solid var(--red);
		border-radius: 10px;
		padding: 2rem;
		max-width: 27.78rem;
		width: 90%;
		text-align: left;
		color: var(--text);
	}

	.modal h3 {
		color: var(--red);
		margin-bottom: 1rem;
		font-size: 1.3rem;
		margin-top: 0;
	}

	.modal ul {
		margin: 1rem 0;
		padding-left: 1.5rem;
	}

	.modal-buttons {
		display: flex;
		gap: 1rem;
		margin-top: 2rem;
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
		font-family:
			JetBrains Mono,
			monospace;
		font-size: 1rem;
		transition: all 0.3s ease;
		margin-bottom: 0.5rem;
		box-sizing: border-box;
	}

	.name-input.name-available {
		border-color: var(--green);
		box-shadow: 0 0 10px rgba(16, 185, 129, 0.2);
	}

	.name-input:focus {
		outline: none;
		border-color: var(--green);
		box-shadow: 0 0 15px rgba(16, 185, 129, 0.3);
	}

	.name-save-btn {
		width: 100%;
		padding: 0.75rem 1rem;
		border-radius: 10px;
		background-color: var(--text);
		color: var(--bg);
		border: 2px solid var(--text);
		font-family:
			JetBrains Mono,
			monospace;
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
			padding: 1rem;
			min-height: 150px;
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

		.modal {
			padding: 1.5rem;
		}

		.modal-buttons {
			flex-direction: column;
		}
	}
</style>
