<script lang="ts">
	// Lucide icons (modern replacement for Font Awesome)
	import {
		BarChart3,
		Book,
		Settings,
		Info,
		MousePointer,
		TrendingUp,
		Library,
		Brain,
		Compass,
		House,
		NotebookTabs
	} from '@lucide/svelte';

	import { onMount, tick, untrack } from 'svelte';
	import type { Game } from '#lib/game.ts';
	import { createElasticScroll, type ElasticScrollApi } from '#lib/utils/elastic-scroll.ts';
	import type { MenuView } from '#lib/types/index.ts';
	import { ADVENTURE_STAT_REQUIREMENT } from '#lib/constants/game.ts';

	interface Props {
		game: Game;
	}

	// Bindable: the legacy parent passes `bind:game`, and goTo re-signals it so the page
	// changes at once instead of on the next 100 ms tick (0011 §4).
	let { game = $bindable() }: Props = $props();

	function goTo(view: string) {
		game.menu = view;
		game = game;
	}

	// Each badge is derived from a primitive, so a tick that changes nothing stops here and
	// doesn't touch the DOM (0011 §2). Reading `game` is what ties them to the tick.

	// Check if any unlocked upgrades are affordable or level up is available
	const hasAvailableUpgrades = $derived(game.hasAvailableUpgrades());

	// Check if active studying is blocked (at cap or can't afford)
	const hasBlockedStudying = $derived(game.hasBlockedStudying());

	// First stat training is available but never started: point the player at the Library
	const nudgeStatTraining = $derived(game.shouldNudgeStatTraining());

	// Check if there are unread journal entries
	const hasUnreadJournalEntries = $derived(game.getUnreadStoryCount() > 0);

	// Notes topics unlocked but not yet opened: a blue count, like the Journal's (0004)
	const unreadNotes = $derived(game.showNotes() ? game.getUnreadNotesCount() : 0);

	// Check if name change is blocking progression (yellow badge: needs attention)
	// When adventure is unlocked but name hasn't been set, it's blocking story progression
	const isNameChangeBlocking = $derived(
		game.adventureModeUnlocked && game.nameChangeUnlocked && !game.nameChanged
	);

	// Name change available but not blocking: green badge, something you can do
	// (operator, 2026-12-13, 0003)
	const hasNameChangeOpportunity = $derived(
		game.nameChangeUnlocked && !game.nameChanged && !game.adventureModeUnlocked
	);

	// Adventure unlock clicked, but it waits on a name: yellow, progress has stalled
	// (operator, 2026-12-13, 0003). The Settings badge is the green "act here".
	const isAdventureWaitingOnName = $derived(
		game.adventureUnlockAttempted && !game.nameChanged && !game.adventureModeUnlocked
	);

	// Check if adventure is ready to progress (green badge)
	// Ready when stats are met but adventure is not yet unlocked
	const isAdventureReadyToProgress = $derived(
		game.stats.strength >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.agility >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.willpower >= ADVENTURE_STAT_REQUIREMENT &&
			game.stats.endurance >= ADVENTURE_STAT_REQUIREMENT &&
			!game.adventureModeUnlocked
	);

	// Next-goal cue (design 0003): one page the game wants you to head for.
	const nextGoal = $derived(game.nextGoal());
	// The current page as a primitive, so the effects below re-run only when it changes
	const currentMenu = $derived(game.menu);

	// The ring pulses (3 cycles) on load and when a goal first appears, then settles to
	// the steady .cue-ring. Visiting the target ends the pulse for that goal.
	let lastGoal: MenuView | null | undefined = undefined; // plain: only the effect below reads it
	let pulsingGoal = $state<MenuView | null>(null);
	// Depends on two primitives, so it runs on a goal or page change, not every tick
	$effect.pre(() => {
		if (nextGoal !== lastGoal) {
			lastGoal = nextGoal;
			pulsingGoal = nextGoal;
		}
		if (currentMenu === untrack(() => pulsingGoal)) pulsingGoal = null;
	});

	// The nav scrolls sideways instead of wrapping (more pages are coming), with
	// iOS-style momentum and rubber band (utils/elastic-scroll). Edge fades show which
	// side has hidden buttons; the current page is kept in view.
	let menu = $state<HTMLDivElement>();
	let scroller = $state.raw<ElasticScrollApi>();
	let moreLeft = $state(false);
	let moreRight = $state(false);

	onMount(() => {
		scroller = createElasticScroll(menu!, {
			onEdges: (left, right) => {
				moreLeft = left;
				moreRight = right;
			}
		});
		return () => {
			scroller?.destroy();
			scroller = undefined;
		};
	});

	// Only when the page changes. `game` is invalidated on every tick, so this keys on the
	// derived `currentMenu`, not on `game`, or it would keep yanking the nav back to the current button
	let revealedMenu: string | undefined;
	async function revealCurrent(view: string) {
		if (view === revealedMenu) return;
		revealedMenu = view;
		await tick();
		const button = menu?.querySelector<HTMLElement>('button.current');
		if (scroller && button) scroller.reveal(button);
	}
	$effect(() => {
		if (scroller) revealCurrent(currentMenu);
	});
