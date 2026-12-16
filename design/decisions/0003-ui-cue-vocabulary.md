# 0003: UI cue vocabulary, next-goal cue and press-and-hold discoverability

- **Status**: Implemented (closed by the operator 2026-12-12)
- **Date**: 2026-12-11
- **Scope**: `src/lib/styles/themes.css`, `src/app.css`, `src/lib/navbar.svelte`, `src/lib/header.svelte`, `src/lib/views/practice.svelte`, `src/lib/views/journal.svelte`, `src/lib/views/library.svelte`, `src/lib/views/settings.svelte`, `src/lib/game.ts`, `src/lib/constants/game.ts`, `src/lib/config.ts`

## Context

The UI uses colour and motion without one consistent meaning, so it is hard
to tell where the game wants you to look next. As of 0.4.1:

- The navbar marks the **current page in red** (`class:red`). Nothing else in
  the navbar is red.
- Every "!" badge is **yellow** (`.notification-badge`, `var(--yellow)`):
  blocked studying, name change blocking, and name change merely available.
  The code comments call them red, blue and green.
- Green marks some actionable states: Upgrades (`Game.hasAvailableUpgrades()`),
  the Library stat-training nudge, and Adventure "ready" or "new".
- Adventure "new" depends on `adventureViewed`, which isn't saved, so the icon
  turns green again on every reload (SAVE-MIGRATIONS ledger #4). The operator
  has come to like that as a "next goal" nudge.
- Motion is ad hoc and loops forever: the journal's blue `pulse-border`,
  the Library's red `pulse-border` on a blocked card (hardcoded
  `rgba(255,0,0,.4)`), the header bar's `glow`, and Practice's
  `.auto-clicking` scale pulse. None of them honour `prefers-reduced-motion`.
- "Level up available" is signalled three ways at once: the Practice button
  text, the green Upgrades icon and the glowing header bar.
- Press-and-hold on Practice auto-clicks at 5/s (`setInterval(…, 200)`,
  hardcoded in `practice.svelte`), and nothing tells the player it exists.
- Theme contrast: several light modes put cue colours under 3:1 against the
  background (Midnight Black light: green 1.45, red 1.80, blue 2.34; Prussian
  Blue light: green 2.17, red 1.70; Titanium White light: green 2.64), and
  Prussian Blue sets `--blue` equal to `--text`.

This came out of team huddles on 2026-12-11 (gamey, fronty and story); the
operator answered the open questions the same day.

## Goals / Non-goals

- Goal: give each colour and motion one meaning across the whole UI.
- Goal: one deliberate "next goal" nudge instead of an accidental one.
- Goal: let players discover press-and-hold without reading anything long.
- Goal: no cue fatigue. Only a few things should ever be moving.
- Goal: every cue readable on every theme, in light and dark mode.
- Non-goal: explicit tutorials in the story. The journal only alludes and
  hints. Plain how-to text belongs on a **help page** (separate design doc, on the ROADMAP).
- Non-goal: changing the hold rate's balance. It stays 5/s and becomes a
  named constant.
- Non-goal: any change to the game save.

## Prior art

- **Grimoire** (`design/reference/grimoire.md`): holds back information until
  the player has shown they're ready. Same here: the hold tip waits until the
  player is clearly mashing.
- **Cookie Clicker**: its always-shimmering store shows what to avoid, because
  a permanent shimmer turns into noise.
- **Antimatter Dimensions**: affordable means highlighted, with no motion.
  That is our steady-state green.
- **Gruvbox**: the operator's preferred palette. Muted, warm accents that stay
  readable without glare. Inspiration for the cue colours, not a new theme.

## Decision

### Cue vocabulary

| Cue        | Meaning                                       | Examples                                                                       |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| **Green**  | You can act here                              | Upgrade affordable, training startable, adventure ready, name change available |
| **Blue**   | Something new to read                         | Unread journal, newly unlocked system                                          |
| **Yellow** | Needs attention: progress has stalled         | Studying blocked, name change blocking the story                               |
| **Red**    | Error or destructive                          | Hard reset, failed save import. Never a navigation cue                         |
| **Accent** | Next goal: where the game wants you to head   | Adventure before it is unlocked                                                |
| **Pulse**  | A modifier, not a colour: "this just changed" | Applied to green, blue, yellow or accent when the state turns on               |
| Neutral    | You are here                                  | Current page: 3px bottom bar, full-contrast icon, `aria-current`               |

Rules:

1. **Pulses are edge-triggered.** A pulse starts when a state turns on, runs
   three cycles, then settles to a steady cue. It never loops forever.
2. **On page load, only the next-goal cue pulses.** Every other cue appears
   steady at load and pulses only on a transition during play. This keeps the
   reload nudge the operator likes without a burst of motion at startup.
3. **Visiting the target ends the pulse** for that state.
4. **At most two things pulse at once.** Priority, highest first: newly
   unlocked system (blue), needs attention (yellow), level-up or
   affordable-upgrade edge (green), unread journal (blue), training
   startable (green). Ties go to the newest. Red never pulses.
