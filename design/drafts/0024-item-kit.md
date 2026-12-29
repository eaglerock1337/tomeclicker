# 0024 item kit for zones 1 and 2 (gamey-boi draft)

- **Status**: Proposal. The operator left item values, abilities, jewelry drop
  chances and charm slots to gamey-boi (2026-12-24, 0024 §4). Every number is
  provisional.
- **Date**: 2026-12-24
- **For**: [0024](../decisions/0024-arsenal-and-item-mastery.md) slices 3 and 4.
  The refine, mastery and retreat rules behind it are in
  [0024-gear-numbers](0024-gear-numbers.md).

How each number was made:

- **(S)** simulated by gamey-boi in a throwaway copy of the repo, on the real
  combat, AP and stat code (§4 has the assumptions). §5.1 compares run 1
  with the committed sim.
- **(D)** derived by formula.
- **(P)** proposed: a judgment, to be checked.

## 1. Recommendation

- Keep zone 1's ten live items as they are. They already are 4 weapons and 1
  shield.
- Add zone 2's ten at ×2.5 main stats and 6% specials.
- Give jewelry large specials that apply to **every** stat. That makes it scale
  under the settled curves.
- Use nine abilities in all, four of them live today.
- Let charms carry the farming abilities.

In the sim, zone 1's boss falls at about 3.1 h, all stats reach 25 at about
6.2 h, and zone 2 opens up in the same hour. Jewelry starts weaker than gear,
passes it at about level 10–25, and at level 1,000 is worth 3.6 times zone 1's
finished gear.

The operator settled jewelry main stats and the zone 1 boss target (§7).

## 2. The kit

Full values are at mastery 100 (gear) or level 1,000 (jewelry). A fresh gear
piece pays 0.5% of its special, a fresh jewelry piece 3.2%.

### 2.1 Zone 1

**Partly superseded** (operator, 2026-12-25): hand items and armor change droppers. The
[inbox](../inbox/0024-arsenal.yaml) has the new list; these numbers predate it.

The first ten rows are today's `gear.yaml`, unchanged.

| Item          | Slot        | Source       | Kind   | Main stat                             | Special, full                     |
| ------------- | ----------- | ------------ | ------ | ------------------------------------- | --------------------------------- |
| weapon 1      | main hand   | enemy 1      | heavy  | 1 attack                              | +5% speed                         |
| helm          | helm        | enemy 1      |        | 5 HP                                  | +5% defense                       |
| shield 1      | off hand    | enemy 2      | shield | 1 defense                             | +5% HP                            |
| gauntlets     | gauntlets   | enemy 2      |        | 0.6 attack                            | +5% speed                         |
| weapon 2      | either hand | enemy 3      | normal | 0.8 attack, 20% follow-up             | +5% HP                            |
| breastplate   | breastplate | enemy 3      |        | 6 HP                                  | +5% defense                       |
| off-hand      | off hand    | enemy 4      | weapon | 0.5 attack, 25% follow-up             | +5% defense                       |
| legs          | legs        | enemy 4      |        | 0.7 defense                           | +5% speed                         |
| weapon 3      | main hand   | enemy 5      | light  | 1 speed                               | +5% attack                        |
| boots         | boots       | enemy 5      |        | 1 speed                               | +5% HP                            |
| amulet (P)    | amulet      | zone boss    |        | 0.5 attack, defense and speed; 2.5 HP | +25% all stats                    |
| ring (P)      | ring        | roaming boss |        | 1 attack                              | +5% all stats, +40% attack        |
| rare ring (P) | ring        | either boss  |        | 2 defense                             | +10% all stats, +80% defense      |
| charm 1 (P)   | charm       | any enemy    |        | 2.5 HP                                | +10% all stats, +200% drop chance |
| charm 2 (P)   | charm       | any enemy    |        | 0.5 defense                           | +10% all stats, +200% mastery EXP |

