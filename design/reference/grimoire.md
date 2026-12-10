# Grimoire

- **Access**: closed source iPhone app. Notes come from the operator's own
  examples and playtesting.
- **Why it matters**: closest in theme, and the operator's reference for
  the mobile layout. Operator (2026-12-10): mobile TomeClicker should feel
  like Grimoire. Desktop should be the same game, showing more detail and
  more data at once to use the extra space.

## How to read these notes

Screenshots are not committed (the repo is public). Each batch is recorded
in prose below. **Observed** means it is visible in a screenshot. **Inferred**
means it's our reading of what we saw, which the operator should confirm.

Not covered by the screenshots (all from one late-game save), to fill in
from operator play notes:

- Interaction: tap feedback, long-press or hold actions, modals vs inline
  expansion, how unlocks and new items are signalled.
- Pacing: when each screen unlocks, and how growth starts slow and then compounds.
- What the `Candle` help topic covers.

## Batch 1: late-game interface tour (2026-12-10)

Five portrait screenshots from one late-game save (Runes ≈ 7.8e73), one per
screen: Grimoire, Creations, Research, Magic, Society.

### Shared chrome (every screen)

- **Observed**: the header is fixed. The main currency (Runes, cyan) is top
  left, the second currency (Followers, orange) is top right, and
  Comprehension is large and centred under them.
- **Observed** (Help screen, batch 3): Comprehension rises mainly as you
  transcribe runes, and is **not spent** when you buy upgrades. It doesn't
  change the rune rate directly. It sets how strong magic is, and high values
  compound. It is not the retire currency; that's Notes (batch 2).
- **Observed**: the nav is fixed at the bottom. Thirteen square, keycap-style
  buttons with one glyph each, in two rows: `G C R M S N` and
  `S # L ? O $ &`. The current screen's key is outlined in cyan, and the
  screen's name sits above the keys. Everything is within thumb reach. Only
  the content area between header and nav scrolls, with a visible scrollbar.
- **Observed**, what each key opens:

  | Key     | Screen    | Key     | Screen                        |
  | ------- | --------- | ------- | ----------------------------- |
  | `G`     | Grimoire  | 2nd `S` | Story                         |
  | `C`     | Creations | `#`     | Statistics                    |
  | `R`     | Research  | `L`     | Legacies                      |
  | `M`     | Magic     | `?`     | Help                          |
  | 1st `S` | Society   | `O`     | Options                       |
  | `N`     | Notes     | `$`     | Purchases (not screenshotted) |
  |         |           | `&`     | About                         |

  The first row is the economy loop. The second row is meta: story, stats,
  permanent unlocks, help and settings.

- **Observed**: the style is a monospace font on a near-black background,
  with grey rounded boxes, one accent colour (cyan) for selected or active
  states, and a second colour (orange) only for the second currency.
- **Observed**: number formatting:
  - `k` below a million (`1.57k`, `392.50k`)
  - beyond that, engineering notation with two decimals and an exponent that
    is a multiple of 3 (`77.88e72`, `997.16e15`)
  - round costs drop the decimals (`10e75`, `1e102`, `100e87`)

### Grimoire (G): the tap screen

- **Observed**: a large rune glyph in the centre is the tap target. A
  multiplier (`x2.5`) sits bottom left.
- **Observed**: two generators, one per row:
  - **Proficiency**: +0.1 runes per tap per level
  - **Flow**: +1 rune per second per level

  Each row shows its level (tens to hundreds of thousands), its current
  output and its next cost. A small side box per row shows `+0` / `0`;
  its purpose isn't clear from a screenshot.

- **Inferred**: with levels in the hundreds of thousands, generator buying is
  bulk or automatic late in the game.
- **TomeClicker**: maps to practice. It has the same split between active
  (tap) and idle (per second) income. Worth adopting: each generator's row
  shows level, current output and cost together.

### Creations (C): repeatable upgrades

- **Observed**: an `x1` / `x10` toggle for how many to buy, above a
  two-column grid of cards. Each card has:
  - the number owned, top right
  - a name
  - an effect with the current total in the accent colour, e.g.
    "+100% tap rune gain (x14)"
  - the cost, bottom right
