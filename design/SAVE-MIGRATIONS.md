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
- **The first migration builds the machinery.** Today there is no versioned
  migration pipeline (see the first ledger entry). The first real migration
  builds one, so it's tested on real player saves before 1.0. Tracked in
  [ROADMAP](ROADMAP.md).

The machinery itself (schema versions, defaults, backups) is designed in
[0009](decisions/0009-save-migrations.md).

## Save format reference

Every field in the save, and what it means. Upgrade and action internals
are summarized, not listed. Add a row whenever a field is added (0009 §1).
The format changelog (0009 §2) will live here too.

### Version 1.0 (today; written as `version: '0.2.0'`)

Envelope: `{ version, timestamp, gameState }` under the `localStorage` key
`tomeclicker_save`. `gameState` holds:

| Field                                                                     | Meaning                                                                   | Notes                                                                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `name`                                                                    | The adventurer's name                                                     |                                                                                                  |
| `exp`, `lifetimeExp`                                                      | Current and all-time EXP                                                  | The loader rejects a save if `exp > lifetimeExp`                                                 |
| `level`                                                                   | Character level                                                           |                                                                                                  |
| `critChance`, `critDamage`, `studyingCritChance`                          | Crit state                                                                | Falsy-defaulted on load (ledger #3)                                                              |
| `clickMultiplier`                                                         | Click power                                                               | **Derived**: written, but recalculated on load and never read. Candidate to drop in 2.0          |
| `idleExpRate`                                                             | Idle EXP per tick                                                         | Read on load. Check whether it is derivable before 2.0                                           |
| `upgrades`                                                                | A map of upgrade id → **full upgrade definition**                         | Only `currentLevel` is read; the rest is dead weight (0009 §7). About 5.9 KB of 8.8 KB           |
| `stats`                                                                   | Six stat levels plus six `…Exp` values                                    | Legacy names aliased on load (ledger #2)                                                         |
| `studyingActions`, `meditationActions`                                    | A map of action id → **full action definition**                           | Only `progress`, `isActive`, `lastUpdate` and `completed` are read. Old ids remapped (ledger #5) |
| `adventureModeUnlocked`, `adventureUnlockAttempted`, `meditationUnlocked` | Unlock flags                                                              |                                                                                                  |
| `nameChangeUnlocked`, `nameChanged`                                       | Name-change flags                                                         |                                                                                                  |
| `story.entryStates[]`                                                     | Per journal entry: `id`, `unlocked`, `acknowledged`, optional `timestamp` | Optional; absent in very old saves                                                               |

Not in the save: `tomeclicker_config` (per-browser settings such as theme
and `tapToBuy`) is a separate `localStorage` key.

### Version 2.0 (planned, [0009](decisions/0009-save-migrations.md) §8)

- Envelope: `{ saveVersion, appVersion, timestamp, gameState }`, plus
  `extra` for fields the build doesn't know.
- `upgrades`: `{ [id]: level }`.
- Actions: `{ [id]: { progress, isActive, lastUpdate, completed } }`.
- `stats`: current names only. The aliasing and the action id remap are
  gone.
- `clickMultiplier` dropped (derived).
- Added: `playTimeMs` (active play time, [0010](decisions/0010-profiles-and-backups.md) §3),
  and `seenNotes` if it lands with 2.0.

Planned 2.x additions:

- adventure state (0005–0008)
- `adventureViewed`
- the backup-nudge flag (0010 §6)

## Ledger

Add an entry whenever you choose a workaround over changing the save shape.
Remove it in the commit whose migration resolves it.

Each entry gives:

- **Where**: file and function.
- **Workaround**: what the code does instead of changing the save.
- **Migration fix**: what the migration would change.

No open entries. 2.0 cleared every workaround that was logged against 1.0.