**The 4 + 1 rule.** `gear.yaml` already follows it: slow (weapon 1), switch
(weapon 2), off-hand, fast (weapon 3) and one shield. Only `zones.yaml` is out
of step. It labels enemy 4's hand item a shield in both zones, and its schema
wants 3 weapons and 2 shields. Both need changing when zone 2's gear lands.

### 2.2 Zone 2

All (P). A fresh zone 2 piece beats a finished zone 1 piece on main stats (×2.5
against ×2), but not on its special. So the swap happens over zone 2, not at
the first drop.

| Item        | Slot        | Source       | Kind   | Main stat                               | Special, full                     |
| ----------- | ----------- | ------------ | ------ | --------------------------------------- | --------------------------------- |
| weapon 1    | main hand   | enemy 1      | light  | 2.5 speed                               | +6% attack                        |
| helm        | helm        | enemy 1      |        | 12.5 HP                                 | +6% defense                       |
| shield 1    | off hand    | enemy 2      | shield | 2.5 defense                             | +20 points block chance           |
| gauntlets   | gauntlets   | enemy 2      |        | 1.5 attack                              | +6% attack                        |
| weapon 2    | either hand | enemy 3      | normal | 2 attack, 20% follow-up                 | +6% HP                            |
| breastplate | breastplate | enemy 3      |        | 15 HP                                   | +6% HP                            |
| off-hand    | off hand    | enemy 4      | weapon | 1.25 attack, 25% follow-up              | +15 points follow-up chance       |
| legs        | legs        | enemy 4      |        | 1.75 defense                            | +6% speed                         |
| weapon 3    | main hand   | enemy 5      | heavy  | 2.5 attack                              | 12% chance to add half the hit    |
| boots       | boots       | enemy 5      |        | 2.5 speed                               | +6% speed                         |
| amulet      | amulet      | zone boss    |        | 1.25 attack, defense and speed; 6.25 HP | +37.5% all stats                  |
| ring        | ring        | roaming boss |        | 2.5 speed                               | +7.5% all stats, +60% speed       |
| rare ring   | ring        | either boss  |        | 5 attack                                | +15% all stats, +120% attack      |
| charm 1     | charm       | any enemy    |        | 6.25 HP                                 | +15% all stats, +100% stat EXP    |
| charm 2     | charm       | any enemy    |        | 1.25 defense                            | +15% all stats, +300% mastery EXP |

- **Gear specials grow ×1.2 a zone** (0024-gear-numbers §5). The armor set
  bonus does the same, 5% to 6%.
- **Jewelry specials grow ×1.5 a zone.** A new amulet then passes the old one at
  a bit under half its level (D). At ×1.2 it would need about 70% of the old
  one's level, and zone 1's amulet would stay best for too long.

### 2.3 Swapping who drops what

An item's strength belongs to the item, so most swaps are safe. Zone 1 with
swapped items (S, 12 seeds, median hours):

| Swap                                          | Zone 1 boss | Zone 2 area 1 at 50% | All stats 25 |
| --------------------------------------------- | ----------: | -------------------: | -----------: |
| None                                          |         3.1 |                  6.1 |          6.2 |
| Armor moved 2 or 4 enemies along              |         3.0 |            5.9 / 6.0 |    6.0 / 6.1 |
| Hand items moved 1, enemies fight the new way |         3.0 |                  5.3 |          6.2 |
| Hand items moved 1 or 3, enemies unchanged    |   3.1 / 3.0 |            5.5 / 5.3 |    6.2 / 6.1 |

Where a swap does matter:

- **Hand items also set how their enemy fights** (0023): a shield dropper
  blocks, a heavy weapon dropper hits harder. To swap for theme only, pin the
  enemy's old style with a `traits` override in `zones.yaml`.
