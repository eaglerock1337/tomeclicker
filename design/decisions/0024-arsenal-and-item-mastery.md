# 0024: Arsenal, item level and item mastery

- **Status**: Draft
- **Date**: 2026-12-21
- **Scope**: gear model (0006 §3, §5, §6), the gear page (renamed
  arsenal), adventure manager, save shape, zones/gear YAML

## Context

0017 shipped only the first slice of gear: first-kill pickups, a loadout and
fixed stats. Item EXP, item levels, refining by duplicates, chests and an
NGU-style inventory are not built, and the operator expected them
(playtest, 2026-12-21). The gear page also needs a redesign.

0006 §5 describes items with a drop-set ceiling and item EXP that fills it,
with a Lead + share EXP split. The operator has now replaced that model
with two separate tracks (below). This doc records the new model and sets
its numbers and pacing before any code.

## Goals / Non-goals

- Goal: every drop of an owned item makes it stronger, so farming pays.
- Goal: long-term use of an item is rewarded through its specials.
- Goal: the arsenal page is clear on desktop and at 375px.
- Goal: a new pacing target for the zone-to-zone climb (gamey-boi).
- Non-goal: jewelry (0006 §7) beyond noting interactions.
- Non-goal: extra jewelry slots (deferred in 0006 §6).

## Prior art

NGU Idle ([reference](../reference/ngu-idle.md)): items level 0 → 100 by
merging duplicates, and level 100 doubles the base stats. Boosts fill
stats, and the Daycare levels items that sit in the inventory. We take the
duplicates-level-the-item idea and the ×2 at 100, and a later
Daycare-style extra. We avoid NGU's inventory management: you hold one of
each item (0006 §6).

## Decision

### 1. Drops refine, mastery fills (operator, 2026-12-21)

**Item level (refining).** Each drop of an item you already own refines it
by +1, like a "+3" weapon, up to +100. You never hold more than one copy.
Item level does two jobs:

- It scales the item's **main stats**: ×1 at level 1, **×2 at level 100**.
- It sets the **mastery cap** of the item's special abilities. At level L
  mastery can raise a special to at most L% of its full effect: 1/100 at
  level 1, all of it at level 100. The shape of that cap (linear,
  logarithmic, …) is gamey-boi's call.
- Surplus drops past 100 become **bonus mastery EXP** for that item.
- **Refining is a click** (operator, 2026-12-21): held duplicates show as
  a count on the item, and the player refines from the arsenal. A later
  quality-of-life upgrade makes it automatic.

**Item mastery (EXP).** Equipped items earn mastery EXP from the EXP of
the enemies fought. Mastery fills a special up to the cap that item level
allows, so specials do almost nothing at first, by design. Main stats
carry an item early, and mastery is the long climb.

- **Every equipped item gets the enemy's full EXP** (operator,
  2026-12-21), so filling every slot costs nothing. This replaces the 0006
  §5 Lead + share and even-split modes.

**Arsenal and loadout.** The inventory is the player's home **arsenal**:
every item ever found. The **loadout** is what gets upgraded. Later,
**training slots** work like extra equipment slots that only earn mastery
EXP (NGU Daycare-style). This replaces 0006 §5's "items in the inventory
earn nothing".

### 2. Retreats (operator, 2026-12-22)

- **Refine and held duplicates are kept.** The arsenal lists every item
  ever found, but an item is locked after a retreat until it drops once in
  the new run.
- **Mastery is partly lost**, about half, so a retreat feels like a step
  back without being harsh. Keeping more of it could reward longer runs.
  Exact rule: gamey-boi (§4).
- **Re-finding uses ordinary drops only**, provided the pacing allows it.
  If it is too slow, an early upgrade makes items easier to find again
  after a retreat; it could be one of the first upgrades available.

### 3. Arsenal page

- The gear page becomes the **arsenal**, placed left of the bestiary in
  the nav (operator, 2026-12-21; earlier the same day "inventory").
- Layout: to be designed with the operator after the model is settled.

### 4. Numbers and pacing (operator, 2026-12-22)

gamey-boi's draft:
[`design/drafts/0024-gear-numbers.md`](../drafts/0024-gear-numbers.md).
The operator cares about the zone-to-zone feel and leaves the numbers to
gamey-boi. Settled so far:

- **Specials cap is linear**: at refine +L, mastery can raise a special to
  at most L% of its full effect.
- **Mastery EXP past the cap is banked**, so a refine raises mastery at
  once.
- **Mastery EXP comes from the kill's base stat EXP**, with its own
  multipliers and upgrades.
- **Zone 2 gate**: a full set at about +20 refine and mastery 20
  (gamey-boi's proposal; numbers stay provisional).
- **The slot bonus stays** (0006 §3).
- **Auto-refine is a KP upgrade.**
- **Training slots** come from a mix of milestones, KP and other persistent
  sources, never AP (it resets at retreat). Upgrades can improve them, for
  example from 50% of kill EXP to 100%.
- **0017's "mastery speeds up levelling" stays as a small bonus.**

### 5. Jewelry (operator, 2026-12-22)

Jewelry keeps 0006 §7's model at heart: its level is its drop count, and
the long game is collecting many. It gets **main stats and special stats**
too. Whether jewelry specials also need mastery is open: try both ways in
the sim and compare.

## Alternatives considered

| Option                                     | Pros                 | Cons                                  | Why not                      |
| ------------------------------------------ | -------------------- | ------------------------------------- | ---------------------------- |
| 0006 §5: drops set a ceiling, EXP fills it | One level number     | EXP and drops do the same job         | Replaced by the operator     |
| NGU merge with copies in inventory         | Familiar to NGU fans | Inventory management 0006 §6 rejected | One copy per item, refine +N |
| Lead + share mastery EXP                   | A choice to make     | Penalises filling every slot          | Every equipped item gets all |

## Rollout & verification

To be planned once §2 and §4 are settled. Expected slices: data and save
shape (with a migration and an old-save test, hard rule 2), refine on drop,
mastery EXP, specials scaling, inventory page, then a balance pass with the
sim.

## Open questions

- Names: "item level" / "refine +N" and "item mastery" are the working
  terms (operator, 2026-12-21).
- The retreat mastery rule (§2): a flat half, or a share that grows with
  run length.
- Whether re-finding needs an early upgrade (§2).
- Jewelry specials with or without mastery (§5).
- Training slot sources and their upgrades (§4).
