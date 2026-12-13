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

| Version | Change                                                                                                                                                                        | App release |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1.0     | Implicit: written as `version: '0.2.0'`, never versioned. Full upgrade and action definitions, derived fields                                                                 | to 0.9.1    |
| 2.0     | Migration `v1ToV2`: slim upgrades and actions, legacy stats and action ids renamed, `clickMultiplier` and `idleExpRate` dropped. Adds `playTimeMs`, `seenNotes`, `migrations` | unreleased  |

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

### Version 2.0 (current, [0009](decisions/0009-save-migrations.md) §8)

Envelope, under the `localStorage` key `tomeclicker_save_v2` (one live key per major: 1.x is `tomeclicker_save`, 2.x is `tomeclicker_save_v2`, 3.x will be `_v3`):

| Field         | Meaning                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------- |
| `saveVersion` | `"MAJOR.MINOR"`. A build writes the higher of its own version and the save's own minor    |
| `appVersion`  | The build that wrote the save (the About page's version). Informational                   |
| `timestamp`   | When it was written, ms epoch                                                             |
| `gameState`   | Below                                                                                     |
| `extra`       | Optional. `gameState` fields this build doesn't know, written back unchanged (0009 §3)    |
| `migrations`  | `[{ from, to, at, appVersion }]`, one entry per conversion step the save has been through |

New top-level envelope fields need a major bump, or go inside `gameState`:
`extra` only keeps unknown `gameState` fields.

`gameState`, where every field has a schema default:

| Field                                                                     | Meaning                                                                   | Notes                                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                                                    | The adventurer's name                                                     |                                                                                                                                                                      |
| `exp`, `lifetimeExp`                                                      | Current and all-time EXP                                                  | Rejected on load if `exp > lifetimeExp` or negative, or if either is missing                                                                                         |
| `level`                                                                   | Character level                                                           |                                                                                                                                                                      |
| `critChance`, `critDamage`, `studyingCritChance`                          | Crit state                                                                | Recalculated from upgrades on load. See "Derived fields"                                                                                                             |
| `upgrades`                                                                | `{ [id]: level }`                                                         | Ids at level 0 are left out. Unknown ids are ignored on load                                                                                                         |
| `stats`                                                                   | Six stat levels plus six `…Exp` values                                    | Current names only                                                                                                                                                   |
| `studyingActions`, `meditationActions`                                    | `{ [id]: { progress, isActive, lastUpdate, completed? } }`                | Progress only. `lastUpdate` is the clock offline progress counts from                                                                                                |
| `adventureModeUnlocked`, `adventureUnlockAttempted`, `meditationUnlocked` | Unlock flags                                                              |                                                                                                                                                                      |
| `nameChangeUnlocked`, `nameChanged`                                       | Name-change flags                                                         |                                                                                                                                                                      |
| `story.entryStates[]`                                                     | Per journal entry: `id`, `unlocked`, `acknowledged`, optional `timestamp` |                                                                                                                                                                      |
| `playTimeMs`                                                              | Active play time, in ms                                                   | Ticks only: nothing while the tab is hidden (`document.hidden`), and each tick is capped, so offline time and a throttled or sleeping machine barely count (0010 §3) |
| `seenNotes`                                                               | Ids of Notes topics the player has seen                                   | The Notes page doesn't exist yet ([0004](decisions/0004-notes-page.md))                                                                                              |

Gone from 1.0, and why:

- `clickMultiplier` and `idleExpRate`: derived. Both are recalculated from
  upgrades, level and stats at the end of every load, so the saved values
  were never read.
- Upgrade and action definitions: the game supplies them from config, so
  balance changes apply to existing saves with no migration.
- Legacy stat names and pre-rebrand study action ids: renamed once by
  `v1ToV2`.

**Keys.** A build reads and writes only its own major's live key. On first
load with no live key it converts the older major's key in memory, writes the
new key, and leaves the old one exactly as it was. So an older build served
on the same origin finds its own intact, stale save and can't see the new
one. A hard reset removes every live key (otherwise the next load would
convert the old save again and bring the pre-reset progress back). The
write-once copy `tomeclicker_save_premigration_v{major}` is made on the first
conversion, never replaced, and kept by a hard reset. `tomeclicker_config`
(per-browser settings such as theme and `tapToBuy`) is a separate key and a
hard reset keeps it.

**Deploy hazard.** Any pre-2.0 build still served on the same origin (a
Pages preview restoring main, a cached `index.html`, a production rollback)
will play the old 1.0 save, not the 2.0 one. Worse, a pre-2.0 build's Hard
Reset runs `localStorage.clear()`, which wipes the 2.0 save, the copies and
the config on that origin. That can't be fixed in old code, so it is an
operational rule: never serve a pre-2.0 build on an origin where 2.0 has run. Progress made there goes to the
1.0 key and is not carried into 2.0 once a 2.0 save exists.

**Derived fields.** `critChance`, `critDamage` and `studyingCritChance` are
also recalculated from upgrades on every load, like `clickMultiplier`. They
stay in 2.0 because the ledger had them down as schema defaults. Dropping
them is a breaking change (a retired field lingers in `extra`), so if they
should go, do it in 2.0 before it ships.

Planned 2.x additions:

- adventure state (0005–0008)
- the backup-nudge flag (0010 §6)

## Ledger

Add an entry whenever you choose a workaround over changing the save shape.
Remove it in the commit whose migration resolves it.

Each entry gives:

- **Where**: file and function.
- **Workaround**: what the code does instead of changing the save.
- **Migration fix**: what the migration would change.

### 6. Unknown ids inside known maps are dropped by an older build

- **Where**: `src/lib/managers/upgrade-manager.ts` (`migrateUpgrades`),
  `idle-action-manager.ts` (`migrateStudyingActions`, `migrateMeditationActions`),
  `story-manager.ts` (`loadState`), and the matching `serialize` calls.
- **Workaround**: only fields are kept in `extra` (0009 §3). An upgrade id,
  action id or story entry id the build doesn't know is ignored on load and
  absent from the next save. So a newer-minor save that adds an id loses it
  if an older build plays it and autosaves. 0009 §1 and §3 promise otherwise.
- **Migration fix**: keep unknown ids when loading and write them back. This
  must be fixed before the first 2.x minor that adds an id. Exit condition:
  a test that plays a save with an extra upgrade, action and story id on this
  build and finds all three still in the next export.
