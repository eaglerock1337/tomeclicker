# 0025: Offline progress

- **Status**: Accepted for v1 (operator, 2026-12-29), the Library only, shipped in 0.61.0. Adventure is not designed
- **Date**: 2026-12-28
- **Scope**: `Game.payTimeAway`, `knowledge.yaml`, `AwayNotice.svelte`

## Context

Closing the game paused everything. [0006 §9a](0006-combat-ap-equipment.md) set a rule for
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

## v1: the Library

**Linear, 15 minutes a level** (operator, 2026-12-29), replacing the draft's doubling. Bigger steps
come later as higher-order upgrades, quality of life ones above all.

| Level | KP  | Time away paid | Worth online |
| ----- | --- | -------------- | ------------ |
| 1     | 1   | 15 min         | 7.5 min      |
| 2     | 1   | 30 min         | 15 min       |
| 3     | 1   | 45 min         | 22.5 min     |
| 4     | 1   | 1 h            | 30 min       |

The rest are the huddle's recommendations, used as defaults. He said to go ahead without ruling on
each, so they are his to change:

- **It is a KP node** at 1 KP a level, beside the other three. He left the name
  to us: "keep your place" (2026-12-29).
- **It pays research and stat training**, through the normal cycles: training still costs EXP and
  hands over to research when EXP runs out. Settled Mind applies. Meditation gets nothing.
- **Adventure stays paused.** No fights, AP or drops. A run in progress pays research instead, so
  closing the game mid-run isn't worth nothing.
- **An empty idle slot pays nothing.**
- **A frozen page counts as away.** A phone freezes a background tab and a computer sleeps, so any
  gap longer than one tick plays (90 s) is paid the same way.
- **Auto-farm waits** until the player is back. It could otherwise set out while time is being paid.
- **An import never pays**, or one old save could be imported again and again.
- **A notice** says what was paid, until okayed. Nothing shows for under a minute away. **Its look**
  (operator, 2026-12-29): what was gained on the left, a bar like the header's HP bars for how much of
  the allowed time was used, and an okay button on the right.

**No save change**: the time comes from the envelope's `timestamp`, and node levels are already an
open map. An older build keeps the node and ignores it.

**Accepted**: moving the clock forward pays at most one full allowance each time.

## Alternatives considered

| Option                            | Why not now                                                           |
| --------------------------------- | --------------------------------------------------------------------- |
| Doubling (15 min, 30 min, 1, 2 h) | He prefers linear, with bigger steps later                            |
| Adventure in v1                   | Needs rules for deaths, entry costs, drops, first-boss KP and stories |
| A rate upgrade in v1              | One number to tune first                                              |

## A locked phone (operator, 2026-12-31)

Before the KP node, a gap pays at most 90 seconds. That stays. For a phone that locks quickly he chose **a setting that keeps the screen
on while the game is open**, where the browser allows it, over paying more or selling an early offline upgrade. Not built.

## Open questions

- The higher-order upgrades: which cost AP and which KP, with step sizes (gamey-boi, with a pacing
  table). The retreat sim assumes the player is always there, so v1's effect on run length isn't
  measured.
- Adventure: its expected value, and whether drops and story triggers happen while away.
- What Disassociate, the offline meditation ([0013 §7](0013-meditation.md)), adds: time or rate.