- **Zone 2's enemy 1 is the one to watch.** It is 60% of the zone's first area.
  This is how often a full zone 1 set clears that area when enemy 1 trades hand
  items with the enemy that drops the listed one (S, 4,000 runs, no jewelry):

  | Enemy 1 drops             | Set at +20 / mastery 20 | Fresh set |
  | ------------------------- | ----------------------: | --------: |
  | light weapon (this kit)   |                   13.8% |      1.2% |
  | heavy weapon              |                    0.1% |        0% |
  | either-hand weapon        |                   10.5% |      0.7% |
  | off-hand weapon           |                    5.3% |      0.1% |
  | shield                    |                   10.8% |        0% |
  | no zone 2 gear yet, today |                   10.3% |      0.6% |

  So copying zone 1's order, with the heavy weapon on enemy 1, would quietly
  close zone 2. With this kit, raising enemy 1's λ from 19.6 to **19.8** gives
  10.8%, and 0.8% for a fresh set. The §5 runs used 19.6.

- **Enemies 1–3 aren't in area 5**, where the player farms. Their pieces refine
  slowest, so put the least important armor there.

## 3. Abilities

Few and plain. Each reads as one line, "+x% something".

| Ability                    | What it does                             | Formula                        | Stacks                  | Cap                         | Engine today                    |
| -------------------------- | ---------------------------------------- | ------------------------------ | ----------------------- | --------------------------- | ------------------------------- |
| HP, attack, defense, speed | Raises that stat                         | `(stat + flat) × (1 + Σ%)`     | Adds within gear        | none                        | **Yes**                         |
| All stats                  | The four above at once                   | the same % to each             | Adds within gear        | none                        | Yes, as four entries            |
| Block chance               | Shield blocks more hits                  | `50% + Σ points`               | Adds                    | deflect + block at most 90% | Needs code: the bands are fixed |
| Follow-up chance           | Off-hand weapon strikes again more often | `item base + Σ points + speed` | Adds, then soft cap     | the 0023 soft cap (60%)     | Needs code; soft cap exists     |
| Drop chance                | Regular enemies drop gear more often     | `3% × (1 + Σ%)` per kill       | Adds                    | 15% per kill                | Needs code                      |
| Mastery EXP                | Worn gear masters faster                 | `kill EXP × (1 + Σ%)`          | Adds                    | +500%                       | Needs code                      |
| Stat EXP                   | Kills train stats faster                 | `kill stat EXP × (1 + Σ%)`     | Adds; × AP and bestiary | +200%                       | Needs code                      |

That is nine: the four combat stats and the five below them. "All stats" is
shorthand for the first four. A block or follow-up special only counts while its item is worn, which
is the only time it can roll.

**No runaway loops:**

- **Drop chance never touches jewelry or charms**, nor the chest. A charm can't
  help drop charms. Gear refine stops at +100, so faster drops only reach a
  fixed end sooner. At full strength (9% per kill) an item drops about 1.5
  times as often, because the chest gives most copies (D).
- **Stat EXP doesn't feed mastery EXP.** Mastery reads the kill's base stat EXP.
  Stats stop at the run's cap.
- NGU Idle softens drop bonuses with a cube root
  ([reference](../reference/ngu-idle.md)). Here the exclusion does that job, and
  the rule stays readable.

**Left out for now:** travel time (speed and AP upgrades already do it), parry
(too close to block), crits and healing (new combat systems), AP gain (it would
inflate the AP tree).

## 4. Jewelry

### 4.1 Drops

All (P). Lost on a defeat, like other loot.

| Piece        | Chance                                                              | From the chest                    | Per hour in area 5 (D) |
| ------------ | ------------------------------------------------------------------- | --------------------------------- | ---------------------: |
| Amulet       | 15% per zone boss kill; the first kill's pickup always gives one    | Yes: the boss is 1 fight in 12    |                    4.8 |
| Ring         | 50% per roaming boss kill; the first kill's pickup always gives one | Yes, if a roaming boss was fought |                    4.0 |
| Rare ring    | 5% per kill of either boss                                          | No                                |                    1.4 |
| Charms       | 1% per kill of any enemy, then one of the two at random             | No                                |               1.3 each |
| Regular gear | 3% per kill (live today)                                            | One item per won run (live today) |                        |

