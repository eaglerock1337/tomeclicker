# 0008: Quests

- **Status**: Draft (outline). §1a, §2's direction and the retreat and
  offline rules settled 2026-12-14
- **Date**: 2026-12-12
- **Scope**: the quest page, quest zone data, Quest 1 (the path to the
  Tomes), the template for later quests

## Context

In [0005](0005-adventure-mode.md), completing adventure mode's map unlocks
quest mode. A quest is a whole chapter: about 10 zones with their own
bestiary section and serious gear. **Quest 1 ends in the Cave, where the
Light Golem (Tome 43, chapter 10) guards the Tomes**, and completing it
reveals them.

This replaces OUTLINE's quest-page sketch (levels 1–20, single expensive
adventures). OUTLINE's "level 20" meant max character level for the final
zone, and that is kept (0005 §4).

## Goals / Non-goals

- Goal: Quest 1 feels like a real adventure after the satire of adventure
  mode: jokes thin, gear turns serious, magic is out in the open.
- Goal: later quests reuse one template in new regions, each more magical
  and stranger, with its own bestiary section and snark.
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

- **Quests are a new chapter of Act II, not Act III.** Beating adventure zone
  10's final boss completes the map and opens that chapter. **Act III starts
  when the player beats Quest 1's final boss, the Light Golem**, and finds the
  Tomes.
- **Quests follow adventure's rough formula** (zones, areas, runs, combat, AP;
  0006), with **10 zones each**, made a little different from adventure.
- **Quest items are spread across all 10 zones**, instead of adventure's one
  gear set per zone.

### 2. Later quests

Direction (operator, 2026-12-14; details to shape):

- **Quest 1's reward is the first group of Tomes**: the ones the former
  adventurer found, plus his journal of notes that explains them (STORY.md's
  cave chapter).
- **Later quests are radiant, Skyrim-style.** The player unlocks quests that
  open new areas of the quest world, and beating a quest pays that section's
  reward.
- **Areas of the quest world have a chance to hold particular Tomes.** Earlier
  quests give lower-tier Tomes; later, harder quests open higher tiers.
- **Map pieces spawn new quests**: completing a map opens another quest, as
  adventure's two-piece map opens Quest 1 (0005 §4).
- **After the amnesia prestige, quests replay**, again as radiant quests.
  **Quest 1 is always the same** and always gives the first Tomes.

## Open questions

- Quest 1's ten zone themes (the operator's).
- **Elements and alignments in combat** (operator, 2026-12-14): they start to
  matter with quests, so their rules (weakness cycle, how the player gets
  elemental attacks or resistances) are designed here. Adventure only
  glimpses them in the Yeti and Hydra (0006 §9a).
  - **Ordinary items can deal elemental damage too** (operator's idea, 2026-12-28): the e-bike
    battery does shock damage because it makes electricity, magic or not, and a flamethrower
    would do fire damage. The battery's is built as ordinary damage with the name (0024 §6);
    give it the real element here. Open: 0006 §9a gives elements
    to magic enemies only, so say then whether an enemy that drops such an item uses it too.
- Resolved (operator, 2026-12-14): quests reuse adventure's engine and AP
  (§1a); **quests follow adventure's retreat rules** (0012 §2), so zone
  progress within the run resets while item mastery and bestiary records are
  kept, and quest creatures feed the one bestiary bonus (0007); **offline
  quest progress** follows adventure's rule: none at first, then a share of
  the online rewards for a time that upgrades extend (0006 §9a); later quests
  and the Tomes, and quests after the amnesia prestige (§2).
