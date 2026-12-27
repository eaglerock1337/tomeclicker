# 0012 first retreat numbers (gamey-boi draft)

- **Status**: The nodes ship as **set D** (§9), sized by gamey-boi at the operator's
  request (2026-12-26). §1–§8 were run with set C, before enemy levels. Set C, 3 KP, boss KP at once and zone 2 before the third retreat accepted as
  starting values (operator, 2026-12-25; 0012 §30). Every number here is provisional, and
  every node name is a **placeholder**: naming is his.
- **Date**: 2026-12-25
- **For**: [0012](../decisions/0012-retreat-and-knowledge.md) §4 (first nodes),
  §28 (effort gate) and §30 (first retreat build).
- **Labels**: _sim_ was measured, _judgement_ was not. Times are median hours
  over 8 seeds from the start of that run, shown **active / passive**, with zone 2
  closed as in the live game, unless a table says otherwise.

## 1. Recommendation

**Start the tree with three root nodes, one per part of the game, at 1 KP a
level, plus a lifetime-KP multiplier** (set C):

| Placeholder | Helps     | Level 1                                            | Each further level                     |
| ----------- | --------- | -------------------------------------------------- | -------------------------------------- |
| **student** | levels    | character EXP ×5, stat EXP ×1.5                    | +5 and +0.5                            |
| **combat**  | fights    | the four physical stats ×1.15 in combat            | +0.15                                  |
| **walker**  | adventure | AP ×2, 3 fewer wins to unlock an area              | +1 and 1 win fewer                     |
| (lifetime)  | all       | +100% character EXP, +10% stat EXP, +10% AP per KP | the same again, never lost to spending |

_Sim:_

| Run                    | No KP      | Set C     |
| ---------------------- | ---------- | --------- |
| 1                      | 6.9 / 9.3  | 5.5 / 7.7 |
| 2                      | 8.8 / 11.6 | 3.2 / 4.2 |
| 2, back to run 1's end | 5.9 / 8.2  | 2.2 / 2.8 |
| 3                      | over 48    | 4.5 / 5.2 |

- **Level 6 is not the problem in run 2; stats are.** Without KP, level 6 comes
  2.9 / 5.2 h after level 5, so it does arrive "naturally". Stats reaching 30
  decide when the run ends.
- **Without KP, run 2 is longer than run 1, and run 3 hits a wall.** Level 7
  takes another 39 / 28 h. KP upgrades are needed, not just nice to have.
- **Target** (_judgement_): run 2 takes 60–75% of run 1's time and is back to run
  1's end in under half of it. That is clearly faster, but still long enough to
  play the new level. Set C gives 58% / 55% and 40% / 36%, so it is slightly strong.
  Trim it after a playtest rather than now.

## 2. Decisions for the operator

1. **Which node set?** Recommended: C (§4). Names are yours.
2. **Is 3 KP from run 1 all right?** §3 says about 2, and §29 expects boss KP mostly
   after the first retreat. In the sim the roaming boss falls 0.3–0.6 h after the
   zone boss, so run 1 pays 1 + 1 + 1. Recommended: accept 3. Set C still works on 2
   (§5).
3. **Boss KP works at once (§29), which shortens run 1.** From the adventure unlock
   it takes 4.9 / 5.8 h, not 6.3 / 7.4 h. You approved about 7. Recommended:
   accept it, because spending the first KP is a good moment.
4. **Gates for later retreats.** Recommended: AP 5,000 and EXP 1e16 for retreat 2,
   then 15,000 and 1e19 for retreat 3 (§6).
5. **Zone 2 by run 4.** With zone 2 closed, run 4 becomes a wall even with set C
   (§7). Recommended: open zone 2 before players reach their third retreat.

Not a decision: the nodes rely on **free respec**, which 0012 §4 already settles. Without
it, putting everything in **combat** or **walker** would be a trap in run 3.

## 3. Checking the earlier figures

| Claim                                     | Result (_sim_)                                                                                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Level 6 takes about 28 h (1e15 at 1e10/s) | **No**: 2.9 / 5.2 h after level 5. 1e10/s is only the rate at that moment, and Discipline and adventure pay keep raising it.                    |
| Run 2's stats take 22.8 h to reach 30     | **Too long for a player who keeps buying late AP upgrades**: 8.8 / 11.6 h for the whole run. With late AP unspent, run 2 didn't finish in 48 h. |
| Level 7 comes naturally as well           | **No**: 39 / 28 h after level 6 with no KP.                                                                                                     |

