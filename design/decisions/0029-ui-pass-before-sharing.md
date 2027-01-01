# 0029: UI pass before sharing

- **Status**: Draft. Each choice marked (operator) is settled. Live since 0.68.0, except the named sidebar (§4) and the remarks under each goal (§9), which come after sharing
- **Date**: 2026-12-29
- **Scope**: `RunBars.svelte`, `navbar.svelte`, `adventure.svelte`, `library.svelte`, `upgrades.svelte`, `bestiary.svelte`, `about.svelte`, `FirstKillNotice.svelte`, `Game.nextGoal()`, `Config.hints`, `static/og-image.png`

## Context

Outside players are about to see the game ([0.100.0](../ROADMAP.md#3-ready-to-share-01000)). A walk through a new game and a layout audit
at 375 to 1700px found three kinds of problem: nothing guides a player before level 3 or after adventure opens, the line of
bars in the header squeezes the enemy, and there are small rough edges.

## Goals / Non-goals

- Goal: a new player always has something that points to the next step.
- Goal: every enemy name and bar in the header can be read at every width.
- Non-goal: a nav redesign. The named sidebar comes after sharing (§4).
- Nothing here changes the save. New seen flags go in `Config.hints` ([0003](0003-ui-cue-vocabulary.md)).

## Decision

### 1. Levels 1 and 2 get a goal (operator, 2026-12-29)

It extends 0003's rule that every stretch has one goal in the nav, with the same glow and no new text
(the [tutorial bar](0033-tutorial-bar.md) adds some since 2026-12-31).

- **Upgrades** glows from when the first upgrade is affordable (100 EXP) until one is bought.
- **The library** glows from level 2 until it is opened, or until level 3, when the `???` page becomes the one goal (0003).

### 2. Adventure explains itself (operator, 2026-12-29)

- **Losing helps.** A first area opens at a 0% win chance, and takes 36 to 69 minutes to become a good bet (sim). Until the first win,
  the area card says that he still learns more out there than indoors, his way of saying that kills train stats even in a loss.
  It goes for good after that win.
- **One goal line** at the top of the adventure page: win the first run, open the next area, beat the boss, win the
  [marathon](0027-zone-marathons-and-ladder.md). The nav doesn't glow for it, so the glow stays for big moments.
- **The goal is a small card** (operator, 2027-01-01: the line was bland and should be more directive). It names the area to run and what that
  opens, with the wins so far and a bar. Wording and look are fronty-boi's, open to change: `win at 7th avenue subway.` `3/10`,
  `opens midtown bodega.`
- **It is the character talking** (operator, 2027-01-01), replacing that wording: "last I remember...", where they got to, and what they make of it. It
  reminds the player where they are and hints at the next step without naming a place, a boss or a marathon they haven't reached. The words are his, in
  [where-am-i.yaml](../../src/lib/data/where-am-i.yaml). He dictated "back on one piece", written as "in". The line changes as
  the wins add up, for a sense of progress (operator, 2027-01-01, replacing one change at 70%): with 10 wins to go, 0 to 1 is careful, 2 to 4 is one fight at a
  time, 5 to 7 is familiar with the place and 8 to 9 is almost ready to move on. With fewer wins to go they spread the same way. The `5/10` is gone from
  this card, since the area's own card has it. The thin bar stays (chosen while building).
  The [intuition page](0037-intuition.md) may replace it later.
- **As built**: the marathon goal came with the marathon's screen ([0027](0027-zone-marathons-and-ladder.md#built-so-far)).
  Zone 2 has no marathon yet, so its boss leaves no goal. After a retreat, the first-run
  goal and the card's line don't return.

### 3. The header's run bars (operator, 2026-12-29)

At 1024px with six-digit HP the enemy's name is cut to "hu…" and its bar is about 10px long. At 375px, 12 of 14 enemy names are wider
than their column. This replaces the single row from tablets up in [0020 §2](0020-ui-consistency-pass.md).

- **The name gets its own line** at every width, and the enemy's column always fits the longest enemy name.
- **Your bar carries your name**, not "HP", cut off if it's too long, and is as wide as the enemy's wherever there's room (operator, 2026-12-30).
- He pictured the name **below** the bar and is fine with either. Build it below, and show him both.
- **The amounts show only where they fit.** Pick the width by measuring the longest names with six-digit HP. The adventure page always
  shows them.
- **The name stays below the bar**: he saw both on 2026-12-30 and asked for no change. _Replaced 2027-01-01:_ the name is **above** its bar, as
  the EXP row and the Library's line have it (his leaning, left to fronty-boi). The amount sits at the end of the name's row, so amounts
  now need a wider window: about 1,200px on a desktop, by the longest name with six-digit HP.
- **One thin line for everything** (operator, 2027-01-01): a run's line looks like training's, with a bar as thin as the EXP bar, flush
  with the header's bottom edge. On the road (heading out, returning, recovering) it is one bar across the whole width with the area, the
  step and the percent. In a fight the same strip splits in three with small gaps: a short one for the run, and you and the enemy
  sharing the rest. The line is the same height in every state, so nothing jumps, and there is no "..." for a missing enemy.
- Later idea (operator, 2026-12-30): "<name> HP" where there's room.
- **AP is blue** (`--blue`, so purple on Prussian Blue) in the header's top row, so it stands apart from EXP on a cramped phone (operator, 2026-12-30).
- **The level is shorter on phones** (operator, 2026-12-30): "lv: 5", and at the cap the same in yellow. He dropped "max lv 5". Wider screens keep
  "level: 5" and "max level: 5". He tried "lvl" first and may still revisit it.
- **The idle status line says "sitting idle, wasting time."** (operator, 2026-12-30). "nothing running." was too dry. He may revisit it, for
  example with several lines that take turns.
- **As built**: the amounts show from a 40rem wide header line (768px windows up). One `order` rule in
  `RunBars.svelte` puts the name below; drop it to put the name above. On the smallest phones the names are
  a little smaller, so they fit.

### 4. Page names (operator, 2026-12-29)

New players see icons without names: the strip names only the current page.

- **For now**: tapping the current page's name, above the strip, slides up a list of the pages: icon on the left, name on the right, with
  the same badges and colours. The name gets a small arrow, to the right of the AP or KP count on the pages that
  show one (operator, 2026-12-30). The strip stays as it is.
- **After sharing**: a named sidebar that is always open on desktop, while phones keep the strip and the menu. This reopens
  [0020 §1](0020-ui-consistency-pass.md).

### 5. The adventure page on a phone (operator, 2026-12-29)

The order stays, and the journey and session logs start closed on phones. With no run going, the first "start" button is about 1,100px
down today. Measure it again afterwards.

**Measured at 375px** (from the top of the page's scroll area, no run going): a new player, 978px before and
860px after; with zone 2 open, 1,432px before and 1,236px after. "After" includes the goal line, and for the new
player the card's line. "Phone" means 600px wide or less.

**Quick picker** (operator, 2026-12-31): getting to the areas is still clunky on a phone, so with no run going, the space where the two
HP bars go offers the next run. It starts on the farthest area you can pay for with a decent win chance. Chosen while building, open to change:

- Decent is "fair" or "good" on the card, so 50% or more. With none, it offers the best odds.
- A list picks any other open area, or the waiting marathon. The choice stays until you leave the page.
- Cost, AP and win chance show as on the area's card. With nothing affordable it shows the cheapest, and start waits.
- It shows on every screen size. The cards keep their own start buttons.

**The box that said the run was done is gone** (operator, 2027-01-01): the offer under it says as much. A defeat, a run he stopped, a won
marathon or research taking over still gets one line, inside the offer's own box. With no run going the **combat log** is hidden too, and when
EXP is short the offer says how much is missing, under its start button. The area cards don't repeat that. The **win chance** is always two lines: the label, then the percent and its word.

**The return home warning** sits beside its button, not under it (operator, 2027-01-01).

### 6. Polish (operator, 2026-12-29)

- Library typo: "kinetic reflex methodologies" (`idle-action-manager.ts`).
- The switches on the upgrades page stay on one line on desktop.
- Names in the bestiary's phone menu aren't clipped.
- The gear pickup banner fits on one line on phones.
- The about page drops the links to the test and production sites. The README already links to
  the test site, which stays the way in (operator).
- Library cards are wide enough on desktop for a title such as "study athletics" to stay on one line.

### 7. The early version banner (operator, 2026-12-29)

It appears **from level 2**, once a new player has settled in but has little to lose. A player already past that sees it at once. It
stays until the about page is opened, and leads to that page's early version note, which glows red (operator, 2026-12-30). The rest is in [0028](0028-fresh-start.md) and the [words](../drafts/sharing-words.md).

### 8. The link preview (operator, 2026-12-29)

The image a chat app shows for the game's link is a square black outline with a white page, transparent around it. Make a wide one:
the logo in a light colour on Prussian Blue, with the game's name. The operator approves it before it ships.

### 9. The words (operator, 2026-12-30)

The `???` page's second line went on 2026-12-31: it said the same as the first (operator).

| Where                                  | Text                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| First area's card, until the first win | I may get my butt kicked on Flatbush Avenue, but I should learn more out there than practicing indoors. |
| `???` page, opening                    | I feel like I'm supposed to go somewhere, but I don't think I'm ready yet.                              |
| Early version banner on phones         | pre-release game. [learn more]                                                                          |
| Early version banner on wide screens   | this is a pre-release game and there will be changes. [learn more]                                      |

- The three `???` lines are in the game. They never say "adventure", so the name stays a surprise (0003). The page's checklist shows that each stat needs one level.
- **[learn more] is a button, and a tap anywhere on the banner works too** (operator, 2026-12-30).
- **The banner has a red alert icon**, so that players tap it and read. Red otherwise means an error ([0003](0003-ui-cue-vocabulary.md)): this is his exception.
- **The goal line was plain at first** (since 2027-01-01 it is in the character's voice, §2): "goal: win your first run.", "goal: open 7th avenue subway.", "goal: beat the penn station megarat.",
  "goal: leave penn station." It is a card since (§2). Names come from the zone data. Until the player has met a boss, it says
  "beat the zone 2 boss." instead (operator, 2026-12-30).

## Alternatives considered

| Option                               | Why not                                                     |
| ------------------------------------ | ----------------------------------------------------------- |
| Story hints alone for levels 1 and 2 | No help for players who skip the text                       |
| Small names under every icon         | Phones scroll sooner: seven icons already overflow at 375px |
| The run's progress on its own row    | One more row on phones, and still tight near 1024px         |
| A menu button on the strip           | Takes one icon's space on phones                            |
| The banner with the menu, at 50 EXP  | It lands on top of the first story and the new glow         |
| Areas above the logs on phones       | He chose to close the logs, which moves nothing             |

## Rollout & verification

1. §6 and §3. 2. §1, §2 and §7. 3. §4 and §5. 4. §8. Tests for each goal's start and end, for a config saved without the new hints, and for the menu's
   keyboard use. Look at 375, 768, 1024, 1280 and 1700px in both themes, with zone 2's longest names.

## Open questions

- The remarks under each goal: the operator's to write, after the plain goals ship.
