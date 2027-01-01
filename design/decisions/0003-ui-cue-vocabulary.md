# 0003: UI cue vocabulary, next-goal cue and press-and-hold discoverability

- **Status**: Implemented (closed by the operator 2026-12-12)
- **Date**: 2026-12-11
- **Scope**: `src/lib/styles/themes.css`, `src/app.css`, `src/lib/navbar.svelte`, `src/lib/header.svelte`, `src/lib/views/practice.svelte`, `src/lib/views/journal.svelte`, `src/lib/views/library.svelte`, `src/lib/views/settings.svelte`, `src/lib/game.ts`, `src/lib/constants/game.ts`, `src/lib/config.ts`

## Context

At 0.4.1 the UI used colour and motion without one consistent meaning: the current page was red,
every "!" badge was yellow, green marked some actionable states, pulses looped forever (none
honouring `prefers-reduced-motion`), "level up available" was signalled three ways at once, and
nothing told players that press-and-hold on Practice (5 clicks/s) exists. Adventure "new" depended
on the unsaved `adventureViewed`, so the icon turned green on every reload (SAVE-MIGRATIONS ledger
#4); the operator liked that as a "next goal" nudge. Several light themes had cue colours under 3:1
contrast. From team huddles on 2026-12-11, with the operator's answers the same day.

## Goals / Non-goals

- Goal: one meaning per colour and motion; one deliberate "next goal" nudge; discoverable
  press-and-hold without long text; no cue fatigue (only a few things moving); every cue readable
  on every theme in light and dark.
- Non-goal: tutorials in the story. The journal only alludes and hints; how-to text belongs on the
  help page ([0004](0004-notes-page.md) Notes). No journal entry teaches press-and-hold; the
  Practice tip and Notes cover it.
- Non-goal: changing the hold rate's balance (stays 5/s, now a named constant) or the game save.

## Prior art

- **Grimoire** (`design/reference/grimoire.md`): holds back information until the player is ready.
  The hold tip waits until the player is clearly mashing.
- **Cookie Clicker**: a permanent shimmer turns into noise.
- **Antimatter Dimensions**: affordable means highlighted, with no motion. That is our steady-state green.
- **Gruvbox**: the operator's preferred palette; muted warm accents. Inspiration for the cue colours, not a new theme.

## Decision

### Cue vocabulary

| Cue        | Meaning                                       | Examples                                                                       |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| **Green**  | You can act here, for a benefit               | Upgrade affordable, training startable, adventure ready, a page not opened yet |
| **Blue**   | Something new to read                         | Unread journal, next goal once seen                                            |
| **Yellow** | Needs attention: progress has stalled         | Studying blocked, name change blocking the story                               |
| **Red**    | Error or destructive                          | Hard reset, failed save import. Never a navigation cue (one exception below)   |
| **Pulse**  | A modifier, not a colour: "this just changed" | Applied to green, blue or yellow when the state turns on                       |
| Neutral    | You are here                                  | Current page: 3px bottom bar, full-contrast icon, `aria-current`               |

Rules:

1. **Pulses are edge-triggered.** A pulse starts when a state turns on, runs three cycles, then
   settles to a steady cue. Never loops forever.
2. **On page load, only the next-goal cue pulses.** Other cues appear steady at load and pulse
   only on a transition during play.
3. **Visiting the target ends the pulse** for that state.
4. **At most two things pulse at once.** Priority, highest first: newly unlocked system (blue),
   needs attention (yellow), level-up or affordable-upgrade edge (green), unread journal (blue),
   training startable (green). Ties go to the newest. Red never pulses.
5. **Never rely on colour alone.** Each cue pairs colour with a shape: badge, dot, ring or bar.
6. Under `prefers-reduced-motion`, the pulse becomes a static ring.

7. **One badge per icon, top right** (operator, 2026-12-25). Green counts what is worth doing
   right now and always wins. Blue counts anything less pressing, and shows only when there is
   no green. A page with a green badge leads to the thing itself: the bestiary's arrows carry
   the same badge toward the entry, and the arsenal marks the tile.

   | Icon                  | Green                       | Blue                          |
   | --------------------- | --------------------------- | ----------------------------- |
   | Upgrades, AP upgrades | How many can be bought      |                               |
   | Arsenal               | New items not looked at yet | Items with copies to level up |
   | Bestiary              | Gear to pick up             | Unread stories                |
   | Journal, Notes        |                             | Unread entries                |
   | Settings              | Name can be changed         |                               |
   | Adventure             | Areas you can afford        |                               |

   Yellow "!" (Library, Settings) and the red idle ring (Library, Adventure) use the same corner
   and come first, with one exception.

   **Adventure's count** (operator, 2026-12-31) is how many areas of the farthest open zone your EXP covers, and its marathon while that waits.
   When nothing is running, the count takes the idle ring's place and the icon stays orange, so both show. Hidden during a run.
   A dot for the newest area alone was the other idea: quieter, but silent about the easier areas.

### Next-goal cue

- `Game.nextGoal()` returns at most one page id, or `null`.
- Look: the nav button's ring pulses three times on page load (or when the goal first
  appears), then glows steadily: green until the page is opened for the first time, then blue
  for as long as it is the goal (operator, 2026-12-27; `Config.hints.adventureSeen`). It was a faint `--accent`
  ring until the operator barely noticed it in play and asked for green and a glow (2026-12-27).
