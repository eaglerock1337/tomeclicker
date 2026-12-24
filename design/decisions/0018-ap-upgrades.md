# 0018: AP upgrades, the adventure grid

- **Status**: Draft. Grid shipped in 0.22.0. Prices and gates remain in playtest.
- **Date**: 2026-12-16

## Decision

AP gives small, steady gains. KP is reserved for larger changes. The first
AP payout opens a separate [Antimatter Dimensions](../reference/antimatter-dimensions.md)-style
grid after Upgrades. A safe stop can open the Bestiary earlier. The header
shows AP when the full formatted amount fits.

### Grid and scalers

- [AP configuration](../../src/lib/config/ap-upgrades.yaml) defines the costs,
  effects and gates. Show prices before unlock. Buying one level opens the
  next cell down. Active and passive rows 1–2 mix freely. A purchase in
  rows 3–4 locks the opposite side's exclusive rows for the journey.
- Auto-retry costs 600 AP in supplies row 3. Its intended window is 25–50
  wins. Shortcuts follows it. Auto-resume after refilling the EXP bank and
  autobuyers are future prestige options.
- [0021 §6](0021-adventure-playtest.md) gives the four uncapped scalers
  individual gates. Discipline’s echo multiplies adventure stat EXP by
  `DisciplineFactor^share`, where the share approaches 25%.
- Save 2.5 stores levels by stable ID and tracks AP earned after multipliers.
  Earlier victories survive migration. No purchases are granted. Retreat
  will reset purchases, unspent AP, journey AP and area wins. Later KP
  unlocks may let the player keep selected AP purchases.
- Keep training row 4 empty while Field Guide is on hold. Keep the Library
  action names because they hint at the associated stat. The first retreat
  still requires all four physical stats at 25 ([0012](0012-retreat-and-knowledge.md)).

### Choice pair layout (operator, 2026-12-21)

- Rows 3–4 of active and passive are one joined, framed region across both
  columns, with no gap beyond the normal row gap between it and its columns.
- Each half takes a brighter tint of its own column.
- "choose one" sits in the middle: upright stacked letters on desktop, and a
  horizontal pill between the stacked halves on phone. Screen readers get
  the words, not the letters.

### Entry and pacing

Entry scales with level and Discipline, then grows with victories in that
area. [Zone rules](../../src/lib/config/zones.yaml) add 10% of base per
victory, 5% in zone 1 area 5, before discounts. Ten wins normally open
the next area. The [playtest notes](../drafts/ap-rebalance-playtest-1.md)
explain the gentler boss scaling.

Target about 3–5 hours to clear zone 1 (operator, 2026-12-24; was 1–2). Later zones should take several hours
and increasingly depend on levelled gear. Both queues in the
[paired trial](0022-ui-and-fight-speed.md#ap-spending-trial) missed the
first target. Compare with play before repricing.

### Row 4 pacing (operator, 2026-12-19)

Both paths take ten levels. Trial prices per path are 30 to 210 AP in
steps of 20 (1,200 total). Existing owners keep level one without a refund.

- Quick march trims 0.1 seconds per level per Practice click from preparation
  or recovery, bounded by the phase. At five clicks/s a 6 s phase takes
  about 4 s at level one and 1 s at ten (duration / (1 + clicks/s × cut)).
- Long haul removes 5% per level from recovery after an affordable auto-retry
  win. A 6 s recovery takes 5.7 s at level one and 3 s at ten. The next
  entry still costs EXP. Reserve full passive removal for higher prestige.

Quick march and Long haul leave defeat recovery untouched. Its own scaler
cuts the extra time ([0021](0021-adventure-playtest.md)).

## Alternatives considered

| Option                         | Why not                                                  |
| ------------------------------ | -------------------------------------------------------- |
| A section of the Upgrades page | Mixes EXP and AP currencies; operator: own page          |
| AP purchases survive retreat   | Leaves KP nothing to make permanent; operator: AP resets |

## Open questions

- Which free features move behind AP (auto-retry today).
- How retreat previews AP loss (0012's AD-style now → after).