5. **Never rely on colour alone.** Each cue pairs colour with a shape: a
   badge, a dot, the ring, or the bar.
6. Under `prefers-reduced-motion`, the pulse becomes a static ring.

### Next-goal cue

- `Game.nextGoal()` returns at most one page id, or `null`. Only one next
  goal exists at a time.
- Look: the nav button's ring pulses three times in `--accent` on page load
  (or when the goal first appears), then holds a soft steady glow.
- First goal: **Adventure**, from when it appears (level 4) until
  `adventureModeUnlocked`. Once all four stats meet the requirement, it is
  green instead (you can act). Both conditions derive from existing save
  state, so `adventureViewed` and its "new" highlight go away, and ledger #4
  is resolved without a migration.
- Each goal retires once the player has used its system, derived from game
  state where possible. A goal that can't be derived uses a seen flag (below).

### Theme palette

- Every theme gets a new `--accent` token, a hue distinct from the other four
  cues.
- Every cue colour must reach at least 3:1 against both `--bg` and `--alt-bg`
  (WCAG 1.4.11, non-text), and at least 4.5:1 against `--bg` wherever it
  renders as text. Cues must also be distinguishable from each other and from
  `--text`.
- Fronty-boi picks the values, using Gruvbox's muted warm tones as
  inspiration while keeping each Bob Ross theme's identity. A unit test parses
  `themes.css` and enforces the contrast floor.
