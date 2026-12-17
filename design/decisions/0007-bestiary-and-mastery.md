# 0007: Bestiary and mastery

- **Status**: Accepted (operator, 2026-12-14) for the scope and stacking
  settled 2026-12-14 (adventure-only bonus, quests share it). The numbers
  stay provisional, for the scaling pass
- **Date**: 2026-12-12
- **Scope**: a new Bestiary view (its own tab), enemy text in YAML, defeat
  counts and mastery state in the save, the bonus calculation

## Context

The operator wants completionism to be a real path forward ([0005](0005-adventure-mode.md)).
Two systems reward it:

- **Bestiary**: each enemy's record fills in as the player defeats it.
- **Gear mastery**: collecting copies of an item ([0006](0006-combat-ap-equipment.md) §3).

This doc owns the bestiary and the rules for combining mastery bonuses so
they don't double-dip with each other or with achievements (OUTLINE).

## Goals / Non-goals

- Goal: the bestiary is worth reading for its own sake, for the operator's
  snark and the creature details.
- Goal: mastery is the main way to become strong enough for zone 10.
- Goal: mastery bonuses never compound into a runaway, and never make early
  zones the best farms forever (mechanical obsolescence).
- Non-goal: the gear mastery numbers themselves (0006), and achievements.

## Prior art