- **Observed**: each Creation boosts a different system: Proficiency levels,
  idle gain, Follower gain, tap gain, Comprehension (+20%), and concurrent
  spell slots (+1, at a much higher cost).
- **Inferred**: several cards cost exactly the same (`10e75`), so these
  costs probably scale together, which keeps every option in play.
- **TomeClicker**: maps to the repeatable part of upgrades. Worth adopting:
  the live "(xN)" total on every card answers "what is this doing for me now".

### Research (R): one-off unlocks

- **Observed**: `Available` / `Purchased` tabs and a `Buy All` button above a
  list. Each item has a name, a line of flavour text, an effect line with its
  current value ("+100% Proficiency for each Relic (x1)"), and a cost.
- **Observed**: some items teach a spell ("Learn the Resounding Shroud spell").
- **TomeClicker**: maps to the one-off upgrades and unlocks. The
  Available/Purchased split keeps the list short as the game goes on.

### Magic (M): active spells

- **Observed**: `Active spells: 3/3`, with one bar per slot. Below is a
  scrolling list of spells. Active spells are filled and outlined in cyan.
- **Observed**: most spells scale with Comprehension. "Multiply tap rune gain
  by your Comprehension (x1.57k)" is one; "Create Followers per tap equal to
  your Comprehension" turns one currency into another.
- **Inferred**: the depth comes from the loadout. You know N spells but only
  have 3 slots, the slots come from Creations (Artifacts), and the best 3
  depend on whether you're playing actively or idling.
- **TomeClicker**: relevant to Tomes of Magic (Act III), and possibly to the
  0002 goal of adding decisions before L4.

### Society (S): branching choices

- **Observed**: a tree of choices where you pick one of each set:
  - Social vs Solitary
  - Manor vs Sanctum
  - a three-way choice between Tyrant, Prophet and Ascetic

  Each card has a name, flavour text and an effect, and the effect shows its
  live value even for the branch you didn't pick ("Multiply tap rune gain by
  Proficiency levels (x26.82k)"). The chosen branches are outlined in cyan.

- **Observed**: effects link the currencies together. Followers per hour
  equal to your Flow; tap gain multiplied by your Follower count.
- **Inferred**: these are playstyle forks (active vs idle, Followers vs
  Runes). Because the alternatives show live values, the player can see the
  cost of the road not taken.
- **TomeClicker**: no equivalent yet. A candidate pattern for depth:
  retreat/knowledge paths, or an Act I fork. The operator decides.

### Adopt / adapt / avoid (proposals, for operator review)

- **Adopt**:
  - the fixed header showing currencies
  - the fixed bottom nav on mobile
  - one accent colour for "active/selected"
  - live "(xN)" values on every effect
  - engineering notation for big numbers
- **Adapt**:
  - On desktop, put the same components side by side (for example the tap
    screen next to upgrades) and turn the nav into a labelled sidebar,
    rather than designing separate desktop screens.
  - TomeClicker reveals pages progressively, so the nav should grow as
    pages unlock.
- **Nav (operator decision, 2026-12-10)**: one glyph or icon per key, with
  the active page's name shown above the keys, is clear enough.
  TomeClicker's icon nav (Lucide icons in `navbar.svelte`) follows this
  style, so keep it. Operator's 0.3.0 phone screenshot confirms it already
  shows the active page's name ("practice") above the icons. It also shows
  an unread badge on the journal icon.

## Batch 2: prestige, story, statistics, legacies (2026-12-10)

Four screenshots from the same save: Notes, Story, Statistics, Legacies.

### Notes (N): the retire (prestige) screen

- **Observed**: one paragraph of flavour text frames the prestige in the
  fiction: abandon the quest, record your findings, "another soul may one
  day take up the mantle". Under it is a **before/after preview**:
  - the Grimoire's current notes and the transcription multiplier they give
  - how many notes retiring now would add, and the new multiplier

  Then a single `Retire` button.

- **Observed**: the multiplier is exactly notes ÷ 10 in both lines
  (568.73e33 notes → ×56.87e33, and 843.70e33 → ×84.37e33). It's a linear
  prestige bonus that is easy to read.
