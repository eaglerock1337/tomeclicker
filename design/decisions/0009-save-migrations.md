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
   Older builds ignore fields they don't know.
2. **Breaking changes convert automatically.** When the save is
   restructured, the game converts it on load. It tells the player the save
   was converted and that the old version was kept. Multiple save slots are
   an option.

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

### 1. Two kinds of change

| Kind         | Examples                                                     | Version bump | What you write                                           |
| ------------ | ------------------------------------------------------------ | ------------ | -------------------------------------------------------- |
| **Additive** | A new field, a new upgrade id, a new map of counts           | No           | A default in the schema, and a test                      |
| **Breaking** | Renaming, retyping or moving a field; changing what it means | Yes (+1)     | A migration step `vN → vN+1`, a fixture save, and a test |

The rule for deciding: if an old save given only the default is still
correct, the change is additive. Otherwise it is breaking.

### 2. Save envelope

```json
{
	"schemaVersion": 2,
	"appVersion": "0.7.0",
	"timestamp": 1765500000000,
	"gameState": { "...": "..." }
}
```

- `schemaVersion` is an integer for the save format alone. It is separate
  from the app's semver, which semantic-release bumps on every release
  whether or not the save changed.
- `appVersion` is informational: it records which build wrote the save, and
  helps with bug reports.
- An existing save with `version: '0.2.0'` and no `schemaVersion` is
  treated as **schema 1**.

### 3. Additive path: a schema with defaults

- One zod schema for the current `gameState`, with `.default()` on every
  field. It replaces `validateSaveData` and the `||`/`??` defaults in
  `loadFromGameState`. Missing fields take their default. Present fields
  are type-checked.
- **Unknown fields are preserved, not dropped.** The loader keeps any field
  it doesn't recognise in an `extra` bag and writes it back on save. This
  makes "older builds ignore new values" safe: an older build can load a
  newer save and autosave over it without deleting the newer data.
- Hard rule 2 still holds: every additive field gets a test that loads a
  save without it and sees the default.

### 4. Breaking path: migration steps

```ts
// Each step is pure, takes raw JSON, and is never edited once shipped.
const migrations: Record<number, (save: unknown) => unknown> = {
	1: v1ToV2, // e.g. rename legacy stat keys (ledger #2)
	2: v2ToV3
};
```

The order on load:

1. Parse the envelope.
2. While `schemaVersion < CURRENT`, apply `migrations[schemaVersion]`.
3. Validate with the current schema (§3).
4. Hydrate `Game`.

Before step 2 changes anything:

- **Back up** the raw, unmigrated save to
  `tomeclicker_save_backup_v{N}_{timestamp}`. Keep the most recent 3
  backups, and prune older ones.
- **On success**: show a one-time notice. Draft: "Your save was converted
  to a new format. A backup of the old one was kept (Settings → Saves)."
  The operator writes the final text.
- **On failure** (a step throws, or validation fails):
  - don't write anything, and leave the original save untouched
  - don't autosave over it
  - show an error with an **Export save** button, so the player can send
    it in

### 5. A save from a newer build

If `schemaVersion` is greater than the build's `CURRENT`, the build may be
cached, or the deploy was rolled back.

- Back the save up.
- Load what the build can understand. Unknown fields are kept (§3).
- Warn: "This save is from a newer version of TomeClicker. Reload to
  update."

Because unknown fields are preserved, nothing is lost if the player keeps
playing. The `extra` bag can't fix a renamed field, though. That case is
rare: it needs a rollback past a breaking migration.

### 6. Backups in Settings

Settings → Saves lists the backups with their date and app version. Each
backup has two actions:

- **Export**: a JSON download, the same format as the existing export.
- **Restore**: makes the backup the live save, then reloads, which runs the
  migrations again.

### 7. Hard reset keeps backups

`clearSave()` removes only the live save and game keys, not the backups
(`tomeclicker_save_backup_*`) or `tomeclicker_config`. A separate
"delete backups" button does that. A player who resets by mistake can then
recover.

### 8. The first migration: schema 1 → 2

Ships in a minor release (operator, 2026-12-11) and clears the
[ledger](../SAVE-MIGRATIONS.md):

| Ledger | Fix                                                                                                    | Kind                               |
| ------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------- | --------------------------------- | ------------------------ |
| #1     | This doc's machinery                                                                                   | —                                  |
| #2     | Rename the legacy stat keys once, then delete the inline aliasing                                      | Breaking (`v1ToV2`)                |
| #3     | `                                                                                                      |                                    | ` defaults become schema defaults | Additive, absorbed by §3 |
| #4     | `seenNotes`                                                                                            | Additive                           |
| —      | Adventure state (0005–0008): defeat counts, item mastery, zone progress, map pieces, `adventureViewed` | Additive (empty maps and defaults) |

The first real migration also proves the backup and notice path on real
player saves before 1.0.

## Alternatives considered

| Option                                              | Pros                           | Cons                                                                    | Why not                                        |
| --------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------- |
| Defaults only, no version number (today's approach) | Nothing new to build           | Can't express a rename; aliasing stays forever (ledger #2)              | Fails requirement 2                            |
| Version bump on every change, additive included     | One mechanism                  | Every new field needs a migration and a fixture; slow to iterate on     | Fails requirement 1                            |
| Drop unknown fields (today's behavior)              | Simpler types                  | An older build destroys newer data on autosave                          | Silent data loss                               |
| Backups in cookies                                  | Survive `localStorage.clear()` | About 4 KB per cookie, sent on every request; the backend is deprecated | §7 protects backups from a reset more cheaply  |
| Refuse to load a newer save                         | Strictest                      | Locks out a player whose browser cached an old build                    | Back up, preserve fields and warn instead (§5) |

## Rollout & verification

1. **Machinery, no behavior change.** Add the envelope with
   `schemaVersion`, the schema with defaults, the `extra` bag, an empty
   `migrations` map, backup on migrate, and `clearSave` scoping. Tests:
   - a current save round-trips unchanged
   - a save with a missing field loads with its default
   - an unknown field survives load → save
   - a schema-1 (`version: '0.2.0'`) save loads
2. **Fixtures.** Real exported saves from current builds go into
   `tests/fixtures/saves/`, one per meaningful shape. These include a
   legacy one with `dexterity`/`intelligence`/`wisdom` stat keys. Every
   fixture must load through the whole chain into a valid current state.
   Fixtures are never deleted.
3. **Failure path.** Tests: a throwing migration leaves the stored save
   unchanged and reports an error. A newer-version save loads with a
   warning, and its unknown fields are kept.
4. **First migration, v1 → v2** (§8). A playtest on a Pages preview with
   the operator's real save: the notice appears, the backup is listed, and
   restore works.
5. **Ledger.** Remove each entry in the commit that resolves it.

To roll back, a release that reverts the code is enough for additive
changes, because unknown fields are preserved. A breaking step can't be
undone by reverting the code, so the backup is the rollback.

## Open questions

- **Backup count.** 3? The size is trivial today, but adventure state
  grows the save.
- **Notice text** (the operator's), and where it appears: a toast, or a
  StoryModal-style dialog.
- **Restore UX.** Restore is mainly a safety net for bug reports and
  rollbacks. Does it belong in Settings at all, or only Export?
- **The `extra` bag on export.** Should exported saves include unknown
  fields? Probably yes, for round-trip fidelity.
- **Deleting a field.** Should a field that's no longer used just stay in
  `extra`, or does deleting one count as a breaking change? I suggest the
  former: leave it, never reuse the key.