- Hours assume about 21 won runs an hour, the sim's rate for a strong player.
- **The roaming boss takes 3% of fights**, about 3 runs in 10, once the zone
  boss has fallen. It isn't in the game yet, so rings wait for it.
- The rare ring is twice the common ring at the same level. At about a third of
  the drops it ends up roughly 1.2 times as strong after equal farming (D).

### 4.2 Slots

- **Start**: 1 amulet and 1 ring (settled).
- _Charm slots are superseded (operator, 2026-12-25): charms are always active
  ([0024](../decisions/0024-arsenal-and-item-mastery.md) §6)._
- **Charm slot 1** opens when the first charm drops, about 0.7 h in (S). Nothing
  is announced before the player owns one.
- **Charm slot 2** opens at the first retreat.
- **Ring slot 2** opens at the first zone 2 boss kill. Built (2026-12-29): it stays open through
  retreats, and the arsenal marks it blue until it is tapped or worn. In the sim (4 seeds, active /
  passive) it opens in run 5, and run 6 gets 0.7 / 0.6 h shorter.
- One charm slot makes the first charm a real choice: more drops or faster
  mastery. Later slots wait for the sim. Each one multiplies jewelry's total.

### 4.2a Always-active charms (2026-12-25)

For [0024](../decisions/0024-arsenal-and-item-mastery.md) §6. The operator approved these
sizes to try (2026-12-27). Both zones' charms and the set bonus are built.

**Keeping charms through a retreat is fine.** A player has about 8 levels of each
zone 1 charm at the first retreat (D), 9–10 in the sim (S). Keeping them speeds up
the next run by 0.2–0.3 h, close to seed noise. Median hours in a fresh run with
both of today's charms active (S, 12 seeds; KP, kept refine and kept mastery not
modelled):

| Kept charm level | Zone 1 boss | Zone 2 gate | All stats 25 |
| ---------------: | ----------: | ----------: | -----------: |
|                0 |        3.24 |        5.77 |         7.02 |
|                8 |        3.06 |        5.47 |         6.97 |
|              100 |        2.76 |        4.15 |         7.20 |
|            1,000 |        2.08 |        2.17 |         5.97 |

Level 1,000 takes about 200,000 kills, or 500 h (D).

**Pizza slices (P)**: at level 1,000, +5% all stats and +20% to the stat of each
slice found. The main stat is +2% of the slice's own stat, growing to +20%. Totals
with every slice at the same level (D):

| Slices found                     | Level 8 | Level 100 | Level 1,000 |
| -------------------------------- | ------: | --------: | ----------: |
| 1, its favored stat              |    4.4% |     11.7% |         45% |
| 2, each of 2 stats               |    6.6% |     19.6% |         70% |
| 3, each of 3 stats               |    8.8% |     27.5% |         95% |
| 4, all 4 stats                   |   11.1% |     35.4% |        120% |
| Zone 1 amulet, all 4, to compare |    4.4% |     11.7% |         45% |

- **Each slice pays at its own level.** A new level 1 slice adds little itself, but
  widens the older ones.
- **Charm stats don't grow ×1.5 a zone (P)**, because always-active charms add up.
  The other charm in each zone gives +5% all stats, not +10%.
- **Zone 1's charms (operator, 2026-12-25)**: charm 2 becomes the New York slice,
  and charm 1 carries both drop chance and mastery EXP.
- **Open**: what the other charm carries in zones 2 to 4. The mastery EXP charms of
  zones 1 and 2 already reach the +500% cap.

### 4.3 How jewelry overtakes gear

Average gain across the four combat stats (D). Gear is zone 1's full set worn
with the heavy weapon and shield. Jewelry is zone 1's amulet, ring and charm 1.
Stats and refine up to level 100 follow the sim's runs. **Beyond that they are
assumptions**, and the player would be wearing later gear.

