# 0008: Quests

- **Status**: Draft (outline; §1a settled 2026-12-14)
- **Date**: 2026-12-12
- **Scope**: the quest page, quest zone data, Quest 1 (the path to the
  Tomes), the template for later quests

## Context

In [0005](0005-adventure-mode.md), completing adventure mode's map
unlocks quest mode. A quest is a whole chapter: about 10 zones with their
own bestiary section and serious gear. **Quest 1 ends in the Cave, where
the Light Golem (Tome 43, chapter 10) guards the Tomes**, and completing it
reveals them.

This replaces OUTLINE's quest-page sketch (levels 1–20, single expensive
adventures). OUTLINE's "level 20" meant max character level for the final
zone, and that is kept (0005 §4).

## Goals / Non-goals

- Goal: Quest 1 feels like a real adventure after the satire of adventure
  mode. The jokes thin, the gear turns serious, and the magic is out in
  the open.
- Goal: later quests reuse one template in new regions, each more magical
  and stranger, each with its own bestiary section and snark.
- Non-goal: the Tomes system itself (Act III, `design/tomes*.yaml`).

## Decision

### 1. Quest 1: to the Cave

- Unlocked by the completed map (0005 §4).
- About 10 zones, real adventure → mythical, ending in the Cave.
- Final boss: the **Light Golem**, guardian of the Tomes. Defeating it
  reveals the Tomes. STORY.md's cave chapter follows (the wizard who was an
  adventurer, his notebook, the Tome of Magic).
- Gear: proper adventuring armor (0006 §2).

### 1a. How quests play (operator, 2026-12-14)

- **Quests are a new chapter of Act II, not Act III.** Beating adventure
  zone 10's final boss completes the map and opens that chapter. **Act
  III starts when the player beats Quest 1's final boss, the Light
  Golem**, and finds the Tomes.

- **Quests follow adventure's rough formula** (zones, areas, runs, combat,
  AP; 0006), with **10 zones each**, made a little different from
  adventure.
- **Quest items are spread across all 10 zones**, instead of adventure's
  one gear set per zone.

### 2. Later quests

_To shape_: new regions in pursuit of the remaining Tomes, each a chapter
on the Quest 1 template.

## Open questions

- Quest 1's ten zone themes (the operator's).
- Resolved (operator, 2026-12-14): quests reuse adventure's engine and AP
  (§1a).
- How quests interact with retreats: does quest progress survive a
  retreat?
- How later quests relate to the Tomes: one Tome or tier per quest?
- The amnesia prestige (ROADMAP Later) scatters the Tomes again. Do quests
  replay, or do new ones appear?
