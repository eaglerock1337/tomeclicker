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
		Sparkles,
		PawPrint,
		Swords,
		House,
		Milestone,
		Lightbulb,
		CircleQuestionMark,
		NotebookTabs,
		ChevronLeft,
		ChevronRight,
		ChevronUp
	} from '@lucide/svelte';

	import { onMount, tick, untrack } from 'svelte';
	import type { Config } from '#lib/config.ts';
	import type { Game } from '#lib/game.ts';
	import { createElasticScroll, type ElasticScrollApi } from '#lib/utils/elastic-scroll.ts';
	import type { MenuView } from '#lib/types/index.ts';
	import CountBadge from '#lib/components/CountBadge.svelte';
	import { formatValue } from '#lib/utils/format.ts';
	import { MILESTONES, isNewMilestone } from '#lib/config/milestones.ts';
	import { countAffordableAp } from '#lib/utils/ap-display.ts';
	import { countBuyable } from '#lib/utils/knowledge-display.ts';
	import { pickBadge, pickEdgeCues, type NavCue, type NavSide } from '#lib/utils/nav-cues.ts';

	interface Props {
		game: Game;
		config: Config;
	}

	// Bindable: the legacy parent passes `bind:game`, and goTo re-signals it so the page
	// changes at once instead of on the next 100 ms tick (0011 §4).
	let { game = $bindable(), config = $bindable() }: Props = $props();

	// The page name under the nav: AP stays uppercase as an abbreviation (0016)
	const MENU_LABELS: Record<string, string> = {
		'ap-upgrades': 'AP upgrades',
		knowledge: 'KP upgrades'
	};

	// The unnamed "?" pages: their names stay hidden until each reveals (0021 §1)
	const adventureTeaser = $derived(game.showAdventureTeaser());
	const isUnnamed = $derived(
		(game.menu === 'adventure' && adventureTeaser) ||
			(game.menu === 'retreat' && !game.showRetreatStats())
	);

	function goTo(view: string) {
		game.menu = view;
		game = game;
		if (listOpen) closeList();
	}

	// The page list, opened from the page's name (0029 §4)
	let listOpen = $state(false);
	let pageList = $state<HTMLDivElement>();
	let nameButton = $state<HTMLButtonElement>();

	async function toggleList() {
		if (listOpen) return closeList();
		listOpen = true;
		await tick();
		const current = pageList?.querySelector<HTMLButtonElement>('button.current');
		(current ?? pageList?.querySelector('button'))?.focus();
	}

	function closeList() {
		listOpen = false;
		nameButton?.focus();
	}

	function onKeydown(event: KeyboardEvent) {
		if (listOpen && event.key === 'Escape') closeList();
	}

	// Tabbing out closes it. A tap that focuses nothing (iOS) is left to the click
	function onListFocusOut(event: FocusEvent) {
		const next = event.relatedTarget as Node | null;
		if (next && next !== nameButton && !pageList?.contains(next)) listOpen = false;
	}

	// Each badge is derived from a primitive, so a tick that changes nothing stops here and
	// doesn't touch the DOM (0011 §2). Reading `game` is what ties them to the tick.

	// Check if any unlocked upgrades are affordable or level up is available
	const availableUpgrades = $derived(game.getAvailableUpgradeCount());

	// Check if active studying is blocked (at cap or can't afford)
	const hasBlockedStudying = $derived(game.hasBlockedStudying());

	// Check if there are unread journal entries
	const hasUnreadJournalEntries = $derived(game.getUnreadStoryCount() > 0);

	// An AP upgrade or scaler can be bought now: green on the AP page's icon (0003)
	const affordableAp = $derived(
		game.showApUpgrades()
			? countAffordableAp(game.adventure.getApGrid(), game.adventure.getApScalers())
			: 0
	);

	// Green on the knowledge page's icon while a node can be bought (0012 §30)
	const buyableNodes = $derived(game.showKnowledge() ? countBuyable(game.knowledge) : 0);
	// Green on retreat once this journey has earned one; never on the unnamed teaser
	const retreatReady = $derived(game.showRetreatStats() && game.meetsRetreatGate());

	// Bestiary records unlocked but not yet opened: a blue count, like the Journal's
	const unreadBestiary = $derived(
		game.showBestiary() ? game.adventure.getUnreadBestiaryCount() : 0
	);

	const gearPickups = $derived(game.adventure.getAvailableGearPickupCount());
	const arsenalCues = $derived(game.adventure.getArsenalCues());

	const bestiaryBadge = $derived(
		pickBadge(
			{ count: gearPickups, label: 'gear available' },
			{ count: unreadBestiary, label: 'unread' }
		)
	);
	const arsenalBadge = $derived(
		pickBadge(
			{ count: arsenalCues.unseen, label: 'new' },
			arsenalCues.newSlots > 0
				? { count: arsenalCues.newSlots, label: 'new slot' }
				: { count: arsenalCues.levelUps, label: 'ready to level up' }
		)
	);
	const upgradesBadge = $derived(pickBadge({ count: availableUpgrades, label: 'available' }));
	const apBadge = $derived(pickBadge({ count: affordableAp, label: 'available' }));
	const knowledgeBadge = $derived(pickBadge({ count: buyableNodes, label: 'available' }));

	// Notes topics unlocked but not yet opened: a blue count, like the Journal's (0004)
	const unreadNotes = $derived(game.showNotes() ? game.getUnreadNotesCount() : 0);

	// Milestones reached since the page was last opened: a blue count (0034 §4). The config isn't
	// reactive; the game read re-runs this every tick
	const newMilestones = $derived(
		MILESTONES.filter((m) => isNewMilestone(m.at, game.retreatCount, config.hints.milestonesSeen))
			.length
	);

	// Name change: yellow once a missing name blocks the story, green while on offer
	// (operator, 2026-12-13, 0003). The Settings page boxes the same green.
	const nameCue = $derived(game.nameChangeCue());
	const isNameChangeBlocking = $derived(nameCue === 'yellow');
	// Or a theme to look at, on the way to adventure (0035)
	const hasSettingsStep = $derived(nameCue === 'green' || game.themeWanted());

	// Adventure unlock: yellow while it waits on a name or a theme (the Settings badge is the green
	// "act here"), green when it can be unlocked (operator, 2026-12-13, 0003)
	const unlockCue = $derived(game.adventureUnlockCue());
	const isAdventureWaiting = $derived(unlockCue === 'yellow');
	const isAdventureReadyToProgress = $derived(unlockCue === 'green');

	// A run going is calm, no colour (0003)
	const adventureNav = $derived(game.adventureNavState());
	// Areas EXP covers now. It takes the idle ring's corner; the icon stays orange (0003)
	const affordableAreas = $derived(game.getAffordableAreaCount());
	const areasBadge = $derived(
		pickBadge({
			count: affordableAreas,
			label: affordableAreas === 1 ? 'area affordable' : 'areas affordable'
		})
	);

	// Nothing running and something could start: orange on the pages that can fill the slot
	const idleSlotEmpty = $derived(game.idleSlotEmpty());
	// Not before the reveal: the page is still locked behind the interlude (0021 §1)
	const adventureIdle = $derived(game.adventureRevealed() && idleSlotEmpty);

	// The AP and KP pages show their balance beside the page name (0021 §5, 0012 §32)
	const balance = $derived.by(() => {
		if (game.menu === 'ap-upgrades') return `${formatValue(game.adventure.getAp())} AP`;
		return game.menu === 'knowledge' ? `${game.knowledge.getUnspent()} KP` : null;
	});

	// Next-goal cue (design 0003): one page the game wants you to head for.
	const nextGoal = $derived(game.nextGoal());
	// Ready to unlock glows too, always green: it is time to move on (operator, 2027-01-01)
	const adventureGoal = $derived(nextGoal === 'adventure' || isAdventureReadyToProgress);
	// The current page as a primitive, so the effects below re-run only when it changes
	const currentMenu = $derived(game.menu);

	// Green until the page's first visit, then blue for as long as it stays the goal. The
	// config isn't reactive: nextGoal() reads the game, which re-runs this every tick
	const seenHint = $derived(adventureTeaser ? 'adventureTeaserSeen' : 'adventureSeen');
	const goalSeen = $derived(game.nextGoal() !== null && config.hints[seenHint] === true);
	$effect(() => {
		if (currentMenu !== 'adventure' || config.hints[seenHint]) return;
		config.hints = { ...config.hints, [seenHint]: true };
		config.saveToLocalStorage();
	});

	// Levels 1 and 2 have goals too, with the same glow (0029 §1). No glow on the page itself
	const upgradesGoalOn = $derived(game.showUpgradesGoal());
	const upgradesGoal = $derived(upgradesGoalOn && currentMenu !== 'upgrades');
	const upgradesGoalSeen = $derived(
		game.showUpgradesGoal() && config.hints.upgradesGoalSeen === true
	);
	const libraryGoal = $derived(
		game.showLibraryGoal() && currentMenu !== 'library' && !config.hints.librarySeen
	);
	$effect(() => {
		const hint =
			currentMenu === 'library'
				? 'librarySeen'
				: currentMenu === 'upgrades' && upgradesGoalOn
					? 'upgradesGoalSeen'
					: null;
		if (!hint || config.hints[hint]) return;
		config.hints = { ...config.hints, [hint]: true };
		config.saveToLocalStorage();
	});

	// The ring pulses (3 cycles) on load and when a goal first appears, then settles to
	// a steady glow. Visiting the target ends the pulse for that goal.
	let lastGoal: string | undefined; // plain: only the effect below reads it
	let pulsingGoal = $state<MenuView | null>(null);
	// Depends on primitives, so it runs on a goal, reveal or page change, not every tick
	$effect.pre(() => {
		const goal = `${nextGoal} ${adventureTeaser} ${isAdventureReadyToProgress}`;
		if (goal !== lastGoal) {
			lastGoal = goal;
			pulsingGoal = adventureGoal ? 'adventure' : null;
		}
		if (currentMenu === untrack(() => pulsingGoal)) pulsingGoal = null;
	});

	// A page that opens mid-session glows green (pulse x3, then steady) until its first visit.
	// Not persisted and not on load (0003 rule 2): a reload with the page already open stays calm.
	const apOpen = $derived(game.showApUpgrades());
	const bestiaryOpen = $derived(game.showBestiary());
	let lastApOpen: boolean | undefined; // plain: only the effect below reads them
	let lastBestiaryOpen: boolean | undefined;
	let newApPage = $state(false);
	let newBestiaryPage = $state(false);
	$effect.pre(() => {
		if (lastApOpen !== undefined && apOpen && !lastApOpen) newApPage = true;
		lastApOpen = apOpen;
		if (lastBestiaryOpen !== undefined && bestiaryOpen && !lastBestiaryOpen) newBestiaryPage = true;
		lastBestiaryOpen = bestiaryOpen;
		if (currentMenu === 'ap-upgrades') newApPage = false;
		if (currentMenu === 'bestiary') newBestiaryPage = false;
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
		observer = new IntersectionObserver(onIntersect, { root: menu, threshold: [0, 0.5, 1] });
		for (const t of tracked) observer.observe(t.node);
		return () => {
			observer?.disconnect();
			observer = undefined;
			scroller?.destroy();
			scroller = undefined;
		};
	});

	// Edge indicators for cues on buttons scrolled out of view. Each button's cue is derived
	// from the primitives above, so this only recomputes when a cue really changes.
	const navCues = $derived<Record<string, NavCue | undefined>>({
		upgrades: upgradesBadge?.tone,
		'ap-upgrades': apBadge || newApPage ? 'green' : undefined,
		knowledge: knowledgeBadge?.tone,
		retreat: retreatReady ? 'green' : undefined,
		library: hasBlockedStudying
			? 'yellow'
			: idleSlotEmpty
				? 'red'
				: libraryGoal
					? 'green'
					: undefined,
		adventure: isAdventureWaiting
			? 'yellow'
			: adventureIdle
				? 'red'
				: isAdventureReadyToProgress || areasBadge
					? 'green'
					: nextGoal === 'adventure' && currentMenu !== 'adventure'
						? goalSeen
							? 'blue'
							: 'green'
						: undefined,
		arsenal: arsenalBadge?.tone,
		bestiary: newBestiaryPage ? 'green' : bestiaryBadge?.tone,
		milestones: newMilestones > 0 ? 'blue' : undefined,
		journal: hasUnreadJournalEntries ? 'blue' : undefined,
		notes: unreadNotes > 0 ? 'blue' : undefined,
		settings: isNameChangeBlocking ? 'yellow' : hasSettingsStep ? 'green' : undefined
	});

	// Which buttons the scroller clips, and past which edge. An IntersectionObserver rooted at
	// the scroller sees through the track's transform. Buttons register via the `navButton`
	// action, since several only exist once unlocked.
	let hiddenSides = $state.raw<Record<string, NavSide>>({});
	const tracked: { node: HTMLElement; id: string }[] = [];
	let observer: IntersectionObserver | undefined;

	function onIntersect(entries: IntersectionObserverEntry[]) {
		const next = { ...hiddenSides };
		for (const e of entries) {
			const id = tracked.find((t) => t.node === e.target)?.id;
			if (!id) continue;
			// Mostly clipped counts as out of view; a sliver of a cue is no cue
			if (e.intersectionRatio >= 0.5) delete next[id];
			else {
				const root = e.rootBounds;
				const r = e.boundingClientRect;
				const rootMid = root ? root.left + root.width / 2 : 0;
				next[id] = r.left + r.width / 2 < rootMid ? 'left' : 'right';
			}
		}
		hiddenSides = next;
	}

	// The page list's copies pass null: only the strip's buttons can scroll out of view
	function navButton(node: HTMLElement, id: string | null) {
		if (id === null) return;
		tracked.push({ node, id });
		observer?.observe(node);
		return {
			destroy() {
				tracked.splice(
					tracked.findIndex((t) => t.node === node),
					1
				);
				observer?.unobserve(node);
				if (id in hiddenSides) {
					const next = { ...hiddenSides };
					delete next[id];
					hiddenSides = next;
				}
			}
		};
	}

	const NAV_ORDER = [
		'practice',
		'upgrades',
		'ap-upgrades',
		'knowledge',
		'library',
		'meditation',
		'adventure',
		'arsenal',
		'bestiary',
		'retreat',
		'milestones',
		'journal',
		'notes',
		'stats',
		'settings',
		'about'
	];
	const edgeCues = $derived(pickEdgeCues(NAV_ORDER, navCues, hiddenSides));
	const leftId = $derived(edgeCues.left?.id);
	const leftCue = $derived(edgeCues.left?.cue);
	const rightId = $derived(edgeCues.right?.id);
	const rightCue = $derived(edgeCues.right?.cue);

	function revealButton(id: string | undefined) {
		const button = tracked.find((t) => t.id === id)?.node;
		if (scroller && button) scroller.reveal(button);
	}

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

