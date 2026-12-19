# 0020: App-wide UI pass before the Gear page

- **Status**: Draft
- **Date**: 2026-12-19
- **Scope**: `ViewLayout` and every view's width, `header.svelte`,
  `navbar.svelte`, `utils/format.ts` and its callers, `settings.svelte`,
  `retreat.svelte`, `stats.svelte`, `adventure.svelte` (logs), the coming Gear
  view. UI only: no save change.

## Context

After the adventure feel passes (0006 §17–18) the operator finds the UI better
but not there yet. The Gear page (0006 §19) is next and the densest so far: a
docked fight pane, a 15-slot loadout and a stat breakdown listing every source.
A huddle (fronty-boi, 2026-12-19) found drift that Gear would make worse:

- **Page widths differ.** `ViewLayout`'s `maxWidth` is about 39rem on stats,
  44rem on about and meditation, 67rem on library, bestiary and AP upgrades,
  72rem on adventure, and the default on retreat and notes. Content jumps when
  switching tabs on a wide screen.
- **Numbers.** `utils/format.ts` holds `formatNumber`, `formatCompact` and
  `formatHeaderNumber` (with a narrow variant), and pages pick among them.
  Rates have no fixed suffix rule, and digits shift width as values tick.
- **Typography.** The header reads "Level:" (0016 wants lowercase labels; "EXP"
  is an abbreviation and may keep its capitals). JetBrains Mono is used for
  stats on some pages and not others.
- **Settings** is one long scroll of about 12 sections, some spaced with
  one-off inline margins.
- **Retreat** appears at the level cap with placeholder rewards and a "coming
  soon" line under a disabled button.
- **The header** shows only EXP, level and a progress bar.

Phones are fine as they are (operator: "no complaints"), so the effort goes to
desktop and wide screens, while 375px must not regress. The operator's answers
(2026-12-19) are recorded below.

## Goals / Non-goals

- Goal: pages of the same kind line up, numbers read the same everywhere and
  don't jitter, and the Gear page lands in a consistent frame.
- Goal: every rule below is a shared component, token or helper, not per-page
  CSS.
- Non-goal: a nav redesign (the scrolling icon strip stays, Gear joins it).
- Non-goal: a mobile rework.
- Non-goal: Gear itself (0006 §19, 0017) beyond its desktop layout.
- Non-goal: any persisted state. The session log lives in memory only.

## Prior art

- **NGU Idle**: dense, fixed-width stat panels and a breakdown of every source
  of a stat ([ngu-idle.md](../reference/ngu-idle.md)).
- **Antimatter Dimensions**: one notation setting applied to every number, and
  multiplier breakdowns
  ([antimatter-dimensions.md](../reference/antimatter-dimensions.md)).
- **ITRTG**: the feel of an idle action you can watch tick
  ([itrtg.md](../reference/itrtg.md)).

## Decision

Settled with the operator (2026-12-19).

### 1. Nav

- **Keep the scrolling icon strip.** Gear joins it. The edge fades and cue
  arrows already flag pages scrolled out of view.

### 2. Header: a running-action line

- **A second thin line under the header on every page** shows what the idle
  slot is doing (a research action, or the adventure run: area and fight) and
  its progress.
- No AP in the header: AP stays on the AP page only (0006 §18).
- **The nav cues stay** (operator, 2026-12-19): the line doesn't replace the
  empty-slot cue or the running dot. The cues point to a page; the line says
  what is happening.
- **Built (slice 3)**: `Game.runningActionSummary()` feeds the line. A fight
  shows "fight n of m", your HP and the foe's HP at every width (operator,
  2026-12-19: phones skip the area so both HP bars fit). From 768px the foe's
  name replaces "foe" (unmet enemies as ???); from 1024px the area name
  joins. ("won n" was dropped: "fight n of m" already implies it, operator
  2026-12-19.) Travel shows heading out / heading home / returning; a Library
  action shows its name. Progress is the run's (or action's) fraction. An empty
  slot collapses the line (the orange nav cue already says so). Meditation
  isn't included yet. The header grows about 20px while the line shows.
  Follow-up (operator, 2026-12-19): the whole line is centered; from 1024px it
  is the EXP row's size; from 768px the percent is labelled ("run progress" in
  a fight, "progress" otherwise); the bar is `--blue` and as tall as the EXP
  bar, flush on top of it. Phones show the fight step as "5/12" so the line
  stays on one row at 375px.
- **Setting** (operator, 2026-12-19): Settings has one 3-way control, "status
  line: everywhere / not on adventure / off" (`Config.statusLine`), defaulting
  to not on adventure, where the fight pane already shows the same.

### 3. Page widths: named tiers

- **Two or three named widths** replace the per-page `maxWidth` values, for
  example **text** (journal, notes, about, meditation, retreat), **medium**
  (stats, settings) and **dashboard** (adventure, Gear, library, upgrades, AP
  upgrades, bestiary).
- The tier sizes and each page's tier are for fronty-boi. `ViewLayout` takes a
  tier name instead of a raw width.