**Run 1 against the gear sim.** From the adventure unlock: boss 3.6 / 4.0 h (gear
sim about 3.3), stats at 25 in 6.3 / 7.4 h (gear sim 6.9 / 7.5). The boss is later
because this sim has to earn level 5 and Second Wind first. Stats finish sooner
because it counts the bestiary, buys late AP upgrades and keeps raising Discipline.

## 4. The three sets

All use the same lifetime multiplier and 1 KP a level.

- **A, plain bonuses:** character EXP ×5, stat EXP ×2, combat stats ×1.15, AP ×2.
- **B, head start:** stat EXP ×2, combat stats ×1.15, "kit" (start with Second Wind,
  Breakthrough and Discipline 5), "road" (first kills return items, 3 fewer wins per
  area).
- **C, one per part of the game:** §1.

| _Sim_                  | Run 1     | Run 2      | Back to run 1's end | Run 3     |
| ---------------------- | --------- | ---------- | ------------------- | --------- |
| No KP                  | 6.9 / 9.3 | 8.8 / 11.6 | 5.9 / 8.2           | over 48   |
| A                      | 5.7 / 7.7 | 3.6 / 4.5  | 2.5 / 3.1           | 4.7 / 5.6 |
| B                      | 5.7 / 7.7 | 4.5 / 5.5  | 3.2 / 3.7           | 8.8 / 9.7 |
| **C**                  | 5.5 / 7.7 | 3.2 / 4.2  | 2.2 / 2.8           | 4.5 / 5.2 |
| Lifetime only, no node | 6.5 / 8.8 | 6.4 / 7.8  | 4.4 / 5.6           | 20 / 23   |
| C without lifetime     | 5.8 / 8.1 | 4.1 / 5.3  | 2.8 / 3.6           | 6.8 / 8.6 |

**Run 2 with one node on 1 KP** (_sim_), to find traps and must-buys:

| Nothing   | student   | combat    | walker    | A's stat  | A's exp   | A's AP    | B's kit   | B's road  |
| --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| 7.5 / 9.5 | 5.5 / 6.7 | 5.9 / 7.7 | 6.2 / 7.9 | 5.4 / 6.9 | 6.8 / 8.1 | 6.1 / 8.1 | 7.1 / 8.3 | 7.4 / 9.4 |

- **C's three are the closest together**, so any first choice helps. In A, stat EXP
  is close to a must-buy. In B, road is a trap and kit is weak.
- **Putting everything in one C node:** student is fine. Combat (run 3: 18 / 16 h)
  and walker (9 / 15 h) stall in run 3, which is why respec matters.
- **Active and passive both work.** Passive keeps up because the nodes multiply
  all character EXP, not clicks.
- **The lifetime multiplier is mostly character EXP** because each level costs
  ×1,000. At an even 10% each, set C still works (3.5 / 4.5, then 4.9 / 5.9), but a
  player who skips the EXP node waits over 20 h in run 3. +100% per KP can't last to
  the thousands of KP planned in §11, so it needs a softer curve later.

Prior art: Cookie Clicker's prestige gives a flat bonus per level ever earned, and
the heavenly upgrades are the spent half (0012 §3).

## 5. If the KP changes

Set C with a fixed amount at the first retreat, one more at the next, and no boss KP
during a run (_sim_). Run 1 is then 6.9 / 9.3.

| KP after run 1 | Run 2     | Run 3       |
| -------------- | --------- | ----------- |
| 1              | 5.5 / 6.7 | 10.5 / 11.3 |
| 2              | 4.0 / 4.8 | 6.0 / 7.6   |
| 3              | 2.9 / 3.7 | 4.5 / 5.3   |

2 KP is also a good result: run 2 at 58% / 52% of run 1. With 1 KP, run 2 is still
faster than run 1, but run 3 is longer.

## 6. The boss and the gates

**Retreating before the zone 1 boss is possible, but never better** (_sim_). A player
who never fights it takes 12.5 / 14.9 h to finish run 1, not 5.5 / 7.7, and leaves
with 1 KP, not 3. Area 5 trains all four stats, and skipping the boss locks it out.
Run 2 recovers (4.4 / 5.5). The boss falls 2.7 / 3.4 h before stats finish without
KP, so skipping it is a deliberate choice.

**The AP 1,000 / EXP 1e13 gate never binds** (_sim_). Without KP, AP is met at
3.6 / 5.4 h and EXP at 1.7 / 3.2 h, against 6.9 / 9.3 for the stats. That suits "not
holding the player up for no reason". It only catches odd play.

The older idea was AP ×10 and EXP ×1,000 per retreat:

