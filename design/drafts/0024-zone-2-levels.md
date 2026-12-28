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

**Not checked:** how long each area takes to reach, and runs 2 and 3, where each retreat adds 2
levels. Both need a first run that gets past Hoboken, which today's cap of 25 on stats prevents.
