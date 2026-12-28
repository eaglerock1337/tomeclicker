# 0025: Offline progress

- **Status**: Draft (operator direction, 2026-12-28; not sized or built)
- **Date**: 2026-12-28
- **Scope**: save manager (last-seen time), idle actions, adventure, KP and AP upgrades

## Context

Closing the game pauses everything. [0006 §9a](0006-combat-ap-equipment.md) set a rule for
adventure only, up to about 24 hours. Practice, research and training were never covered.

## Operator direction (2026-12-28)

- **Unlocked with KP**, the starting currency for it.
- **It starts small**: 15 minutes of time away, paid at 50% of the online rate.
- **Upgrades raise both** the time and the rate.
- **Short during adventure**, before quests: maybe a few hours can be unlocked.
- **Fully upgraded late in the game**, at something long like a week.
- **AP upgrades may add to it too.** They reset at each retreat, and buying them again is the
  point, until a retreat milestone makes them permanent ([0012 §5](0012-retreat-and-knowledge.md)).
- **Other currencies may join later**, in the late game.

This replaces 0006 §9a's 24-hour top and its split of AP for the share and KP for the time.
Its mechanism stands: on load, adventure pays an expected value and replays no fights.

## Open questions

- Does it cover every idle action, or adventure separately?
- Which upgrades cost AP and which KP, with step sizes and prices (gamey-boi, with a pacing table).
- What Disassociate, the offline meditation ([0013 §7](0013-meditation.md)), adds: time or rate.
- Whether refining, drops and story triggers happen while away, or wait for the player.