| Retreat | AP when ready, set C | ×10 rule | Proposed AP | Proposed EXP |
| ------- | -------------------- | -------- | ----------- | ------------ |
| 1       | about 5,300          | 1,000    | 1,000       | 1e13         |
| 2       | about 25,000         | 10,000   | 5,000       | 1e16         |
| 3       | about 77,000         | 100,000  | 15,000      | 1e19         |

- **×1,000 EXP is right**: it follows the level cost and never binds.
- **×10 AP is too steep.** At retreat 2 it can hold up a player who bought no AP
  node (8,700–11,100 AP when ready). At retreat 3 it would hold up nearly everyone
  (31,000–97,000).

## 7. What the sim can't promise

Risks it did show:

- **Late AP upgrades carry the later runs.** If the player leaves AP unspent after
  the main list, run 2 takes about 10.6 h even with set C, and run 3 doesn't finish
  in 48 h. Discipline's echo and supply lines do most of this. The page should make
  unspent AP hard to miss.
- **Second Wind matters.** Without it, set C gives 7.4 / 9.6, 4.0 / 4.8 and 6.7 / 8.5.
- **Run 4 is a wall in zone 1** (3 seeds): 35 h passive, and only 1 of 3 active seeds
  finished in 48 h. With zone 2 open and its candidate gear, run 4 takes 4.6 / 5.6 h
  and run 5 8.4 / 9.5 h, then run 6 stalls waiting for its level. These KP nodes cover
  the first few retreats only.
- **Zone 2 open earlier changes little with KP**: set C gives 6.2 / 8.4, 4.0 / 4.8 and
  5.0 / 6.0. With no KP, run 2 gets slower (10.4 / 13.1), because the player chases
  zone 2 before it pays.

Assumptions:

- The player is always there: no offline time and no pauses. Active holds clicking
  the whole time, so **real runs will take longer**. Compare the ratios, not the hours.
- They buy sensibly and pick good areas. The pre-adventure part is played once per
  player type and shared by all seeds, so the spread is too narrow.
- Clicks and Research pay their expected rates. Quests, meditation, retreat
  milestones (§5 of 0012) and overflow KP are left out; all would speed runs up.
- Retreat keeps refine and half the mastery levels, and items stay locked until they
  drop again (0024 §2). Bringing items back on first kills saves only about 0.3 h.
- The roaming boss needs a zone boss win in the **current** run. That is the fix
  proposed in 0006 §8a, not a ruling.
- Zone 2 gear and jewelry are the candidate numbers, not shipped ones.

## 8. Reproducing it

- `npm run sim -- retreat`: no KP and sets A, B and C, about 3 minutes.
- `RETREAT_VARIANTS=C-1kp,C-2kp npm run sim -- retreat`: any variants by id.
- Nodes, costs, KP and gates are all in `tests/sim/retreat.yaml`.
- The runs 4–6 check used 3 seeds, `runs: 6`, retreat 3's gate for every later run and eight buys in set C's order. It isn't
  in the file.

## 9. Set D: resized after enemy levels (2026-12-26)

The tables above were run before [enemy levels](../decisions/0006-combat-ap-equipment.md) (§8c)
and the slot bonus. KP takes more off the harder enemies than it did off the old ones, so set C
now overshoots §1's target of run 2 at 60–75% of run 1. The operator left the sizes to gamey-boi
("whatever bonuses [he] thinks is best for pacing"). Set D trims three effects and leaves character
EXP, fewer wins, prices, the lifetime bonus and the gates alone:

| Node                   | Set C, levels 1–4        | **Set D, levels 1–4**        |
| ---------------------- | ------------------------ | ---------------------------- |
| student: character EXP | ×5 / 10 / 15 / 20        | the same                     |
| student: stat EXP      | ×1.5 / 2 / 2.5 / 3       | **×1.1 / 1.2 / 1.3 / 1.4**   |
| combat: the four stats | ×1.15 / 1.3 / 1.45 / 1.6 | **×1.05 / 1.1 / 1.15 / 1.2** |
| walker: AP             | ×2 / 3 / 4 / 5           | **×1.5 / 2 / 2.5 / 3**       |
| walker: fewer wins     | 3 / 4 / 5 / 6            | the same                     |

Whole runs (_sim_, 24 seeds):

| Run           | Set C     | **Set D**     |
| ------------- | --------- | ------------- |
| 1             | 6.6 / 8.9 | **6.9 / 9.2** |
| 2             | 3.2 / 3.9 | **4.6 / 5.6** |
| 2, % of run 1 | 48 / 44   | **67 / 61**   |
| 3             | 3.4 / 4.1 | **5.7 / 6.7** |

- **No first pick is a trap or a must-buy** (_sim_, 24 seeds). One node on 1 KP, run 2:
  student 6.8 / 8.2, combat 6.9 / 8.7, walker 6.8 / 8.8, against 7.8 / 9.7 with none.
