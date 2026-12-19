# Draft: layouts for the Bestiary, the AP page and the act interlude

- **Status**: Draft for the operator (fronty-boi, 2026-12-16). Layout only: no code, no numbers.
  The Bestiary tab (`views/bestiary.svelte`) and AP page (`views/ap-upgrades.svelte`,
  with `components/DetailsPanel.svelte`) are **built**; §1, §2 and §4 are kept short as
  their layout rationale. **§3, the act interlude, is not built** and is the live part.
- **Inputs**: [0003](../decisions/0003-ui-cue-vocabulary.md), [0004](../decisions/0004-notes-page.md),
  [0006](../decisions/0006-combat-ap-equipment.md) §8 and §17, [0007](../decisions/0007-bestiary-and-mastery.md)
  ("a second story"), [0016](../decisions/0016-capitalization.md), ROADMAP §3, and the then-current
  `upgrades.svelte`, `adventure.svelte`, `journal.svelte`, `ViewLayout.svelte`, `StoryModal.svelte`
  and `navbar.svelte`.
- All wireframe text is player-facing, so lowercase (0016). Proper names keep capitals; `AP`, `KP`,
  `EXP` stay uppercase.
- Breakpoints reused from the upgrades page: **desktop >= 1024px** (two panes, sticky side column),
  **tablet 768-1023px** (stacked, 3-col grid), **phone < 768px** (stacked, 2-col grid, 1-col under 380px).

---

## 1. Bestiary tab (built)