AD's achievement multiplier ([reference](../reference/antimatter-dimensions.md)),
`1.25^completedRows × 1.03^achievementCount`, applied to all dimensions
(gamey-boi checked it against AD's source). Bestiary zones play the part of
AD's achievement rows.

## Decision

### 1. Bestiary

The bestiary is its own tab, with a section per zone across adventure and
quests. Records unlock in tiers by defeat count:

| Defeats | Unlocks                                       |
| ------- | --------------------------------------------- |
| 0, seen | Number, name, picture if any (operator)       |
| 1       | Short description, its drops, one item        |
| 10      | Basic stats, the mid-level snark note         |
| 100     | Full stats, full info (a **complete** record) |

- **Numbered, like a Pokédex** (operator, 2026-12-13). The bestiary is
  laid out by number, in zone order, weakest first: zone 1's five
  regular enemies, then its roaming boss and zone boss, then zone 2, and
  so on (#001–#070 for adventure). Quest creatures continue after.
- **Seen, then defeated** (operator, 2026-12-13):
  - **Seen**: the first glimpse registers at once, even if the player
    dies: the number, the name and a picture if there is one. Nothing
    else.
  - **First defeat**: at the end of the run in which the player first
    defeats it, the entry gets its first blurb and its drops, and the
    player gets one of its two items, guaranteed (0006 §4), and 1 KP
    (0012 §29). Dying in that
    run defers this to the next completed run.
- **A second story** (operator, 2026-12-16): each enemy's blurb, read in
  bestiary number order, tells the story of the adventure from another
  angle. Modelled on NGU Idle's enemy list
  ([ngu-idle.md](../reference/ngu-idle.md) "Bestiary"). Details
  (operator, 2026-12-16):
  - **Self-narrated prose**, not tiny blurbs: an opt-in, longer-form
    telling of the adventure part of the story, in the character's voice.
  - **The operator writes it.** The data ships with a placeholder per
    entry for him to fill in. Proposed shape: each enemy in `zones.yaml`
    gets a `story` field, a block of one or more paragraphs, starting
    as `TODO(operator): #001 <placeholder name>, story.` (the style of
    `ch2-first-death`). Zone 1 needs seven: five regulars, the zone boss,
    then the roaming boss. The shared journal entry that opens the
    Bestiary and AP pages is one more placeholder in chapter 2.
  - **A story entry unlocks with its record**: on the safe return (a won
    or stopped run) from the run in which the enemy was first defeated.
  - **Order**: the roaming boss needs the zone boss beaten first, so it
    is always the zone's last entry. Entries unlocked out of order are
    fine; the story fills in.
  - **Its own tab, next to Adventure.** It opens when the first entry
    unlocks, with a journal entry, alongside the AP page (0006 §8).
  - **No 1 / 10 / 100 text tiers** (operator, 2026-12-16): the prose is
    the record's text. Defeat counts become bonus tiers instead, sized
    by gamey-boi. This replaces the reveal table above.
  - **Layout** (operator, 2026-12-16): like a carousel, with a dropdown
    to jump to an entry; the look can change later. **Unmet enemies are
    hidden entirely**, so the numbering skips, for now.
  - **Reading the prose** (operator, 2026-12-16): a sheet on mobile;
    on desktop, the details pane on the right, as on the upgrades page.
  - **Icon: a paw print.**
  - **The running bonus shows at the top of the page**, so it reads as
    collect them all: the more enemies collected and mastered, the more
    the player gets.
  - **Roaming boss tiers at 1 / 3 / 10** for now, and **its record pays
    as much as any boss's** (operator, 2026-12-16): focus runs (0006 §10)
    will let the player farm it eventually.
  - **Read state is saved** (operator, 2026-12-16): a new field in the
    bestiary's save change, for the unread badge.
  - **Placeholders don't block a release** for now (operator,
    2026-12-16).
- **The bonus multiplies what gamey-boi recommends** (operator,
  2026-12-16): adventure stat EXP and AP
  ([../drafts/ap-upgrades-and-bestiary.md](../drafts/ap-upgrades-and-bestiary.md)
  §6), replacing the earlier "combat, drops, AP" scope.
- **Voice**: the operator's snark notes. Story-boi drafted three snark
  registers (dry, wry, long-form) for him to calibrate against.
- **Data**: entries live in YAML next to their zone (hard rule 3).
- **Persistence**: records survive retreats, like item mastery (0006 §3).
  Prestige never costs mastery.
- **Glimpses**: magical things glimpsed in adventure (0005 §5) can appear
  as "Unidentified" entries.

### 2. Mastery

- **Zone mastery is bestiary completion** (operator, 2026-12-12). A
  completed zone gives a permanent bonus.
- **Gear mastery** (0006 §3) is the second path. Both feed the strength
  the player needs for zone 10.

### 3. Bonus proposal (gamey-boi, 2026-12-12, not yet approved)

- **Thresholds by rank**:
  - fodder: 1 / 10 / 100
  - elite: 1 / 10 / 50
  - boss: 1 / 5 / 25

  With a flat 100, a boss needs 100 adventures, and the slowest record in a
  zone takes about 100 min of grinding at that zone's level.

- **Formula**:
  `adventureMult = (1 + 0.02 × completedRecords) × 1.10^completedZones`.
  It assumed 6 enemies per zone (4 fodder, 1 elite, 1 boss), so 60
  adventure records and about 5.7× at the cap (superseded below: the
  formula and +2% are now operator-approved at 70 records). It applies to
  adventure speed and to stat EXP from AP.
- **Operator, 2026-12-13:** adventure has **7 creatures per zone** (5
  regular, a zone boss and a roaming boss; 0006 §8a), so 70 records. Keep
  **+2% per record** and accept the cap it gives, about ×6.2 by this
  formula, rather than tuning back to ×5.7. That ×6.2 is a ceiling: the
  roaming boss appears only by chance once the zone boss is beaten, so a
  complete roaming-boss record may be slow to reach. The rank thresholds above are accepted as starting amounts (operator, 2026-12-14), to tune with the sim.
- **Scope**: the bonus stays on the adventure axis, and achievements keep
  the global multiplier. If "speeds up everything" should be literal, add a
  global term of at most +0.5% per record, capped at 1.3×.
- **Why not global**: it would stack with achievements and with gear
  mastery. If zone completions are also achievements, the same kills pay
  three times, and the bonus compounds through AP → KP across prestiges.

## Alternatives considered

| Option                                | Pros                   | Cons                                   | Why not                                 |
| ------------------------------------- | ---------------------- | -------------------------------------- | --------------------------------------- |
| Bestiary inside the Notes page (0004) | No new tab             | Notes is help; the bestiary is a goal  | Players will check it for its own sake  |
| Flat 100 kills for every rank         | Simple, one number     | Bosses dominate the grind              | Pending operator decision (§3)          |
| A global multiplier on everything     | Matches the first idea | Double-dips with achievements; runaway | Pending operator decision (§3)          |
| Mastery as N clears of a zone         | Simple                 | A second system next to the bestiary   | Bestiary completion already measures it |

## Rollout & verification

1. YAML schema for enemies and bestiary text; zod loader with tests.
2. Save: defeat counts per enemy, a versioned migration and an old-save test
   (hard rule 2).
3. Bestiary tab with the tier reveals.
4. The bonus, behind a unit test of the formula and a sim check that zone
   mastery doesn't make early zones the best farms.

## Open questions

- Resolved: thresholds start at gamey-boi's rank values (§3; operator,
  2026-12-14).
- Resolved (operator, 2026-12-14): **the bonus is scoped to adventure**
  (combat, drops, AP), not global. It can't make early zones the best EXP
  farm for the whole game, and it stays out of the global multipliers.
- Resolved (operator, 2026-12-14): stacking. Bonuses add within one
  source and the sources multiply, with deliberate exceptions such as a
  KP upgrade that adds an extra × (0006 Open questions).
- Resolved (operator, 2026-12-14): **quest creatures add records to the
  same bestiary bonus**, so collecting stays one system and the cap grows
  with each quest (0008).
- Open (operator, 2026-12-17, for later): **the bestiary may get its own
  data file.** Today each record's story lives on its enemy in
  `src/lib/config/zones.yaml`; quest creatures (0008) and longer prose
  may fit better in a separate file keyed by enemy.
