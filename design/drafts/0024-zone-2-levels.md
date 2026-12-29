# Zone 2 enemy levels (staffy-boi draft)

- **Status**: Proposal, not in the game. The final numbers wait on the operator's feedback on
  zone 1's pace, since the gate moves with the stats and gear a player leaves New York with.
- **Date**: 2026-12-28
- **For**: [0006 §8c](../decisions/0006-combat-ap-equipment.md) and
  [0024](../decisions/0024-arsenal-and-item-mastery.md) slice 4 (open zone 2)

Zone 2's areas need levels before it opens, or its enemies won't rise with each retreat.

**Set already by the operator:** the first area is level 6, so NJ Transit is levels 6 to 10. The
gate into it is about 10% for a partly levelled zone 1 set and 1% for a fresh one.

**Method.** A level is ×1.05 to combat stats and ×1.3 to stat EXP, so each enemy's level 1 numbers
are today's divided by the levels it gains. An enemy keeps today's numbers at the level in the
table and is a little stronger in later areas. Then the seagull's strength was moved until the gate
fit.

| Enemy        | Today's λ | Same at level | New level 1 λ | New level 1 stat EXP |
| ------------ | --------: | ------------: | ------------: | -------------------: |
| seagull      |      19.6 |             6 |          15.6 |                1,077 |
| dudebro      |        21 |             6 |          16.5 |                1,616 |
| conductor    |      24.5 |             7 |          18.3 |                1,865 |
| hockey fan   |      28.5 |             8 |         20.25 |                2,151 |
| cyclist      |        33 |             9 |          22.3 |                2,482 |
| transit cop  |        38 |            10 |          24.5 |                9,548 |
| crossfit mom |        34 |             8 |          24.2 |                9,682 |

AP, character EXP and entry costs don't change with level, so they stay.

**Gate** (`gear` sim's setup, stats of 25, 20,000 runs):

| Zone 1 set            | Today | Draft |
| --------------------- | ----: | ----: |
| partly levelled (+20) | 14.4% |  9.1% |
| fresh                 |  1.0% |  0.4% |

A seagull of about 15.5 gives 11% and 0.8%, so the fine tuning can go either way.

**Difficulty by area** (all stats equal, zone 1 set at +20, 300 runs each). The stat level at
which 10% and then 75% of runs clear:

| Area                | Today       | Draft       |
| ------------------- | ----------- | ----------- |
| hoboken terminal    | 25 → 27     | 25.5 → 26.5 |
| secaucus junction   | 28.5 → 30.5 | 29 → 30.5   |
| newark airport      | 33 → 36.5   | 33.5 → 36   |
| downtown bloomfield | 39.5 → 42   | 40.5 → 42.5 |
| montclair heights   | 46 → 47.5   | 47.5 → 48.5 |

So the climb keeps its shape, and the last two areas get slightly harder.

## Runs 1 to 4 (2026-12-29)

**The draft levels hold the player at the third area.** Its last two areas and its boss never open up,
because each retreat makes the enemies stronger about as fast as the player.

The retreat sim, with zone 2 open and the knowledge nodes the game has: 6 seeds, active and
passive, each player retreating as soon as the gate allows. A cell is how many of zone 2's five areas
reach a 75% win rate in that run, for most seeds.

| Run | Today's numbers | Draft, +2 a retreat | Draft, +1 a retreat |
| --- | --------------: | ------------------: | ------------------: |
| 1   |               1 |                   1 |                   1 |
| 2   |               2 |                   2 |                   2 |
| 3   |        3 (to 4) |                   2 |                   3 |
| 4   | 5, boss at ~6 h |                   3 |            4 (to 5) |

- **Staying longer doesn't help much.** Kept in a run for 24 hours, players in runs 2 and 3 still
  finish on two areas. Two of the six passive players reach the third in run 3. In run 1 most reach
  the second, after 15 hours or more.
- **Areas open at about 0%** with the draft in every run, so each one starts as a wall.
- **+1 a retreat** (`perRetreat`) gives roughly one new area a run. It also makes New York easier in
  later runs: its boss falls in run 4 after 1.8 h (active) and 2.3 h (passive).

**Decided** (operator, 2026-12-29): +1 a retreat, live in `zones.yaml`. The draft levels go in when zone 2
opens, after his pace feedback. The stall in run 5 is answered by an AP upgrade
([0018](../decisions/0018-ap-upgrades.md), "The level wait").

**Limits.** Players also stall for another reason, in run 5 with the draft and run 6 with today's
numbers: the character level cap takes too long to reach. So only runs 1 to 4 count here. The sim doesn't
model time away, and it plays a fixed node order.

This was a throwaway script on `playRuns` (`src/lib/sim/adventure/retreat.ts`): variant D with
`openZones: 2`, `pushAt: 0.1`, and the table above put into `zones.yaml`'s data before loading it.