- **TomeClicker**: maps to retreat/knowledge (Act II). Adopt: the
  before/after preview with live numbers, so the player decides _when_ to
  prestige with real data. AD and Cookie Clicker do the same.

### Story (S): the journal

- **Observed**: a scrolling column of short, centred prose vignettes,
  separated by horizontal rules, added one by one as the game progresses.
  The opening one sets up the book and a previous owner whose notes you
  inherit, which is the same idea as the retire screen's "another soul".
- **Inferred**: the story explains the prestige mechanic in the fiction
  (notes left for the next reader), so the reset doesn't feel arbitrary.
- **TomeClicker**: maps to journal. The pattern (in-fiction reasons for
  mechanics) is noted for the operator. The story itself is his.

### Statistics (#)

- **Observed**: a table with three columns, `Lifetime`, `Total` and `All`,
  and rows for Taps, Real Taps, Runes, Followers, Creations, Time, Real Time,
  Legacies, Retires, and more below (`Illustrate Rewrites`, a cut-off
  `Summaries…`).
- **Inferred**:
  - The three columns are three reset layers: since the last retire, since a
    larger reset, and all time. Retires is 26 under Total and 214 under All.
  - `Taps` vs `Real Taps` (53.14M vs 1.48M all time) and `Time` vs
    `Real Time` (740y vs 4y) separate effective from real values, so
    something multiplies taps and speeds up game time.
  - Runes reach `10.58e222` all time, far past what plain JS numbers can
    hold exactly. That's relevant to the ROADMAP item on big numbers.
- **TomeClicker**: maps to stats. Adopt: one column per prestige layer once
  Act II exists.

### Legacies (L): permanent, challenge-gated unlocks

- **Observed**: a list where each entry has a name, a condition, and a
  reward. Some examples:

  | Legacy     | Condition                                            | Reward                 |
  | ---------- | ---------------------------------------------------- | ---------------------- |
  | Voracious  | transcribe the Grimoire without buying Flow upgrades | double tap rune gain   |
  | Meditative | transcribe the Grimoire with no more than 10 taps    | +1 Flow                |
  | Impetuous  | transcribe the Grimoire in under 10 seconds          | unlock Max Buy buttons |
  | Skilled    | reach Proficiency level 150                          | display runes per tap  |
  | Observant  | reach Flow level 150                                 | _(cut off)_            |

- **Observed**: the conditions are restricted runs (no idle, no tapping,
  a speedrun), like AD's challenges. Some rewards are **UI and
  quality-of-life features**: Max Buy, or showing runes per tap.
- **TomeClicker**: a strong fit for "mechanical obsolescence". The game can
  hold back automation or information until the player has shown mastery,
  so the reward teaches the next system. A candidate for achievements in
  Acts II–III. A small version (for example, earn "show EXP/sec" by doing
  something) could add Act I depth.

## Batch 3: help, options, about (2026-12-10)

Four screenshots: the Help index, the Help page for Comprehension, Options,
and About. Purchases (`$`) wasn't captured.

### Help (?)

- **Observed**: a list of topic buttons: Runes, Tapping, Idling,
  Comprehension, Candle, Research, Multipliers, Story, Retiring, Legacies,
  Followers, and more below. Tapping one opens a page of plain explanation
  with the topic as its header.
- **Operator**: the list only covers the parts of the game you have unlocked.
- **TomeClicker**: maps to the existing help view. Adopt: help topics unlock
  along with the system they explain, so the reference never spoils what's
  ahead. It fits the "each system teaches the player something" goal.

### Options (O)

- **Observed**:
  - a large-number notation picker: Short / Engineering / Scientific
  - `Tap Lock`, "to prevent accidental tapping for challenges", which
    supports the restricted-run Legacies such as ≤10 taps
  - `Restore in-app purchases`
  - `Hard Reset`
- **TomeClicker**: maps to settings. Adopt the notation picker when the
  big-number work lands. A tap lock is only needed if we add challenges.

### About (&)

- **Observed**: the version number (1.0.30), the developer's credit, buttons
  for Changelog, More Games and Discord, a credit for the rune font, and a
  privacy policy link.
- **TomeClicker**: maps to about. A Changelog link is cheap, because
  semantic-release already writes `CHANGELOG.md`.
