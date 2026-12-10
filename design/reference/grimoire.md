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

Still to record as more batches arrive:

- Interaction: tap feedback, long-press or hold actions, modals vs inline
  expansion, how unlocks and new items are signalled.
- Pacing: when each screen unlocks, and how growth starts slow and then compounds.

## Batch 1: late-game interface tour (2026-12-10)

Five portrait screenshots from one late-game save (Runes ≈ 7.8e73), one per
screen: Grimoire, Creations, Research, Magic, Society.

### Shared chrome (every screen)

- **Observed**: the header is fixed. The main currency (Runes, cyan) is top
  left, the second currency (Followers, orange) is top right, and
  Comprehension is large and centred under them.
- **Inferred**: Comprehension is the meta/prestige stat. Magic and Society
  effects scale with it.
- **Observed**: the nav is fixed at the bottom. Thirteen square, keycap-style
  buttons with one glyph each, in two rows: `G C R M S N` and
  `S # L ? O $ &`. The current screen's key is outlined in cyan, and the
  screen's name sits above the keys. Everything is within thumb reach. Only
  the content area between header and nav scrolls, with a visible scrollbar.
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
- **Avoid**: glyph-only nav keys. Several of Grimoire's second-row glyphs
  (`#`, `?`, `&`) don't say what they open. Use a glyph plus a short label,
  or a label on long-press.
