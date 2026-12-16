# Draft: layouts for the Bestiary, the AP page and the act interlude

- **Status**: Draft for the operator (fronty-boi, 2026-12-16). Layout only: no code, no numbers.
- **Inputs**: [0003](../decisions/0003-ui-cue-vocabulary.md), [0004](../decisions/0004-notes-page.md),
  [0006](../decisions/0006-combat-ap-equipment.md) §8 and §17, [0007](../decisions/0007-bestiary-and-mastery.md)
  ("a second story"), [0016](../decisions/0016-capitalization.md), ROADMAP §3, and the current
  `upgrades.svelte`, `adventure.svelte`, `journal.svelte`, `ViewLayout.svelte`, `StoryModal.svelte`
  and `navbar.svelte`.
- All wireframe text is player-facing, so it is lowercase (0016). Proper names keep capitals
  (the Tomes, Penn Station). `AP`, `KP`, `EXP` stay uppercase.
- Breakpoints reused from the upgrades page: **desktop >= 1024px** (two panes, sticky side column),
  **tablet 768-1023px** (stacked, 3-col grid), **phone < 768px** (stacked, 2-col grid, 1-col under 380px).

---

## 1. Bestiary tab

### Shape

Same skeleton as the upgrades page: `ViewLayout` with `bottomFade`, a list of collapsible zone
sections, and a details pane that is a sticky sidebar on desktop. Adventure (0006 §17) mirrors
upgrades with the fight on the left; the bestiary follows **adventure's** side (details left,
list right) so the two neighbouring tabs feel like a pair. (Easy to flip: `order` on the
side column.)

