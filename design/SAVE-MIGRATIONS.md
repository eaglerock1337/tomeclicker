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
| 2.7     | Adds first-kill pickup claims for [Gear](decisions/0017-gear-v1.md).                                                                                                                                                                                                                                                                                                                                                                         | 0.40.0      |
| 2.8     | Adds `adventure.run.roamingBossChance`: the roaming boss's per-fight chance, fixed when the run starts (0006 §8a, [0024](decisions/0024-arsenal-and-item-mastery.md)).                                                                                                                                                                                                                                                                       | 0.44.0      |
| 2.9     | Adds `adventure.seenSlots` and `adventure.run.dropBonus`, and jewelry in the existing `items` and `loadout` maps ([0024](decisions/0024-arsenal-and-item-mastery.md) §5).                                                                                                                                                                                                                                                                    | 0.44.0      |
| 2.10    | Adds `adventure.readStories`: bestiary stories marked read before a safe return ([0007](decisions/0007-bestiary-and-mastery.md))                                                                                                                                                                                                                                                                                                             | 0.46.0      |
| 2.11    | Adds the optional `adventure.items[].unseen`: found on a run and not looked at yet ([0024](decisions/0024-arsenal-and-item-mastery.md))                                                                                                                                                                                                                                                                                                      | 0.47.0      |
| 2.12    | Adds `records`: click counts, EXP by source and play time at each level, for the Statistics page ([0020 §10](decisions/0020-ui-consistency-pass.md)). Adds `firstVersion` to the envelope: the build the save started on. A save without it starts them at 0, with no backfill (operator, 2026-12-27)                                                                                                                                        | 0.55.0      |
| 2.13    | Adds `retreatCount`, `knowledge` and the optional `items[].locked` and `items[].bestMasteryExp` (the first retreat, [0012](decisions/0012-retreat-and-knowledge.md) §31). Every load raises `knowledge.earned` to what the save's retreats and beaten bosses pay, so an older save is paid for its bosses                                                                                                                                    | 0.56.0      |
| 2.14    | Adds `adventure.marathonsWon`, `keptZones`, `keptStories`, the optional `run.fights` and `run.player.regen` ([0027](decisions/0027-zone-marathons-and-ladder.md) §1-§2). Minor step `v213ToV214Adventure`: see ledger #13                                                                                                                                                                                                                    | 0.69.0      |
| 2.15    | Adds `story.journey`: the stories that have happened since the last retreat ([0026](decisions/0026-story-repeats.md)). Null on the first journey and in an older save, where nothing repeats until the next retreat                                                                                                                                                                                                                          | 0.71.0      |
| 3.0     | The fresh start ([0028](decisions/0028-fresh-start.md)). A 1.x or 2.x save isn't converted: it opens a notice, and only `earlyCredit` crosses over. Starts from 2.15 without `adventure.keptZones` and `keptStories`. Adds `earlyCredit`. Resolves ledger #7 to #11 and #13                                                                                                                                                                  | 0.73.0      |
| 3.1     | Adds the optional `run.player.dodge`: the jewelry's base chance to dodge, fixed when the run starts ([0030](decisions/0030-dodging.md)). A 3.0 run in progress has none                                                                                                                                                                                                                                                                      | 0.75.0      |
| 3.2     | Adds `story.journey.lockedAtStart`: how many items were locked when the journey began, for the item found again ([0026](decisions/0026-story-repeats.md)). A 3.1 journey in progress has 0, so that entry waits for its next retreat                                                                                                                                                                                                         | 0.78.0      |
| 3.3     | No new field. Research after studying a stat became an upgrade, `back-to-the-books`: an older 3.x save at level 4 or above loads with it owned ([0034](decisions/0034-milestones.md) §2)                                                                                                                                                                                                                                                     | 0.80.0      |
| 3.4     | Adds the optional `playLog`: what happened when, and where the time went ([0036](decisions/0036-play-log.md)). An older save's log starts when it loads. A log that can't be read is dropped, and the save still loads                                                                                                                                                                                                                       | 0.82.0      |
| 3.5     | Adds `adventure.learned`: AP scalers open for good ([0018](decisions/0018-ap-upgrades.md)), and `levelStartMs`: `playTimeMs` when the current level began. An older 3.x save that has retreated loads with all five scalers open. Its time at a level counts from the load                                                                                                                                                                   | 0.91.0      |
| 3.6     | `playLog` rows end with KP ever earned and the journey's AP ([0036](decisions/0036-play-log.md)). Older rows stay shorter: their journey shows no AP, and the last retreat gets the KP earned by the load (ledger #16)                                                                                                                                                                                                                       | 0.94.0      |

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
knows.

