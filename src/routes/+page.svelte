<script lang="ts">
	import { onMount } from 'svelte';

	import { Config } from '#lib/config.ts';
	import { setNumberNotation } from '#lib/utils/format.ts';
	import { Game } from '#lib/game.ts';
	import { tick } from '#lib/game-tick.svelte.ts';

	import Header from '#lib/header.svelte';
	import FreshStartNotice from '#lib/components/FreshStartNotice.svelte';
	import AwayNotice from '#lib/components/AwayNotice.svelte';
	import FirstKillNotice from '#lib/components/FirstKillNotice.svelte';
	import Navbar from '#lib/navbar.svelte';
	import View from '#lib/view.svelte';
	import VersionNotice from '#lib/components/VersionNotice.svelte';
	import TutorialNotice from '#lib/components/TutorialNotice.svelte';
	import StoryModal from '#lib/components/StoryModal.svelte';
	import TabLockOverlay from '#lib/components/TabLockOverlay.svelte';

	import type { StoryEntry } from '#lib/managers/story-manager.ts';
	import { applyDesktopZoom, computeDesktopZoom } from '#lib/utils/desktop-zoom.ts';
	import { createTabLock, type TabLock, type TabLockState } from '#lib/utils/tab-lock.ts';

	import '../app.css';
	import '#lib/styles/themes.css';

	// Config values
	let config = new Config('prussian-blue', 'system');
	let configLoaded = false; // Track if config has been loaded from storage

	// Game values
	let game: Game;
	let bestiaryEntryKey: string | undefined;

	function openBestiaryPickup(key: string) {
		bestiaryEntryKey = key;
		game.menu = 'bestiary';
		game = game;
	}

	function openPage(menu: Game['menu']) {
		game.menu = menu;
		game = game;
	}

	// The banner opens the about page at its early version note
	let showEarlyNote = false;
	function openAbout() {
		showEarlyNote = true;
		game.menu = 'about';
		game = game;
	}

	$: if (game && game.menu !== 'bestiary') bestiaryEntryKey = undefined;
	$: if (game && game.menu !== 'about') showEarlyNote = false;

	// Only one tab plays and saves (utils/tab-lock.ts). A blocked tab is read-only.
	let tabLock: TabLock | undefined;
	let tabState: TabLockState = 'pending';

	// Story modal queue
	let storyQueue: StoryEntry[] = [];
	let currentStory: StoryEntry | null = null;
	// Dev server only: `/?skip-story` keeps story modals from covering screenshots and scripted
	// runs. Entries still unlock and wait unread in the journal.
	const skipStory =
		import.meta.env.DEV &&
		typeof location !== 'undefined' &&
		new URLSearchParams(location.search).has('skip-story');

	/**
	 * Check for newly unlocked story entries and add to queue
	 * NOTE: StoryManager now maintains a persistent queue, so we just sync with it
	 */
	function checkStoryUnlocks() {
		if (!game) return;

		const result = game.checkStoryUnlocks();
		if (skipStory) {
			for (const entry of result.newlyUnlocked) game.dismissStoryModal(entry.id);
			return;
		}

		if (result.newlyUnlocked.length > 0) {
			// Replace our queue with the manager's queue (don't append, to avoid duplicates)
			// The manager's queue persists until entries are acknowledged
			storyQueue = result.newlyUnlocked;

			// If no modal is currently showing, show the first one
			if (!currentStory && storyQueue.length > 0) {
				showNextStory();
			}
		} else if (currentStory === null && result.newlyUnlocked.length === 0) {
			// Queue is empty, clear our local queue too
			storyQueue = [];
		}
	}

	/**
	 * Show the next story in the queue
	 */
	function showNextStory() {
		if (storyQueue.length === 0) {
			currentStory = null;
			return;
		}

		// Pop the first entry from the queue
		const [next, ...remaining] = storyQueue;
		currentStory = next;
		storyQueue = remaining;
	}

	/**
	 * Handle story modal dismissal (player clicked "Add to Journal")
	 * Removes from modal queue but keeps entry unread in journal
	 */
	function handleStoryDismiss(entryId: string) {
		if (!game) return;

		// Dismiss from modal queue (doesn't acknowledge - stays unread in journal)
		game.dismissStoryModal(entryId);

		// Clear current story immediately for reactivity
		currentStory = null;

		// Remove from local queue as well
		storyQueue = storyQueue.filter((entry) => entry.id !== entryId);

		// Show next story in queue (or keep modal hidden)
		if (storyQueue.length > 0) {
			showNextStory();
		}
	}

	// The fresh start notice (0028): a new game, which re-teaches like a hard reset does
	function startOver() {
		game.startOver();
		config.resetHints();
		config = config; // Force reactivity (and the config save below)
		currentStory = null;
		storyQueue = [];
		game = game;
	}

	function keepCurrentGame() {
		game.keepCurrentGame();
		game = game;
	}

	onMount(() => {
		// Zoom the 1920 layout up on larger windows (see utils/desktop-zoom.ts)
		const finePointer = window.matchMedia?.('(pointer: fine)');
		const updateZoom = () =>
			applyDesktopZoom(
				document.documentElement,
				computeDesktopZoom(window.innerWidth, window.innerHeight, finePointer?.matches ?? true)
			);
		updateZoom();
		window.addEventListener('resize', updateZoom);

		// Load saved config
		config.loadFromLocalStorage();
		configLoaded = true; // Mark as loaded
		config = config; // Force reactivity

		// Listen for system preference changes
		if (window.matchMedia) {
			const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
			const handleChange = () => {
				// Force reactivity when system preference changes
				if (config.displayMode === 'system') {
					config = config; // Trigger Svelte reactivity
				}
			};

			// Modern browsers
			if (mediaQuery.addEventListener) {
				mediaQuery.addEventListener('change', handleChange);
			} else {
				// Older browsers
				mediaQuery.addListener(handleChange);
			}
		}
		game = new Game();

		// Nothing writes until this tab holds the lock; the lock's first answer
		// (below) lifts the pause. Config pauses too, since it shares the origin.
		game.setSavePaused(true);
		config.writesPaused = true;

		// Expose game to console for debugging (development only)
		if (import.meta.env.DEV) {
			window.game = game;
			window.checkStoryUnlocks = checkStoryUnlocks;
			window.showStory = (entryId: string) => {
				const entry = game.getStoryEntry(entryId);
				if (entry && !skipStory) {
					currentStory = entry;
				}
			};
		}

		let loadedOnce = false;
		const loadSave = () => {
			game.loadFromLocalStorage();
			loadedOnce = true;
			game = game; // Force reactivity
			tick.bump(); // Runes bridge (0011 §1); outlives the Game swap above
		};

		tabLock = createTabLock((state) => {
			tabState = state;
			const writer = state === 'active';
			if (writer && loadedOnce) {
				// This tab was blocked and only read the save. Start from a fresh game,
				// not the stale one in memory: if the other tab hard-reset (or never
				// saved), loading finds nothing and the old state would be written back.
				game = new Game();
				// Story the old game queued while blocked belongs to it, not the new one
				currentStory = null;
				storyQueue = [];
				if (import.meta.env.DEV) window.game = game;
			}
			game.setSavePaused(!writer);
			config.writesPaused = !writer;
			if (writer) {
				// This tab's memory may be stale, since another tab saved since it
				// loaded; take what is stored before the first tick or save
				config.loadFromLocalStorage();
				config = config; // Force reactivity (and the config save below)
				loadSave();
			} else if (state === 'blocked' && !loadedOnce) {
				// Read-only view of the stored save behind the overlay
				loadSave();
			}
		});

		// Load saved data
		setTimeout(() => tabLock?.start(), 100);

		const autosave = () => {
			if (game && tabLock?.canWrite) {
				game.autoSave();
			}
		};

		// Set up autosave every 15 seconds
		const autosaveInterval = setInterval(autosave, 15000);

		// Closing or leaving the tab saves too, so the seconds since the last save
		// aren't lost. pagehide covers a close that doesn't report the tab as hidden.
		const onVisibility = () => {
			if (document.visibilityState === 'hidden') autosave();
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('pagehide', autosave);

		// Set up idle action updates every 100ms
		const idleUpdateInterval = setInterval(() => {
			// Nothing plays behind the fresh start notice
			if (game && tabLock?.canWrite && !game.freshStart) {
				game.updateIdleActions();
				game = game; // Force Svelte reactivity
				tick.bump(); // Runes bridge (0011 §1), next to the legacy invalidation

				// Check for story unlocks
				checkStoryUnlocks();
			}
		}, 100);

		// Cleanup on component destroy
		return () => {
			window.removeEventListener('resize', updateZoom);
			clearInterval(autosaveInterval);
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('pagehide', autosave);
			clearInterval(idleUpdateInterval);
		};
	});

	// The formatters read the notation from module state; keep it in step with the config
	$: if (config) {
		setNumberNotation(config.numberNotation);
	}

	// The Game reads auto-retry from its own field (it isn't saved); keep it in step with the
	// config, and set it on a fresh Game too. Guarded: `game = game` fires this every tick.
	$: if (game && config && game.autoRetry !== config.autoRetry) {
		game.autoRetry = config.autoRetry;
	}

	// The "research when training ends" switch, the same way
	$: if (game && config && game.autoResearch !== config.autoResearch) {
		game.autoResearch = config.autoResearch;
	}

	// Whether the theme list was opened (0035), the same way
	$: if (game && config && game.themeSeen !== !!config.hints.themeSeen) {
		game.themeSeen = !!config.hints.themeSeen;
	}

	// Auto-farm's preferred area, the same way
	$: if (game && config && game.farmArea !== config.farmArea) {
		game.farmArea = config.farmArea;
	}

	// The story pop-ups setting, the same way
	$: if (game && config && game.storyPopups !== config.storyPopups) {
		game.storyPopups = config.storyPopups;
	}

	// Color theme - reactive to config changes
	$: theme = config ? config.getTheme() : '';

	// Auto-save config whenever theme or displayMode changes (but only after initial load)
	$: if (config && configLoaded && typeof localStorage !== 'undefined') {
		// Reference the properties to make this reactive to their changes
		/* eslint-disable @typescript-eslint/no-unused-expressions -- legacy $: dependency tracking; goes away with runes (0011) */
		config.theme;
		config.displayMode;
		config.tapToBuy;
		config.autoRetry;
		config.autoResearch;
		config.farmArea;
		config.storyPopups;
		config.showOwned;
		config.numberNotation;
		config.statusLineSwitches;
		config.tutorialBar;
		config.bigProgressLine;
		/* eslint-enable @typescript-eslint/no-unused-expressions */
		config.saveToLocalStorage();
	}
</script>

<!-- For the play log's time at the game (0036) -->
<svelte:window on:pointerdown={() => game?.noteInput()} on:keydown={() => game?.noteInput()} />

<svelte:head>
	<title>tomeclicker</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&family=JetBrains+Mono:wght@300;400;700&family=Lato:wght@100;300;400;700&family=Tangerine&display=swap"
		rel="stylesheet"
	/>
	<meta property="og:type" content="website" />
	<meta property="og:title" content="TomeClicker" />
	<meta property="og:image" content="https://tomeclicker.marks.dev/og-image.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta property="og:description" content="An incremental RPG clicker game that grows on you." />
	<meta name="description" content="An incremental RPG clicker game that grows on you." />
	<meta
		name="viewport"
		content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
	/>
</svelte:head>

<div class="app {theme}">
	<!-- display: contents keeps the flex layout; inert takes the game out of reach of
	     keyboard and screen readers while another tab owns the save -->
	<div class="game-layer" inert={tabState !== 'active'}>
		{#if game}
			{#if game.showHeader()}
				<Header
					{game}
					switches={config.statusLineSwitches}
					tutorial={config.tutorialBar}
					bigLine={config.bigProgressLine}
					onopen={openPage}
				/>
			{/if}
			<AwayNotice {game} />
			<!-- These two open pages, and only the menu leads back from one (0026: a retreat hides it) -->
			{#if game.showMenu()}
				<FirstKillNotice {game} onopen={openBestiaryPickup} />
				<VersionNotice {game} {config} onopen={openAbout} />
				<TutorialNotice {game} {config} onopen={() => openPage('settings')} />
			{/if}
			<main class="main-content">
				<View bind:game bind:config {bestiaryEntryKey} {showEarlyNote} />
			</main>
			{#if game.showMenu()}
				<footer class="footer">
					<Navbar bind:config bind:game />
				</footer>
			{/if}
		{:else}
			<div class="loading">
				<h1>loading tomeclicker...</h1>
			</div>
		{/if}

		<!-- Story Modal (overlays everything) -->
		{#if currentStory && game}
			<!-- Keyed: a queued entry gets a fresh modal (its own delay and cutscene lines) -->
			{#key currentStory.id}
				<StoryModal
					entry={currentStory}
					playerName={game.name}
					repeatDelay={game.getStoryRepeatDelay()}
					onAcknowledge={handleStoryDismiss}
				/>
			{/key}
		{/if}
	</div>

	{#if tabState === 'active' && game?.freshStart}
		<FreshStartNotice old={game.freshStart} onstart={startOver} oncancel={keepCurrentGame} />
	{/if}

	{#if tabState === 'blocked'}
		<TabLockOverlay />
	{/if}
</div>

<style>
	/* Root font size lives in src/app.css */
	:root {
		background-color: #28262cff;
	}

	:global(html, body) {
		margin: 0;
		padding: 0;
		height: 100%;
		width: 100%;
		/* Ticking numbers keep a fixed digit width in any font (0020 §6) */
		font-variant-numeric: tabular-nums;
		position: fixed;
		/* Prevent any scrolling on html/body */
		overflow: hidden;
		/* Prevent overscroll/rubber-band effect and pull-to-refresh */
		overscroll-behavior: none;
		/* Prevent double-tap zoom while allowing pinch-zoom */
		touch-action: manipulation;
		/* Enable momentum scrolling on iOS */
		-webkit-overflow-scrolling: touch;
	}

	.app {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		/* Divided by --zoom: CSS zoom multiplies viewport units, so a zoomed 100dvh
		   would overflow the window (utils/desktop-zoom.ts) */
		height: calc(100vh / var(--zoom, 1));
		height: calc(100dvh / var(--zoom, 1)); /* Dynamic viewport height for mobile */
		width: calc(100vw / var(--zoom, 1));
		width: calc(100dvw / var(--zoom, 1)); /* Dynamic viewport width for mobile */
		max-width: calc(100vw / var(--zoom, 1));
		max-height: calc(100vh / var(--zoom, 1));
		max-height: calc(100dvh / var(--zoom, 1));
		overflow: hidden;
		/* Prevent overscroll/rubber-band effect */
		overscroll-behavior: none;
	}

	.game-layer {
		display: contents;
	}

	.main-content {
		flex: 1;
		overflow-y: auto;
		overflow-x: hidden;
		/* Safe area padding for mobile devices */
		padding-bottom: env(safe-area-inset-bottom, 0);
		/* Enable momentum scrolling on iOS */
		-webkit-overflow-scrolling: touch;
	}

	.footer {
		flex-shrink: 0;
		/* Ensure footer stays above device UI on mobile */
		padding-bottom: env(safe-area-inset-bottom, 0);
		position: relative;
		z-index: 100;
	}

	.loading {
		flex: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		color: var(--text);
		font-family: Lato, sans-serif;
		font-weight: 300;
	}

	/* Emphasis is neutral: cue colours mean something, so they aren't decoration */

	:global(em) {
		color: var(--text);
		font-style: italic;
		font-weight: 400;
		transition: color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	:global(strong) {
		color: var(--text);
		font-style: normal;
		font-weight: 700;
		transition: color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	/* Theme definitions moved to src/lib/styles/themes.css */
</style>
