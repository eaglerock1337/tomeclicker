# 0020: App-wide UI pass before the Gear page

- **Status**: Implemented. Slices 1–6 shipped through 0.28.0, and §9 in 0.45.0.
- **Date**: 2026-12-19
- **Scope**: `ViewLayout` and every view's width, `header.svelte`,
  `navbar.svelte`, `utils/format.ts` and its callers, `settings.svelte`,
  `retreat.svelte`, `stats.svelte`, `adventure.svelte` (logs), the coming Gear
  view. UI only: no save change.

## Context

Switching pages used to change widths, number styles and rate labels.
Shared layout and formatting keep dense pages readable down to 375px.
[0021](0021-adventure-playtest.md) and [0022](0022-ui-and-fight-speed.md)
refine the header, settings, logs and Retreat teaser.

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

- **Keep the scrolling icon strip** (a page menu will join it, [0029 §4](0029-ui-pass-before-sharing.md)). Gear joins it. The edge fades and cue
  arrows already flag pages scrolled out of view.

### 2. Header: a running-action line

- **A second thin line under the header on every page** shows what the idle
  slot is doing (a research action, or the adventure run: area and fight) and
  its progress.
- Show unlocked AP between EXP and level when the formatted balance fits.
- **Each bar sits under its own line** (operator, 2026-12-28): the EXP bar (next level-up or
  special upgrade) between the EXP row and this line, the action's bar at the bottom. Both were
  stacked at the bottom, often in the same color. From 1024px both are 5px thick, not 3px.

- **The nav cues stay** (operator, 2026-12-19): the line doesn't replace the
  empty-slot cue or the running dot. The cues point to a page; the line says
  what is happening.
- **Built (slice 3)**: `Game.runningActionSummary()` feeds the line. A fight
  shows "fight n of m", your HP and the foe's HP at every width (operator,
  2026-12-19: phones skip the area so both HP bars fit). From 768px the foe's
  name replaces "foe" (unmet enemies as ???); from 1024px the area name
  joins. ("won n" was dropped: "fight n of m" already implies it, operator
  2026-12-19.) Travel shows heading out / heading home / returning; a Library
  action shows its name. Progress is the run's (or action's) fraction. Meditation
  isn't included yet. The header grows about 20px while the line shows.
  Follow-up (operator, 2026-12-19): the whole line is centered; from 1024px it
  is the EXP row's size; from 768px the percent is labelled ("run progress" in
  a fight, "progress" otherwise); the bar is `--blue` and as tall as the EXP
  bar, flush on top of it. Phones show the fight step as "5/12" so the line
  stays on one row at 375px.
- **A run is three bars** (operator, 2026-12-28; replaces the fight and travel text above): how
  far along the run is ("6 of 12"), your HP, and the enemy's HP under its name. On phones each
  name sits over its bar and the fill is the amount; from tablets up it is name, bar, amount in
  a row, and very wide screens add the area. Between fights the enemy's bar stays, empty, so
  nothing moves. The adventure page shows the same bars, bigger and with amounts
  (`RunBars.svelte`), in place of its travel bar, fight count and duel. Library actions keep
  their text line.
- **On the adventure page the bars get room** (operator, 2026-12-29: three side by side were
  too scrunched on a phone). Phones stack them at full width: you, the enemy, then the run's
  progress. Wider windows put you on the left and the enemy on the right, like an RPG, with the
  run's progress below. That page is for the detail; the header line stays small.
- **To change** (operator, 2026-12-29; built, [0029 §3](0029-ui-pass-before-sharing.md)): in the header each name gets its own line at every width, because long enemy names
  leave no room for their bar ([0029 §3](0029-ui-pass-before-sharing.md)).
- **Visibility** uses `Config.statusLineSwitches` after Adventure unlock.
  Settings and Adventure share the same three controls. Ignore the old
  `statusLine` preference. Idle display is optional.