**Adding an id within a major** (a story entry, upgrade or action) needs no
migration: old saves just lack it and it starts at its default.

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
`tomeclicker_config` (settings, tips and notices) is a separate key. A hard reset clears it too, so the game starts as on a
first visit (operator, 2026-12-31; it used to keep the settings).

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

### Version 3.0 ([0028](decisions/0028-fresh-start.md))

The live key is `tomeclicker_save_v3`. The fields are 2.x's above, with no seeding: a missing one takes its plain
default. What 3.0 adds and drops:

| Field                                | Meaning                                                  | Notes                                           |
| ------------------------------------ | -------------------------------------------------------- | ----------------------------------------------- |
| `earlyCredit`                        | KP still owed for having played an early version, 0 to 3 | The first retreat pays it and sets it to 0      |
| `adventure.keptZones`, `keptStories` | Dropped                                                  | They spared saves from before zone 1's marathon |

A build never writes `tomeclicker_save` or `tomeclicker_save_v2`, so the old save can still be exported from Settings.
A later major needs its own step in `MIGRATIONS`, and a missing one fails without touching the save. Only majors up to
`LAST_RETIRED_MAJOR` (2) open the notice.

Planned additions: the rest of adventure (gear items and loadout are saved
from 2.4; focus runs; 0005–0008) and the backup-nudge flag (0010 §6).

## Ledger

Add an entry whenever you choose a workaround over changing the save shape;
remove it in the commit whose migration resolves it. Each entry gives
**Where** (file and function), **Workaround** (what the code does instead) and
**Migration fix** (what the migration would change).

(Former #6, unknown ids inside known maps, is resolved: see the unknown-value
policy above. Former #7 to #11 and #13 went with the [fresh start](decisions/0028-fresh-start.md):
no 3.0 save needs them. `SavedRun.rules` stays, so the next change to combat can keep a paid run as it was.)

### 12. Elemental damage on the saved run (2026-12-28)

- **Where**: the optional `elemental` on `SavedRun.player` (`save-schema.ts`).
- **Workaround**: the main hand's shock chance at entry ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)),
  saved like the player's `offhand`: a run without it rolls nothing, so older runs replay unchanged. No
  version bump. Tested in `tests/unit/adventure-rules-0023.test.ts`. Accepted gap: an
  older build drops the field, so its replay of that run differs (rollback only).
- **Migration fix**: none needed.

### 14. Back to the books for older 3.x saves (2026-12-31)

- **Where**: `readSave` in `save-manager.ts`.
- **Workaround**: a 3.0 to 3.2 save at level 4 or above loads with the upgrade owned, because it used to be free
  ([0034 §2](decisions/0034-milestones.md)). Tested in `tests/unit/auto-research.test.ts`.
- **Remove by**: the 0.100.0 release (it is on the [roadmap's list](ROADMAP.md#3-ready-to-share-01000)). The game hasn't been shared
  yet, so few saves need it. Delete the block and its test. A save that still lacks the upgrade then buys it for 1 B EXP, and
  nothing else is lost. `SAVE_VERSION` stays as it is.

### 15. Life lessons for older 3.x saves (2027-01-01)

- **Where**: `readSave` in `save-manager.ts`.
- **Workaround**: a 3.0 to 3.4 save that has retreated loads with all five AP scalers open, because they used to open almost at once
  ([0018](decisions/0018-ap-upgrades.md#life-lessons-operator-2027-01-01)). Tested in `tests/unit/ap-upgrades.test.ts`.
- **Remove by**: the 0.100.0 release, with #14. A save without it earns the lessons again, and nothing else is lost.

### 16. KP of a retreat logged before save 3.6 (2027-01-02)

- **Where**: `fillKp` in `play-log.ts`.
- **Workaround**: when a 3.4 or 3.5 save loads, its last retreat gets the KP earned so far. Without it, the next journey's KP couldn't be
  told either. A boss first beaten since that retreat counts toward the wrong journey. Display only. Tested in `tests/unit/journeys.test.ts`.
- **Remove by**: the 0.100.0 release, with #14 and #15. A save without it shows "-" for that KP.