| Jewelry level | Area 5 hours | Raw stats | Gear refine / mastery | Gear | Amulet alone | All three | Amulet's main stats only |
| ------------: | -----------: | --------: | --------------------: | ---: | -----------: | --------: | -----------------------: |
|             1 |            0 |        19 |                +5 / 5 | +10% |          +3% |       +6% |                    +2.6% |
|            10 |            2 |        23 |              +12 / 15 | +10% |          +5% |       +9% |                    +2.4% |
|            25 |            5 |        25 |              +20 / 30 | +11% |          +7% |      +12% |                    +2.4% |
|           100 |           21 |        30 |              +60 / 60 | +18% |         +11% |      +22% |                    +3.2% |
|           250 |           52 |        45 |            +100 / 100 | +22% |         +17% |      +33% |                    +3.6% |
|           500 |          104 |        70 |            +100 / 100 | +19% |         +22% |      +44% |                    +3.9% |
|         1,000 |          208 |       100 |            +100 / 100 | +17% |         +31% |      +62% |                    +5.0% |

Hours are for the amulet at one level per drop. Charms and the rare ring take
several times longer. 0006 §7 already plans later drops that count for more.

**Verdict.** Jewelry does scale highly, but only through its specials:

- The specials grow 32-fold from level 1 to 1,000.
- **The settled ×10 on main stats is almost invisible.** Raw stats grow about
  5-fold over the same time, so the last column only doubles, from 2.6% to 5%.
- The square root puts much of the growth early: the last 750 levels only double
  the special.

**Settled (operator, 2026-12-24): jewelry main stats are a percentage of the
stat, not a flat number.** The ×1 to ×10 curve doesn't change. Level 1 values
(×1.5 in zone 2, like the specials):

| Piece     | Zone 1        | Zone 2      |
| --------- | ------------- | ----------- |
| Amulet    | +2% all stats | +3%         |
| Ring      | +4% attack    | +6% speed   |
| Rare ring | +8% defense   | +12% attack |
| Charm 1   | +2% HP        | +3% HP      |
| Charm 2   | +2% defense   | +3% defense |

These replace the flat jewelry main stats in §2 and §8. They are the same
strength at stat 25, then keep pace with stats:

| Jewelry level            |   1 |  10 |   25 |  100 |  250 |  500 | 1,000 |
| ------------------------ | --: | --: | ---: | ---: | ---: | ---: | ----: |
| All three, as settled    | +6% | +9% | +12% | +22% | +33% | +44% |  +62% |
| All three, with a % main | +5% | +9% | +12% | +22% | +36% | +53% |  +82% |

It leaves run 1 unchanged and brings the zone 2 boss in run 5 forward from
14.4 h to 9.7 h (S, 8 seeds). In that test zone 2's percentages were ×1.5
zone 1's.

## 5. Pacing

Simulated player: idle and always online, farming the deepest area it wins 80%
of the time, refining at once, wearing heavy and shield. Assumptions:

- Second Wind's ×2 stat EXP from the start. Entry EXP never runs out.
- Bestiary bonuses, the roaming boss, and AP spending on the sim's fixed lists.
- After a retreat: stats back to 5, half the mastery kept with the ×3 catch-up,
  items locked until found, stat cap +5. **No KP upgrades at all.**

There is no separate clicking model: clicks don't change fights. "Active" and
"passive" are the two AP paths. The table is the active path. The passive path
is under 0.1 h slower to the boss and about 0.4 h slower to stats 25.

### 5.1 Targets for run 1

Hours since adventure unlocked, 24 seeds (S).

