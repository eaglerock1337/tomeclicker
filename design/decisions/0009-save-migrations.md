# 0009: Save format versioning and migrations

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12, real-save playtest passed 2026-12-13)
- **Date**: 2026-12-12
- **Scope**: `src/lib/managers/save-manager.ts`, `Game.loadFromGameState`
  and `toGameState` in `src/lib/game.ts`, a new save schema module, a
  conversion notice, `tests/fixtures/saves/`,
  [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md), and the ROADMAP. Profiles
  and scheduled backups are in [0010](0010-profiles-and-backups.md).

## Context

Hard rule 2 makes saves a contract, but nothing enforces it yet:

- `SaveManager` writes `version: '0.2.0'`. It's hardcoded, looks like
  semver, and is never read back.
- `loadFromGameState` fills missing fields ad hoc with `||` and `??`, and
  renames stats inline on every load (ledger #1–#3).
- A field the running build doesn't know is lost on the next autosave,
  because `toGameState()` writes only the fields it knows.
- `clearSave()` calls `localStorage.clear()`, which deletes everything on
  the origin.

Adventure ([0005](0005-adventure-mode.md)–[0008](0008-quests.md)) adds a
lot of saved state, so the operator wants this pipeline built first
([0009](0009-save-migrations.md)).

**Operator's requirements (2026-12-12):**

1. Adding a field is trivial. It gets a default, old saves load with it,
   and older builds don't break on it.
2. A breaking change converts the save automatically, keeps the old one,
   and tells the player.
3. The version is `MAJOR.MINOR`, so a save shows what it contains (a 2.1
   save has fields 2.0 doesn't).
4. Saves store progress, not upgrade definitions.
5. The live save keeps autosaving every 15 s, as today.

## Goals / Non-goals

- Goal: adding a saved field is a default, a minor bump, a changelog line
  and a test. No migration.
- Goal: a breaking change is an ordered, tested, pure conversion step, with
  the old save kept.
- Goal: no path silently destroys data: not a failed migration, not an
  older build, not a hard reset.
- Non-goal: profiles, scheduled backups, and backups on disk (0010).
- Non-goal: cloud saves.

## Prior art

- **A version number plus ordered upgrade steps** is the standard pattern
  for persisted client state. Examples are IndexedDB's `onupgradeneeded`,
  which steps from `oldVersion` to `newVersion` (MDN), and redux-persist's
  numbered `migrate` map.
- **AD**: as far as I know, Antimatter Dimensions' save code applies
  numbered patches in order. This hasn't been checked against its source.

## Decision

### 1. Save version: `MAJOR.MINOR` (operator, 2026-12-12)

| Change       | Examples                                                | Bump              | What you write                                                 |
| ------------ | ------------------------------------------------------- | ----------------- | -------------------------------------------------------------- |
| **Additive** | A new setting, a new map of counts, a new upgrade id    | Minor (2.0 → 2.1) | A default in the schema, a changelog line, and a test          |
| **Breaking** | Rename, retype or move a field, or change what it means | Major (2.x → 3.0) | A migration step, a fixture save, a changelog line, and a test |

The rule for deciding: if an older save given only the defaults is still
correct, the change is additive. Otherwise it is breaking.

**What each number is for:**

- **Major** decides compatibility. A build plays any save with its own
  major, and migrates older majors (§4).
- **Minor** is for managing saves. It tells a person, or a tool, what the
  save contains. A 2.1 save has fields that a 2.0 build doesn't know. The
  compatibility rule in §3 doesn't depend on it, since unknown fields are
  always kept. That makes the minor number safe to have and cheap to
  maintain.
- There is no patch number. A change that doesn't alter the save's shape
  doesn't bump anything.

**Bumps across builds:**

- **A newer build, older minor** (a 2.1 build loads a 2.0 save): missing
  fields take their defaults, and the next save writes 2.1.
- **An older build, newer minor** (a 2.0 build loads a 2.1 save): unknown
  fields are kept (§3), and the save **stays 2.1**. A build writes the
  higher of its own minor and the save's, so a save never claims to be
  older than its contents.

**Additive rules**, which a reviewer checks:

- only add fields
- every new field has a default
- never reuse a removed field's name

A retired field is simply no longer read. It stays in old saves as an
unknown field.

**Enforcement**: a snapshot test of the schema's field names fails when a
field is added or removed without a `SAVE_VERSION` bump and a changelog
entry.

### 2. Save envelope and the format changelog

```json
{
	"saveVersion": "2.1",
	"appVersion": "0.7.0",
	"timestamp": 1765500000000,
	"gameState": { "...": "..." }
}
```

- The build has a `SAVE_VERSION` constant. It is separate from the app's
  semver, which semantic-release bumps on every release whether or not the
  save changed.
- `appVersion` is informational: it records which build wrote the save, and
  helps with bug reports.
- An existing save with `version: '0.2.0'` and no `saveVersion` is
  **1.0**.
- **The format changelog** is a short table in
  [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md): each save version, the
  fields it added or the migration it ran, and the app release that
  shipped it. It documents the save system cheaply, at one line per bump,
  and the snapshot test keeps it honest.

### 3. Loading: defaults in, unknown fields kept

- One zod schema for `gameState` with `.default()` on every field. It
  replaces `validateSaveData` and the falsy-fallback defaults. Missing
  fields take their default. Present fields are type-checked.
- **Unknown fields are kept.** Fields the schema doesn't know go into an
  `extra` bag, are written back on every save, and are included in exports.
  So a save written by a newer build with the same `saveVersion` survives
  being played on an older build, and the player can go back to the newer
  build without losing anything.

### 4. Breaking changes: migration steps

```ts
// Each step is pure, takes raw JSON, and is never edited once shipped.
// Keyed by the major version the step starts from.
const migrations: Record<number, (save: unknown) => unknown> = {
	1: v1ToV2, // 1.x → 2.0: slim upgrades and actions, rename legacy stats
	2: v2ToV3
};
```

The order on load:

1. Parse the envelope.
2. If the save's major is below the build's:
   1. Copy the raw save to `tomeclicker_save_premigration_v{major}`.
   2. Apply the steps in order. Each step's result is `N+1.0`.
3. Validate with the schema (§3).
4. Hydrate `Game`.

- **The pre-migration copy** is one slot per old major, so the newest
  copy of v1, of v2, and so on. It is the minimum safety net needed to ship
  migrations at all. 0010's scheduled backups build on it later.
- **On success**: show a one-time notice. Draft: "Your save was converted
  to a new format. The old save was kept." The operator writes the final
  text.
- **On failure** (a step throws, or validation fails):
  - don't write anything, and leave the original save untouched
  - don't autosave over it
  - show an error with an **Export save** button, so the player can send
    it in

### 5. A save from a newer major

A newer **minor** is fine (§1). If the save's **major** is greater than the
build's (a cached old build, or a rollback past a migration), the build
can't interpret the save and must not write it:

- don't load it, and don't autosave over it
- show "This save is from a newer version of TomeClicker. Reload to
  update."
- if a pre-migration copy matching the build's major exists, offer to play
  it, but only by the player's explicit choice

### 6. Hard reset is scoped

`clearSave()` removes every version of the save: the live key, the older
majors' live keys and the pre-migration copies (second-round decision 4,
2026-12-13; it originally kept the copies). It keeps only
`tomeclicker_config`.

### 7. Slim saves: store progress, not definitions

Today a fresh save is about 8.8 KB (measured 2026-12-12):

- `upgrades`: 5.9 KB
- `studyingActions`: 1.3 KB
- `story`: 0.7 KB
- `meditationActions`: 0.3 KB

Each upgrade and action is saved as its full definition (name,
description, cost curve), even though `migrateUpgrades` already throws
those away on load and uses the current YAML. **The save stores only
progress**, such as `{ "click-power": 3 }` for upgrades and each action's
level and progress. The game supplies everything else from config. This
also makes balance changes in YAML apply to existing saves with no
migration (hard rule 3).

### 8. The first migration: 1.0 → 2.0

Ships in a minor app release (operator, 2026-12-11) and clears the
[ledger](../SAVE-MIGRATIONS.md):

| Ledger | Fix                                                                                                    | Kind                                  |
| ------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| #1     | This doc's machinery                                                                                   | —                                     |
| —      | Slim upgrades and idle actions to progress only (§7)                                                   | Major (`v1ToV2`)                      |
| #5     | Rename the pre-rebrand study action ids once, then delete the remap map                                | Major (`v1ToV2`)                      |
| #2     | Rename the legacy stat keys once, then delete the inline aliasing                                      | Major (`v1ToV2`)                      |
| #3     | Falsy-fallback defaults become schema defaults                                                         | Absorbed by §3                        |
| #4     | `seenNotes`                                                                                            | In 2.0, or 2.1 if it lands later      |
| —      | Adventure state (0005–0008): defeat counts, item mastery, zone progress, map pieces, `adventureViewed` | Minor bumps (2.1, 2.2, …) as it lands |

The first migration also proves the conversion path on real player saves
before 1.0.

## Alternatives considered

| Option                                       | Pros                 | Cons                                                                  | Why not                                          |
| -------------------------------------------- | -------------------- | --------------------------------------------------------------------- | ------------------------------------------------ |
| Defaults only, no version (today's approach) | Nothing new to build | Can't express a rename; aliasing stays forever (ledger #2)            | No path for breaking changes                     |
| A single integer, major only                 | Simplest             | The save doesn't say which fields it carries                          | The operator wants the minor for save management |
| A patch number too                           | Mirrors semver       | A change that leaves the shape alone needs no version                 | §1                                               |
| Keep full definitions in the save            | Self-describing      | About 7 KB of dead weight per save, and stale balance numbers         | §7                                               |
| Bump on every change, additive included      | One mechanism        | Every new field needs a migration                                     | Fails requirement 1                              |
| Drop unknown fields (today's behavior)       | Simpler types        | An older build destroys newer data on autosave                        | Silent data loss                                 |
| Load a newer-version save best-effort        | Never locks out      | Can't interpret moved or renamed fields; writing it corrupts the save | Refuse to write, offer the matching copy (§5)    |

## Rollout & verification

1. **Machinery, no behavior change.** Add the envelope, `SAVE_VERSION = 1`,
   the schema with defaults, the `extra` bag, an empty `migrations` map, the
   pre-migration copy, and `clearSave` scoping. Tests:
   - a current save round-trips unchanged
   - a save with a missing field loads with its default
   - an unknown field survives load → save → export
   - a legacy `version: '0.2.0'` save loads as 1.0
   - a newer-minor save keeps its unknown fields and its minor
   - a newer-major save is neither loaded nor overwritten
   - the schema snapshot fails on an unversioned field change
   - a hard reset leaves the pre-migration copies and config
2. **Fixtures.** Real exported saves go into `tests/fixtures/saves/`, one
   per meaningful shape. These include a legacy one with
   `dexterity`/`intelligence`/`wisdom` stat keys. Every fixture must load
   through the whole chain into a valid current state. Fixtures are never
   deleted.
3. **Failure path.** A test: a throwing migration leaves the stored save
   unchanged and reports an error.
4. **First migration, 1.0 → 2.0** (§8). A playtest on a Pages preview with the
   operator's real save: the notice appears, and the pre-migration copy
   exists.
5. **Ledger.** Remove each entry in the commit that resolves it.

To roll back: reverting the code is enough for an additive change, because
older builds keep the new fields. A breaking step can't be undone by
reverting the code, so the pre-migration copy is the rollback.

## Operator decisions, 2026-12-13

These refine the sections above where they differ.

1. **No conversion notice yet** (changes §4, "On success"). The notice text
   waits for the profiles and settings work ([0010](0010-profiles-and-backups.md)).
   Instead the save records its own history: the envelope has
   `migrations: [{ from, to, at, appVersion }]`, and each step appends one
   entry. **Settings shows it**, read-only: the save version, the migration
   history, and whether a pre-migration copy exists (by key name), so a
   conversion can be checked in the app or in `localStorage`. The failure
   path is unchanged: a visible error with an **Export save** button.
2. **Hard reset is game-only** (§6): it removes the live save and keeps the
   pre-migration copies and `tomeclicker_config`. A separate **Reset
   settings** button clears only `tomeclicker_config` and applies the
   defaults. Each has its own confirm. Nothing calls `localStorage.clear()`.
3. **Everything owed goes into 2.0**, which clears the ledger:
   - §7 slim saves: upgrades are `{ [id]: level }`, actions are progress only
   - the legacy stat renames and the study action id remap happen once, in
     `v1ToV2`, and the inline aliasing and `migrationMap` are deleted
   - falsy defaults are schema defaults, and `seenNotes` is a field
     defaulting to `[]` (the Notes page doesn't exist yet)
   - `playTimeMs` counts active play only: it accumulates real elapsed time
     per tick, capped per tick so a backgrounded tab's timer gap and offline
     time don't count
   - `clickMultiplier` is dropped (derived)
   - `idleExpRate` is dropped too: it is derivable. The load always ends by
     recalculating it from upgrades, level and stats, and nothing reads the
     saved value before then
   - `adventureViewed` is not needed: [0003](0003-ui-cue-vocabulary.md)
     replaced it with `Game.nextGoal()`, derived from save state
4. **A seam for the next migration step.** `v1ToV2` is a list of small named
   sub-steps (`slimUpgrades`, `renameStats`, `remapActionIds`, `slimActions`,
   `dropDerived`), so the upgrade-level rescale planned for the same release
   slots in right after `slimUpgrades`, where levels are plain numbers.
5. The unused `STUDYING_CRIT_MULTIPLIER` constant and its
   `crit.studyingMultiplier` config key are deleted.

**As built**, where 0009 left the detail open:

- A load that fails (corrupt JSON, failed validation, a failed step, a newer
  major) pauses saving: nothing writes the live save key until a successful
  import or a hard reset. Export save then returns the stored string as it
  was, not the blank game that replaced it. The game opens on Settings, since
  a blank game may not have the nav unlocked yet.
- Unknown `gameState` fields go in the envelope's `extra`. When a later build
  learns a field, it picks it back up from `extra`. A new top-level envelope
  field needs a major bump, or goes inside `gameState`.
- An import writes no pre-migration copy: the imported file is already the
  player's backup, and a junk file must not be able to replace the real copy.
- §5's offer to play the matching pre-migration copy is not built. A newer-major
  save is refused and left alone, and the error says to reload.
- In `v1ToV2`, a section that is present but the wrong type (`upgrades`,
  `stats`, either actions map), or a missing `name` or `upgrades`, throws, so
  the load locks. Nulls count as absent, as the old loader treated them, and
  a level of 0 becomes 1.
- If the game throws while hydrating an import, saving is paused too.
- A save with no `exp` or `lifetimeExp` is rejected rather than defaulted:
  defaulting it would load a blank game, and the next autosave would overwrite
  the player's real save.

## Lead decision, 2026-12-13 (accepted by the operator 2026-12-14): a live key per major

Review found a total-loss path in the single-key design. A 2.x build migrates
`tomeclicker_save`. An older 1.x build on the same origin (Pages restoring
main when a preview ends, another preview PR, a prod rollback, a cached
`index.html`) rejects the 2.0 envelope, starts blank, and its 15 s autosave
writes a blank 1.0 save over the key. The next 2.x load then migrated that
blank save and copied it over `premigration_v1` as well.

So **2.0 lives under a new key, `tomeclicker_save_v2`**, and a 2.x build never
writes or deletes `tomeclicker_save` except on a hard reset:

- Load order: the v2 key if present. Otherwise the 1.0 key, converted in
  memory, then the v2 key is written once the game has loaded it. The 1.0 key
  is not touched.
- An older build finds its own intact 1.0 save (stale, never blank) and can't
  see the v2 key.
- The untouched 1.0 key is effectively the pre-migration copy. The
  `premigration_v{major}` slot is kept anyway as a safety net until a hard
  reset. It is written after the conversion
  succeeds and is **write-once**: never replaced, so nothing later can
  overwrite the original.
- A hard reset removes the v2 key, the older live keys and the copies (see
  the second-round decisions), and keeps `tomeclicker_config`. Removing only the v2 key would let the
  next load convert the old save again and resurrect pre-reset progress.
- Settings' save-format card shows the live key and whether an older save is
  present.
- Deploy hazard: any pre-2.0 build served on the same origin now simply plays
  the old 1.0 save, and what it earns there never reaches 2.0.

## Operator decisions, 2026-12-13 (second round)

1. **The crit fields are dropped in 2.0.** `critChance`, `critDamage` and
   `studyingCritChance` are recalculated on load, so `dropDerived` removes them.
2. **The unknown-value policy follows the version.** Within a major, a value
   the build doesn't recognize is kept and written back verbatim, and the
   save keeps the higher minor. That covers unknown `gameState` fields,
   unknown top-level envelope fields, and unknown ids inside known maps
   (upgrades, actions, story entries). A known id's value wins and ids are
   never duplicated. **A major migration clears every unknown value**, so a
   field or id can be properly deleted in a major: `v1ToV2` drops `extra`,
   unknown envelope fields, and ids 2.0 doesn't know, using a frozen
   snapshot (`V2_KNOWN`). Every future `vNToVN+1` follows the same rule.
   This resolves ledger #6, and removes the earlier "new envelope fields need
   a major bump" caveat.
3. **Importing an old save** still writes no copy.
4. **Hard Reset covers every version of the save**: the v2 key, every older
   live key and all `premigration_v*` copies. Only `tomeclicker_config` stays,
   and tips still reset. Backups of old versions are to be files (0010). This
   supersedes the earlier "copy before deleting" and "keeps the copies" wording
   in §6 and the lead decision above.

## Open questions

- **Notice text** (the operator's), and whether it is a toast or a
  StoryModal-style dialog. Deferred to the profiles and settings work
  (2026-12-13 decision 1).
- **Where the changelog lives**: SAVE-MIGRATIONS.md now has a "Save format
  reference" that documents 1.0 field by field and sketches 2.0. Should a
  player-facing page come later (for example in Notes, 0004)?
