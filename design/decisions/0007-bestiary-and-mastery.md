# 0007: Bestiary and mastery

- **Status**: Accepted (operator, 2026-12-14) for the scope and stacking
  settled 2026-12-14 (adventure-only bonus, quests share it). The numbers
  stay provisional, for the scaling pass
- **Date**: 2026-12-12
- **Scope**: a new Bestiary view (its own tab), enemy text in YAML, defeat
  counts and mastery state in the save, the bonus calculation

The tab and tier bonuses shipped in 0.22.0. [0021 §4](0021-adventure-playtest.md#4-bestiary-and-formatting)
revised discovery and story order in 0.34.0. Gear mastery is separate.

## Planned Gear action

The first kill reveals the entry, even on defeat. Show the gear popup and,
if unlocked, the story popup. Seeing an enemy alone reveals nothing.
Place **Pick Up Gear** beside **Read Story** on desktop and in the phone
detail sheet. Story locks, read status and intel thresholds remain independent.
See [Gear v1](0017-gear-v1.md#bestiary-pickup) for the reward and confirmation.

## Goals / Non-goals

- Goal: the bestiary is worth reading for its own sake (snark, creature
  details).
- Goal: mastery is the main way to become strong enough for zone 10.
- Goal: mastery bonuses never compound into a runaway, and never make early
  zones the best farms forever (mechanical obsolescence).
- Non-goal: the gear mastery numbers (0006), and achievements.

## Prior art

AD's achievement multiplier ([reference](../reference/antimatter-dimensions.md)),
`1.25^completedRows × 1.03^achievementCount`, applied to all dimensions
(gamey-boi checked it against AD's source). Bestiary zones play the part of
AD's achievement rows.

## Decision

### 1. Bestiary

Before Gear, the first safe return after a kill opens the tab and its Journal entry.
Gear v1 opens the tab on the first kill, even on defeat. Safe returns still
gate bonuses. The following describes the shipped return behavior.
Stopping qualifies even without a new kill. Kills from earlier defeats count.
A roaming record also needs its zone boss record. Save 2.5 tracks lifetime
kills separately from unlocked records and their read flags.

- The catalog numbers five regular enemies, the zone boss and the roaming
  boss in that order per zone. Quests extend the same catalog.
- Kills count even on defeat. At 1 kill reveal the name and number, at 10
  show stats and expected damage, at 100 show the full combat and reward
  sheet. Seeing an enemy in combat alone reveals nothing here.
- Each enemy has one operator-authored story in `zones.yaml`. Earlier main
  stories must be available before the next opens. Reading is optional.
  Roaming stories follow their zone boss and never block the main sequence.
- A story opens on the kill, and can be marked read and counts as unread from
  then on, safe return or not (operator, 2026-12-25). Only the bonus waits for
  the safe return.
- Desktop uses a story pane and phones use a sheet. In the sheet the close button
  sits beside the text, never above it, and "mark as read" runs along the bottom.
  Only the text scrolls (operator, 2026-12-25).

### 2. Mastery

Completing all records in a zone earns its multiplier. Gear mastery tracks
item copies separately ([0006 §3](0006-combat-ap-equipment.md)).
Both are intended to survive retreat. Quest records will extend the same bonus.

### 3. Bonus

[Adventure configuration](../../src/lib/config/adventure.yaml) separates intel
from bonuses. Only records unlocked by a safe return contribute. Each tier
adds its share of a 2% record bonus, in order 0.5%, 0.5% and 1%.

| Rank         | Lifetime kills for each tier |
| ------------ | ---------------------------- |
| Regular      | 1 / 10 / 100                 |
| Elite        | 1 / 10 / 50                  |
| Zone boss    | 1 / 5 / 25                   |
| Roaming boss | 1 / 3 / 10                   |

Multiply adventure stat EXP and AP by
`(1 + sum of record bonuses) × 1.10^completedZones`. A zone needs every
record at its last tier, including the roaming boss. With roaming encounters
disabled the zone multiplier is out of reach. At 70 complete records across
10 zones the proposed ceiling is about ×6.2. Keeping this local avoids
paying the same kills again through global achievements.

## Alternatives considered

| Option                                | Why not                                                        |
| ------------------------------------- | -------------------------------------------------------------- |
| Bestiary inside the Notes page (0004) | Notes is help; the bestiary is a goal players check for itself |
| Flat 100 kills for every rank         | Bosses dominate the grind (§3 uses rank thresholds)            |
| A global multiplier on everything     | Double-dips with achievements; runaway (§3)                    |
| Mastery as N clears of a zone         | A second system next to the bestiary; completion measures it   |

## Open questions

- Check for excessive rewards from farming early zones once roaming bosses and Gear exist.
- Consider a separate story data file when quests expand the catalog.
- Zone 2's seven entries still need the operator's prose.
