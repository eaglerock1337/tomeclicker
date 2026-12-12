# 0006: Combat, AP and equipment

- **Status**: Draft (stub; numbers pending gamey-boi)
- **Date**: 2026-12-12
- **Scope**: adventure manager, combat resolution, AP, equipment and drop
  tables (YAML), the stats manager (AP → stat EXP), save format (equipped
  items, item counts)

## Context

[0005](0005-adventure-mode.md) fixes the world. This doc fixes how a
player fights through it: what an adventure costs and pays, how fights
resolve, and how gear drops and scales. OUTLINE's adventure page section is
the starting sketch:

- zones gain AP and cost EXP
- AP buys stat EXP
- a run of fights succeeds or fails
- failure costs HP and gives a little EXP
- zones have standard gear tiers with small odds of higher ones, plus set
  bonuses

## Goals / Non-goals

- Goal: run 1 reaches about zone 5. Max character level, which takes
  several prestiges, plus deep gear mastery, is needed to beat zone 10
  (0005 §4).
- Goal: gear tells the story. Junk in adventure (a Yankees cap, a baseball
  bat), proper adventuring armor in quests.
- Goal: collecting gear is a progression path (see §3), alongside the
  bestiary (0007).
- Non-goal: the bestiary and its bonus (0007). Magic and spell loadouts
  (Act III).

## Prior art

- OUTLINE's armor tiers and set bonuses.
- Item mastery by repeat collection: _gamey-boi to cite_ (for example
  Melvor Idle's mastery, or AD's per-dimension multipliers).

## Decision

### 1. Facts from code (gamey-boi, 2026-12-12)

- The stat cap is 5 × character level. The run-1 level cap is 4 (still
  open in 0002), so the run-1 stat cap is 20. Each retreat adds +1 to the
  level cap and +5 to the stat cap.
- Stat EXP to reach level n is 200·(1.5ⁿ − 1) (`STAT_BASE_COST` 100,
  `STAT_COST_MULTIPLIER` 1.5). Going 0→20 costs about 504× going 0→5.
- **AP must earn stat EXP at roughly 20–50× the Act I training rate**, or
  run 1 stalls. This is the most important number in this doc.
- Max character level 20 is 16 retreats away at +1 per retreat. That is the
  bar for zone 10 (0005 §4), and it needs a pacing decision: accept 16, or
  change the cap step.

### 2. Gear registers

| Layer     | Example items             | Feel                    |
| --------- | ------------------------- | ----------------------- |
| Adventure | Yankees cap, baseball bat | Junk that works, barely |
| Quest 1+  | Proper adventuring armor  | Serious; the game turns |

Item lists are the operator's (story-boi can draft options).

### 3. Gear mastery (operator, 2026-12-12)

Collecting copies of an item, about 100 for the maximum, masters it.
Mastery does two things:

1. It raises **that item's** stats.
2. It raises **the slot's** stats overall, so the bonus stays when the
   player equips something better in that slot.

The player never stops getting stronger, so completionism pays. Reaching
zone 10's boss should need most gear well into its mastery, not all of it.

Numbers for gamey-boi:

- the copies curve (1 / 10 / 100, as in the bestiary?)
- the size of the item bonus and the slot bonus
- whether the slot bonus is additive per mastered item, or the best item
  wins
- how it stacks with the bestiary bonus (0007)

### 4. Combat, AP and drops

_Pending gamey-boi:_

- how combat resolves (OUTLINE: N fights per adventure, failure costs HP)
- the AP rate
- zone costs and stat requirements
- drop odds by tier
- set bonuses
- a time-to-zone pacing table for active, idle and mixed play under the
  0005 structure

## Alternatives considered

| Option | Pros | Cons | Why not |
| ------ | ---- | ---- | ------- |

## Rollout & verification

To be written once §4 has numbers. It needs a sim (ROADMAP item 5) to turn
pacing targets into tests.

## Open questions

- 16 retreats to max level: accept it, or change the cap step?
- Is the slot bonus per mastered item, or for the best item?
- Do item counts survive retreats? Probably yes, like the bestiary.
- Big numbers: integer precision breaks past about 9e15, around L6
  (ROADMAP item 9).
- Retreat signal: players need a before/after preview of retreating.
