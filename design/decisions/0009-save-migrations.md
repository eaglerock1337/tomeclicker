# 0009: Save format versioning and migrations

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: `src/lib/managers/save-manager.ts`, `Game.loadFromGameState`
  and `toGameState` in `src/lib/game.ts`, a new save schema module, a
  Settings save notice, `tests/fixtures/saves/`,
  [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md), ROADMAP item 8

## Context

Hard rule 2 makes saves a contract, but nothing enforces it yet:

- `SaveManager` writes `version: '0.2.0'` (hardcoded) and never reads it
  back.
- `loadFromGameState` fills missing fields ad hoc with `||` and `??`, and
  renames stats inline on every load (ledger #1–#3).
- A save holding a field the running build doesn't know about loses it on
  the next autosave, because `toGameState()` writes only known fields.
- `clearSave()` calls `localStorage.clear()`, which deletes everything on
  the origin, including any backup.

Adventure ([0005](0005-adventure-mode.md)–[0008](0008-quests.md)) adds a
lot of saved state: defeat counts, item counts and mastery, zone progress,
map pieces. The operator wants the save pipeline in place first (ROADMAP
item 8).

**Operator's requirements (2026-12-12):**

1. **Additive changes are trivial.** A new field gets a default. An older
   save without it loads with the default, and the next save writes it.
   Older builds keep fields they don't know.
2. **Breaking changes convert automatically.** When the save is
   restructured, the game converts it on load. It tells the player the save
   was converted and that the old version was kept. Multiple save slots are
   an option.
3. **Versioning is `MAJOR.MINOR`.** Major means a migration and a backup.
   Minor means fields were added. A build plays any save with its major,
   and keeps fields from a newer minor, so the player can always go back
   to the newer build.
4. **Backups**: one of every major, plus the most recent few. A hard reset
   keeps them.

## Goals / Non-goals

- Goal: adding a saved field is a one-line change plus a test, with no
  version bump.
- Goal: a breaking change is an ordered, tested, pure conversion step, with
  a backup taken before it runs.
- Goal: no path silently destroys player data: not a failed migration, not
  an older build, not a hard reset.
- Non-goal: cloud saves, or sync across devices (ROADMAP Later).
- Non-goal: player-facing save slots for separate playthroughs. Backups
  are recovery points, not a second game.

## Prior art

- **Schema versioning with defaults and ordered upgrades** is the standard
  pattern for client-side persisted state. Examples are IndexedDB's
  `onupgradeneeded` with its `oldVersion` → `newVersion` steps (MDN), and
  redux-persist's numbered `migrate` map.
- **AD**: as far as I know, Antimatter Dimensions' save code applies
  numbered patches in order. This hasn't been checked against its source.
  Verify before citing it in the reference notes.
- **Storage**: `localStorage`, not cookies. A cookie is capped around 4 KB
  and is sent with every request. `localStorage` holds about 5 MB per
  origin (MDN, "Storage quotas and eviction criteria"). Saves already live
  there, and the cookie backend is deprecated.

## Decision

### 1. Save versions are `MAJOR.MINOR` (operator, 2026-12-12)

| Bump      | When                                                         | Examples                                                     | What you write                                                   |
| --------- | ------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------- |
| **Minor** | Fields are only added                                        | A new setting, a new map of counts, a new upgrade id         | A default in the schema, and a test                              |
| **Major** | Anything else: rename, retype, move, or change what it means | Renaming the legacy stat keys, restructuring adventure state | A migration step `N → N+1`, a fixture save, a test, and a backup |

The rule for deciding: if an older save given only the defaults is still
correct, the change is minor. Otherwise it is major.

**Compatibility follows from the version.** Any build can play any save
with the **same major**:

- **A newer build, older minor** (a 2.1 build loads a 2.0 save): the missing
  fields take their defaults. The next save writes 2.1.
- **An older build, newer minor** (a 2.0 build loads a 2.1 save): the build
  knows the save is compatible, and it keeps the fields it doesn't know.
  It writes them back unchanged, and it keeps the version at 2.1, so the
  save never claims to be older than its contents. The player can return
  to the 2.1 build at any time and lose nothing.

### 2. Save envelope

```json
{
	"saveVersion": "2.1",
	"appVersion": "0.7.0",
	"timestamp": 1765500000000,
	"gameState": { "...": "..." }
}
```

- `saveVersion` describes the save format alone. It is separate from the
  app's semver, which semantic-release bumps on every release whether or
  not the save changed. The build carries its own `SAVE_VERSION` constant.
- `appVersion` is informational: it records which build wrote the save, and
  helps with bug reports.
- An existing save with `version: '0.2.0'` and no `saveVersion` is treated
  as **1.0**.

### 3. Minor path: a schema with defaults

- One zod schema for the current `gameState`, with `.default()` on every
  field. It replaces `validateSaveData` and the falsy-fallback defaults in
  `loadFromGameState`. Missing fields take their default. Present fields
  are type-checked.
- **Unknown fields are kept.** The loader holds any field it doesn't
  recognise in an `extra` bag and writes it back on save. Without this, an
  older build would delete newer fields on autosave, because `toGameState()`
  writes only known fields.
- A minor bump takes no backup and shows no notice. Hard rule 2 still
  holds: every new field gets a test that loads a save without it and sees
  the default.

### 4. Major path: migration steps

```ts
// Each step is pure, takes raw JSON, and is never edited once shipped.
const migrations: Record<number, (save: unknown) => unknown> = {
	1: v1ToV2, // e.g. rename legacy stat keys (ledger #2)
	2: v2ToV3
};
```

The order on load:

1. Parse the envelope.
2. While the save's major is below the build's major, back up the save,
   then apply `migrations[major]`. The step's result is `N+1.0`.
3. Validate with the current schema (§3).
4. Hydrate `Game`.

- **Backup** (§6) is taken from the raw save before each step changes
  anything.
- **On success**: show a one-time notice. Draft: "Your save was converted
  from version 1 to version 2. The old save was kept (Settings → Saves)."
  The operator writes the final text.
- **On failure** (a step throws, or validation fails):
  - don't write anything, and leave the original save untouched
  - don't autosave over it
  - show an error with an **Export save** button, so the player can send
    it in

### 5. A save from a newer major

If the save's major is above the build's (a cached old build, or a rollback
past a migration), the build can't understand it and must not write it.

- Don't load it, and don't autosave over it.
- Show: "This save is from a newer version of TomeClicker. Reload to
  update."
- If a backup of the build's own major exists (§6), offer to play that
  instead. That happens only by the player's explicit choice, and the
  newer save stays untouched.

### 6. Backups and retention (operator, 2026-12-12)

- Backups live in `localStorage` as `tomeclicker_save_backup_{version}_{timestamp}`.
- **Taken** before every major migration (the unmigrated save). The doc
  also proposes taking one on each minor bump of the current major, so
  "every version of the current major" exists (see Open questions).
- **Kept**:
  - the newest backup of **every previous major**, so the player always has
    a v1, a v2, and so on
  - the **3 most recent** backups of the current major
  - anything else is pruned after a successful save

  Example on a v3 save: v1, v2, and three v3.x backups.

### 7. Backups in Settings

Settings → Saves lists the backups with their version, date and app
version. Each has two actions:

- **Export**: a JSON download, the same format as the existing export.
- **Restore**: makes the backup the live save, then reloads, which runs the
  migrations again. Restoring a backup from an older major therefore
  converts it again, producing a fresh backup.

### 8. Hard reset keeps backups (operator, 2026-12-12)

`clearSave()` removes only the live save and game keys. It keeps the
backups (`tomeclicker_save_backup_*`) and `tomeclicker_config`. A separate
"delete backups" button removes them. A player who resets by mistake can
then recover.

### 9. The first migration: 1.0 → 2.0

Ships in a minor app release (operator, 2026-12-11) and clears the
[ledger](../SAVE-MIGRATIONS.md):

| Ledger | Fix                                                                                                    | Kind                    |
| ------ | ------------------------------------------------------------------------------------------------------ | ----------------------- |
| #1     | This doc's machinery                                                                                   | —                       |
| #2     | Rename the legacy stat keys once, then delete the inline aliasing                                      | Major (`v1ToV2`)        |
| #3     | Falsy-fallback defaults become schema defaults                                                         | Absorbed by §3          |
| #4     | `seenNotes`                                                                                            | Field in 2.0, or a 2.1  |
| —      | Adventure state (0005–0008): defeat counts, item mastery, zone progress, map pieces, `adventureViewed` | Minor bumps as it lands |

The first migration also proves the backup and notice path on real player
saves before 1.0.

## Alternatives considered

| Option                                       | Pros                           | Cons                                                                     | Why not                                         |
| -------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------- |
| Defaults only, no version (today's approach) | Nothing new to build           | Can't express a rename; aliasing stays forever (ledger #2)               | No path for breaking changes                    |
| A single integer, bumped on every change     | One mechanism                  | Every new field needs a migration; an older build can't tell what's safe | `MAJOR.MINOR` says what's compatible            |
| Drop unknown fields (today's behavior)       | Simpler types                  | An older build destroys newer data on autosave                           | Silent data loss                                |
| Backups in cookies                           | Survive `localStorage.clear()` | About 4 KB per cookie, sent on every request; the backend is deprecated  | §8 protects backups from a reset more cheaply   |
| Load a newer-major save best-effort          | Never locks a player out       | Can't interpret moved or renamed fields; writing it corrupts the save    | Refuse to write, offer the matching backup (§5) |
| Keep only the last N backups                 | Simplest                       | A long-lived save loses every pre-migration copy                         | The operator wants one per major                |

## Rollout & verification

1. **Machinery, no behavior change.** Add the envelope with `saveVersion`,
   the schema with defaults, the `extra` bag, an empty `migrations` map,
   backups with retention, and `clearSave` scoping. Tests:
   - a current save round-trips unchanged
   - a save with a missing field loads with its default
   - a newer-minor save: unknown fields survive load → save, and the
     version stays at the newer minor
   - a legacy `version: '0.2.0'` save loads as 1.0
   - a newer-major save is not loaded and not overwritten
   - retention keeps one backup per previous major and the 3 newest of the
     current major
2. **Fixtures.** Real exported saves from current builds go into
   `tests/fixtures/saves/`, one per meaningful shape. These include a
   legacy one with `dexterity`/`intelligence`/`wisdom` stat keys. Every
   fixture must load through the whole chain into a valid current state.
   Fixtures are never deleted.
3. **Failure path.** A test: a throwing migration leaves the stored save
   unchanged and reports an error.
4. **First migration, 1.0 → 2.0** (§9). A playtest on a Pages preview with
   the operator's real save: the notice appears, the backup is listed, and
   restore works.
5. **Ledger.** Remove each entry in the commit that resolves it.

To roll back, a release that reverts the code is enough for a minor bump,
because an older build keeps the newer fields. A major step can't be undone
by reverting the code, so the backup is the rollback (§5, §7).

## Open questions

- **Backups on minor bumps.** Should the game take a backup when a save
  moves from 2.0 to 2.1, to keep "every version of the current major", or
  only before major migrations? Minor bumps are lossless, so the 3 newest
  might be enough.
- **Notice text** (the operator's), and where it appears: a toast, or a
  StoryModal-style dialog.
- **Exports include unknown fields?** Probably yes, for round-trip fidelity.
- **Retiring a field.** Should an unused field stay in `extra` (a minor
  change, never reuse the key), or should removing it be a major change? I
  suggest the former.
