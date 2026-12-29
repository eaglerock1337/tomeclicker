# The KP tree: tiers 1 and 2 (staffy-boi draft)

- **Status**: The smaller lifetime bonus and the KP income are live (operator, 2026-12-29). Tier 1 of the
  tree is built in `knowledge.yaml`, which wins over this draft. Tier 2 is a proposal. The tree's shape is the
  operator's; names, effects and costs are placeholders.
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

| Upgrade                  | Needs             | Cost       | Effect in full            |
| ------------------------ | ----------------- | ---------- | ------------------------- |
| cover your basics (main) |                   | 1, 1, 1, 1 | char EXP ×60, stat EXP ×2 |
| hold your ground         | cover your basics | 1, 1, 1, 1 | as today: combat ×1.2     |
| stand firm               | hold your ground  | 3, 4       | combat ×1.1 more          |
| learn your way           | cover your basics | 1, 1, 1, 1 | AP ×4, 6 fewer wins       |
| trail mix                | learn your way    | 3, 4       | AP ×1.5 more              |
| keep your place          | cover your basics | 1, 1, 1, 1 | as today: 1 h away        |
| bookmark                 | keep your place   | 2, 3       | 1 h more away             |
| good habits              | cover your basics | 2, 3       | stat EXP ×1.3 more        |
| **a wider world** (main) | cover your basics | 10         | char EXP ×3, opens tier 2 |

## Tier 2: 250 KP, 140 of it to pass

| Upgrade                  | Needs          | Cost   | Effect in full                                 |
| ------------------------ | -------------- | ------ | ---------------------------------------------- |
| second reading (main)    | a wider world  | 10     | char EXP ×2, stat EXP ×1.25                    |
| steady hands             | second reading | 15, 25 | combat ×1.2 more                               |
| packed bags              | second reading | 15, 20 | AP ×2 more                                     |
| night light              | second reading | 15, 20 | 2 h more away                                  |
| long memory (main)       | second reading | 30     | AP ×1.5                                        |
| **it all clicks** (main) | long memory    | 100    | stat EXP and AP ×5, char EXP ×20, opens tier 3 |

**The stretch.** With ×3 [income](0012-run-6-level-wait.md) a player has about 153 KP when run 8 starts.
"It all clicks" needs 151 by the shortest route, so it is just in reach by dropping nearly
everything else. Waiting until run 9 (469 KP) affords it along with everything in both tiers.

**Why it works in Antimatter Dimensions** ([reference](../reference/antimatter-dimensions.md)): one parent is
enough, early side studies are weak filler, and guides tell players to drop them for the next major study and
then buy them back. The major ones also change how the game plays, which a plain multiplier doesn't.

## The lifetime bonus gets smaller

The tree on top of the old bonus made runs far too short (run 8 in 4 to 7 hours), because KP earned already gave
too much. So the automatic bonus shrinks and two starting upgrades grow to make up for it in the early runs:

|                                | Before              | Now (live)        |
| ------------------------------ | ------------------- | ----------------- |
| each lifetime KP: char EXP     | +100%               | +25%              |
| each lifetime KP: stat EXP, AP | +10%                | +2%               |
| cover your basics, char EXP    | ×5, 10, 15, 20      | ×12, 25, 45, 60   |
| cover your basics, stat EXP    | ×1.1, 1.2, 1.3, 1.4 | ×1.4, 1.6, 1.8, 2 |
| learn your way, AP             | ×1.5, 2, 2.5, 3     | ×2, 2.6, 3.3, 4   |

## Simulated

Median hours to retreat, active / passive, 4 seeds, set up as in the income draft, ×3 income. "Fill" buys the
cheap upgrades first and never "it all clicks". "Stretch" goes down the main line and has it for run 8.

| Run | Today's bonus, no tree | Proposed, fill | Proposed, stretch |
| --- | ---------------------- | -------------- | ----------------- |
| 1   | 8.4 / 11.1             | 8.2 / 10.9     | same              |
| 2   | 5.9 / 6.9              | 6.2 / 6.4      | same              |
| 3   | 7.9 / 9.7              | 8.4 / 9.5      | same              |
| 4   | 10.9 / 12.9            | 11.8 / 12.8    | same              |
| 5   | 10.0 / 11.2            | 10.4 / 15.2    | same              |
| 6   | 13.1 / 12.6            | 14.5 / 15.3    | 12.4 / 17.1       |
| 7   | 13.5 / 16.3            | 12.5 / 20.2    | 14.3 / 16.7       |
| 8   | not run                | 8.1 / 14.1     | 7.1 / 10.3        |

- **Runs 1 to 4 stay within an hour of today's.** Runs 5 to 7 take 10 to 15 hours active and 15 to 20 passive.
- **The stretch wins run 8**, by 1 hour active and 4 passive.
- **The big upgrade has to boost what is slow.** With character EXP ×500 instead, the stretch lost run 8 badly
  (19.1 / 29.5), because by then players train stats and aren't waiting for a level. With stat EXP and AP at ×3 it
  roughly ties or loses (10.3 / 16.5).

**Limits.** Runs 7 and 8 are past what zone 2 offers, so they need zone 3 to be judged properly. Time away isn't
in the sim, so its branch wasn't tested. Each loadout was written by hand for each run, not chosen by a player.

**In the live game** (zone 2 closed, 4 seeds, 30 h limit), before and after, active / passive:

| Run | Before     | After       |
| --- | ---------- | ----------- |
| 1   | 7.6 / 10.0 | 7.5 / 9.9   |
| 2   | 4.6 / 5.6  | 4.5 / 5.3   |
| 3   | 5.3 / 6.3  | 5.2 / 6.2   |
| 4   | 9.6 / 12.5 | 10.7 / 13.3 |
| 5   | — / —      | 29.4 / —    |

## Major upgrades that change the game

One at the end of each tier's main line. Ideas for the operator, not simulated:

- **Tier 1:** auto-farm in every run. Built (0012 §33), and not in the sim's numbers above.
- **Tier 2:** farm one area while pushing another. A big build, since the game runs one fight at a time.

## Open questions

- Passive runs 5 to 7 are longer than the 10 to 16 hours he is fine with. Is that all right, or should passive
  play get more here?
- Tier 3 and later sizes: the mockup guesses 1,250.