### 3. Page widths: named tiers

`ViewLayout` takes a tier name. The CSS tokens in `app.css` define text
(44.44rem), medium (55.56rem) and dashboard (70rem). The Journal uses its
own 66rem width again as of 0.38.0.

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
- **Compact cost pills** (operator, 2026-12-21): the header and details panels
  keep 3 decimals (1.171e12, 1.171 T). Cost pills on upgrade cards, AP cells and
  scaler rows condense to 1 decimal, rounded up so a cost never looks
  affordable early (1.2e12, 1.2 T), with the full value in the pill's title.
  `COST_PILL` in `utils/format.ts`. Gains are never rounded up.

### 7. Settings: grouped cards

Settings uses independently collapsible cards for display, number format,
gameplay, save and danger. [0022](0022-ui-and-fight-speed.md) separates
number formatting from display and introduces two columns on wide screens.

### 8. Adventure page: three logs

The operator's answer for "left open for hours": a session log, on the
Adventure page.

- **combat log**: the current fight, blow by blow (today's fight log);
- **journey log**: today's "past runs" section, renamed: the last few runs and
  how each ended (operator, 2026-12-19). Nothing new is saved. The name doesn't
  mean the code's "journey" (since the last retreat, 0012 §28);
- **session log**: what happened since this window opened: runs finished and
  how each ended, kills, defeats and gross AP earned. In memory only, so a
  reload clears it and the save is untouched.

### 9. Unfinished pages: locked teasers

- Hide Retreat until level 5. Show a selectable mystery (`???`)
  tab with “I keep growing stronger, but I know I can’t keep this up forever...”
  above one checklist. Keep max level first, then two live goals. Count five won runs (the journey log’s journeys,
  including repeats) and 75 lifetime enemy defeats (Bestiary, including
  partial runs). At 12 fights per run, the seventh flawless run reaches
  the kill target. Both goals use saved counters and balance.yaml.
- After both goals, the page shows the retreat's real requirements instead of the two goals (0012 §32), and the teaser gives way to the operator’s line:
  “The farther I go, the more I want to head home and rest up. It’ll put me right back where I started, but I’ll be all the stronger and wiser for it.”
- This controls the teaser only. The retreat itself is in 0012.
- **Shared page layout (operator, 2026-12-24).** The adventure unlock and the
  retreat page use `GatePage.svelte`: the character's line in fixed width in a
  box, the checklist in one panel with a progress bar per row, then a
  full-width button. The operator disliked the loose text on top.

### 10. Statistics page

- **Statistics keeps lifetime records** (deaths, kills, time played and so on).
  No link to the Arsenal: the button was pointless (operator, 2026-12-27).
- Adventure keeps the player's stat sheet (0006 §19).
- **Shipped records** (operator, 2026-12-27): play time, taps, clicks from holding, critical
  clicks, EXP by source, enemies defeated, deaths, and the play time at which each level was first
  reached. Counters start at 0 on an old save.
- **Upgrade progress replaces the list of owned upgrades** (operator, 2026-12-27: the list repeated
  the Upgrades page). It shows the share owned of every upgrade in the game, in total and by
  category. Every upgrade counts the same, and Discipline counts toward its full level range, so a
  first run stops short of 100%. AP upgrades show by column, without the side the active/passive
  choice locked out and without the endless scalers.
- **Retreats** (operator, 2027-01-02: "we need retreat stats"): from the first retreat, the retreat count, the fastest journey
  (from two on) and the last ten journeys, newest first, with play time, EXP, AP and KP. Below, each journey opens to its kills,
  deaths and the play time at which it reached each level, area win, boss and marathon, the current journey included.
  They come from the [play log](0036-play-log.md), so a journey from before it isn't listed. KP counts what its retreat paid.
- **Hard reset asks twice** (operator, 2026-12-27): a second "are you really sure?" dialog, with a
  snarky button.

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