| Milestone                               | Median | Range    | Target to check (P) | Set refine, lowest / average | Amulet, ring, rare, charms 1 and 2 |
| --------------------------------------- | -----: | -------- | ------------------- | ---------------------------: | ---------------------------------- |
| First piece                             |    0.1 | 0.05–0.4 | under 0.5           |                        1 / 1 | none                               |
| First charm                             |    0.7 | 0.4–2.3  | under 1.5           |                        1 / 2 | first one                          |
| Full 7-piece set                        |    1.8 | 1.6–2.5  | 1.5–2.5             |                        1 / 5 | 0, 0, 0, 3, 4                      |
| **Zone 1 boss**                         |    3.1 | 2.9–3.3  | 3–5 (§7)            |                        2 / 7 | 1, 0, 0, 5, 7                      |
| First ring                              |    3.3 | 3.2–3.6  | under 4             |                        3 / 8 | 3, 1, 0, 3, 3                      |
| First rare ring                         |    3.6 | 3.0–5.7  | under 6             |                        2 / 7 | 4, 2, 1, 5, 7                      |
| Set averages +10                        |    4.5 | 4.0–5.2  | 4–6                 |                       6 / 10 | 3, 7, 2, 6, 8                      |
| **Zone 2 gate**, area 1 at 10%          |    5.3 | 4.8–5.6  | 5–6                 |                       6 / 13 | 12, 8, 2, 4, 4                     |
| Zone 2 area 1 at 50%                    |    6.0 | 5.4–6.2  | within 1 h of 10%   |                       4 / 14 | 16, 11, 3, 8, 6                    |
| **First retreat gate**, all stats at 25 |    6.2 | 5.9–6.4  | 6–8                 |                       7 / 16 | 5, 11, 3, 15, 5                    |

Refine and jewelry levels come from the one run at the median time, so they jump
about. Refine covers all ten zone 1 items.

- **Without Second Wind** (12 seeds): boss 4.6 h, gate 7.9 h, stats 25 at
  10.4 h. Real play falls in between.
- **Without jewelry**: the boss is unchanged, stats 25 takes 6.7 h, and only 5
  of 12 seeds reach the 10% gate within 10 h.
- **The whole set at +10 is not a natural milestone.** One seed in 24 got there
  within 10 h, because area 5 doesn't have enemies 1–3. Track the average.

**The zone 2 gate in practice.** The settled test, a full set at +20 / mastery
20 with no jewelry, still gives 10.3%. But nobody arrives in that state in run

1. They arrive at an average of +13 with some jewelry, and jewelry moves this
   gate a lot (S, +20 / 20 set, stats 25):

| Jewelry level            |   1 |   5 |  10 |  25 |
| ------------------------ | --: | --: | --: | --: |
| Amulet                   | 43% | 51% | 57% | 71% |
| Amulet and ring          | 58% | 72% | 82% | 94% |
| Amulet, ring and a charm | 64% | 80% | 89% | 98% |

I think that is right: the boss's own loot is what opens the next zone. But the
10% figure describes gear alone, not what the player will see.

**Checked in the committed sim** (`npm run sim -- gear-progression`, active
path, 12 seeds, median hours; `GEAR_STAT_EXP=1` for the last column):

| Milestone                | Draft | Committed sim | Same, no Second Wind |
| ------------------------ | ----: | ------------: | -------------------: |
| Full 7-piece set         |   1.8 |           2.2 |                  2.6 |
| Zone 1 boss              |   3.1 |           3.3 |                  4.9 |
| Zone 2 gate, 10%         |   5.3 |           6.1 |                  8.7 |
| All stats at 25          |   6.2 |           7.1 |                 13.5 |
| Zone 1 boss with no gear |     – |           5.6 |                  8.8 |

It has no roaming boss (rings fall from the zone boss at an equivalent rate), no
bestiary bonus, and stand-ins for the block and follow-up specials. Its player
stops to farm copies on purpose. No seed clears zone 2's second area at the
run 1 stat cap, even after 40 hours. It doesn't model retreats, so §5.2 is not
checked.

### 5.2 Later runs