**Shape.** Same skeleton as the upgrades page: `ViewLayout` with `bottomFade`, collapsible zone
sections, and a details pane that is a sticky sidebar on desktop. It follows **adventure's** side
(details left, list right) so the two neighbouring tabs feel like a pair (`order` on the side column
flips it). The list is **by number, grouped under zone headers** (collapsible, adventure's
`category-section` look: name, `seen/total`, +/- toggle); only open zones appear (0006 §17: no ???
for a zone that isn't open).

**Row states (0007 + operator 2026-12-16):**

| State        | Row shows                                          | Look                                                   |
| ------------ | -------------------------------------------------- | ------------------------------------------------------ |
| unmet        | nothing (no row)                                   | hidden; numbering just skips: #001, #002, #004         |
| seen         | `#003  giant Penn Station sewer rat`, a `seen` tag | dimmed (opacity .6), dashed border like a preview card |
| defeated     | number, name, defeat count, unlocked story if any  | full contrast, solid border, a check glyph             |
| unread story | same as defeated, plus a **blue dot**              | blue = something new to read (0003)                    |

Never colour alone (0003 rule 5): seen vs defeated differ by border style and a glyph. No green: nothing
here is "act now".

- **Desktop:** details pane 18-24rem (about 24rem; the prose needs room), `max-height: calc(100dvh /
var(--zoom, 1) - 15rem)` with inner scroll. List items are **upgrade-style cards** in an
  `auto-fill, minmax(10rem, 1fr)` grid (number top-left like the level badge, defeat count where the
  cost goes; Pokédex feel). Rejected: one row per entry (more legible names, longer scroll).
- **Phone (375px):** 2-col card grid, zone headers full width. Tapping a card opens a **bottom sheet**
  reusing the upgrades overlay mechanism (fixed, above the navbar, close button, `details-open` bottom
  padding) but taller, `max-height: calc(100dvh - 11rem)`: stats on top, the story an expandable
  section that scrolls inside. Seen-only entries get the short sheet (name, `seen`, "defeat it to
  learn more.").
- **Entry details (both):** `#003` + name, status line (`defeated x14`), the **bonus tier bar**
  (progress bar with ticks at the rank's thresholds, e.g. 1 / 10 / 100; sizes from 0007 §3), drops,
  then the story.
  - **Story is opt-in:** collapsed behind "read its story" (Notes' accordion idiom, 0004); opening it
    marks it read (clears the blue dot), closing keeps it read.
  - **Typeface:** Lato for prose (as Notes), JetBrains Mono for chrome, line length near 65ch.
  - **Placeholder:** until the operator writes an entry, a muted line ("this entry hasn't been
    written yet.") and no unread dot.
  - **Seen vs defeated:** the story button exists only on a defeated entry whose story has unlocked
    (safe return, 0007); before that it shows `defeated` and "its story unlocks when you get home."
- **Reading order:** no separate mode; **prev / next buttons inside the reader** step to the previous or
  next _unlocked_ entry that has a story, skipping unmet ones, with a `(2 missing before this one)`
  hint at a gap. Revisit a book-like chapter view only if the operator wants it.
- **Components:** reuse `ViewLayout`, the `.card` look, the collapsible zone header
  (`toggleCollapsed`, `isCategoryExpanded` from `upgrade-display.ts`), `narrowScreen` /
  `trackNarrowScreen`, `.pulse` + `--pulse-color`, the Notes accordion. Add `views/bestiary.svelte`,
  `BestiaryCard.svelte`, `EntryReader.svelte` (stats + tier bar + drops + story + prev/next),
  `TierBar.svelte` (possibly shared with gear mastery, 0006 §3), and `DetailsPanel.svelte` (the
  sidebar-on-desktop, overlay-on-phone shell, about 200 lines of CSS that lived in `upgrades.svelte`;
  extract it first as its own refactor PR and migrate upgrades onto it). View-only UI state stays in
  the component (no save); a story's read state needs persistence.

## 2. AP upgrades page (built)

**Shape.** Its own page directly **after Upgrades**: an AD-style grid of one-time upgrades in
**tiers (rows) and branches (columns)**, plus a short section of **rebuyable permanent scalers**
(Discipline-style, uncapped, rising cost). Grid data and prices are in
[ap-upgrades-and-bestiary.md](ap-upgrades-and-bestiary.md) and 0018.

| State           | Look                                                                           |
| --------------- | ------------------------------------------------------------------------------ |
| bought          | yellow border + `owned` pill, same as a maxed upgrade card                     |
| affordable      | green border, green cost pill (`12 AP`)                                        |
| unaffordable    | opacity .6, plain pill                                                         |
| locked (prereq) | dashed border, opacity .45, a lock glyph, "needs: <name>" in place of the cost |
| selected        | inverted (`--text` background), same as upgrades                               |

A locked tile still shows its **name and prerequisite** (AD shows the whole grid from the start so
the player can plan); its effect text stays hidden until the prerequisite is bought.

- **Desktop:** two panes as upgrades: the grid left, the details sidebar right (sticky, 18.33rem), a
  balance strip on top (`ap 128   resets at retreat   [ tap to buy ] [ show owned ]`), the scalers
  section first, then labelled `tier N` rows. Connector lines between tiles are optional polish; the
  "needs:" text carries it.
- **Phone (375px):** a 4-column AD grid doesn't fit, so **keep the tier ordering and drop the
  columns**: tiers become collapsible sections in the 2-col grid (1-col under 380px), tile order
  = branch order. Prerequisites are never drawn as lines: a locked tile shows `needs: <name>` and
  tapping any tile opens the details overlay. Scalers are full-width rows (level, next gain, cost
  pill; wide rows read better for "x1.3 -> x1.45"). A bought tile in a finished tier collapses under
  `show owned` off. The balance strip is a sticky one-line bar. `tap to buy` and `show owned` reuse
  the upgrades page's config toggles (one mental model).
- **Components:** reuse `ViewLayout` (`title="ap upgrades"`, `bottomFade`), the `.card` snippet,
  `Switch`, the category header, `DetailsPanel`, `formatCompact` / `formatCondensed`,
  `config.tapToBuy` / `config.showOwned`. Add `views/ap-upgrades.svelte`, `UpgradeCard.svelte` (the
  card snippet pulled out of `upgrades.svelte`, same refactor PR as `DetailsPanel`), `ScalerRow.svelte`
  and an affordable-count helper parallel to `getAffordableCountByCategory`. The view needs only `id`,
  `name`, `tier`, `branch`, `cost`, `requires[]` and the bought/affordable/locked state; the data
  schema is buildy-boi's, in YAML (hard rule 3).

---

## 3. Act interlude (cutscene) — not built

### Two surfaces

**A. The popup**: a new `CutsceneModal.svelte`, a cousin of `StoryModal` (same fixed container between
header and navbar, same card, same `add to journal` button). Instead of one text block it plays N
short blurbs one after another.

- One blurb on the card at a time, centred, in the modal's mono type. A new blurb replaces the previous
  by cross-fade (`svelte/transition` `fade`); blurbs don't pile up, so it reads as a beat-by-beat scene.
- A progress strip of N dots under the text (`o o * o o`) plus a `2 / 5` label for screen readers. Not
  clickable.
- **Advance:** auto-advances after a reading time per blurb (a constant scaling with length, in
  `constants/game.ts`, like `BUTTON_DELAY_MS`); **tap/click anywhere, Enter or Space advances at
  once**. No "skip" link: skipping jumps to the last blurb, since the full text is in the journal.
- **After the last blurb** the `add to journal` button appears (never before the end; StoryModal's
  3-second delay is dropped because the blurbs already took the time).
- **Reduced motion:** no auto-advance, no cross-fade. **All blurbs show at once**, stacked with the
  journal page's spacing in a scrollable card (`.modal-content { overflow-y: auto }`), and the button
  appears after the existing 3 s delay.
- `aria-live="polite"` on the blurb region. Escape behaves as StoryModal's (dismisses; the entry stays
  unread in the journal).

```
 popup, phone 375 / desktop alike (card width differs, per StoryModal)
+----------------------------------------+
|                                        |
|     "the subway station was empty.     |
|      that was the first wrong thing."  |
|                                        |
|                 o o * o o              |
|                  3 / 5                 |
|                                        |
|          [ add to journal ]            |   <- appears after blurb 5
+----------------------------------------+

 reduced motion: all five blurbs stacked in the card, scrollable, then the button
```

(Sample text is illustrative only: the operator writes the real lines.)

**B. The journal page.** The interlude is one page in the chapter carousel, between two chapters,
titled **act II interlude** (a heading, lowercase per 0016; "II" stays uppercase as a Roman numeral).

- Arrows step through _pages_, so the same `←`/`→` buttons reach it, and the arrow cue (blue glow when
  unread that way) already works per page.
- Chapters keep their own numbering; the interlude takes **no chapter number**, and its subline reads
  `between chapters 1 and 2` instead of `chapter 2/9` (saves store entry ids, not chapter numbers,
  0004).
- The blurbs read as **one monologue**: one continuous block of text, not one card per entry.

| Normal chapter                                 | Interlude                                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| title in Caveat, `chapter n/N`                 | title `act II interlude` in JetBrains Mono, small, letter-spaced; subline `between chapters 1 and 2`        |
| each entry its own padded card, gap 1.5rem     | no cards: blurbs are paragraphs of one text, tight, with a `·` between them                                 |
| entry text left-aligned, up to 90ch on desktop | centred, narrower (~60ch), more vertical padding                                                            |
| header on `--bg`, body on `--alt-bg`           | header and body both on `--bg`, an inset 1px `--text` rule frame, so it reads as "a different kind of page" |
| unread = a blue ring on each unread entry      | unread = one blue ring on the whole text block, acknowledged as a unit                                      |
| entries unlock separately                      | all blurbs unlock together (the cutscene played)                                                            |
| Caveat handwriting                             | same Caveat (still his hand), a size larger and in italics for the "spoken" feel                            |

Rationale: a held breath between two chapters, not a longer chapter: recognisably his handwriting,
different frame, alignment and no cards. All colours are existing tokens.

```
 chapter page                          interlude page
+------------------------------+      +------------------------------+
| [<]   awakening          [>] |      | [<]  act II interlude    [>] |
|       chapter 2/9            |      |      between chapters 1 and 2|
+------------------------------+      +------------------------------+
|  +------------------------+  |      |   the subway station was     |
|  | first entry text...    |  |      |   empty. that was the first  |
|  +------------------------+  |      |   wrong thing.               |
|  +------------------------+  |      |            .                 |
|  | second entry text...   |  |      |   the second wrong thing was |
|  +------------------------+  |      |   the map in my pocket.      |
+------------------------------+      +------------------------------+
```

### Data and state implications (not decided here)

- A cutscene is **one journal unit** with N lines (new YAML shape, e.g. `kind: interlude` and a `lines:`
  list) rather than N entries, so the popup can play it and the journal render it as one page. The old
  `ch2-adventure-unlock` entry is replaced by the Act II scene (ROADMAP). buildy-boi owns the schema and
  the migration if saved entry ids change (rule 2). "Seen" for the page = acknowledged once, like an
  entry.

### Components

- **Reuse:** `StoryModal` container, card and button styling (factor the shared CSS rather than copy);
  `chapterArrowCues` / `.pulse` for the arrow cue; `journal.svelte` as is for chapters.
- **Add:** `components/CutsceneModal.svelte`; a branch in `journal.svelte`
  (`{#if currentChapter.kind === 'interlude'}`) or a small `InterludePage.svelte` so the journal doesn't
  grow another 100 lines of CSS; a `readingTime(text)` util; constants for the reading-time floor and
  per-character rate.

---

## 4. Nav cues (per 0003; built for AP and Bestiary)

Placement: `practice upgrades [AP] library meditation adventure [bestiary] retreat journal notes stats
settings about`. The AP page sits directly after Upgrades and appears with the first AP earned; the
Bestiary directly after Adventure and appears with the first entry unlock (the safe return from the
first won run). Icons (Lucide): bestiary `PawPrint`, AP page `Sparkles`. The existing off-screen
chevron (0003) matters because two more buttons lengthen a bar that already scrolls on phones.

| Page     | Cue                         | Colour | Shape / when                                                                                           |
| -------- | --------------------------- | ------ | ------------------------------------------------------------------------------------------------------ |
| AP       | newly unlocked system       | blue   | `.pulse` x3 ring when the button first appears, steady ring until first visit                          |
| AP       | an AP upgrade is affordable | green  | green icon (like Upgrades' `hasAvailableUpgrades`); pulse on the "just became affordable" edge only    |
| AP       | unspent AP, none affordable | none   | no cue, so green keeps meaning "you can act"                                                           |
| Bestiary | newly unlocked system       | blue   | `.pulse` x3 + steady ring until first visit                                                            |
| Bestiary | unread story entries        | blue   | count badge (`.notification-badge.journal-badge`) like Journal and Notes; clears as stories are opened |
| Bestiary | new entry unlocked          | blue   | one `.pulse` on the badge when the count rises (edge-triggered), steady after                          |

Rules from 0003: pulses are edge-triggered, three cycles, not on page load; the next-goal accent isn't
used; status colours stay on the current page (operator 2026-12-13) and the first-visit ring ends when
the page is visited, but the unread badge and affordable icon stay. Two-pulse budget priority: newly
unlocked system (blue) beats affordable (green) beats unread (blue); the first AP and first entry
usually arrive together, so with the Journal's badge that is three blue cues and the cap drops the
lowest (the Journal badge) to steady. Off-screen chevron ranks yellow, green, blue, accent (AP green
outranks blue). Never colour alone: the AP icon pairs green with an icon change plus the affordable
count where room allows; the bestiary uses a numbered badge; under reduced motion the pulse is the
static ring. The Bestiary never shows the orange `--red` idle cue.

Components: reuse the navbar's `.notification-badge.journal-badge`, `.cue-ring`, `.pulse`,
`use:navButton` and the edge-cue code. Added: `Game.showAp()`, `Game.showBestiary()`,
`hasAffordableApUpgrade()`, `getUnreadBestiaryCount()`, `MenuView` values `'ap'` and `'bestiary'`, two
`{#if}` buttons in `navbar.svelte`.

---

## Rollout suggestion

1. Refactor PR: extract `DetailsPanel` and `UpgradeCard` from `upgrades.svelte` (done for `DetailsPanel`).
2. AP page. 3. Bestiary tab. 4. Cutscene modal + journal interlude page (open). 5. Nav cues, with each page.

Verify at 375px and 1440px, on every theme (light and dark) for the new states, with reduced motion on
for the popup and the pulses, and on a phone (iOS Safari: no tap flash, no zoom; reuse
`touch-action: manipulation` and `-webkit-tap-highlight-color: transparent`).

## Questions for the operator

**Open (the interlude):**

- **I1. Interlude subline:** "between chapters 1 and 2" instead of a chapter number, the interlude not
  taking a number. OK? Should the popup's auto-advance exist at all, or tap-to-advance only (more
  control, but a distracted player would stall the scene)?
- **I2. Interlude look:** it reuses his Caveat hand but changes the frame and drops the cards. More
  different than that (another typeface, a darker page), or is "quiet and centred" right?

**Asked of the bestiary and AP pages (now built; the build's answers aren't recorded here):**

1. Unmet entries fully hidden (as drawn) or `#005 ???` placeholders (completionist)?
2. Bestiary cards (recommended) or rows?
3. Prev/next inside the reader, or a dedicated "read in order" mode?
4. Story read state must persist (blue dot, badge): a save field and migration (hard rule 2) or a
   logged workaround; 0004's Notes uses the reserved `seenNotes`.
5. Mobile reader sheet at about 70% of the screen, or a full-page takeover with a back button?
6. AP grid: whole grid from the start with effects hidden until the prerequisite is bought (0018:
   whole grid shows), or tiers revealed as the player advances; active/passive as branch columns; a
   first-pass tile count.
7. AP page reuses Upgrades' `tap to buy` / `show owned` (one setting), or its own?
8. Icons `PawPrint` and `Sparkles` fine (0018: sparkles); AP total in the global header or only on the
   AP page (0018: AP page only)?
9. Bestiary bonus display: the running adventure multiplier (`x1.18`) in the page header, or keep
   numbers off until a tier is reached?