- **Spreading KP wins, but one node still finishes** (_sim_, 24 seeds). Run 3 with
  everything in one: student 6.4 / 7.7, combat 8.6 / 11.7, walker 7.3 / 10.2.
- **The gates never come last** in any run that finished (_sim_), including players
  without the boss KP or Second Wind (8 seeds).
- **Areas 2–5 are still easy in later runs** (_sim_, 8 seeds). On arrival, run 2 wins
  86–100% and run 3 wins 100%, so smaller KP alone doesn't make them a fight again.
  gamey-boi's view (_judgement_): enemy levels should rise per retreat, and set D would
  then need another look. Done in §10.
- **Set D still fits with zone 1's new droppers** (_sim_, 8 seeds, 2026-12-27): runs 1 to 3 take
  7.0 / 9.4, 4.7 / 5.8 and 6.0 / 7.1, so run 2 is 67% / 62% of run 1. All runs finished.
- **Leaving late AP unspent costs more**: run 2 is 6.3 / 8.0 instead of 4.6 / 5.6 (8 seeds).
- **Not measured**: run 4 on, zone 2, and whether +5% combat feels like a reward. These
  runs also came before each hand type got its own mastery (0024 §4), which moved the
  arrivals sim's runs by 0.1 h or less.

`RETREAT_VARIANTS=none,C,D npm run sim -- retreat` compares them (8 seeds by default).

## 10. Enemy levels rise with each retreat (2026-12-27)

**Each retreat adds 2 levels to every New York area** (0006 §8c). It is a starting value for the
operator to review. Set D is unchanged. Everything here is _sim_ unless marked, and shown
active / passive.

Whole runs (24 seeds, set D):

| Run             | No rise   | **+2 levels** |
| --------------- | --------- | ------------- |
| 1               | 7.0 / 9.4 | **the same**  |
| 2               | 4.7 / 5.7 | **4.6 / 5.5** |
| 2, % of run 1   | 68 / 61   | **66 / 58**   |
| 3               | 6.0 / 7.1 | **5.2 / 6.2** |
| Boss in run 2   | 2.6 / 3.2 | **2.9 / 3.6** |
| Boss in run 3   | 2.1 / 2.6 | **2.6 / 3.3** |
| AP ready, run 3 | 40k / 40k | **20k / 20k** |
| Finished 3 runs | 24 / 24   | **24 / 24**   |

Median win chance as an area opens, same runs. This player waits for an 80% area before moving on:

| Area | Run 1   | Run 2, no rise | **Run 2, +2** | Run 3, no rise | **Run 3, +2** |
| ---- | ------- | -------------- | ------------- | -------------- | ------------- |
| 1    | 0 / 0   | 0 / 0          | **0 / 0**     | 0 / 0          | **0 / 0**     |
| 2    | 55 / 55 | 79 / 72        | **86 / 71**   | 88 / 86        | **86 / 85**   |
| 3    | 81 / 48 | 96 / 97        | **86 / 86**   | 100 / 99       | **95 / 94**   |
| 4    | 15 / 15 | 69 / 73        | **35 / 27**   | 100 / 100      | **67 / 55**   |
| 5    | 3 / 3   | 97 / 97        | **15 / 19**   | 100 / 100      | **9 / 18**    |

- **Why these are right** (_judgement_): areas 4 and 5 are a fight again, but a short one. Area 5
  reaches 75% in 16 / 23 min in run 2, against 38 / 40 in run 1. Areas 2 and 3 stay fairly easy:
  area 1 always starts from fresh stats, and training there covers them.
- **A player who moves on from a 10% chance** (24 seeds) opens areas 2–5 of run 2 at
  84 / 67, 86 / 85, 25 / 16 and 0 / 0%. Run 2 is 64% / 57% of run 1. It was 64% / 57% with no
  rise too (8 seeds).
- **Runs get slightly shorter, not longer**, because a level adds more stat EXP (×1.3) than
  difficulty (×1.05).

**Other sizes** (24 seeds; +4 and +5: 8 seeds):

