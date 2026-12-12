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

### 7. Numbers: gamey-boi's proposal (2026-12-12, not yet approved)

Every number here is an estimate. No simulator exists yet (ROADMAP item 5).

#### The blocker: the level cost curve

- Level cost grows **1000× per level** (`LEVEL_COST_MULTIPLIER`,
  `constants/game.ts`). 0002 kept that "for now".
- Income grows about **10× per level** (0002 round 2).
- So each new level takes about **100× longer** than the last. The time to
  reach level L scales as 100^(L−1) / M, where M is permanent power.
- Keeping the frontier, the new part of each run, at a constant length
  needs **M ×100 per retreat**, about 10³⁰ over 15 retreats.

The permanent power proposed so far falls far short:

| Source                              | Rough cap                      |
| ----------------------------------- | ------------------------------ |
| Bestiary (0007)                     | 5.7×                           |
| AD-style achievements (5 rows, ~50) | ~13×                           |
| 15 KP of tree                       | ~10²–10³                       |
| Gear mastery                        | unknown                        |
| **Total**                           | ~10⁴–10⁵, about 2× per retreat |

Proposed fix:

- above level 5, cut level cost growth to about **20× per level**, or
  price higher levels in something other than EXP
- either way, the replay part of each run then shrinks geometrically on
  its own

#### The tree: about 22 KP, ~15 affordable by level 20

| Row      | Nodes                       | Cost   | Examples (illustrative)                      |
| -------- | --------------------------- | ------ | -------------------------------------------- |
| 1        | 4                           | 1 each | ×2 Act I EXP, ×2 AP, ×2 stat EXP, ×1.5 drops |
| 2        | 2 forks, pick one from each | 2 each | active vs idle; combat vs mastery            |
| 3        | 3, needs 2 of row 1         | 3 each | stronger versions                            |
| Capstone | 1                           | 5      | waits for depth-scaled KP                    |

- Row 1 completes by retreat 4, the forks by retreat 8, and 2 of the 3
  row-3 nodes by retreat 14. So the player makes real choices.
- **Spent KP still counts toward all-time KP.**
- **Respec is free, and applies at the next retreat.** A retreat already
  resets the run, so it is the natural boundary (as I understand AD's Time
  Studies to work; unverified).
- **The level and stat caps rise automatically** with each retreat, as
  OUTLINE and 0006 say. They aren't tree nodes.

#### Retreat-count milestone ladder

Rule: a milestone only skips content that already takes **under ~2
minutes** at the player's current power.

| Retreats | Effect                                                                        |
| -------- | ----------------------------------------------------------------------------- |
| 1        | Upgrades and Study open from the start; Knowledge (and Achievements) unlock   |
| 2        | Act I upgrade autobuyer; Meditation unlocks                                   |
| 3        | Passive clicking (~2 clicks/s), which starts retiring Practice                |
| 4        | Start with all stats at 1, adventure unlocked                                 |
| 5        | **Start at L2** (operator's example)                                          |
| 6        | Auto-repeat in cleared zones                                                  |
| 7        | Stats start at 5                                                              |
| 8        | Start at L3; level-up autobuyer                                               |
| 10       | Start at L4; Practice retired; auto-train stats to (cap − 10)                 |
| 12       | Items mastered to 100 are auto-found in cleared zones (eases re-finding gear) |
| 15       | Start at L5; all of run 1 is skipped                                          |

#### Run lengths (active play; the frontier part is assumed)

| Run | Level cap | Replay  | Frontier | Total  |
| --- | --------- | ------- | -------- | ------ |
| 1   | 5         | 0       | ~3 h     | ~3 h   |
| 5   | 9         | ~25 min | ~1.5 h   | ~2 h   |
| 10  | 14        | ~10 min | ~1.5 h   | ~1.7 h |
| 15  | 19        | ~5 min  | ~1.5 h   | ~1.6 h |

That is about **25 h of active play to level 20**, or about 2–3 weeks of
mixed play. The replay part shrinks while the frontier stays flat.

#### When to retreat

- **The preview** shows, before → after:
  - KP and all-time KP
  - the level and stat caps
  - the next milestone and the next QoL threshold, with its reward named
  - what's kept and what's lost, including "items are re-found at their
    saved mastery"
- **Soft signal**: "Retreat recommended" lights when the player is at the
  level cap and has gained no new mastery tier for longer than the
  estimated replay time.
- **A flat 1 KP makes retreating at the cap always optimal.** Mastery is
  permanent, and it farms faster in the next, stronger run. One fix is
  **+1 KP, once, for each zone's first boss kill**, which rewards pushing
  deep and raises the budget to about 25 KP.

#### Keeping the passive systems apart

- **Retreat count** drives the start state and automation (the ladder).
- **All-time KP** drives QoL and UI. At 1 KP per retreat the two tracks
  are the same number, but they diverge once KP scales with depth.
- **Achievements** become Grimoire Legacies–style feats (restricted runs),
  so they don't duplicate either track.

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

- **Level cost above L5 (blocker, §7)**: cut the growth to about 20× per
  level, or price higher levels in something other than EXP? This
  revisits 0002's "keep 1000× for now".
- **The exact retreat unlock**. Gamey-boi suggests: the first retreat needs
  the level cap plus the zone 3 boss; after that, the level cap alone.
  OUTLINE said "2nd or 3rd zone".
- **KP from first boss kills** (+1 each, once), to reward deep pushes?
- **Do all upgrades reset**, or can tree nodes carry some over?
- **A minimum before retreating**, so a player can't retreat at zone 1 by
  accident, or just a confirmation?
- **OUTLINE vs now**: OUTLINE scales KP by AP. The operator says a flat 1
  for now. OUTLINE's "base AP scale from total KP" fits the all-time-KP
  track.
- **Quest progress across retreats** (0008).
- **Big numbers**: at 1000× per level, L20 costs about 1e57 (ROADMAP item
  9).