The list is **by number, grouped under zone headers** (collapsible, same `category-section`
look as adventure's zone headers: name, a `seen/total` count, and +/- toggle). Only open zones
appear, matching 0006 §17 ("no ??? for a zone that isn't open").

### Row states (0007 + operator 2026-12-16)

| State        | Row shows                                          | Look                                                   |
| ------------ | -------------------------------------------------- | ------------------------------------------------------ |
| unmet        | nothing (no row)                                   | hidden. Numbering just skips: #001, #002, #004         |
| seen         | `#003  giant Penn Station sewer rat`, a `seen` tag | dimmed (opacity .6), dashed border like a preview card |
| defeated     | number, name, defeat count, unlocked story if any  | full contrast, solid border, a check glyph             |
| unread story | same as defeated, plus a **blue dot**              | blue = something new to read (0003)                    |

Never colour alone (0003 rule 5): seen vs defeated differ by border style and a glyph, not hue.
Green is not used: nothing in the bestiary is "act now". A defeated entry is not green.

### Desktop (>= 1024px)

```
+------------------------------------------------------------------------------+
| (header: EXP, level)                                                         |
+------------------------------------------------------------------------------+
| bestiary   9 defeated / 12 seen              adventure bonus  x1.18          |
+--------------------------------+---------------------------------------------+
| #003  sewer rat           x14  | v new york                         7 / 7 +/-|
| ------------------------------ |  +---------+  +---------+  +---------+       |
| defeated   tier 2 of 3         |  | #001    |  | #002    |  | #003  * |       |
|                                |  | sewer.. |  | pigeon  |  | giant.. |       |
| defeats    14 / 100 (tier 3)   |  | x40  ok |  | x12  ok |  | x14  ok |       |
| [####......] ^1  ^10    ^100   |  +---------+  +---------+  +---------+       |
|                                |  +---------+  +- - - - -+                    |
| drops                          |  | #004    |  : #006    :   (#005 not met,   |
|  - rat tail  - subway token    |  | ...     |  : seen    :    so no row)      |
|                                |  +---------+  +- - - - -+                    |
| [ read its story        v ]    |                                             |
|  ----------------------------  | > jersey                           0 / 7  + |
|  (prose, Lato, ~65ch, scrolls  |                                             |
|   inside the pane)             |                                             |
|                                |                                             |
| [<  #002]            [#004  >] |                                             |
+--------------------------------+---------------------------------------------+
```

`*` = blue unread dot. Dashed boxes = seen only. The details pane is 18-24rem (wider than the
upgrades sidebar's 18.33rem: the prose needs room, so ask for ~24rem), `max-height: calc(100dvh
/ var(--zoom, 1) - 15rem)` with inner scroll, as upgrades does.

**Cards, not rows?** Two options for the list items:

- **A. Upgrade-style cards** in an `auto-fill, minmax(10rem, 1fr)` grid (reuses `.card`; number on
  the top-left like the level badge, defeat count where the cost goes). Pokédex feel. **Recommended.**
- **B. One row per entry** (full-width list). More legible for names, longer scroll.

### Phone (375px)

List first, then the reader. Two layers:

1. **List**: 2-col card grid (1-col under 380px, as upgrades does), zone headers full width.
2. **Tap a defeated/seen card -> a bottom sheet**. The upgrades overlay is a fixed panel capped
   at `45vh`, which is too short for prose. So the bestiary reuses the same _mechanism_ (fixed,
   above the navbar, close button, `details-open` bottom padding on the grid) but is taller:
   `max-height: calc(100dvh - 11rem)`, with the stats on top and the story as an expandable
   section that gets the rest of the height and scrolls inside. Seen-only entries get the short
   sheet (name, `seen`, "defeat it to learn more.").

```
 375px list                           375px sheet (entry open)
+-----------------------------+      +-----------------------------+
| bestiary  9/12      x1.18   |      | (list, dimmed behind)       |
+-----------------------------+      +=============================+
| v new york            7/7 - |      | #003 giant Penn Station  [x]|
| +----------+ +----------+   |      |      sewer rat              |
| | #001     | | #002     |   |      | defeated x14   tier 2/3     |
| | sewer rat| | pigeon   |   |      | [####....] next at 100      |
| | x40   ok | | x12   ok |   |      | drops: rat tail, token      |
| +----------+ +----------+   |      | [ read its story      v ]   |
| | #003 *   | +- - - - - +   |      | ----------------------------|
| | giant..  | : #006     :   |      | (prose, scrolls here)       |
| | x14   ok | : seen     :   |      | ...                         |
| +----------+ +- - - - - +   |      | [< #002]            [#004 >]|
| > jersey              0/7 + |      +=============================+
+-----------------------------+      | navbar                      |
| navbar                      |      +-----------------------------+
+-----------------------------+
```

### The entry details (both layouts)

Top to bottom: `#003` + name, a status line (`defeated x14`), the **bonus tier bar**
(a progress bar with tier ticks at the rank's thresholds, e.g. 1 / 10 / 100; sizes come from
gamey-boi, 0007 §3 "defeat counts become bonus tiers"), drops, then the story.

- **Story is opt-in**: collapsed behind a "read its story" button, same accordion idiom as the
  Notes topics (0004). Opening it marks it read (clears the blue dot). Closing keeps it read.
- **Typeface**: Lato for the prose, as Notes does for the character's voice; JetBrains Mono for
  the chrome (numbers, stats), as elsewhere. Line length capped near 65ch.
- **Placeholder**: until the operator writes an entry, the section shows a muted line
  ("this entry hasn't been written yet.") and no unread dot. Never ship the placeholder as a
  dotted entry.
- **Seen vs defeated**: the story button only exists on a defeated entry whose story has
  unlocked (safe return from the run, 0007). A defeated enemy whose run hasn't returned yet
  shows `defeated`, with "its story unlocks when you get home." in the section.

### "Read in order" mode?

The data is a story told in number order, with gaps allowed. A separate mode (a distinct
screen, auto-skipping to the next unread) is more build than it earns. Recommended instead:
**prev / next buttons inside the reader** that step to the previous or next _unlocked_ entry
that has a story, skipping unmet ones, with a small `(2 missing before this one)` hint when
there is a gap. Same component on phone and desktop, no extra page. It also gives a quick
"read it start to finish" path. Revisit a full mode only if the operator wants a book-like
chapter view (see questions).

### Components

- **Reuse**: `ViewLayout` (title `bestiary`, `bottomFade`); the `.card` look and states from
  `upgrades.svelte`; the collapsible zone header (`category-section`, `toggleCollapsed`,
  `isCategoryExpanded` from `upgrade-display.ts`, as adventure does); `narrowScreen` /
  `trackNarrowScreen` from `utils/narrow.svelte.ts`; `.pulse` + `--pulse-color` for the unread
  cue; the Notes accordion for "read its story".
- **Add**:
  - `views/bestiary.svelte` (view only).
  - `components/BestiaryCard.svelte` (the card).
  - `components/EntryReader.svelte` (stats + tier bar + drops + story + prev/next), used in the
    sidebar and the sheet.
  - `components/TierBar.svelte` (progress bar with threshold ticks). Possibly shared with gear
    mastery (0006 §3) later.
  - `components/DetailsPanel.svelte`: a sidebar-on-desktop, overlay-on-phone shell. Today that
    CSS lives inside `upgrades.svelte` (about 200 lines). Extracting it would serve the
    bestiary, the AP page and the existing upgrades page. **Recommend extracting it first as its
    own refactor PR** and migrating upgrades onto it, rather than copying it a third time.
- **State**: view-only UI state (selected number, collapsed zones, story open) stays in the
  component, like adventure's `collapsedZones` (no save). Read/unread of a story needs
  persistence (see question 4).

---

## 2. AP upgrades page

### Shape

Its own page directly **after Upgrades** in the nav. An AD-style grid: many one-time upgrades
laid out in **tiers (rows) and branches (columns)**, plus a short section of **rebuyable
permanent scalers** (Discipline-style, uncapped, rising cost). Whether branches are
active/passive is open (0006 §8), so the branch headers below are placeholders.

### Tile states

Reuses the upgrade card's states and 0003's vocabulary. No new colours.

| State           | Look                                                                           |
| --------------- | ------------------------------------------------------------------------------ |
| bought          | yellow border + `owned` pill, same as a maxed upgrade card                     |
| affordable      | green border, green cost pill (`12 AP`)                                        |
| unaffordable    | opacity .6, plain pill                                                         |
| locked (prereq) | dashed border, opacity .45, a lock glyph, "needs: <name>" in place of the cost |
| selected        | inverted (`--text` background), same as upgrades                               |

A locked tile still shows its **name and its prerequisite** (AD shows the whole grid from
the start so the player can plan). Its effect text stays hidden until the prerequisite is
bought, so there is something left to discover. Ask the operator (question 6).

### Desktop (>= 1024px)

Two panes as upgrades: the grid left, the details sidebar right (sticky, 18.33rem). A balance
strip tops the grid.

```
+------------------------------------------------------------------------------+
| ap  128                 resets at retreat      [ tap to buy ]  [ show owned ]|
+--------------------------------------------------------+---------------------+
| permanent scalers                                      | second wind         |
| +----------------------------------------------------+ | -------------------- |
| | discipline share      lv 4   +10% -> +12%   40 AP  | | a steadier breath   |
| +----------------------------------------------------+ | effect: heal 5% ... |
| | ap gain               lv 2   x1.3 -> x1.45  25 AP  | | cost: 25 AP         |
| +----------------------------------------------------+ | needs: tough hide   |
|                                                        | [ purchase ]        |
| tier 1                                                 |                     |
| +----------+ +----------+ +----------+ +----------+   |                     |
| | tough    | | quick    | | sharp    | | scav-    |   |                     |
| | hide     | | feet     | | eye      | | enger    |   |                     |
| | 8 AP  ok | | 8 AP     | | 8 AP     | | owned    |   |                     |
| +----------+ +----------+ +----------+ +----------+   |                     |
| tier 2            (each needs the tile above it)       |                     |
| +----------+ +- - - - -+ +----------+ +- - - - - +    |                     |
| | second   | : lock    : | ...      | : lock     :    |                     |
| | wind     | : needs.. : |          | : needs..  :    |                     |
| +----------+ +- - - - -+ +----------+ +- - - - - +    |                     |
+--------------------------------------------------------+---------------------+
```

Tiers are labelled rows (full-width `tier N` caption); columns are the branches. On desktop a
thin connector line from a tile to the one it unlocks is optional polish (CSS pseudo-element,
no layout change). Not needed for v1: the "needs:" text carries it.

### Phone (375px): how the grid works on a narrow screen

A true 4-column AD grid does not fit. The proposal **keeps the tier ordering and drops the
columns**:

- Tiers become **collapsible sections** (like the upgrade categories), tile order inside a tier
  = branch order, in the 2-col grid (1-col under 380px).
- Prerequisites are never drawn as lines on a phone: a locked tile shows `needs: <name>`, and
  tapping any tile opens the details overlay (same fixed panel as upgrades), which names the
  prerequisite and its state.
- The scalers section is full-width rows (one per line): level, next gain, cost pill.
  Wide rows read better than 2-col cards for "x1.3 -> x1.45".
- A bought tile in a finished tier collapses away under `show owned` off, exactly like the
  upgrade categories, so late-game the page does not become a wall of owned tiles.
- The balance strip is a sticky one-line bar at the top: `ap 128  resets at retreat`.
- `tap to buy` and `show owned` are the upgrades page's existing config toggles. Reusing them
  keeps one mental model (question 7).

```
 375px
+-----------------------------+
| ap 128      resets at retreat|
| [ tap to buy ] [ show owned ]|
+-----------------------------+
| v permanent scalers         |
| +-------------------------+ |
| | discipline share  lv 4  | |
| | +10% -> +12%    40 AP ok| |
| +-------------------------+ |
| | ap gain           lv 2  | |
| | x1.3 -> x1.45   25 AP   | |
| +-------------------------+ |
| v tier 1                  1/4|
| +----------+ +----------+   |
| | tough    | | quick    |   |
| | hide     | | feet     |   |
| | 8 AP  ok | | 8 AP     |   |
| +----------+ +----------+   |
| > tier 2                  0/4|
+-----------------------------+
```

### Components

- **Reuse**: `ViewLayout` (`title="ap upgrades"`, `bottomFade`), the `.card` snippet and its
  states, `Switch`, the category header, `DetailsPanel` (from section 1), `formatCompact` /
  `formatCondensed` for costs, `config.tapToBuy` and `config.showOwned`.
- **Add**:
  - `views/ap-upgrades.svelte`.
  - `components/UpgradeCard.svelte`: the card snippet pulled out of `upgrades.svelte`. Needed so
    both pages share one card. This touches the existing upgrades file, so it is a separate
    refactor step (same PR as the `DetailsPanel` extract).
  - `components/ScalerRow.svelte`: the rebuyable row.
  - Affordable-count helper for the nav cue, parallel to `getAffordableCountByCategory`.
- **Not decided here**: the upgrade data and prerequisite schema (buildy-boi, in YAML, hard
  rule 3). The view only needs `id`, `name`, `tier`, `branch`, `cost`, `requires[]`, and the
  bought/affordable/locked state.

---

## 3. Act interlude (cutscene)

### Two surfaces

**A. The popup**: a new `CutsceneModal.svelte`, a cousin of `StoryModal` (same fixed container
between header and navbar, same card, same `add to journal` button). Instead of one text block
it plays N short blurbs one after another.

- One blurb on the card at a time, centred, in the modal's mono type. A new blurb replaces the
  previous by cross-fade (reusing `svelte/transition` `fade`). The previous blurbs do not pile
  up: it reads as a beat-by-beat scene.
- A progress strip of N dots under the text (`o o * o o`) plus a `2 / 5` text label for screen
  readers. Not clickable.
- **Advance**: auto-advances after a reading time per blurb (a constant that scales with
  length, in `constants/game.ts`, like `BUTTON_DELAY_MS`); **tap/click anywhere, Enter or Space
  advances at once**. A "skip" link is not needed: skipping jumps to the last blurb, because
  the full text is in the journal.
- **After the last blurb**, the `add to journal` button appears (keeps StoryModal's behaviour:
  it never appears before the end; the 3-second delay is dropped because the blurbs have
  already taken the time).
- **Reduced motion**: no auto-advance, no cross-fade. **All blurbs show at once**, stacked
  with the same spacing as the journal page, in a scrollable card, and the button appears
  after the existing 3 s delay. It must be a layout the card can scroll: use the existing
  `.modal-content { overflow-y: auto }`.
- `aria-live="polite"` on the blurb region so a screen reader reads each blurb as it appears.
  Escape behaves as StoryModal's (dismisses, entry stays unread in the journal).

```
 popup, phone 375 / desktop alike (card width differs, per StoryModal)
+----------------------------------------+
|                                        |
|                                        |
|     "the subway station was empty.     |
|      that was the first wrong thing."  |
|                                        |
|                                        |
|                 o o * o o              |
|                  3 / 5                 |
|                                        |
|          [ add to journal ]            |   <- appears after blurb 5
+----------------------------------------+

 reduced motion: all five blurbs stacked in the card, scrollable, then the button
```

(Sample text is illustrative only: the operator writes the real lines.)

**B. The journal page.** The interlude is one page in the chapter carousel, between two
chapters, as `ROADMAP` says, titled **act II interlude** (a heading, so lowercase per 0016; "II"
stays uppercase as a Roman numeral).

- Arrows step through _pages_, so the interlude is reached by the same `←`/`→` buttons. The
  arrow cue (blue glow when unread that way) already works per page.
- The counter line: chapters keep their own numbering. The interlude does **not** take a
  chapter number, so the subline reads `between chapters 1 and 2` instead of `chapter 2/9`.
  Chapters stay renumberable (0004 says saves store entry ids, not chapter numbers).
- The blurbs read as **one monologue**: one continuous block of text, not one card per entry.

### How it differs from a normal chapter

| Normal chapter                                 | Interlude                                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| title in Caveat, `chapter n/N`                 | title `act II interlude` in JetBrains Mono, small, letter-spaced; subline `between chapters 1 and 2`        |
| each entry its own padded card, gap 1.5rem     | no cards: blurbs are paragraphs of one text, tight, with a `·` between them                                 |
| entry text left-aligned, up to 90ch on desktop | centred, narrower (~60ch), more vertical padding                                                            |
| header on `--bg`, body on `--alt-bg`           | header and body both on `--bg`, an inset 1px `--text` rule frame, so it reads as "a different kind of page" |
| unread = a blue ring on each unread entry      | unread = one blue ring on the whole text block, acknowledged as a unit                                      |
| entries unlock separately                      | all blurbs unlock together (the cutscene played)                                                            |
| Caveat handwriting                             | same Caveat, so it is still his hand, but a size larger and in italics for the "spoken" feel                |

Rationale: the interlude should feel like a held breath between two chapters, not a longer
chapter. Keep it recognisably his handwriting (same Caveat), change the frame, the alignment
and the cards. All colours are existing tokens.

```
 chapter page                          interlude page
+------------------------------+      +------------------------------+
| [<]   awakening          [>] |      | [<]  act II interlude    [>] |
|       chapter 2/9            |      |      between chapters 1 and 2|
+------------------------------+      +------------------------------+
|  +------------------------+  |      |                              |
|  | first entry text...    |  |      |   the subway station was     |
|  +------------------------+  |      |   empty. that was the first  |
|  +------------------------+  |      |   wrong thing.               |
|  | second entry text...   |  |      |            .                 |
|  +------------------------+  |      |   the second wrong thing was |
|                              |      |   the map in my pocket.      |
+------------------------------+      |            .                 |
                                      |   ...                        |
                                      +------------------------------+
```

### Data and state implications (not decided here)

- A cutscene is **one journal unit** with N lines (new YAML shape, e.g. `kind: interlude` and a
  `lines:` list) rather than N independent entries, so the popup can play it and the journal can
  render it as one page. The old `ch2-adventure-unlock` entry is replaced by the Act II scene
  (ROADMAP). buildy-boi owns the schema and the migration if saved entry ids change (rule 2).
- "Seen" for the page = acknowledged once, like an entry.

### Components

- **Reuse**: `StoryModal` container, card and button styling (factor the shared CSS rather than
  copy it); `chapterArrowCues` / `.pulse` for the arrow cue; `journal.svelte` as is for chapters.
- **Add**: `components/CutsceneModal.svelte`; a branch in `journal.svelte`
  (`{#if currentChapter.kind === 'interlude'}`) or a small `InterludePage.svelte` so the
  journal does not grow another 100 lines of CSS; a `readingTime(text)` util; constants for the
  reading-time floor and per-character rate.

---

## 4. Nav cues (per 0003)

### Placement

```
practice  upgrades  [AP]  library  meditation  adventure  [bestiary]  retreat  journal  notes  stats  settings  about
```

- **AP page**: directly after Upgrades (operator). Appears with the first AP earned.
- **Bestiary**: directly after Adventure (operator: "next to Adventure"). Appears with the first
  entry unlock (the safe return from the first won run).
- Icons (Lucide, from the same pack): bestiary `PawPrint` (a creature record, distinct from
  `Compass` and `Book`), AP page `Sparkles` (a currency/spark). Both exist in the installed
  `@lucide/svelte`; the operator picks the final art (question 8).
- Two more buttons lengthen a bar that already scrolls on phones, so the existing off-screen
  chevron (0003) matters: a cue on an off-screen button already surfaces as a coloured chevron.

### Cue per page

| Page     | Cue                         | Colour | Shape / when                                                                                           |
| -------- | --------------------------- | ------ | ------------------------------------------------------------------------------------------------------ |
| AP       | newly unlocked system       | blue   | `.pulse` x3 ring when the button first appears, steady ring until first visit                          |
| AP       | an AP upgrade is affordable | green  | green icon (like Upgrades' `hasAvailableUpgrades`); pulse on the "just became affordable" edge only    |
| AP       | unspent AP, none affordable | none   | no cue (nothing to do), so green keeps meaning "you can act"                                           |
| Bestiary | newly unlocked system       | blue   | `.pulse` x3 + steady ring until first visit                                                            |
| Bestiary | unread story entries        | blue   | count badge (`.notification-badge.journal-badge`) like Journal and Notes; clears as stories are opened |
| Bestiary | new entry unlocked          | blue   | one `.pulse` on the badge when the count rises (edge-triggered), steady after                          |

Rules from 0003 that apply:

- Pulses are edge-triggered and three cycles (rule 1); not on page load (rule 2). The next-goal
  accent is not used: nothing here is "where the game wants you to head".
- Status colours stay on the current page (operator 2026-12-13). The first-visit "new system"
  ring ends when the page is visited (rule 3), but the unread badge and affordable icon stay.
- Priority for the two-pulse budget (rule 4): newly unlocked system (blue) beats affordable
  (green) beats unread (blue). The first AP and the first entry usually arrive on the same
  return, so both new-system rings pulse; with the Journal's own unread badge that is three
  blue cues. The cap drops the lowest, the Journal badge, to steady.
- Off-screen chevron ranks as 0003 says (yellow, green, blue, accent): AP green outranks blue.
- Never colour alone (rule 5): the AP icon pairs green with the icon colour change plus the
  affordable count where room allows; the bestiary uses a numbered badge. Under reduced motion
  the pulse is the static ring.
- Orange `--red` idle cue: unrelated to these pages. The Bestiary never shows it.

### Components

- **Reuse**: the navbar's `.notification-badge.journal-badge`, `.cue-ring`, `.pulse`,
  `use:navButton` and the edge-cue code.
- **Add**: `Game.showAp()`, `Game.showBestiary()`, `hasAffordableApUpgrade()`,
  `getUnreadBestiaryCount()` (buildy-boi, derived from state), two `MenuView` values
  (`'ap'`, `'bestiary'`) in `types/index.ts`, and two `{#if}` buttons in `navbar.svelte`.

---

## Rollout suggestion

1. Refactor PR: extract `DetailsPanel` and `UpgradeCard` from `upgrades.svelte`. No visual change.
2. AP page (once the AP upgrade data exists).
3. Bestiary tab.
4. Cutscene modal + journal interlude page.
5. Nav cues, with each page.

Verify at 375px and 1440px, on every theme (light and dark) for the new states, with reduced motion
on for the popup and the pulses, and on a phone (iOS Safari: no tap flash, no zoom; reuse
`touch-action: manipulation` and `-webkit-tap-highlight-color: transparent`).

## Questions for the operator

1. **Unmet entries**: fully hidden (the numbering simply skips, as drawn), or a `#005 ???` placeholder
   row that makes the zone's size visible (Pokédex style)? Hidden is better for surprise; `???`
   is better for the completionist goal.
2. **Bestiary cards or rows**: upgrade-style cards (recommended) or one entry per line?
3. **Reader**: is prev/next inside the reader enough, or do you want a dedicated "read the story in
   order" mode (a book view that jumps to the next unread)?
4. **Read state for stories**: it must persist (blue dot, badge count). 0004's Notes uses the
   already-reserved `seenNotes`; the bestiary has no such field, so this needs a save field and a
   migration (hard rule 2), or a workaround logged in SAVE-MIGRATIONS (e.g. in config). OK to
   add the field with the bestiary's save change?
5. **Mobile reader height**: the sheet is about 70% of the screen, covering the list. Acceptable,
   or should an opened entry take over the whole page with a back button?
6. **AP grid**: show the whole grid from the start (names and prerequisites visible, effects hidden
   until the prerequisite is bought), or reveal tiers as the player advances? Also, do you want
   active and passive as branch columns, and a first-pass count of tiles (it sets the wireframe
   width)?
7. **Shared toggles**: reuse `tap to buy` and `show owned` from Upgrades on the AP page (one
   setting), or give the AP page its own?
8. **Icons and the AP balance**: are `PawPrint` and `Sparkles` fine, and should the AP total also
   appear in the global header, or only on the AP page?
9. **Interlude subline**: "between chapters 1 and 2" instead of a chapter number, and the interlude
   not taking a number. OK? Should the popup's auto-advance exist at all, or tap-to-advance only
   (more control, but a distracted player would stall the scene)?
10. **Interlude look**: it reuses your Caveat hand but changes the frame and drops the cards. Do you
    want it to look more different than that (a different typeface, a darker page), or is "quiet
    and centred" right?
11. **Bestiary bonus display**: show the running adventure multiplier (`x1.18`) in the page
    header, or keep numbers off the page until a tier is reached?