<!-- A button's name: hidden on the strip, beside the icon in the page list -->
{#snippet pageName(inMenu: boolean, name: string)}
	<span class={inMenu ? 'menu-name' : 'visually-hidden'}>{name}</span>
{/snippet}

<!-- The strip and the page list (0029 §4) are the same buttons, so they can't drift apart -->
{#snippet pageButtons(inMenu: boolean)}
	{@const prefix = inMenu ? 'menu' : 'nav'}
	<button
		use:navButton={inMenu ? null : 'practice'}
		class:current={game.menu === 'practice'}
		aria-current={game.menu === 'practice' ? 'page' : undefined}
		onclick={() => goTo('practice')}
	>
		{@render pageName(inMenu, 'practice')}
		<p><MousePointer size={24} /></p>
	</button>
	{#if game.showUpgrades()}
		<button
			use:navButton={inMenu ? null : 'upgrades'}
			class:current={game.menu === 'upgrades'}
			aria-current={game.menu === 'upgrades' ? 'page' : undefined}
			aria-label="upgrades"
			aria-describedby={upgradesBadge ? `${prefix}-upgrades-badge` : undefined}
			class:goal={upgradesGoal}
			class:seen={upgradesGoalSeen}
			class:pulse={upgradesGoal && !upgradesGoalSeen}
			onclick={() => goTo('upgrades')}
		>
			<p class:green={availableUpgrades > 0}>
				<TrendingUp size={24} />
				<CountBadge id="{prefix}-upgrades-badge" badge={upgradesBadge} />
			</p>
			{#if inMenu}{@render pageName(true, 'upgrades')}{/if}
		</button>
	{/if}
	{#if game.showApUpgrades()}
		<button
			use:navButton={inMenu ? null : 'ap-upgrades'}
			class:current={game.menu === 'ap-upgrades'}
			aria-current={game.menu === 'ap-upgrades' ? 'page' : undefined}
			aria-label="AP upgrades"
			aria-describedby={apBadge ? `${prefix}-ap-badge` : undefined}
			class:new-page={newApPage}
			class:pulse={newApPage}
			onclick={() => goTo('ap-upgrades')}
		>
			<p class:green={affordableAp > 0}>
				<Sparkles size={24} />
				<CountBadge id="{prefix}-ap-badge" badge={apBadge} />
			</p>
			{#if inMenu}{@render pageName(true, 'AP upgrades')}{/if}
		</button>
	{/if}
	{#if game.showKnowledge()}
		<button
			use:navButton={inMenu ? null : 'knowledge'}
			class:current={game.menu === 'knowledge'}
			aria-current={game.menu === 'knowledge' ? 'page' : undefined}
			aria-label={MENU_LABELS.knowledge}
			aria-describedby={knowledgeBadge ? `${prefix}-knowledge-badge` : undefined}
			onclick={() => goTo('knowledge')}
		>
			<p class:green={buyableNodes > 0}>
				<Lightbulb size={24} />
				<CountBadge id="{prefix}-knowledge-badge" badge={knowledgeBadge} />
			</p>
			{#if inMenu}{@render pageName(true, MENU_LABELS.knowledge)}{/if}
		</button>
	{/if}
	{#if game.showTraining()}
		<button
			use:navButton={inMenu ? null : 'library'}
			class:current={game.menu === 'library'}
			aria-current={game.menu === 'library' ? 'page' : undefined}
			class:goal={libraryGoal}
			class:pulse={libraryGoal}
			onclick={() => goTo('library')}
		>
			{@render pageName(inMenu, 'library')}
			<p class:red={idleSlotEmpty && !hasBlockedStudying}>
				<Library size={24} />
				{#if hasBlockedStudying}
					<span class="notification-badge">!</span>
				{:else if idleSlotEmpty}
					<span class="idle-ring" role="img" aria-label="idle: nothing running"></span>
				{/if}
			</p>
		</button>
	{/if}
	{#if game.showMeditation()}
		<button
			use:navButton={inMenu ? null : 'meditation'}
			class:current={game.menu === 'meditation'}
			aria-current={game.menu === 'meditation' ? 'page' : undefined}
			onclick={() => goTo('meditation')}
		>
			{@render pageName(inMenu, 'meditation')}
			<p><Brain size={24} /></p>
		</button>
	{/if}
	{#if game.showAdventure() || adventureTeaser}
		<button
			use:navButton={inMenu ? null : 'adventure'}
			class:current={game.menu === 'adventure'}
			aria-current={game.menu === 'adventure' ? 'page' : undefined}
			class:goal={adventureGoal && game.menu !== 'adventure'}
			class:seen={goalSeen}
			class:pulse={pulsingGoal === 'adventure'}
			onclick={() => goTo('adventure')}
		>
			{@render pageName(inMenu, adventureTeaser ? '???' : 'adventure')}
			<p
				class:green={isAdventureReadyToProgress && !isAdventureWaiting && !adventureIdle}
				class:red={adventureIdle && !isAdventureWaiting}
				class:yellow={isAdventureWaiting}
			>
				{#if adventureTeaser}
					<CircleQuestionMark size={24} />
				{:else}
					<Compass size={24} />
				{/if}
				{#if adventureNav === 'running'}
					<span class="run-dot" aria-label="adventure run in progress"></span>
				{:else if areasBadge}
					{#if adventureIdle}<span class="visually-hidden">idle: nothing running,</span>{/if}
					<CountBadge id="{prefix}-adventure-badge" badge={areasBadge} />
				{:else if adventureIdle && !isAdventureWaiting}
					<span class="idle-ring" role="img" aria-label="idle: nothing running"></span>
				{/if}
			</p>
		</button>
	{/if}
	{#if game.showGear()}
		<button
			use:navButton={inMenu ? null : 'arsenal'}
			class:current={game.menu === 'arsenal'}
			aria-current={game.menu === 'arsenal' ? 'page' : undefined}
			aria-label="arsenal"
			aria-describedby={arsenalBadge ? `${prefix}-arsenal-badge` : undefined}
			onclick={() => goTo('arsenal')}
		>
			<p>
				<Swords size={24} />
				<CountBadge id="{prefix}-arsenal-badge" badge={arsenalBadge} />
			</p>
			{#if inMenu}{@render pageName(true, 'arsenal')}{/if}
		</button>
	{/if}
	{#if game.showBestiary()}
		<button
			use:navButton={inMenu ? null : 'bestiary'}
			class:current={game.menu === 'bestiary'}
			aria-current={game.menu === 'bestiary' ? 'page' : undefined}
			aria-label="bestiary"
			aria-describedby={bestiaryBadge ? `${prefix}-bestiary-badge` : undefined}
			class:new-page={newBestiaryPage}
			class:pulse={newBestiaryPage}
			onclick={() => goTo('bestiary')}
		>
			<p>
				<PawPrint size={24} />
				<CountBadge id="{prefix}-bestiary-badge" badge={bestiaryBadge} />
			</p>
			{#if inMenu}{@render pageName(true, 'bestiary')}{/if}
		</button>
	{/if}

	{#if game.showRetreat()}
		<button
			use:navButton={inMenu ? null : 'retreat'}
			class:locked={!game.showRetreatStats()}
			aria-label={game.showRetreatStats() ? 'retreat' : '???'}
			class:current={game.menu === 'retreat'}
			aria-current={game.menu === 'retreat' ? 'page' : undefined}
			aria-describedby={retreatReady ? `${prefix}-retreat-ready` : undefined}
			onclick={() => goTo('retreat')}
		>
			<p class:green={retreatReady}>
				{#if game.showRetreatStats()}
					<House size={24} />
				{:else}
					<CircleQuestionMark size={24} />
				{/if}
				{#if retreatReady}
					<!-- The dot is the shape beside the colour (0003 rule 5) -->
					<span id="{prefix}-retreat-ready" class="ready-dot">
						<span class="visually-hidden">ready</span>
					</span>
				{/if}
			</p>
			{#if inMenu}{@render pageName(true, game.showRetreatStats() ? 'retreat' : '???')}{/if}
		</button>
	{/if}

	{#if game.showMilestones()}
		<button
			use:navButton={inMenu ? null : 'milestones'}
			class:current={game.menu === 'milestones'}
			aria-current={game.menu === 'milestones' ? 'page' : undefined}
			onclick={() => goTo('milestones')}
		>
			{@render pageName(inMenu, 'milestones')}
			<p>
				<Milestone size={24} />
				{#if newMilestones > 0}
					<span class="notification-badge journal-badge">{newMilestones}</span>
				{/if}
			</p>
		</button>
	{/if}

	<button
		use:navButton={inMenu ? null : 'journal'}
		class:current={game.menu === 'journal'}
		aria-current={game.menu === 'journal' ? 'page' : undefined}
		onclick={() => goTo('journal')}
	>
		{@render pageName(inMenu, 'journal')}
		<p>
			<Book size={24} />
			{#if hasUnreadJournalEntries}
				<span class="notification-badge journal-badge">{game.getUnreadStoryCount()}</span>
			{/if}
		</p>
	</button>
	{#if game.showNotes()}
		<button
			use:navButton={inMenu ? null : 'notes'}
			class:current={game.menu === 'notes'}
			aria-current={game.menu === 'notes' ? 'page' : undefined}
			onclick={() => goTo('notes')}
		>
			{@render pageName(inMenu, 'notes')}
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
			use:navButton={inMenu ? null : 'stats'}
			class:current={game.menu === 'stats'}
			aria-current={game.menu === 'stats' ? 'page' : undefined}
			onclick={() => goTo('stats')}
		>
			{@render pageName(inMenu, 'stats')}
			<p><BarChart3 size={24} /></p>
		</button>
	{/if}
	<button
		use:navButton={inMenu ? null : 'settings'}
		class:current={game.menu === 'settings'}
		aria-current={game.menu === 'settings' ? 'page' : undefined}
		onclick={() => goTo('settings')}
	>
		{@render pageName(inMenu, 'settings')}
		<p>
			<Settings size={24} />
			{#if isNameChangeBlocking}
				<span class="notification-badge">!</span>
			{:else if hasSettingsStep}
				<span class="notification-badge action-badge">!</span>
			{/if}
		</p>
	</button>
	<button
		use:navButton={inMenu ? null : 'about'}
		class:current={game.menu === 'about'}
		aria-current={game.menu === 'about' ? 'page' : undefined}
		onclick={() => goTo('about')}
	>
		{@render pageName(inMenu, 'about')}
		<p><Info size={24} /></p>
	</button>
{/snippet}

<svelte:window onkeydown={onKeydown} />

<div class="navbar">
	{#if listOpen}
		<!-- Above the bar only, so the strip stays usable -->
		<button class="backdrop" tabindex="-1" aria-label="close the page list" onclick={closeList}
		></button>
		<div class="page-list" id="page-list" bind:this={pageList} onfocusout={onListFocusOut}>
			{@render pageButtons(true)}
		</div>
	{/if}
	<div class="page-name" onfocusout={onListFocusOut}>
		<button
			class="name-button"
			bind:this={nameButton}
			aria-expanded={listOpen}
			aria-controls={listOpen ? 'page-list' : undefined}
			onclick={toggleList}
		>
			<span class="label">{isUnnamed ? '???' : (MENU_LABELS[game.menu] ?? game.menu)}</span>
			{#if balance}
				<!-- Not a live region: runs award AP while this page is open, and each would be read -->
				<span class="label" aria-hidden="true">·</span>
				<strong data-testid="balance">{balance}</strong>
			{/if}
			<ChevronUp size={14} aria-hidden="true" />
		</button>
	</div>
	<div class="menu-wrap">
		<div class="menu" class:more-left={moreLeft} class:more-right={moreRight} bind:this={menu}>
			<div class="track">
				{@render pageButtons(false)}
			</div>
		</div>
		{#if leftId}
			<button
				class="edge-cue left {leftCue}"
				aria-label="scroll to {leftId}, which needs a look"
				onclick={() => revealButton(leftId)}
			>
				<ChevronLeft size={18} aria-hidden="true" />
			</button>
		{/if}
		{#if rightId}
			<button
				class="edge-cue right {rightCue}"
				aria-label="scroll to {rightId}, which needs a look"
				onclick={() => revealButton(rightId)}
			>
				<ChevronRight size={18} aria-hidden="true" />
			</button>
		{/if}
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
		position: relative;
	}

	.name-button {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		/* A full tap target that doesn't make the bar taller */
		min-height: 44px;
		margin: -10px 0;
		padding: 0 0.75rem;
		background: none;
		border: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.backdrop {
		position: absolute;
		bottom: 100%;
		left: 0;
		right: 0;
		height: 100vh;
		padding: 0;
		border: none;
		background: color-mix(in srgb, var(--bg) 60%, transparent);
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}

	.page-list {
		position: absolute;
		bottom: 100%;
		left: 0;
		right: 0;
		margin: 0 auto;
		max-width: 20rem;
		max-height: calc(70dvh / var(--zoom, 1));
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0.5rem;
		box-sizing: border-box;
		background: var(--bg);
		border: 1px solid var(--text);
		border-bottom: none;
		border-radius: 10px 10px 0 0;
		animation: slide-up 0.18s ease-out;
	}

	@keyframes slide-up {
		from {
			transform: translateY(1rem);
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.page-list {
			animation: none;
		}
	}

	.page-list button {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 1rem;
		min-height: 44px;
		padding: 0 1rem;
		color: var(--text);
		background: var(--alt-bg);
		border: 2px solid var(--text);
		border-radius: 5px;
		font: 1rem var(--font-data);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	/* Icon on the left, name on the right */
	.page-list p {
		order: -1;
		display: flex;
	}

	.page-list button.locked p {
		opacity: 0.55;
	}

	.page-list button.current {
		border-left-width: 8px;
		/* The wider edge doesn't shift the icon */
		padding-left: calc(1rem - 6px);
	}

	/* Positioning context for the edge indicators; they overlay the scroller, so showing
	   or hiding one never moves anything. */
	.menu-wrap {
		position: relative;
	}

	.menu {
		color: var(--text);
		background-color: var(--bg);
		font-family: var(--font-data);
		font-weight: 400;
		/* Gestures are handled in JS (elastic-scroll): no native horizontal panning */
		overflow: hidden;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		/* Room above for the next-goal glow so the scroller doesn't clip it */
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
		font-family: var(--font-data);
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
		font-family: var(--font-data);
		font-weight: 300;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.5rem;
		/* One line, so the bar keeps its height on every page */
		white-space: nowrap;
		transition:
			color 1s cubic-bezier(0, 0.5, 0, 1),
			background-color 1s cubic-bezier(0, 0.5, 0, 1);
	}

	@media (max-height: 760px) {
		.page-name {
			padding: 0.25rem;
		}
	}

	.page-name .label {
		font-size: 1em;
		opacity: 0.8;
	}

	.page-name strong {
		font-weight: 700;
	}

	p {
		padding: 0px 0px;
		margin: 4px 2px;
		position: relative;
	}

	/* Neutral "you are here" marker: bar + aria-current, no cue colour. Instant, not the 1s theme fade.
	   Status colours stay on the current page; only the goal ring turns off there (operator, 2026-12-13). */
	.menu button.locked p {
		opacity: 0.55;
	}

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

	/* Only big moments glow, so it keeps its weight (0003): green for a page not opened yet,
	   blue for the next goal once it has been */
	.menu button.goal,
	.menu button.new-page,
	.page-list button.goal,
	.page-list button.new-page {
		--pulse-color: var(--green);
		box-shadow:
			0 0 0 2px var(--pulse-color),
			0 0 7px 3px var(--pulse-color);
	}

	.menu button.goal.seen,
	.page-list button.goal.seen {
		--pulse-color: var(--blue);
	}

	/* Swells three times (.pulse), then stays lit */
	.menu button.goal.pulse,
	.menu button.new-page.pulse,
	.page-list button.goal.pulse,
	.page-list button.new-page.pulse {
		animation-name: pulse-glow;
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

	/* --red leans orange: the idle slot is empty (0003) */
	.red {
		color: var(--red);
		font-weight: 700;
	}

	/* Hollow ring = an empty slot; the filled run-dot is its counterpart. Shape beside
	   colour (0003 rule 5). */
	.idle-ring {
		position: absolute;
		top: -4px;
		right: -4px;
		width: 10px;
		height: 10px;
		box-sizing: border-box;
		background-color: var(--bg);
		border: 2px solid var(--red);
		border-radius: 50%;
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

	/* A run in progress: a calm neutral dot, no colour cue (0003) */
	.run-dot {
		position: absolute;
		top: -4px;
		right: -4px;
		width: 10px;
		height: 10px;
		background-color: var(--text);
		border-radius: 50%;
		border: 2px solid var(--bg);
	}

	.ready-dot {
		position: absolute;
		top: -4px;
		right: -4px;
		width: 10px;
		height: 10px;
		background-color: var(--green);
		border-radius: 50%;
		border: 2px solid var(--bg);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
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

	/* Cue for a button scrolled out of view: a chevron in the cue's colour on the edge it
	   is hidden past. Shape plus colour (0003 rule 5). No animation, so nothing to reduce
	   under prefers-reduced-motion. */
	.edge-cue {
		position: absolute;
		top: calc(50% + 2px);
		transform: translateY(-50%);
		width: 28px;
		height: 44px;
		padding: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: var(--bg);
		border: 2px solid var(--cue-color, var(--text));
		color: var(--cue-color, var(--text));
		cursor: pointer;
		z-index: 1;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.edge-cue.left {
		left: 0;
		border-left: none;
		border-radius: 0 5px 5px 0;
	}

	.edge-cue.right {
		right: 0;
		border-right: none;
		border-radius: 5px 0 0 5px;
	}

	.edge-cue.yellow {
		--cue-color: var(--yellow);
	}

	.edge-cue.red {
		--cue-color: var(--red);
	}

	.edge-cue.green {
		--cue-color: var(--green);
	}

	.edge-cue.blue {
		--cue-color: var(--blue);
	}
</style>