</script>

<div class="navbar">
	<div class="page-name">
		<span>{game.menu}</span>
	</div>
	<div class="menu" class:more-left={moreLeft} class:more-right={moreRight} bind:this={menu}>
		<div class="track">
			<button
				class:current={game.menu === 'practice'}
				aria-current={game.menu === 'practice' ? 'page' : undefined}
				onclick={() => goTo('practice')}
			>
				<p><MousePointer size={24} /></p>
			</button>
			{#if game.showUpgrades()}
				<button
					class:current={game.menu === 'upgrades'}
					aria-current={game.menu === 'upgrades' ? 'page' : undefined}
					onclick={() => goTo('upgrades')}
				>
					<p class:green={hasAvailableUpgrades}>
						<TrendingUp size={24} />
					</p>
				</button>
			{/if}
			{#if game.showTraining()}
				<button
					class:current={game.menu === 'library'}
					aria-current={game.menu === 'library' ? 'page' : undefined}
					onclick={() => goTo('library')}
				>
					<p class:green={nudgeStatTraining}>
						<Library size={24} />
						{#if hasBlockedStudying}
							<span class="notification-badge">!</span>
						{/if}
					</p>
				</button>
			{/if}
			{#if game.showMeditation()}
				<button
					class:current={game.menu === 'meditation'}
					aria-current={game.menu === 'meditation' ? 'page' : undefined}
					onclick={() => goTo('meditation')}
				>
					<p><Brain size={24} /></p>
				</button>
			{/if}
			{#if game.showAdventure()}
				<button
					class:current={game.menu === 'adventure'}
					aria-current={game.menu === 'adventure' ? 'page' : undefined}
					class:goal={nextGoal === 'adventure' && game.menu !== 'adventure'}
					class:cue-ring={nextGoal === 'adventure' && game.menu !== 'adventure'}
					class:pulse={pulsingGoal === 'adventure'}
					onclick={() => goTo('adventure')}
				>
					<p
						class:green={isAdventureReadyToProgress && !isAdventureWaitingOnName}
						class:yellow={isAdventureWaitingOnName}
					>
						<Compass size={24} />
					</p>
				</button>
			{/if}
			{#if game.showRetreat()}
				<button
					class:current={game.menu === 'retreat'}
					aria-current={game.menu === 'retreat' ? 'page' : undefined}
					onclick={() => goTo('retreat')}
				>
					<p><House size={24} /></p>
				</button>
			{/if}
			<button
				class:current={game.menu === 'journal'}
				aria-current={game.menu === 'journal' ? 'page' : undefined}
				onclick={() => goTo('journal')}
			>
				<p>
					<Book size={24} />
					{#if hasUnreadJournalEntries}
						<span class="notification-badge journal-badge">{game.getUnreadStoryCount()}</span>
					{/if}
				</p>
			</button>
			{#if game.showNotes()}
				<button
					class:current={game.menu === 'notes'}
					aria-current={game.menu === 'notes' ? 'page' : undefined}
					onclick={() => goTo('notes')}
				>
					<p>
						<NotebookTabs size={24} />
						{#if unreadNotes > 0}
							<span class="notification-badge journal-badge">{unreadNotes}</span>
						{/if}
					</p>
				</button>
			{/if}
			{#if game.showStats()}
				<button
					class:current={game.menu === 'stats'}
					aria-current={game.menu === 'stats' ? 'page' : undefined}
					onclick={() => goTo('stats')}
				>
					<p><BarChart3 size={24} /></p>
				</button>
			{/if}
			<button
				class:current={game.menu === 'settings'}
				aria-current={game.menu === 'settings' ? 'page' : undefined}
				onclick={() => goTo('settings')}
			>
				<p>
					<Settings size={24} />
					{#if isNameChangeBlocking}
						<span class="notification-badge">!</span>
					{:else if hasNameChangeOpportunity}
						<span class="notification-badge action-badge">!</span>
					{/if}
				</p>
			</button>
			<button
				class:current={game.menu === 'about'}
				aria-current={game.menu === 'about' ? 'page' : undefined}
				onclick={() => goTo('about')}
			>
				<p><Info size={24} /></p>
			</button>
		</div>
	</div>
</div>

<style>
	.navbar {
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		background-color: var(--bg);
		border-top: 1px solid var(--text);
		width: 100%;
	}

	.menu {
		color: var(--text);
		background-color: var(--bg);
		font-family:
			JetBrains Mono,
			monospace;
		font-weight: 400;
		/* Gestures are handled in JS (elastic-scroll): no native horizontal panning */
		overflow: hidden;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		/* Room above for the next-goal ring (up to 6px) so the scroller doesn't clip it */
		padding: 4px 0 0;
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	/* The track is what moves. At least as wide as the nav so the spacers can centre it */
	.track {
		display: flex;
		align-items: center;
		flex-flow: row nowrap;
		position: relative;
		width: max-content;
		min-width: 100%;
		will-change: transform;
	}

	/* Spacers at both ends: auto margins centre the row while it fits, and give 6px
       of edge room once it overflows */
	.track::before,
	.track::after {
		content: '';
		flex: 0 0 6px;
		margin: auto;
	}

	.menu.more-left {
		-webkit-mask-image: linear-gradient(to right, transparent, #000 2rem);
		mask-image: linear-gradient(to right, transparent, #000 2rem);
	}

	.menu.more-right {
		-webkit-mask-image: linear-gradient(to left, transparent, #000 2rem);
		mask-image: linear-gradient(to left, transparent, #000 2rem);
	}

	.menu.more-left.more-right {
		-webkit-mask-image: linear-gradient(
			to right,
			transparent,
			#000 2rem,
			#000 calc(100% - 2rem),
			transparent
		);
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 2rem,
			#000 calc(100% - 2rem),
			transparent
		);
	}

	.menu button {
		flex-shrink: 0;
		color: var(--text);
		background-color: var(--alt-bg);
		font-size: 1.2em;
		font-family:
			JetBrains Mono,
			monospace;
		font-weight: 400;
		margin: 2px 2px 4px;
		padding: 5px 10px;
		max-width: 55px;
		min-width: 50px;
		min-height: 50px;
		display: inline-flex;
		justify-content: center;
		align-items: center;
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
		border: 2px solid var(--text);
		border-radius: 5px;
	}

	.page-name {
		color: var(--text);
		background-color: var(--bg);
		font-family:
			JetBrains Mono,
			monospace;
		font-weight: 300;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.5rem;
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	@media (max-height: 760px) {
		.page-name {
			padding: 0.25rem;
		}
	}

	.page-name span {
		font-size: 1em;
		opacity: 0.8;
	}

	p {
		padding: 0px 0px;
		margin: 4px 2px;
		position: relative;
	}

	/* Neutral "you are here" marker: bar + aria-current, no cue colour. Instant, not the 1s theme fade.
	   Status colours stay on the current page; only the goal ring turns off there (operator, 2026-12-13). */
	.menu button.current {
		position: relative;
		transition: none;
	}

	.menu button.current::after {
		content: '';
		position: absolute;
		left: 4px;
		right: 4px;
		bottom: 1px;
		height: 3px;
		border-radius: 2px;
		background-color: var(--text);
	}

	/* Next goal: accent ring (.pulse / .cue-ring come from app.css) */
	.menu button.goal {
		--pulse-color: var(--accent);
	}

	.green {
		color: var(--green);
		font-weight: 700;
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	.yellow {
		color: var(--yellow);
		font-weight: 700;
	}

	.notification-badge {
		position: absolute;
		top: -6px;
		right: -6px;
		width: 16px;
		height: 16px;
		background-color: var(--yellow);
		color: var(--bg);
		border-radius: 50%;
		font-size: 0.65rem;
		font-weight: 700;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 2px solid var(--bg);
	}

	/* Blue = something new to read (journal entries) */
	.journal-badge {
		background-color: var(--blue);
		color: var(--bg);
	}

	/* Green = something you can do (setting your name) */
	.action-badge {
		background-color: var(--green);
		color: var(--bg);
	}
</style>