Hours into each run, 8 seeds, runs of up to 24 h (S). Pessimistic, because KP is
missing.

| Run | Zone 1 boss | Zone 2 area 1 at 50% | Zone 2 boss        | Area 1 at 50%, no jewelry |
| --: | ----------: | -------------------: | ------------------ | ------------------------- |
|   2 |         3.1 |                  4.4 | no                 | 7.4 h                     |
|   3 |         2.8 |                  4.1 | no                 | 6.8 h                     |
|   4 |         2.9 |                  3.6 | 22 h, 3 of 8 seeds | 5.8 h                     |
|   5 |         3.0 |                  3.4 | 14.4 h, all seeds  | 5.6 h                     |
|   6 |         2.6 |                  2.9 | 8.8 h, all seeds   | 5.5 h                     |

- **Without jewelry, no seed beat the zone 2 boss** in six runs.
- **Zone 2 boss target (P): run 2 or 3 once KP exists.** 15 retreats for ten
  zones leaves about 1.5 runs a zone. KP has to cover the gap.
- **Run 2's stats take 22.8 h to reach 30**, against 6.2 h for run 1's 25. Gear
  can't fix that; it is KP's job.

### 5.3 What "runs look appropriate" means

| Check                                   | Target (P)     | Simulated                                                          |
| --------------------------------------- | -------------- | ------------------------------------------------------------------ |
| Length of a won run, median             | 2.5–5.5 min    | 2.8–5.2 min                                                        |
| Win rate where the player farms         | 80% or more    | 95–100% (policy floor 80%)                                         |
| HP left after a won run, newest area    | 15–65%         | 60% area 4, 64% area 5, 16% zone 2 area 1                          |
| HP left after a won run, outgrown areas | up to 90%      | 88% area 1, 76% area 3                                             |
| Longest gap between run 1 milestones    | 1.5 h or less  | 1.3 h, full set to the zone 1 boss                                 |
| Something gained on each won run        | always         | always: the chest                                                  |
| Zone 1 boss, slowest seed over fastest  | 1.25 or less   | 1.13                                                               |
| Zone 1 boss, run 6 against run 1        | clearly faster | 2.6 h against 3.1 h: **too close**, ten wins per area set the pace |

## 6. What only a simulation can settle, by risk

1. **KP and later runs.** Run 2's 23 h and the zone 2 boss's timing mean little
   until KP is modelled.
2. **Jewelry with more slots.** Ten rings (0006 §6) at these sizes could swamp
   everything. Size each slot before adding it.
3. **The zone 2 gate with real loadouts.** One or two percent on every stat
   moves it by tens of points. Recheck after any change to zone 2's hand items,
   jewelry specials or enemy 1.
4. **Second Wind and entry EXP.** The sim gives both away. They decide whether
   the boss falls nearer 3 h or 4.6 h.
5. **Jewelry growth per zone (×1.5).** Tested between zones 1 and 2 only. At
   ×1.2 the zone 2 boss in run 5 slips from 14.4 h to 17.6 h (S).
6. **Light and off-hand builds, block and follow-up specials.** My player always
   wore heavy and shield, and I didn't test those specials on their own.
7. **Roaming boss at 3%.** It raises area 5's difficulty and ring supply
   together.

## 7. Answered by the operator (2026-12-24)

1. **Jewelry main stats are a percentage** (§4.3).
2. **About 3 to 5 h to the zone 1 boss is fine.** It replaces 0006's 1–2 h:
   opening area 5 takes 40 wins at about 3 minutes each, so 2 h go by first.
3. **A new item's special starts half full** (0024 §1). The draft's own runs
   started it full; the committed sim's runs in §5.1 use the new rule.

## 8. Numbers for the sim

Not a final schema. Specials are full values.

