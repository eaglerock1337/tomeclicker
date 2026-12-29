# The KP tree: tiers 1 and 2 (staffy-boi draft)

- **Status**: Proposal, not in the game. The shape is the operator's (2026-12-29); names, effects and
  costs are placeholders.
- **For**: [0012 §33](../decisions/0012-retreat-and-knowledge.md). Mockup:
  [kp-tree](../mockups/kp-tree/kp-tree-mockup.html)

## Rules

1. **Each tier has a main line and side branches.** Only the main line leads on. Side branches are optional.
2. **An upgrade needs one level of the upgrade before it**, as 0012 §4 has it.
3. **The last upgrade of the main line opens the next tier**, once the level cap is also high enough
   (tier 2 at cap 10, so run 6). Locked upgrades show their cost and what they need.
4. **Respec stays free, at a retreat.** Drop side branches to reach something big, add them back later.
5. **Upgrades already owned stay owned** on old saves, whatever they now need. No save format change.

## Tier 1: 50 KP, 11 of it to pass

| Upgrade                  | Needs             | Cost       | Effect in full                |
| ------------------------ | ----------------- | ---------- | ----------------------------- |
| cover your basics (main) |                   | 1, 1, 1, 1 | as today: char EXP ×20        |
| hold your ground         | cover your basics | 1, 1, 1, 1 | as today: combat ×1.2         |
| stand firm               | hold your ground  | 3, 4       | combat ×1.1 more              |
| learn your way           | cover your basics | 1, 1, 1, 1 | as today: AP ×3, 6 fewer wins |
| trail mix                | learn your way    | 3, 4       | AP ×1.5 more                  |
| keep your place          | cover your basics | 1, 1, 1, 1 | as today: 1 h away            |
| bookmark                 | keep your place   | 2, 3       | 1 h more away                 |
| good habits              | cover your basics | 2, 3       | stat EXP ×1.3 more            |
| **a wider world** (main) | cover your basics | 10         | char EXP ×3, opens tier 2     |

## Tier 2: 250 KP, 140 of it to pass

| Upgrade                  | Needs          | Cost   | Effect in full              |
| ------------------------ | -------------- | ------ | --------------------------- |
| second reading (main)    | a wider world  | 10     | char EXP ×2, stat EXP ×1.25 |
| steady hands             | second reading | 15, 25 | combat ×1.2 more            |
| packed bags              | second reading | 15, 20 | AP ×2 more                  |
| night light              | second reading | 15, 20 | 2 h more away               |
| long memory (main)       | second reading | 30     | AP ×1.5                     |
| **it all clicks** (main) | long memory    | 100    | char EXP ×500, opens tier 3 |

**The stretch.** With ×3 [income](0012-run-6-level-wait.md) a player has about 153 KP when run 8 starts.
"It all clicks" needs 151 by the shortest route, so it is just in reach by dropping nearly
everything else. Waiting until run 9 (469 KP) affords it along with everything in both tiers.

## Simulated

Median hours to retreat, active / passive, 4 seeds, set up as in the income draft. "Fill" buys the cheap upgrades
first and never "it all clicks". "Stretch" goes down the main line and buys it for run 8.

| Run | No tree     | Fill       | Stretch    |
| --- | ----------- | ---------- | ---------- |
| 5   | 10.0 / 11.2 | same       | same       |
| 6   | 13.1 / 12.6 | 8.9 / 10.5 | 9.0 / 10.8 |
| 7   | 13.5 / 16.3 | 5.5 / 9.1  | 8.5 / 7.9  |
| 8   | not run     | 4.1 / 6.6  | 8.4 / 11.1 |

- **Runs get too short.** He is fine with 10 to 16 hours for runs 5 to 7. The tree lands on top of an income
  that already closes most of the gap.
- **The stretch doesn't pay off yet.** Players no longer wait for a level by run 8, so ×500 character EXP
  has nothing to fix, and the dropped combat and AP upgrades cost more than it gives.

**Proposed fix, not simulated:** a smaller lifetime bonus per KP (now +100% character EXP each), so the
upgrades close the gap instead of the total earned. That is also what the operator first asked for: a
bonus that is "a lot smaller". The wait for a level comes back, and the big EXP upgrade is what ends it.

**Limits.** Runs 7 and 8 are past what zone 2 offers, so they need zone 3 to be judged properly. Time away
isn't in the sim, so its branch wasn't tested; the sim's players skip it or lose nothing by it.

## Open questions

- What the lifetime bonus becomes. It is live, so runs 2 to 5 slow down unless their nodes make up for it.
- Tier 3 and later sizes: the mockup guesses 1,250.