- **Built (slice 1)**: text 44.44rem, medium 55.56rem, dashboard 70rem, as CSS
  variables in `app.css`. Settings went to medium (its cards are one column).
  The journal, which has its own layout, uses the text tier on trial (operator,
  2026-12-19): it was 66rem on desktop since 2026-12-12, and goes back if he
  doesn't like the look.

### 4. Gear page layout (desktop)

- **The fight pane on the left, in the same sticky column as on Adventure**;
  the slots and the stat breakdown scroll on the right. Narrow screens stack
  them as Adventure does.

### 5. Typography

- **Every number and stat in JetBrains Mono with tabular figures.**
- **Labels follow 0016**: "level:" (the colon stays, like the other labels),
  not "Level:", and "max level", not "Max Level" (operator, 2026-12-19).
  Abbreviations such as EXP, AP and KP keep their capitals.
- Body text stays as it is (Lato, light).
- **Built (slice 2)**: one token, `--font-data` in `app.css`, replaces every
  JetBrains Mono literal; numbers that rendered in Lato moved to it (the
  upgrades lock reason, the journal's chapter number, the statistics upgrade
  count, meditation's cost and duration). No label needed fixing. Proper names
  with digits ("7th Avenue Subway") and story text keep their fonts, including
  `StoryModal`'s own stack with its Courier New fallback.

### 6. Numbers: one shared formatter

- **One formatter for live numbers**, built on the existing notation setting in
  `utils/format.ts`: fixed decimals, tabular figures, so digits don't jitter.
- **Rates always carry a unit suffix**: /s, /min or /hr.
- The header's narrow variant becomes an option of the shared formatter, not a
  separate function.

### 7. Settings: grouped cards

- Sections become cards under four headings: **display, save, gameplay,
  danger**. The one-off inline margins go.

### 8. Adventure page: three logs

The operator's answer for "left open for hours": a session log, on the
Adventure page.

- **combat log**: the current fight, blow by blow (today's fight log);
- **journey log**: today's "past runs" section, renamed: the last few runs and
  how each ended (operator, 2026-12-19). Nothing new is saved. The name doesn't
  mean the code's "journey" (since the last retreat, 0012 §28);
- **session log**: what happened since this window opened: runs finished and
  how each ended, kills, deaths, levels and purchases. In memory only, so a
  reload clears it and the save is untouched.

### 9. Unfinished pages: locked teasers

- Operator, 2026-12-19: hide Retreat until level 5. Show a dimmed, selectable
  tab with “I keep growing stronger, but I know I can’t keep this up forever...”
  above one checklist. Keep max level first, then two live goals. Count five won runs (the journey log’s journeys,
  including repeats) and 75 lifetime enemy defeats (Bestiary, including
  partial runs). At 12 fights per run, the seventh flawless run reaches
  the kill target. Both goals use saved counters and balance.yaml.
- After both goals, append the four stat rows below the completed goals and replace the teaser with the operator’s line:
  “The farther I go, the more I want to head home and rest up. It’ll put me right back where I started, but I’ll be all the stronger and wiser for it.”
- This controls the teaser only. Actual retreat mechanics remain in 0012.

### 10. Statistics page

- **Statistics keeps lifetime records** (deaths, kills, time played and so on).
  Each stat links to its every-source breakdown on the Gear page.
- Adventure keeps the player's stat sheet (0006 §19).

## Alternatives considered

| Rejected                                | Because                                                                      |
| --------------------------------------- | ---------------------------------------------------------------------------- |
| Grouped nav, wide sidebar or bottom bar | A redesign of a strip that works; operator kept the strip                    |
| Context-aware header values             | The header changes meaning by page; a fixed running-action line reads better |
| Dense pages full-width                  | Very long lines at 1700px; named tiers instead                               |
| Gear as three columns or sub-tabs       | Breaks the Adventure pattern; same left fight column                         |
| Value-change flashes on numbers         | Noise on pages left open; shared formatter only                              |
| Away summary card                       | Needs a timestamp in the save; a session log on Adventure, in memory only    |
| Hide stub pages until real              | No hint of what comes next; operator wants Retreat as a teaser               |
| Breakdown on the Statistics page        | Splits gear from what it changes; 0006 §19 put it on Gear                    |

## Rollout & verification

Each step is one fronty-boi slice with `npm run validate`, checked at 375px and
1280–1700px (HANDOFF's layout check). No save migration. Rollback: each slice
is its own commit and reverts on its own.

1. **Width tiers** in `ViewLayout`, then every view moved to a tier. Verify:
   switching tabs on a wide screen no longer jumps between pages of the same
   tier.
2. **The shared formatter and the typography rule**: callers moved over, rates
   suffixed, "Level:" fixed. Verify: unit tests for the formatter (tabular
   widths, suffixes, every notation); existing format tests stay green.
3. **The header's running-action line**. Verify: it shows research and an
   adventure run, and empties when the slot does.
4. **Settings cards**. Verify: every setting still works (settings tests).
5. **The Adventure page's three logs**, the session log in memory only. Verify:
   a reload clears the session log; the save snapshot tests don't change.
6. **The locked-tab treatment and the Retreat teaser**. Verify: the tab appears at cap and reveals the checklist after both goals.
7. **Statistics links to Gear** once the Gear page exists.

## Open questions

- Tier sizes and which page goes in which tier (fronty-boi).
