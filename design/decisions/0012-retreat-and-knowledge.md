# 0012: Retreat and knowledge

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: the retreat (prestige) reset, knowledge points (KP), the
  knowledge tree, retreat-count milestones, a Retreat view and a Knowledge
  view, save fields (retreat count, KP earned/spent, tree nodes). Builds on
  [0006](0006-combat-ap-equipment.md) (level caps),
  [0007](0007-bestiary-and-mastery.md) (mastery) and
  [0009](0009-save-migrations.md) (saves).

## Context

OUTLINE sketches a retreat page (KP from progress, quality-of-life unlocks
by retreat count, +1 level cap and +5 stat cap per retreat) and a
knowledge page (a Cookie Clicker–style tech tree, refundable KP). 0006
fixed the cap ladder: run 1 caps at level 5, and 15 retreats reach level 20. The operator set the shape of the system on 2026-12-12.

## Goals / Non-goals

- Goal: retreating feels like progress, never a loss. Mastery carries
  over, and each run is faster than the last.
- Goal: the early game shrinks with each retreat (mechanical
  obsolescence). Repeated runs automate it instead of making the player
  replay it.
- Goal: KP is a meaningful choice early (a few strong picks) and stays
  interesting as costs rise.
- Non-goal: KP scaling by run depth. The operator deferred it to later
  in the game; early KP is flat.
- Non-goal: achievements (their own doc), and Tome-related KP spending
  (Act III).

## Prior art

- **Cookie Clicker**: heavenly chips are spent on heavenly upgrades, while
  the **prestige level** (all chips ever earned) gives a passive bonus
  whatever you spend. That is the model for "all-time KP earned → QoL,
  KP spent → tree".
- **AD**: Time Studies are a branching tree bought with a prestige
  currency, with respec. Eternity milestones are counted resets that
  automate earlier layers. That is the model for the retreat-count
  ladder.
- **Grimoire** ([reference](../reference/grimoire.md), batch 2): the retire
  screen has a live before/after preview, and Legacies reward mastery with
  QoL and automation.

## Decision

### 1. When retreat becomes available (operator)

- **Zones are gated only by difficulty.** No zone has an unlock flag. A
  player who can survive it can enter it.
- **The run's wall is the level cap.** Stats can't rise above 5 × the
  level cap, so eventually the next zone is too hard. Mastery (items,
  bestiary) lets a patient player push further, but not past the cap.
- **Retreat unlocks inside adventure mode**, at the run's first wall.
  STORY.md already has the beat: "I'm finally hitting roadblocks and can't
  seem to progress further. It's time to retreat…". The exact unlock
  condition is in §7 (pending).

### 2. What a retreat resets and keeps (operator)

| Reset (back to plain clicking)           | Kept                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| EXP, character level, stats and stat EXP | **Item mastery** (items are re-found at their mastery, 0006) |
| Upgrades, idle actions                   | **Bestiary and zone mastery** (0007)                         |
| Equipped and found gear                  | **Knowledge**: KP earned, KP spent, and tree nodes bought    |
| Zone progress within the run             | **Retreat count**, and the milestones it has unlocked        |
|                                          | Name, settings, journal/story, play time, all-time stats     |

- Each retreat raises the level cap by +1 and the stat cap by +5 (0006),
  unless §7 decides to make that a tree node.
- The kept/reset split is new saved state (`retreatCount`, KP, tree
  nodes), all additive fields (0009). The reset itself is a game action,
  not a save migration.

### 3. Knowledge points (operator)

- **Early game**: **1 KP per retreat**, flat.
- **Later**: KP scales with run depth, so deep runs pay more. That's a
  scaling problem for later, recorded here so the reward formula has a
  place to grow.

KP has two uses at once:

1. **All-time KP earned** unlocks quality-of-life passively, like a
   second kind of mastery. Spending KP never lowers it.
2. **Spent KP** buys nodes in the **knowledge tree** (§4).

### 4. The knowledge tree (operator)

- A tree of bonuses bought with KP, in the spirit of Cookie Clicker's
  heavenly upgrades and AD's Time Studies.
- **The first nodes are strong**, so the first retreats ramp power
  noticeably. Later nodes cost more, and some nodes may cost more than
  1 KP.
- OUTLINE: early knowledge leans toward adventure bonuses. Later, KP
  becomes a gate for reading the Tomes, and buys spells and meditations
  (Act III).

### 5. Retreat-count milestones: automating the early game (operator)

After certain numbers of retreats, parts of the early game are skipped or
automated, so the player replays them less and less. The operator's
example is "after 5 retreats, you start at level 2". Later milestones
start the player with some stats or skills already in place.

### 6. The retreat screen

A before/after preview, as in Grimoire, AD and Cookie Clicker:

- what the player keeps and loses
- the KP they'll gain
- the new level and stat caps
- any retreat milestone this retreat reaches

Flavor text frames it in the fiction. The operator writes it; STORY.md
has the first-retreat blurbs.

### 7. Numbers

_Pending gamey-boi (in progress):_

- the tree's size and cost curve for a ~15 KP budget before max level
- the milestone ladder for retreats 1–15
- whether the cap raises are automatic or tree nodes
- respec rules
- a "retreat now" signal
- target run lengths for runs 1, 5, 10 and 15

## Alternatives considered

| Option                                            | Pros                    | Cons                                                       | Why not                                                   |
| ------------------------------------------------- | ----------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| Zones unlocked by flags (clear zone N → zone N+1) | Clear progression       | Mastery can't buy early access; a second gate beside level | The operator wants difficulty alone to gate zones         |
| Keep stats or upgrades through retreat            | Softer reset            | Runs don't restart, so automation milestones mean little   | The operator wants a real restart, softened by milestones |
| KP only spendable (no all-time track)             | One mechanic            | Spending feels like losing progress                        | Cookie Clicker's split rewards both                       |
| Scale KP by depth from the start                  | Rewards deep runs early | Harder to balance before adventure exists                  | Deferred by the operator                                  |

## Rollout & verification

After 0009's machinery and the first adventure zones (0006). It needs the
simulator (ROADMAP item 5) to check run lengths across retreats. Tests:

- the reset keeps exactly §2's "kept" column
- the cap raise
- KP accounting (earned vs spent)
- milestone application on a fresh run

## Open questions

- **The exact retreat unlock**: is it the first time a zone can't be
  survived at the level cap, reaching the level cap at all, or a
  specific zone?
- **Does a retreat ever require confirmation of a minimum**, so a player
  can't retreat by accident for 1 KP at zone 1?
- **Upgrades reset entirely**, or do some survive (for example via tree
  nodes)?
- **QoL unlocks by all-time KP**: what goes there versus in the
  retreat-count milestones? Both are passive and count up.