| Levels per retreat | Run 2, % of run 1 | Run 3     | Areas 4 and 5 open in run 3 | Verdict                                  |
| ------------------ | ----------------- | --------- | --------------------------- | ---------------------------------------- |
| 0                  | 68 / 61           | 6.0 / 7.1 | 100 / 100, 100 / 100        | walkover                                 |
| 1                  | 67 / 60           | 5.5 / 6.5 | 98 / 98, 97 / 99            | run 3 is still a walkover                |
| **2**              | 66 / 58           | 5.2 / 6.2 | 67 / 55, 9 / 18             | **chosen**                               |
| 3                  | 64 / 58           | 5.3 / 6.2 | 17 / 11, 0 / 0              | retreat 3's AP gate now comes last       |
| 4                  | 64 / 58           | 6.9 / 8.2 | 4 / 4, 0 / 0                | some runs over 10 h                      |
| 5                  | 62 / 56           | never     | never open                  | run 3 is stuck in area 1 for all 8 seeds |

One number is enough. A second one, for stat EXP, isn't needed.

**Passive misses the target by about 2 points** (58%, target 60–75%). No size fixes it without
making run 3 a walkover. **Proposal for the operator, not applied:** make the "combat" node
×1.03 / 1.06 / 1.09 / 1.12 instead of ×1.05 / 1.1 / 1.15 / 1.2.

| 24 seeds, +2 levels    | Set D now | Smaller combat node |
| ---------------------- | --------- | ------------------- |
| Run 2, % of run 1      | 66 / 58   | 68 / 62             |
| Run 3                  | 5.2 / 6.2 | 5.4 / 6.4           |
| Run 2, area 2 opens at | 86 / 71   | 69 / 61             |
| Run 2, area 3 opens at | 86 / 86   | 79 / 85             |
| Run 2, area 4 opens at | 35 / 27   | 18 / 19             |
| Run 2, area 5 opens at | 15 / 19   | 31 / 33             |

As the only node on 1 KP it still helps (7.2 / 8.9, against 7.9 / 9.8 with none; 8 seeds), but +3%
may not feel like a reward (_judgement_). Playtest set D first.

**Checks with +2 levels** (8 seeds):

- **No first pick is a trap.** One node on 1 KP, run 2: student 6.9 / 8.2, combat 6.9 / 8.6,
  walker 6.7 / 8.6, against 7.9 / 9.8 with none.
- **Everything in one node still finishes.** Run 3: student 6.6 / 7.7, combat 6.8 / 9.4, walker
  6.9 / 10.0. All in combat is still a walkover: areas 3–5 open at 100%, area 2 at 98% or more.
- **Retreat 3's AP gate (15,000) is now close.** It asks for 77% of what a set D player has by
  then, and adds about 0.4 h for a player with everything in student. It never comes last for
  plain set D (24 seeds). 10,000 would restore the slack (_judgement_).
- **Leaving late AP unspent** makes run 3 take 22 / 21 h. With no rise it didn't finish in 48 h.
- **Skipping the boss or Second Wind** still finishes all three runs.
- **Run 4 is no longer a wall** (3 seeds): 7.9 / 10.9 h, against 44 / 38 h with no rise. Run 5
  still doesn't finish in 48 h either way, so zone 2 is still needed.

**Not measured**: zone 2 with levels, run 5's cause, offline time, and how any of this feels to
play. The boss in run 1 is unchanged.

`npm run sim -- arrivals` prints the 10% player's arrivals for each run, now with set D.
`RETREAT_VARIANTS=D npm run sim -- retreat` prints the whole runs (8 seeds by default). The other
rises and the smaller node were tried by editing `perRetreat` and `retreat.yaml`.

## 11. Smaller node levels (2026-12-27)

The operator wondered whether set D is too strong, and pictured one fewer win per level. Nothing
here is applied. _Sim_, 8 seeds, +2 enemy levels, active / passive:

| Run           | **Set D (in the game)** | One fewer win per level | Every node about half as strong |
| ------------- | ----------------------- | ----------------------- | ------------------------------- |
| 1             | **7.0 / 9.4**           | 7.0 / 9.4               | 7.0 / 9.4                       |
| 2             | **4.5 / 5.6**           | 4.5 / 5.5               | 5.4 / 6.4                       |
| 2, % of run 1 | **64 / 60**             | 64 / 59                 | 77 / 68                         |
| 3             | **5.2 / 6.3**           | 5.2 / 6.1               | 6.4 / 7.6                       |

- **One fewer win per level**: "learn your way" gives 1 / 2 / 3 / 4 fewer wins instead of
  3 / 4 / 5 / 6, with the same AP. It hardly changes a run's length.
- **Half as strong**: character EXP ×2 / 3 / 4 / 5, stat EXP ×1.05 / 1.1 / 1.15 / 1.2, combat
  ×1.025 / 1.05 / 1.075 / 1.1, AP ×1.25 / 1.5 / 1.75 / 2, and 1 / 2 / 3 / 4 fewer wins. Active
  run 2 lands just past the 60–75% target.
- **Not measured**: more than 4 levels per node, or run 4 on.
