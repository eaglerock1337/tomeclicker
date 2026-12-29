# KP income and the level wait from run 6 (staffy-boi draft)

- **Status**: The recommended KP income is in the game since 0.63.0 (`perRetreat` in `knowledge.yaml`). The operator is fine with
  it and the run lengths for now (2026-12-29).
- **Date**: 2026-12-29
- **For**: [0012](../decisions/0012-retreat-and-knowledge.md) §3, §12 and §22

**The problem.** A level costs ×1,000 more and pays ×10 more EXP, so each retreat has to find another
×100. AP grows about ×3 a run, and KP pays a flat 1 a retreat once the bosses are beaten. So
run 6 takes about 28 hours and run 7 doesn't finish in 36.

**The operator's direction:** no big multiplier per KP. The bonus per KP stays small, and players earn
more KP over time, like Cookie Clicker's heavenly chips and Antimatter Dimensions' Time Theorems. By about
retreat 6 that fills the gap that levels and Discipline shorten but don't close. This replaces the first version
of this draft, which proposed EXP ×10 a KP.

**What those two do** ([Cookie Clicker](../reference/cookie-clicker.md),
[Antimatter Dimensions](../reference/antimatter-dimensions.md)):

- Heavenly chips: the cube root of all cookies ever baked, and +1% each, added together. The amount
  grows, not the bonus.
- Time Theorems: each one costs a fixed factor more than the last, so they come slowly even as everything
  else explodes. They give their power through the studies they buy.

**Simulated.** Today's lifetime bonus (+100% character EXP, +10% stat EXP and AP a KP, added together)
and today's nodes, with only the KP a retreat pays changed. Median hours to retreat, active / passive, zone 2
open with its [draft levels](0024-zone-2-levels.md), +1 enemy level a retreat, 4 seeds, 36 h limit
("—" didn't finish):

| Run | Today (1 each) | ×2 from retreat 4 | ×3 from retreat 4 | ×3 from retreat 5 | ×10 from retreat 4 |
| --- | -------------- | ----------------- | ----------------- | ----------------- | ------------------ |
| 5   | 15.8 / 17.3    | 12.1 / 15.0       | 10.0 / 11.2       | 15.8 / 17.3       | 6.3 / 7.2          |
| 6   | 27.5 / 29.5    | 21.3 / 22.2       | 13.1 / 12.6       | 19.0 / 24.1       | 3.3 / 3.8          |
| 7   | — / —          | 27.1 / 34.0       | 13.5 / 16.3       | 27.5 / 32.9       | 1.4 / 2.0          |

Runs 1 to 4 don't move (8.4, 5.9, 7.9 and 10.9 h active). "×3 from retreat 4" pays 1, 1, 1, 3, 10, 32,
100 KP. "×3 from retreat 5" pays 1, 1, 1, 1, 3, 10, 32.

**Recommended: ×3 from retreat 4.** Runs 5 to 7 settle at 10 to 16 hours, with 2 to 4 hours of waiting
for a level left in runs 6 and 7. ×10 a retreat, the cube root's pace here, runs away.

**As a formula:** the sixth root of journey EXP, at least 1 KP: `(journey EXP / 1e21)^(1/6)`. On the
sim's EXP that gives about 1, 1, 1, 3, 7, 25, 71. Staying longer pays a little more, never much: 10 times
the EXP is ×1.5 KP. These exact amounts weren't simulated.

**Nodes need new levels too.** Every node today is full at 16 KP, which this income passes around
retreat 5. A test with three more levels of "cover your basics" (8, 25 and 80 KP, for EXP ×100, ×450 and ×1,700)
cut runs 6 and 7 to 8 or 9 hours, so new nodes should mostly give other things than character EXP.

**Open questions**

- What do players buy with 20 to 100 KP? Tiers of upgrades (0012 §33), still to be drafted.
- How this fits §22's overflow, which pays up to about ×5 for long runs. Both at once may be too much.

**Correction.** The first version said run 6 never finished. That sim bought only 6 of the 12 node levels
a player can buy, leaving KP unspent. It also slowed run 5 in
[0018's table](../decisions/0018-ap-upgrades.md) and could affect run 5 in the sims before it.

**Limits.** The sim doesn't model time away or the "keep your place" node, plays a fixed node order, and keeps
the third retreat's gate for every later one. This was a throwaway script on `playRuns`
(`src/lib/sim/adventure/retreat.ts`).