```yaml
jewelry:
  maxLevel: 1000
  mainScaleAtMax: 10 # linear, x1 at level 1
  specialCurve: sqrt # sqrt(level / 1000)
  zoneGrowth: { main: 2.5, special: 1.5 }
drops:
  chancePerKill: 0.03 # regular gear, live
  chestItems: 1 # live; a boss kill picked by the chest pays its amulet or ring
  amuletPerZoneBoss: 0.15
  ringPerRoamingBoss: 0.5
  rareRingPerBoss: 0.05 # either boss, never from the chest
  charmPerKill: 0.01 # any enemy, bosses too; then 50/50 between the two
  firstKillPickup: { zoneBoss: amulet, roamingBoss: ring }
roamingBoss: { chancePerFight: 0.03, needsZoneBossBeaten: true, replacesZoneBoss: false }
slots:
  amulet: [start]
  ring: [start, first zone-2 boss kill]
  charm: [first charm found, first retreat]
caps:
  deflectPlusBlock: 0.9
  dropChancePerKill: 0.15 # drop chance never affects jewelry, charms or the chest
  masteryExp: 5.0
  statExp: 2.0
zone-1:
  gear: gear.yaml as it is today
  jewelry:
    amulet: { main: { attack: 0.5, defense: 0.5, speed: 0.5, maxHp: 2.5 }, special: { all: 0.25 } }
    ring: { main: { attack: 1 }, special: { all: 0.05, attack: 0.4 } }
    rare-ring: { main: { defense: 2 }, special: { all: 0.1, defense: 0.8 } }
    charm-1: { main: { maxHp: 2.5 }, special: { all: 0.1, dropChance: 2.0 } }
    charm-2: { main: { defense: 0.5 }, special: { all: 0.1, masteryExp: 2.0 } }
zone-2:
  tierExp: 1055000
  armorSetPercentPerStat: 0.06
  enemy1Lambda: 19.8 # 19.6 today; change it together with this gear
  gear:
    enemy-1:
      hand: { slot: main-hand, kind: light, base: { speed: 2.5 }, special: { attack: 0.06 } }
      armor: { base: { maxHp: 12.5 }, special: { defense: 0.06 } }
    enemy-2:
      hand: { slot: off-hand, base: { defense: 2.5 }, special: { blockChance: 0.2 } }
      armor: { base: { attack: 1.5 }, special: { attack: 0.06 } }
    enemy-3:
      hand:
        {
          slot: either-hand,
          kind: normal,
          followUpBase: 0.2,
          base: { attack: 2 },
          special: { maxHp: 0.06 }
        }
      armor: { base: { maxHp: 15 }, special: { maxHp: 0.06 } }
    enemy-4:
      hand:
        {
          slot: off-hand,
          followUpBase: 0.25,
          base: { attack: 1.25 },
          special: { followUpChance: 0.15 }
        }
      armor: { base: { defense: 1.75 }, special: { speed: 0.06 } }
    enemy-5:
      hand: { slot: main-hand, kind: heavy, base: { attack: 2.5 }, special: { attack: 0.06 } }
      armor: { base: { speed: 2.5 }, special: { speed: 0.06 } }
  jewelry:
    amulet:
      { main: { attack: 1.25, defense: 1.25, speed: 1.25, maxHp: 6.25 }, special: { all: 0.375 } }
    ring: { main: { speed: 2.5 }, special: { all: 0.075, speed: 0.6 } }
    rare-ring: { main: { attack: 5 }, special: { all: 0.15, attack: 1.2 } }
    charm-1: { main: { maxHp: 6.25 }, special: { all: 0.15, statExp: 1.0 } }
    charm-2: { main: { defense: 1.25 }, special: { all: 0.15, masteryExp: 3.0 } }
```

The committed sims, run on 2026-12-24 for comparison:

- `npm run sim -- gear`: zone 2 area 1 clears 10.25% with the +20 / mastery 20
  set and 0.55% fresh.
- `npm run sim -- adventure`: has no gear, Second Wind or bestiary, and doesn't
  reach the zone 1 boss in 8 h.
