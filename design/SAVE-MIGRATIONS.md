# Save migrations

The policy for changing the save format, and a ledger of the workarounds
we've taken to avoid changing it. Hard rule 2 in [AGENTS.md](../AGENTS.md)
still applies: any change to persisted state ships with a migration and a test.

## Policy (operator, 2026-12-11)

- **Batch migrations.** Until a change really needs the save format to
  change, keep working around it in code and log the workaround below. When
  a migration becomes necessary, clear every ledger entry it can in the same
  save version. The aim is as few save versions as possible.
- **Pre-1.0, a save migration can ship in a minor release.** It doesn't need
  to wait for a major version.
- **Before game version 1.0, a minor save change is approved in advance** (operator,
  2026-12-25). That means an additive bump within the same major: old saves load with
  defaults, and older builds keep the new fields. It still needs its changelog line, field
  reference and a test that loads an old save. Anything that converts, renames or drops
  data still needs his approval, as does a new major.
- **From game version 1.0 on, no save is ever lost** (operator, 2026-12-29). A new major game version may bring a new
  major save version, under a new storage key if needed, but any save from 1.0 or later can always be converted.
  Before 1.0, progress may be reset, and the game tells players so.
- **The first migration built the machinery.** 2.0 shipped it together with
  the versioned envelope, so it is tested on real player saves before 1.0.

The machinery (schema versions, defaults, the migration chain) is designed in
[0009](decisions/0009-save-migrations.md) and lives in
`src/lib/managers/save-schema.ts`, `save-migrations.ts` and `save-manager.ts`.

## Save format reference

Every field in the save, and what it means. Upgrade and action internals
are summarized, not listed. Add a row whenever a field is added (0009 §1).

### Format changelog

One line per `SAVE_VERSION` bump. The snapshot test in
`tests/unit/save-schema.test.ts` fails when the schema's field names change
without a bump, so update it, the constant and this table together.