- `--red` leans orange (toward Gruvbox's orange rather than its red), which
  the operator prefers for its muted tone. It must stay clearly distinct from
  the amber `--yellow`, and the test checks that too. The variable keeps its
  name.

- **Stat identity colours** are not cues. Each theme defines `--stat-str`,
  `--stat-agi`, `--stat-wil` and `--stat-end`: muted tints with a consistent
  hue per stat across themes. They are used only on the Stats page, on a
  stat's abbreviation, level and progress bar, so its parts stand out. They
  follow the same contrast rules as cues, and the test keeps them visibly
  apart from every cue colour and from each other.

### Shared pulse primitive

Use one global `.pulse` class and one `@keyframes` in `src/app.css`, driven
by `--pulse-color` (default `currentColor`). It animates `box-shadow` and
`opacity` only, with no layout changes, and uses
`animation-iteration-count: 3`. Restarting it means re-keying the element
(`{#key}`), because re-adding a class doesn't replay a CSS animation. In
legacy-mode components, the "was off, now on" edge is a `$:` block that
compares against the previous value.

It replaces journal's `pulse-border`, Library's `pulse-border` (which becomes
yellow, since a blocked card needs attention rather than signalling an
error), the header's `glow`, and Practice's `.auto-clicking`. Views that
use `--red` or `--blue` as decoration rather than as a cue (Library's red
border on a blue item, Meditation's red bar) move to neutral colours. When the next
purchase is affordable, the header bar pulses once and then stays solid,
because the button text and the green nav icon already say so.

### Press-and-hold

- The rate becomes `HOLD_CLICK_INTERVAL_MS = 200` in `constants/game.ts`. It
  isn't an upgradeable stat for now. Hold is available from the start; a
  fixed 5/s cap keeps clicking from outscaling idle income.
- **Visible hold:** the Practice icon ticks in size once per auto-click
  (icon only, so the status text never shifts). No ring: the operator found
  the tick enough. Under reduced motion, the icon holds still.
- **Tip:** plain, factual text in the button's status line (where "level up
  available" and "click me" appear): **"hold for steady practice"**. Priority
  in that line: level up available, then check upgrades, then the tip, then
  the default click text.
  - It appears after 25 taps, or 10 s of tapping faster than 2 taps/s.
  - It retires for good after the first hold of 1 s or more.
  - If ignored, it shows once more after the next level-up, then never again.
  - It never shows once Studying unlocks; by then the player has moved on.
  - The thresholds live in `constants/game.ts` next to the hold interval.
- **Input hardening:** prevent the long-press context menu (`oncontextmenu`),
  use `setPointerCapture`, stop on `pointercancel` as well as `pointerup` and
  `pointerleave`, stop when the page is hidden (`visibilitychange`), make sure
  `onclick` doesn't add an extra click after a hold, and support holding
  Space or Enter.

### Crit feedback

Today a crit replaces the status line with a bold red "+N EXP" for 1.5 s.
While holding at 5/s, crits arrive faster than they fade, so the line stays
red and reads like an active buff. Each crit also starts its own timeout that
never cancels the earlier ones, so the line flickers.

- Crits leave the status line. The line only shows standing information.
- Each crit spawns a floating "+N" (Cookie Clicker style) that drifts up from
  the icon and fades in about 0.8 s, larger than the status text. It is the
  only crit feedback: the old "CRIT!" pop is removed (one element, less
  motion while holding).
- Colour: bold `--text`. Motion carries it, so no cue colour means "crit".
- At most a few floating numbers at once; the oldest is dropped.
- Under `prefers-reduced-motion`, the number fades in place without drifting.

### Seen flags (settings, not the save)

UI hints and cues that can't be derived from game state record what the
player has seen in `tomeclicker_config` (`config.ts`), next to the theme and
other UI preferences. The game save doesn't change, so no migration is
needed.

- Shape: `Config.hints`, persisted as a `hints` object, starting with
  `holdTipShows: number` (0–2) and `holdLearned: boolean`. New hints add
  fields here. Configs saved without `hints`, or with missing fields, load
  with defaults.
- **Hard reset** also resets the hints, so a fresh game re-teaches.
- Settings gets a **"Show tips again"** button that resets the hints without
  touching the game.

- **Name-change badge is green** (operator, 2026-12-13): setting your
  name is something you can do, so its "!" badge on Settings is green, not
  blue. It stays yellow once it blocks the story (after adventure unlocks).
- **Adventure waits on a name: yellow** (operator, 2026-12-13): after the
  first unlock click, until a name is set, the Adventure icon is yellow
  (stalled) instead of green. The green Settings badge shows where to act.
  On the Adventure page the "Define your identity" requirement has a yellow
  border and a red ✗ until a name is set.
- **Adventure runs: a calm dot, and yellow after a death** (2026-12-14,
  delegated to the UI lead): while a run is going, the Adventure icon gets a
  small neutral dot (`--text`, no colour, no pulse): it is in progress, not
  something to act on, so green would overload "you can act now". After a
  death the idle slot is empty and the player has to pick again, which is
  stalled progress, so the icon is yellow until a run or a Library action
  starts. Derived by `Game.adventureNavState()`.
- **Status colours stay on the current page** (operator, 2026-12-13):
  green and yellow icons and the badges no longer disappear when you open
  that page, since the state is still true. Only the next-goal ring turns
  off there ("go here" is done). The underline stays the only current-page
  marker; a neutral background tint is an option if it proves unclear.
- **An empty idle slot is orange** (operator, 2026-12-16): when the idle
  slot holds nothing (no Library action, no adventure run) and something
  could start, every page that can fill it (the Library, and Adventure once
  unlocked) shows `--red`, which leans orange. This makes the Library's
  unlock noticeable, and it replaces the yellow Adventure icon after a
  death (the slot is empty then too). It amends the table above: red was
  "never a navigation cue"; an idle slot doing nothing is now the one
  exception. It ranks above green on the same icon, and in off-screen
  chevrons it ranks with yellow, just below it. The green "train a stat" hint on
  the Library icon is removed: the orange cue does that job.
- **Off-screen nav cues** (2026-12-13): when a navbar button with a cue is
  scrolled out of view, a chevron in that cue's colour appears on the edge it
  is hidden past; tapping it scrolls the button into view. With several, the
  highest priority wins (yellow, green, blue, accent; ties to the nearest).
  No new colours or motion.

## Alternatives considered

| Option                                   | Pros                  | Cons                                 | Why not                                     |
| ---------------------------------------- | --------------------- | ------------------------------------ | ------------------------------------------- |
| Teach hold in a journal entry            | Diegetic              | Turns the story into a manual        | Story only alludes. Help page covers how-to |
| Hold rate as an upgrade ("Steady Hands") | Fits obsolescence arc | A balance change, and new save state | Deferred. Constant for now                  |
| Seen flags in the game save              | Reset with the game   | Needs a save migration (rule 2)      | Config plus reset-on-hard-reset is enough   |
| Next goal as green                       | No new colour         | Teaches players to ignore green      | Green means "act now" only                  |
| New `--cue-*` tokens for every cue       | Cues decoupled        | Indirection; most themes are fine    | Fix theme values; add only `--accent`       |
| Looping pulses (status quo)              | No code               | Cue fatigue                          | Edge-triggered is clearer                   |

## Rollout & verification

Each step is a small PR. None touches the game save, so rolling back is a
revert.

1. **Palette and navbar.** Cue colours and `--accent` per theme, the contrast
   test, the neutral current-page bar with `aria-current`, and badge colours
   per the vocabulary. Verify: `npm run validate`, and a look at every theme
   in light and dark mode.
2. **Upgrades counts and scroll fade** (agreed earlier, outside this doc's
   vocabulary). Verify: unit test for the per-category count.
3. **Pulse primitive.** `.pulse` with the reduced-motion fallback; migrate
   journal, Library, header and Practice. Verify: no infinite animations left
   (`grep infinite`), and a check with reduced motion on.
4. **Next-goal cue.** `Game.nextGoal()` with tests; remove `adventureViewed`;
   update SAVE-MIGRATIONS (ledger #4 resolved).
5. **Hold feedback, input hardening and crit feedback.** Verify: a test that a hold yields the
   expected clicks and that release adds none, crits no longer touch the
   status line, and a check on a phone (iOS
   Safari and Android Chrome) using the Pages preview.
6. **Hold tip and seen flags.** Verify: tests that load a config saved
   without `hints`, that hard reset and "Show tips again" clear them, and
   that the tip follows its show and retire rules.

## Open questions

- Resolved: no journal entry teaches or alludes to press-and-hold. The
  Practice tip and the help page cover it.
- Resolved: the help page is [0004](0004-notes-page.md) Notes.