- **The glow is only for big moments** (operator, 2026-12-27): the next goal, and a page
  that just opened (AP upgrades, bestiary), which is green until its first visit.
- First goal: **Adventure**, from when it appears (level 4) until `adventureModeUnlocked`. Once
  all four stats meet the requirement it is green instead, and glows green whenever it can be unlocked: when the stats are
  done, and again once the name and theme are chosen (operator, 2027-01-01: it is time to move on). Both derive from existing save state,
  so `adventureViewed` and its "new" highlight are gone and ledger #4 is resolved without a migration.
- Each goal retires once the player has used its system, derived from game state where possible;
  otherwise a seen flag (below).

### Theme palette

- Every theme gets a `--accent` token, a hue distinct from the other four cues.
- Every cue colour reaches at least 3:1 against both `--bg` and `--alt-bg` (WCAG 1.4.11), and at
  least 4.5:1 against `--bg` wherever it renders as text. Cues must be distinguishable from each
  other and from `--text`. A unit test parses `themes.css` and enforces this. fronty-boi picks
  values, keeping each Bob Ross theme's identity.
- `--red` leans orange (Gruvbox's orange, which the operator prefers for its muted tone) and must
  stay clearly distinct from the amber `--yellow` (the test checks it). The variable keeps its name.
- **Stat identity colours** are not cues: `--stat-str`, `--stat-agi`, `--stat-wil`, `--stat-end`,
  muted tints with a consistent hue per stat across themes, used only on the Stats page (abbreviation,
  level, progress bar). Same contrast rules; the test keeps them apart from every cue and each other.

### Shared pulse primitive

One global `.pulse` class and one `@keyframes` in `src/app.css`, driven by `--pulse-color`
(default `currentColor`). It animates `box-shadow` and `opacity` only, with
`animation-iteration-count: 3`. Restarting means re-keying the element (`{#key}`), since re-adding
a class doesn't replay a CSS animation. In legacy-mode components the "was off, now on" edge is a
`$:` block comparing against the previous value.

It replaced journal's `pulse-border`, Library's `pulse-border` (now yellow: a blocked card needs
attention, it isn't an error), the header's `glow`, and Practice's `.auto-clicking`. Views using
`--red` or `--blue` as decoration (Library's red border on a blue item, Meditation's red bar) moved
to neutral colours. When the next purchase is affordable, the header bar pulses once then stays
solid, because the button text and green nav icon already say so.

### Press-and-hold

- `HOLD_CLICK_INTERVAL_MS = 200` in `constants/game.ts`. Not an upgradeable stat; hold is
  available from the start, and a fixed 5/s cap keeps clicking from outscaling idle income.
- **Visible hold:** the Practice icon ticks in size once per auto-click (icon only, so the status
  text never shifts; no ring). Under reduced motion, the icon holds still.
- **Tip:** **"hold for steady practice"** in the button's status line. Priority in that line:
  level up available, then check upgrades, then the tip, then the default click text.
  - Appears after 25 taps, or 10 s of tapping faster than 2 taps/s.
  - Retires for good after the first hold of 1 s or more.
  - If ignored, shows once more after the next level-up, then never again.
  - Never shows once Studying unlocks.
  - Thresholds live in `constants/game.ts` next to the hold interval.
- **Input hardening:** prevent the long-press context menu (`oncontextmenu`), use
  `setPointerCapture`, stop on `pointercancel` as well as `pointerup` and `pointerleave`, stop
  when the page is hidden (`visibilitychange`), make sure `onclick` doesn't add an extra click
  after a hold, and support holding Space or Enter.

### Crit feedback

Crits leave the status line (holding at 5/s made it flicker red and read as a buff, and each
crit's timeout never cancelled earlier ones). Each crit spawns a floating "+N" (Cookie Clicker
style) that drifts up from the icon and fades in about 0.8 s, larger than the status text. It is
the only crit feedback (the old "CRIT!" pop is removed). Colour: bold `--text`, since motion
carries it and no cue colour means "crit". At most a few at once; the oldest is dropped. Under
reduced motion the number fades in place.

### Seen flags (settings, not the save)

Hints that can't be derived from game state live in `tomeclicker_config` (`config.ts`), so no
save migration.

- Shape: `Config.hints`, persisted as a `hints` object, starting with `holdTipShows: number` (0–2)
  and `holdLearned: boolean`. New hints add fields here. Configs saved without `hints`, or with
  missing fields, load with defaults.
- **Hard reset** also resets the hints. Settings has a **"Show tips again"** button that resets
  them without touching the game.

### Later amendments

- **Name-change badge is green** (operator, 2026-12-13): setting a name is something you can do.
  It stays yellow once it blocks the story (after adventure unlocks).
- **Adventure waits on a name: yellow** (operator, 2026-12-13): after the first unlock click,
  until a name is set, the Adventure icon is yellow instead of green; the green Settings badge
  shows where to act. On the Adventure page the "Define your identity" requirement has a yellow
  border and a red ✗ until a name is set. The block says to go to settings to change
  the name, and tapping it opens them, scrolled to the name box: where to go wasn't obvious in
  play (operator, 2026-12-27). On the first journey a look at the themes is a second such step ([0035](0035-theme-step.md)).
- **Adventure runs: a calm dot** (2026-12-14, delegated to the UI lead): while a run is going the
  Adventure icon gets a small neutral dot (`--text`, no colour, no pulse): in progress, not
  something to act on. Derived by `Game.adventureNavState()`. (After a death the slot is empty:
  see the orange rule below.)
- **Status colours stay on the current page** (operator, 2026-12-13): green and yellow icons and
  badges no longer disappear when you open that page, since the state is still true. Only the
  next-goal ring turns off there. The underline stays the only current-page marker; a neutral
  background tint is an option if it proves unclear.
- **An empty idle slot is orange** (operator, 2026-12-16): when the idle slot holds nothing (no
  Library action, no adventure run) and something could start, every page that can fill it (the
  Library, and Adventure once unlocked) shows `--red`, which leans orange. This makes the
  Library's unlock noticeable and replaces the yellow Adventure icon after a death. It amends the
  table: red was "never a navigation cue"; an idle slot doing nothing is the one exception. It
  ranks above green on the same icon, and in off-screen chevrons ranks with yellow, just below it.
  The green "train a stat" hint on the Library icon is removed.
  Before adventure the tutorial bar says so in the same orange, with what to do ([0033](0033-tutorial-bar.md), operator, 2026-12-31).
- **Follow the colour to the thing** (operator, 2026-12-25): the nav icon, then
  the box that holds the thing, then the button. A box gets a 2px border in the
  cue's colour exactly while it holds something with that cue, and drops it when
  done. **Green** is anything the player can press for a benefit; **blue** is
  something to read (purple in the default theme, which is the same `--blue`
  token). A box holding both shows green only. **Green is never decoration**: a
  running area, the fight stage and the kill table use neutral borders. Green
  text that states a good outcome (won, a "good" win chance, a met requirement)
  stays.
  - One shared style, `[data-cue-box='green' | 'blue']` in `app.css`: an outline,
    so nothing shifts.
  - Green boxes: an upgrade category with something affordable and the upgrade
    details panel that can buy; a bestiary card with gear to pick up; an arsenal
    zone with a new or levellable item and the details panel of a levellable
    one; the adventure unlock's note, which then holds the button; the Settings
    gameplay card while a name is on offer.
  - Blue boxes: an unread bestiary story (its card and its panel, with a blue
    "mark as read" button), an unread Notes topic, and a closed Notes act holding
    one. Journal entries already had this.
  - **The one place icon and page differ, on purpose**: item level-ups are blue
    on the Arsenal icon ("important, but more on a story entry level" than a new
    weapon or upgrade, since duplicates drop constantly while farming) and green
    on the arsenal page, where pressing is a benefit. So nav green means
    something new or a real step forward, and nav blue something less pressing.
- **One current goal, and its page says what to do** (operator, 2026-12-29): at level 3 stat
  training opened with nothing pointing at it. Every stretch of the game
  should have one goal in the nav, whose page lists what's needed. Built for level 3:
  - Adventure's slot is a "?" from level 3, glowing green, then blue once opened. Its page, `???`,
    asks for character level 4 and one level in each stat, with a button to the library. Each stat is `???` until it has a
    level (operator, 2026-12-31). It never
    says "adventure" (as with the retreat teaser, 0021 §1), and the Notes topic waits for the name too.
  - With both done it becomes adventure and its checklist (each stat at 5), green again until opened.
    Level 4 is therefore a requirement for adventure: stats at 5 no longer matter before it.
  - Each untrained stat's Library card has a green box while it can start and no stat is studied.
  - **A stat's study ends at its first level** while the page is "?", and Research takes over
    if the player owns that ([0034](0034-milestones.md) §2), so
    players don't sink time into stats before level 4's upgrades. Not a cap: starting the stat again
    trains on as usual. The "goal reached" badge shows on it until the goal moves to 5.
  - First journey only. After a retreat the name is known, and adventure appears at level 4 as before.
  - Nothing new in the save; `Config.hints.adventureTeaserSeen` remembers the first visit.
- **Levels 1 and 2 get goals too** (operator, 2026-12-29; built, [0029 §1](0029-ui-pass-before-sharing.md)): upgrades, then the library
  ([0029 §1](0029-ui-pass-before-sharing.md)). The early version banner's red icon is an exception to red as error or destructive (0029 §9).
- **Off-screen nav cues** (2026-12-13): when a navbar button with a cue is scrolled out of view, a
  chevron in that cue's colour appears on the edge it is hidden past; tapping scrolls it into
  view. With several, the highest priority wins (yellow, green, blue; ties to the nearest).
  No new colours or motion.

Rejected: teaching hold in a journal entry (turns story into a manual); hold rate as an upgrade
("Steady Hands", a balance change plus save state; deferred); seen flags in the game save (needs a
migration); next goal as green (teaches players to ignore green); `--cue-*` tokens for every cue
(indirection; only `--accent` added); looping pulses (cue fatigue).

## Rollout & verification

Each step was a small PR; none touches the save, so rollback is a revert.

1. **Palette and navbar**: cue colours and `--accent` per theme, the contrast test, the neutral
   current-page bar with `aria-current`, badge colours per the vocabulary.
2. **Upgrades counts and scroll fade** (agreed earlier, outside this vocabulary): unit test for the per-category count.
3. **Pulse primitive** with the reduced-motion fallback; migrate journal, Library, header and
   Practice. No infinite animations left (`grep infinite`).
4. **Next-goal cue**: `Game.nextGoal()` with tests; remove `adventureViewed`; SAVE-MIGRATIONS
   ledger #4 resolved.
5. **Hold feedback, input hardening and crit feedback**: tests that a hold yields the expected
   clicks and release adds none, crits no longer touch the status line; phone check (iOS Safari,
   Android Chrome) on the Pages preview.
6. **Hold tip and seen flags**: tests that load a config saved without `hints`, that hard reset
   and "Show tips again" clear them, and that the tip follows its show and retire rules.

## Open questions

- None.