| Version | Change                                                                                                                                                                                                                                                                                                                                                                                                                                       | App release |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1.0     | Implicit: written as `version: '0.2.0'`, never versioned. Full upgrade and action definitions, derived fields                                                                                                                                                                                                                                                                                                                                | to 0.9.1    |
| 2.0     | Migration `v1ToV2`: slim upgrades and actions, upgrade levels rescaled to Variant B (`rescaleUpgradesVariantB`, [0015](decisions/0015-early-upgrade-structure.md): ÷5, ÷10 or ÷4, nearest, min 1, capped at the new maximum), legacy stats and action ids renamed, `clickMultiplier` and `idleExpRate` dropped. Adds `playTimeMs`, `seenNotes`, `migrations`                                                                                 | 0.10.0      |
| 2.1     | Adds `journeyExp`: EXP earned this journey, for the retreat gate ([0012](decisions/0012-retreat-and-knowledge.md) §28). A save without it is seeded with `journeyExp = lifetimeExp` on load (operator, 2026-12-13): nobody has retreated yet, so the whole history is one journey                                                                                                                                                            | 0.13.0      |
| 2.2     | Adds `adventure`: area completions, the selected area, the run in progress (seed, elapsed seconds, the player's combat block) and unspent AP (0006 §8a, §10). A save without it starts with no adventure progress                                                                                                                                                                                                                            | 0.19.0      |
| 2.3     | Adds `adventure.metEnemies`: the enemies the player has met, for the no-spoiler names ([0006 §14](drafts/adventure-playtests.md#14-adventure-v1-playtest-round-1-operator-2026-12-15)). A save without it starts with none, completions don't seed it                                                                                                                                                                                        | 0.20.0      |
| 2.4     | Adds `adventure.deaths`, `adventure.items`, `adventure.loadout`, `adventure.run.stoppedAt` (stop-and-return, [0006 §15](drafts/adventure-playtests.md#15-adventure-v1-playtest-round-2-operator-2026-12-15); gear, [0017](decisions/0017-gear-v1.md)) and `seenUpgrades` (the deferred "new" upgrade badges). A save without them starts with no deaths, items or loadout; its seen upgrades are seeded with every upgrade open at its level | 0.21.0      |
| 2.5     | Adds `adventure.apUpgrades`, `journeyAp`, `apUnlocked`, `defeats`, `bestiary` and `run.phaseMultiplier` (AP upgrades, [0018](decisions/0018-ap-upgrades.md); bestiary, [0007](decisions/0007-bestiary-and-mastery.md)). Minor step `v24ToV25Adventure`: a pre-2.5 save's met enemies get 1 defeat and an unlocked, unread record, its unspent AP becomes journey AP, and the AP page opens if it has AP                                      | 0.22.0      |
| 2.6     | Snapshots the duration of a combat round in an active run (0022).                                                                                                                                                                                                                                                                                                                                                                            | 0.38.0      |
| 2.7     | Adds first-kill pickup claims for [Gear](decisions/0017-gear-v1.md).                                                                                                                                                                                                                                                                                                                                                                         | Pending     |
| 2.8     | Adds `adventure.run.roamingBossChance`: the roaming boss's per-fight chance, fixed when the run starts (0006 §8a, [0024](decisions/0024-arsenal-and-item-mastery.md)).                                                                                                                                                                                                                                                                       |
| 2.9     | Adds `adventure.seenSlots` and `adventure.run.dropBonus`, and jewelry in the existing `items` and `loadout` maps ([0024](decisions/0024-arsenal-and-item-mastery.md) §5).                                                                                                                                                                                                                                                                    |
| 2.10    | Adds `adventure.readStories`: bestiary stories marked read before a safe return ([0007](decisions/0007-bestiary-and-mastery.md))                                                                                                                                                                                                                                                                                                             | Pending     |
| 2.11    | Adds the optional `adventure.items[].unseen`: found on a run and not looked at yet ([0024](decisions/0024-arsenal-and-item-mastery.md))                                                                                                                                                                                                                                                                                                      | Pending     |
| 2.12    | Adds `records`: click counts, EXP by source and play time at each level, for the Statistics page ([0020 §10](decisions/0020-ui-consistency-pass.md)). Adds `firstVersion` to the envelope: the build the save started on. A save without it starts them at 0, with no backfill (operator, 2026-12-27)                                                                                                                                        | Pending     |
| 2.13    | Adds `retreatCount`, `knowledge` and the optional `items[].locked` and `items[].bestMasteryExp` (the first retreat, [0012](decisions/0012-retreat-and-knowledge.md) §31). Every load raises `knowledge.earned` to what the save's retreats and beaten bosses pay, so an older save is paid for its bosses                                                                                                                                    | Pending     |
| 2.14    | Adds `adventure.marathonsWon`, `keptZones`, `keptStories`, the optional `run.fights` and `run.player.regen` ([0027](decisions/0027-zone-marathons-and-ladder.md) §1-§2). Minor step `v213ToV214Adventure`: see ledger #13                                                                                                                                                                                                                    | Pending     |
| 2.15    | Adds `story.journey`: the stories that have happened since the last retreat ([0026](decisions/0026-story-repeats.md)). Null on the first journey and in an older save, where nothing repeats until the next retreat                                                                                                                                                                                                                          | Pending     |

### Version 1.0 (written as `version: '0.2.0'`)

Envelope: `{ version, timestamp, gameState }` under the `localStorage` key
`tomeclicker_save`. `gameState` holds:

| Field                                                                     | Meaning                                                                   | Notes                                                                                        |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `name`                                                                    | The adventurer's name                                                     |                                                                                              |
| `exp`, `lifetimeExp`                                                      | Current and all-time EXP                                                  | Rejected on load if `exp > lifetimeExp`                                                      |
| `level`                                                                   | Character level                                                           |                                                                                              |
| `critChance`, `critDamage`, `studyingCritChance`                          | Crit state                                                                | Falsy-defaulted on load                                                                      |
| `clickMultiplier`                                                         | Click power                                                               | **Derived**: written, but recalculated on load and never read                                |
| `idleExpRate`                                                             | Idle EXP per tick                                                         | Read on load, then overwritten by the recalculation at the end of the load                   |
| `upgrades`                                                                | A map of upgrade id → **full upgrade definition**                         | Only `currentLevel` is read; the rest is dead weight (0009 §7). About 5.9 KB of 8.8 KB       |
| `stats`                                                                   | Six stat levels plus six `…Exp` values                                    | Legacy names aliased on load                                                                 |
| `studyingActions`, `meditationActions`                                    | A map of action id → **full action definition**                           | Only `progress`, `isActive`, `lastUpdate` and `completed` are read. Old ids remapped on load |
| `adventureModeUnlocked`, `adventureUnlockAttempted`, `meditationUnlocked` | Unlock flags                                                              |                                                                                              |
| `nameChangeUnlocked`, `nameChanged`                                       | Name-change flags                                                         |                                                                                              |
| `story.entryStates[]`                                                     | Per journal entry: `id`, `unlocked`, `acknowledged`, optional `timestamp` | Optional; absent in very old saves                                                           |

Not in the save: `tomeclicker_config` (per-browser settings such as theme
and `tapToBuy`) is a separate `localStorage` key.

### Version 2.0 ([0009](decisions/0009-save-migrations.md) §8)

Envelope, under the `localStorage` key `tomeclicker_save_v2` (one live key per major: 1.x is `tomeclicker_save`, 2.x is `tomeclicker_save_v2`, 3.x will be `_v3`):

| Field         | Meaning                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------- |
| `saveVersion` | `"MAJOR.MINOR"`. A build writes the higher of its own version and the save's own minor    |
| `appVersion`  | The build that wrote the save (the About page's version). Informational                   |
| `timestamp`   | When it was written, ms epoch                                                             |
| `gameState`   | Below                                                                                     |
| `extra`       | Optional. `gameState` fields this build doesn't know, written back unchanged (0009 §3)    |
| `migrations`  | `[{ from, to, at, appVersion }]`, one entry per conversion step the save has been through |

**Unknown-value policy (operator, 2026-12-13).** Within a major, anything
this build doesn't recognize round-trips untouched: unknown `gameState`
fields (in `extra`), unknown top-level envelope fields, and unknown ids inside
known maps (upgrades, both action maps, story entries). The build ignores
them in play and writes them back verbatim on save and export, and the save
keeps the higher minor. A known id's value always wins, and an id is never
duplicated. A major migration clears every unknown value, `extra` and unknown
envelope fields included, so a field or id can be deleted in a major. Every
future `vNToVN+1` does this with a frozen snapshot of what the target major
knows (see `V2_KNOWN` in `save-migrations.ts`).

**Adding an id within 2.x** (a story entry, upgrade or action) needs no
migration: old saves just lack it and it starts at its default. Leave
`V2_KNOWN` frozen; list the id in `ADDED_SINCE_2_0` in
`tests/unit/save-v2-migration.test.ts`, and add its default row to the golden
files in `tests/fixtures/save-expected/`. First case: `ch2-max-level`; then `second-wind` and `ch2-second-wind`
(2026-12-13); `ch2-first-death` (2026-12-15); `ch2-journal-ap-bestiary` (2026-12-16); `ch2-journal-bestiary` (2026-12-19).

`gameState`, where every field has a schema default:

| Field                                                                     | Meaning                                                                   | Notes                                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                                                    | The adventurer's name                                                     |                                                                                                                                                                      |
| `exp`, `lifetimeExp`                                                      | Current and all-time EXP                                                  | Rejected on load if `exp > lifetimeExp` or negative, or if either is missing                                                                                         |
| `level`                                                                   | Character level                                                           |                                                                                                                                                                      |
| `upgrades`                                                                | `{ [id]: level }`                                                         | Ids at level 0 are left out. Unknown ids are ignored on load. A level above the current maximum is capped on load                                                    |
| `stats`                                                                   | Six stat levels plus six `…Exp` values                                    | Current names only                                                                                                                                                   |
| `studyingActions`, `meditationActions`                                    | `{ [id]: { progress, isActive, lastUpdate, completed? } }`                | Progress only. `lastUpdate` is the clock offline progress counts from                                                                                                |
| `adventureModeUnlocked`, `adventureUnlockAttempted`, `meditationUnlocked` | Unlock flags                                                              |                                                                                                                                                                      |
| `nameChangeUnlocked`, `nameChanged`                                       | Name-change flags                                                         |                                                                                                                                                                      |
| `story.entryStates[]`                                                     | Per journal entry: `id`, `unlocked`, `acknowledged`, optional `timestamp` |                                                                                                                                                                      |
| `playTimeMs`                                                              | Active play time, in ms                                                   | Ticks only: nothing while the tab is hidden (`document.hidden`), and each tick is capped, so offline time and a throttled or sleeping machine barely count (0010 §3) |
| `seenNotes`                                                               | Ids of Notes topics the player has seen                                   | The Notes page doesn't exist yet ([0004](decisions/0004-notes-page.md))                                                                                              |

Gone from 1.0, and why:

- `critChance`, `critDamage` and `studyingCritChance`: derived, recalculated
  from upgrades on load (operator, 2026-12-13).
- `clickMultiplier` and `idleExpRate`: derived, recalculated from upgrades,
  level and stats at the end of every load, so the saved values were never
  read.
- Upgrade and action definitions: the game supplies them from config, so
  balance changes apply to existing saves with no migration.
- Legacy stat names and pre-rebrand study action ids: renamed once by
  `v1ToV2`.

**Keys.** A build reads and writes only its own major's live key. On first
load with no live key it converts the older major's key in memory, writes the
new key, and leaves the old one exactly as it was. So an older build served
on the same origin finds its own intact, stale save and can't see the new
one. A hard reset removes every live key and every
`tomeclicker_save_premigration_v{major}` copy (otherwise the next load would
convert the old save again and bring the pre-reset progress back). The
write-once copy is made on the first conversion and never replaced.
Backups of old versions are meant to be files (0010), not localStorage.
`tomeclicker_config` (settings) is a separate key that a hard reset keeps.

**One writer per browser (operator, 2026-12-13).** Two tabs on one origin
share these keys, and each autosave overwrote the other's progress. Only the
tab holding the Web Lock `tomeclicker_game` (`src/lib/utils/tab-lock.ts`) may
tick, autosave or write settings (`tomeclicker_config`). Any other tab shows a
blocking overlay, stays read-only and has no takeover button. When the lock
frees (the other tab closed) it reloads the save from storage, since its memory
is stale, and takes over. Where `navigator.locks` is missing or throws (old
browser, insecure context) there is no guard, as before. Any new write path to the
save or settings must go through `Game`/`SaveManager`/`Config`, which honor
the pause. (UI preferences under their own keys, such as the Upgrades page's
collapsed categories, write directly; the game is inert while blocked.) Builds
before this one don't take the lock, so they can still overwrite a save.

**Deploy hazard.** Any pre-2.0 build still served on the same origin (a Pages
preview restoring main, a cached `index.html`, a production rollback) plays
the old 1.0 save, not the 2.0 one, and its Hard Reset runs
`localStorage.clear()`, wiping the 2.0 save, the copies and the config. Old
code can't be fixed, so it is an operational rule: never serve a pre-2.0 build
on an origin where 2.0 has run. Progress made there goes to the 1.0 key and is
not carried into 2.0 once a 2.0 save exists.

### Version 2.1

Additive ([0009](decisions/0009-save-migrations.md) §1): everything in 2.0, plus
one `gameState` field.

| Field        | Meaning                                          | Notes                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `journeyExp` | EXP earned this journey (since the last retreat) | Counts earnings, not balance. New games start at 0. A save without it is seeded with `lifetimeExp` on load (`save-manager.ts`; a schema default can't read a sibling). Clamped into 0 to `lifetimeExp` on load. A retreat resets it (0012 §28). Accepted gap: a 2.0 build playing a 2.1 save keeps the value in `extra` without adding to it, so it lags by what that build earned (only on a rollback to 0.10.0–0.12.1) |

### Version 2.2

Additive: everything in 2.1, plus one `gameState` field, `adventure`
(adventure v1, [0005](decisions/0005-adventure-mode.md) Rollout).

| Field                       | Meaning                                                                                                   | Notes                                                                                                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adventure.areaCompletions` | `{ [areaKey]: wonRuns }`, keyed `zone-1/area-3` (the structural ids in `src/lib/config/zones.yaml`)       | Area and zone unlocks are derived from it (0006 §8a). Keys this build doesn't know round-trip                                                                                                                                                 |
| `adventure.selectedArea`    | The area last picked                                                                                      |                                                                                                                                                                                                                                               |
| `adventure.run`             | The run in progress, or null: `{ area, seed, elapsedSeconds, player: { maxHp, attack, defense, speed } }` | A reload replays the run from its seed and the saved player block and resumes it (operator, 2026-12-14). A change to `zones.yaml` or `adventure.yaml` between builds can change a replayed run's fights. A run in an unknown area round-trips |
| `adventure.ap`              | Unspent adventure points                                                                                  | Nothing spends them yet (the AP tree is deferred, [0006 §12](drafts/adventure-playtests.md#12-answers-to-gamey-bois-round-1-operator-2026-12-14))                                                                                             |
| other `adventure` fields    | Written by a newer build                                                                                  | Kept and written back (unknown-value policy)                                                                                                                                                                                                  |

### Version 2.3

Additive: everything in 2.2, plus one field inside `adventure`.

| Field                  | Meaning                                                                                       | Notes                                                                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adventure.metEnemies` | Enemy keys met so far, `zone-1/enemy-2` (zone id, enemy id; ids repeat between zones), a list | Added when an enemy's fight starts as the view shows it. A 2.2 save loads with an empty list, even with completions (operator-facing: names show as "???" until met again). A run in progress on load marks the fights already started. The bestiary (0007) will build on it |

2.3's build also changed the run timeline ([0006 §14](drafts/adventure-playtests.md#14-adventure-v1-playtest-round-1-operator-2026-12-15): prepare and recover
phases replace travel) with no save change: a 2.2 run in progress resumes at
the same elapsed second of the new timeline, possibly in a different phase or
fight, replaying fights from its saved seed and player block as before.

### Version 2.4

Additive: everything in 2.3, plus four fields inside `adventure` and one
`gameState` field.

| Field                     | Meaning                                                                                                                                                                                    | Notes                                                                                                                                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adventure.deaths`        | Runs that ended in a death, ever                                                                                                                                                           | Drives the `adventureDeath` story trigger (`ch2-first-death`), and Stats later. A 2.3 save loads with 0: earlier deaths weren't counted, so a player who already died sees the entry on their next death (operator, 2026-12-15, [0006 §15](drafts/adventure-playtests.md#15-adventure-v1-playtest-round-2-operator-2026-12-15)) |
| `adventure.run.stoppedAt` | The elapsed second the player stopped the run and turned for home ([0006 §15](drafts/adventure-playtests.md#15-adventure-v1-playtest-round-2-operator-2026-12-15))                         | Written only while a stopped run is on its way home, so an unstopped run is saved exactly as in 2.3. A reload replays the run from its seed and resumes the trip; no fight after it counts. If a changed timeline puts the fatal fight of a lost run before it, the stop is dropped and it is a death                           |
| `adventure.items`         | `{ [itemKey]: { drops, level, itemExp, unseen? } }`: copies found, refine and banked mastery EXP ([0024](decisions/0024-arsenal-and-item-mastery.md)); held duplicates are `drops − level` | Bestiary pickups add one copy at level 1. Item keys a build doesn't know, and per-item fields it doesn't know, round-trip                                                                                                                                                                                                       |
| `adventure.loadout`       | `{ [slot]: itemKey }`                                                                                                                                                                      | Equipped item keys. Changes apply from the next run.                                                                                                                                                                                                                                                                            |
| `seenUpgrades`            | Ids of upgrades the player has seen unlocked, for the deferred "new" badges                                                                                                                | Persisted only: no UI reads it yet. Null in the schema means a pre-2.4 save: the Game seeds it with every upgrade whose `minLevel` the player has reached, so existing players get no wall of "new" badges. A new game starts with none. Unknown ids round-trip                                                                 |

### Version 2.15 (current)

Additive: everything in 2.14, plus the story of a journey after a retreat ([0026](decisions/0026-story-repeats.md)). Nothing converts,
renames or drops. An older 2.x build drops `story.journey`, so nothing repeats until the next retreat.

| Field                         | Shape                                                                      | A save without it                            |
| ----------------------------- | -------------------------------------------------------------------------- | -------------------------------------------- |
| `story.journey`               | Null, or the three fields below                                            | Null: nothing repeats until the next retreat |
| `story.journey.shown`         | Ids of the stories whose moment has come this journey, pop-up or not       | None                                         |
| `story.journey.deathsAtStart` | `adventure.deaths` when the journey began, so its first defeat can be told | 0                                            |
| `story.journey.killsAtStart`  | Every enemy's kills when the journey began, so its first kill can be told  | 0                                            |

### Version 2.13

Additive: everything in 2.12, plus the first retreat's state
([0012](decisions/0012-retreat-and-knowledge.md) §31). Nothing converts, renames
or drops.

| Field                                  | Shape                                                                                       | A save without it    |
| -------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------- |
| `retreatCount`                         | Retreats so far: the level cap is the first run's plus one a retreat, and it picks the gate | 0                    |
| `knowledge.earned`                     | KP ever earned; never goes down                                                             | 0, then raised below |
| `knowledge.nodes`                      | Node id → level (ids in `knowledge.yaml`). Unspent KP is worked out from it, never saved    | None                 |
| `knowledge.planned`                    | The respec the next retreat applies: null is none, `{}` refunds everything                  | Null                 |
| `adventure.items.<key>.locked`         | Owned, but not found again this run. Set by a retreat, cleared by the next drop             | Absent: not locked   |
| `adventure.items.<key>.bestMasteryExp` | Best-ever mastery EXP, set by a retreat, for the catch-up                                   | Absent: `itemExp`    |

The two item fields are only written once something sets them, so an untouched
item saves as it did in 2.12.

**KP floor.** On every load, `knowledge.earned` is raised (never lowered) to
what its retreats pay (`awards.perRetreat`, a list since 2026-12-29) plus the award of every boss with an unlocked
bestiary record (`knowledge.yaml`). This pays a pre-2.13 save for the zone 1
bosses it has beaten. It isn't gated on the save's version, because an older 2.x build
that plays a 2.13 save writes it back as 2.13, and a boss first beaten there
would otherwise never pay. During play a boss pays when its record unlocks (the
safe return home), and a record unlocks once. The retreat must raise
`retreatCount` and `earned` together.

Accepted edge cases:

- **Raising an award in `knowledge.yaml`** raises the floor, so existing saves are
  topped up. Lowering one takes nothing back.
- **Once a KP source can't be worked out from the save** (overflow, 0012 §3), the
  floor is only a lower bound, and can hide a boss an older build beat. A saved
  list of paid bosses would fix that then.
- **A boss met before 2.5** counts as beaten, as in 2.8 and 2.9.
- **An older 2.x build** keeps all four fields and writes them back, but stops at
  level 5, wears locked items and gets no knowledge bonuses.
- **A node id this build doesn't know** is kept, and its price counts as zero
  here. Unspent KP never goes below zero.

### Version 2.12

Additive: everything in 2.11, plus one `gameState` field and one envelope field. Display only: nothing in
play reads it. It outlasts a journey, and a hard reset clears it.

| Field                                                             | Meaning                                                              | A save without it                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `records.taps`, `records.holdClicks`                              | Clicks by tap or key, and automatic ones while holding               | 0                                                                                                                             |
| `records.criticalClicks`                                          | Critical clicks of both kinds                                        | 0                                                                                                                             |
| `records.clickExp`, `records.researchExp`, `records.adventureExp` | EXP earned from each source. Research includes Settled Mind's top-up | 0, so they add up to less than `lifetimeExp`                                                                                  |
| `records.levelTimes`                                              | `{ [level]: playTimeMs }` when the level was first reached           | Empty; levels already reached stay missing                                                                                    |
| `firstVersion` (envelope, not `gameState`)                        | `{ appVersion, exact }`: the build the save started on               | The build that converted it from 1.x, else the one that last wrote it, with `exact: false`. Settings shows it as "or earlier" |
| other `records` fields                                            | Written by a newer build                                             | Kept and written back                                                                                                         |

### Version 2.11

Additive: everything in 2.10, plus one optional field.

| Field                          | Shape                                   | A save without it |
| ------------------------------ | --------------------------------------- | ----------------- |
| `adventure.items.<key>.unseen` | True until the player taps or equips it | Absent: seen      |

It is deleted once seen, so a seen item saves as it did in 2.10. Mastery EXP
(`itemExp`) no longer grows past what the item's level allows. A save that
already holds more keeps it, and it counts as the item levels up.

### Version 2.10

Additive: everything in 2.9, plus one field.

| Field                   | Shape                                                                   | Migration |
| ----------------------- | ----------------------------------------------------------------------- | --------- |
| `adventure.readStories` | Enemy keys whose story was marked read before their record was unlocked | Empty     |

It is separate from `adventure.bestiary` because a record existing there is what
grants its bonus. The safe return that unlocks the record moves the mark onto it.
An older 2.x build keeps the field, but shows those stories as unread.

### Version 2.9

Additive: everything in 2.8, plus two fields. Jewelry reuses the 2.4 maps: an
`items` entry whose `level` is its drop count (`itemExp` stays 0), and the
`amulet`, `ring` and `charm` slots of `loadout`. Older builds keep both untouched.

| Field                     | Shape                                                                              | Migration                             |
| ------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------- |
| `adventure.seenSlots`     | Slots opened during play that the player has looked at (the blue "new" ring)       | Empty. Used by the second ring slot   |
| `adventure.run.dropBonus` | The drop chance special worn at entry, so a charm found before the end doesn't pay | Absent: none, as when the run started |

A save whose bosses are already beaten gets their first-kill pickups to claim.

Accepted edge cases for 2.8 and 2.9:

- **A run in progress from an older build** keeps its fights and outcome, but its
  loot is rolled under the new rules when it ends: jewelry can drop, and the chest
  can pick a boss's piece. Nothing was shown or paid before, so nothing is rerolled.
- **A zone boss met before 2.5** counts as beaten, because the 2.5 step gave every
  met enemy one defeat. That player gets the roaming boss and the amulet pickup early.
- **Going back to an older build mid-run** loses `run.roamingBossChance` and
  `run.dropBonus`: `run` drops fields a build doesn't know. The replayed lineup then
  has no roaming boss, so that one run can end differently. The same was already
  true of `run.rules` and `run.phaseMultiplier`.

### Version 2.8

Additive: everything in 2.7, plus one optional field inside `adventure.run`.

| Field                             | Shape                                                     | Migration                                                                        |
| --------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `adventure.run.roamingBossChance` | 0 to 1: the roaming boss's chance per fight, set at entry | Absent: no roaming boss, so a 2.7 run in progress replays the lineup it paid for |

A run snapshots it because its lineup is redrawn on every load. Without it, the
zone boss falling mid-run, or a balance change, would swap an enemy already fought.

### Version 2.7

| Field                        | Shape                | Migration                                             |
| ---------------------------- | -------------------- | ----------------------------------------------------- |
| `adventure.gearPickupClaims` | Enemy key to boolean | Start with an empty map and preserve existing claims. |

[0023](decisions/0023-damage-and-offhands.md) adds three optional fields to
2.7 with no version bump (ledger #8):

| Field                              | Shape                                                                | Migration                                           |
| ---------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| `adventure.run.rules`              | Integer: the combat rules the run started under (1 = 0023)           | Absent means legacy rules: replays bit-identically. |
| `adventure.run.player.damageRange` | Half-width of the player's damage roll, snapshotted at entry         | Absent: no range (fixed damage).                    |
| `adventure.run.player.offhand`     | Shield bands or an offhand weapon's parry and follow-ups, from entry | Absent: no offhand.                                 |

Lifetime kills qualify even on lost runs. Each eligible enemy grants one
pickup regardless of inventory or prior kill count. Save the claim together
with the item. A paid run continues with its original combat snapshot.

### Version 2.6

[0022](decisions/0022-ui-and-fight-speed.md) snapshots `adventure.run.secondsPerRound` at entry.
SaveManager assigns 2.5 seconds to runs from earlier versions before validation.
The same applies when an older build retained a newer envelope but dropped the snapshot.
A save with Adventure unlocked also permits renaming even if the separate name
flag was never set. Keep the earlier name prompt for players awaiting Adventure.

### Version 2.5

Additive: everything in 2.4, plus five fields inside `adventure` and one inside
`adventure.run`. Unlike 2.1–2.4, some new fields are seeded from what an older
save has, by a pure minor step, `v24ToV25Adventure` in `save-migrations.ts`,
which `save-manager.ts` runs on any save older than 2.5 (and after a major
migration). It only fills fields the save lacks, and it isn't recorded in
`migrations` (minor steps never are).

| Field                           | Meaning                                                                                        | Notes                                                                                                                                                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adventure.apUpgrades`          | `{ [id]: level }`: AP grid cells and scalers bought this journey (0018, `ap-upgrades.yaml`)    | Reset at retreat. Ids this build doesn't know round-trip and do nothing. A 2.4 save has none: auto-retry (cell A1) must be bought before the toggle shows again                                                                                |
| `adventure.journeyAp`           | AP earned this journey, after the AP multipliers (bounty, the bestiary): the retreat's AP gate | Reset at retreat. Seeded with the save's unspent AP: nothing spent AP before 2.5 and nobody has retreated. Accepted gap: a 2.4 build playing a 2.5 save adds AP to `ap` but not here (rollback only)                                           |
| `adventure.apUnlocked`          | The AP page is open (the first AP earned)                                                      | Kept through retreats. Seeded true when the save has AP                                                                                                                                                                                        |
| `adventure.defeats`             | `{ [enemyKey]: kills }`, ever, deaths included (0007): the bestiary's tiers                    | Kept through retreats. Seeded with 1 per met enemy (operator, 2026-12-16): older saves didn't count kills, and met is nearly always beaten                                                                                                     |
| `adventure.bestiary`            | `{ [enemyKey]: { read } }`: unlocked records and whether each has been opened                  | A record unlocks on the safe return (a won or stopped run) after its first defeat; a roaming boss needs its zone boss's record. Kept through retreats. Seeded unlocked and unread per met enemy. Unknown keys and per-record fields round-trip |
| `adventure.run.phaseMultiplier` | The prepare/recover multiplier the run started with                                            | Written only when an AP upgrade (light pack) changes it, so a run without one saves as in 2.4. A replay uses it, so a purchase mid-run can't move the run's timeline                                                                           |

Not migrated on purpose: `adventure.areaCompletions` (each area's victories)
keeps its 2.4 counts, so a farmed area's entry cost rises on load (0018's
×(1 + 0.1 × victories)) until the retreat resets it. The operator chose this
over zeroing it (2026-12-16).

Planned 2.x additions: the rest of adventure (gear items and loadout are saved
from 2.4; focus runs; 0005–0008) and the backup-nudge flag (0010 §6).

## Ledger

Add an entry whenever you choose a workaround over changing the save shape;
remove it in the commit whose migration resolves it. Each entry gives
**Where** (file and function), **Workaround** (what the code does instead) and
**Migration fix** (what the migration would change).

(Former #6, unknown ids inside known maps, is resolved: see the unknown-value
policy above.)

### 7. Retired story id `ch2-adventure-unlock` (2026-12-16)

- **Where**: `Game.keepUnknownSaved` / `toGameState` (`game.ts`), `story.entryStates`.
- **Workaround**: the act II interlude ([0019](decisions/0019-act-interludes.md))
  replaced the entry under a new id (`act2-interlude`) so existing players see
  the scene once. No format change: the old id's state is now an unknown id,
  ignored by the story manager and written back unchanged. The new entry
  unlocks on the first trigger check after a load (`adventureUnlocked` already
  holds). Tested in `tests/unit/act-interlude.test.ts` (old saves).
- **Migration fix**: drop retired story ids (this one, and any later) from
  `story.entryStates`, keeping the unknown-id policy for ids from newer builds.
  Low priority: the cost is one small dead record per save.

### 8. Combat rules version on the saved run (2026-12-21)

- **Where**: `SavedRun.rules` and the optional `damageRange` / `offhand` on
  `SavedRun.player` (`adventure-manager.ts`, `save-schema.ts`), read in
  `AdventureManager.replay`.
- **Workaround**: [0023](decisions/0023-damage-and-offhands.md) changed how
  fights resolve (damage range, weapon kinds, offhand effects, enemy traits).
  A new run writes `rules: 1` and its player snapshot carries the range and
  offhand it entered with. A run with no `rules` field is legacy: it replays
  with the player as saved (no range, no offhand), enemies without traits and
  `combat.damage.range` forced to 0, so a reload after the update fights the
  same fights it was paid for (operator, 2026-12-20: optional field, no version
  bump). Tested with frozen mid-run fixtures against a pre-change capture in
  `tests/unit/adventure-rules-0023.test.ts` (`tests/fixtures/legacy-replay-0023.json`).
  Accepted gap: a build from before this change reading a `rules: 1` save drops
  the three fields, so its replay of a run in progress differs (rollback only).
- **Migration fix**: at the next version bump, stamp `rules: 0` on any saved run
  without one, so the field becomes required and the legacy branch can be
  removed once no pre-0023 runs remain. The branch itself can't go until then.

### 13. What marathons keep for older saves (2.14, 2026-12-30)

- **Where**: `v213ToV214Adventure` (`save-migrations.ts`); `keptZones` and `keptStories` in
  `adventure-manager.ts`; `SavedRun.rules`.
- **Workaround**: [0027](decisions/0027-zone-marathons-and-ladder.md) closes zone 2 behind zone 1's
  marathon and makes story #008 wait for #007. A pre-2.14 save with a zone 1 boss area win gets
  `keptZones: ['zone-2']`: the zone stays open and areas 1-4 are not held, and the roaming boss
  still roams once the zone boss has fallen, until the next retreat.
  Every enemy it had killed goes into `keptStories`, whose stories don't wait for a roaming boss.
  Nothing is converted or dropped. A new run writes `rules: 4` (the player's regen); it rides on the
  saved player block, so older runs replay with none and no branch is needed. Tested in
  `tests/unit/marathon-old-saves.test.ts`. Accepted gaps (rollback only): a 2.13 build keeps the new
  fields but opens zone 2 on one win, and such a journey isn't marked kept afterwards; it keeps a
  marathon run unplayed as an unknown area and drops its `fights` (2.14 then uses the zone's length); it replays a run with regen without it.
- **Migration fix**: none needed. `keptZones` empties itself; `keptStories` stays.

### 12. Elemental damage on the saved run (2026-12-28)

- **Where**: the optional `elemental` on `SavedRun.player` (`save-schema.ts`).
- **Workaround**: the main hand's shock chance at entry ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)),
  saved like #8's `offhand`: a run without it rolls nothing, so older runs replay unchanged. No
  version bump. Tested in `tests/unit/adventure-rules-0023.test.ts`. Accepted gap, as in #8: an
  older build drops the field, so its replay of that run differs (rollback only).
- **Migration fix**: none needed.

### 9. Enemy levels on the saved run (2026-12-25)

- **Where**: `SavedRun.rules`, read in `AdventureManager.replay`;
  `retiredStrengths` in `zones.yaml`, applied by `preLevelWorld` (`zones.ts`).
- **Workaround**: [0006 §8c](decisions/0006-combat-ap-equipment.md) made New
  York's enemies stronger. A new run writes `rules: 2`. A run with `rules: 1` or
  none replays with the retired strengths and no levels, so a paid win stays a
  win. No new field and no version bump. Tested in
  `tests/unit/enemy-levels.test.ts`. Accepted gap, as in #8: an older build
  reading a `rules: 2` save replays that run with its own numbers (rollback
  only).
- **Migration fix**: none without dropping runs in progress. The retired data
  and branch go together with #8's, once no run from before the levels remains.

### 11. The retired charm slot (2026-12-27)

- **Where**: `loadout.charm`, ignored by `AdventureManager`, and a `charm` entry in `seenSlots`.
- **Workaround**: charms are always active ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)),
  so nothing reads the slot. Both load and save untouched, and an older build still
  finds its worn charm. Tested in `tests/unit/jewelry.test.ts`.
- **Migration fix**: drop `loadout.charm` and the `charm` entry. `seenSlots` itself is in use again: the
  second ring slot (`ring-2`, 2026-12-29) also lives in the existing `loadout` map, so no version bump.

### 10. Zone 1's droppers on the saved run (2026-12-26)

- **Where**: `SavedRun.rules`, read in `AdventureManager.replay` and `lootOf`;
  `from` in `gear.yaml`, undone by `preThemeGear` (`gear.ts`).
- **Workaround**: [0024 §6](decisions/0024-arsenal-and-item-mastery.md) moved zone 1's
  items to other enemies. An item's save id still names its first dropper
  (`enemy-4/hand` is the umbrella, which enemy 5 drops), so owned items and loadouts
  need nothing. An enemy fights with what it drops, so a new run writes `rules: 3`,
  and an older one replays with the former droppers and loot. No new field and no
  version bump. Tested in `tests/unit/enemy-levels.test.ts` and
  `tests/unit/gear.test.ts`. Accepted gap, as in #8 and #9: an older build reading a
  `rules: 3` save replays that run with its own droppers (rollback only).
- **Migration fix**: none needed. If a migration ever renames the item ids to neutral
  ones, `from` becomes the plain dropper. The replay branch goes with #8's and #9's.
