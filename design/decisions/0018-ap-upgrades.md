# 0018: AP upgrades, the adventure grid

- **Status**: Draft
- **Date**: 2026-12-16
- **Scope**: a new AP upgrades page (after Upgrades in the nav), AP
  upgrade data in YAML, the adventure manager (entry cost, rewards),
  the save (purchases), retreat (0012)

## Context

Kills pay adventure points (AP), and nothing spends them: 0006 §8 left
what AP buys open. Round 6 found that without an AP sink no player
reaches stats 25, so zone 2 waits on it (0006 §16). The operator set the
shape on 2026-12-16 (0006 §8): a page of its own, styled after
Antimatter Dimensions' upgrade grids, before gear (0017).

## Goals / Non-goals

- Goal: variety: many upgrades with few levels each.
- Goal: a few permanent scalers for the long term, with diminishing
  returns and rising cost and no hard cap.
- Goal: free features can move behind AP unlocks.
- Goal: every number in YAML (hard rule 3).
- Non-goal: autobuyers (KP territory: total-retreat milestones or KP
  unlocks), permanent AP unlocks (later, from KP), zone 2 access.

## Prior art

Antimatter Dimensions' Infinity upgrades: a grid of one-time upgrades
plus rebuyables ([antimatter-dimensions.md](../reference/antimatter-dimensions.md),
being extended by gamey-boi with sourced detail).

## Decision

Settled with the operator (2026-12-16):

- **Its own page, after Upgrades**, laid out as an AD-style grid. It
  opens when the first AP is earned, with a journal entry shared with
  the Bestiary tab's opening (0007).
- **Many upgrades, few levels each**, plus **permanent scalers**:
  diminishing returns, rising cost, no cap. Which scalers exist comes
  from scaling tests and need.
- **Everything AP resets at retreat**, purchases and unspent AP; KP
  persists. Ways to keep AP upgrades permanently come later through KP.
- **Free features may become AP unlocks** (auto-retry and the like).
- **Entry cost scales with each area's victories** (0006 §16, 0017), so
  EXP gain stays important; difficulty scales with stats and gear.
- Active and passive branches: undecided.

To fill from gamey-boi's draft
([../drafts/ap-upgrades-and-bestiary.md](../drafts/ap-upgrades-and-bestiary.md)):
the grid (effects, levels, costs, prerequisites), the scalers' formulas,
the entry formula, and a zone-1 pacing table.

- **Save**: purchases need a new field (`adventure.apUpgrades`, id →
  level), in format 2.5 with the bestiary's defeat counts (0007): an
  additive migration and an old-save test (hard rule 2). Unknown ids
  round-trip.

## Alternatives considered

| Option                         | Pros           | Cons                                | Why not             |
| ------------------------------ | -------------- | ----------------------------------- | ------------------- |
| A section of the Upgrades page | No new page    | Mixes EXP and AP currencies         | Operator: own page  |
| AP purchases survive retreat   | Less re-buying | Leaves KP nothing to make permanent | Operator: AP resets |

## Rollout & verification

1. YAML and zod loader for the grid, with tests.
2. Save 2.5 (with 0007's defeat counts), migration and old-save test.
3. Manager: buying, prerequisites, effects wired into combat, rewards and
   entry; unit tests per effect.
4. The page (fronty-boi's layout), nav cue, journal entry.
5. Sim: the zone-1 pacing table holds; a Pages preview playtest.

## Open questions

- Active and passive branches, or one grid?
- Which free features move behind AP (auto-retry today).
- How retreat previews AP loss (0012's AD-style now → after).
