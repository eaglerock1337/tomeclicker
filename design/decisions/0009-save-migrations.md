# 0009: Save format versioning and migrations

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12, real-save playtest passed 2026-12-13)
- **Date**: 2026-12-12
- **Scope**: `src/lib/managers/save-manager.ts`, `save-migrations.ts`, `save-schema.ts`,
  `Game.loadFromGameState` and `toGameState` in `src/lib/game.ts`, `tests/fixtures/saves/`,
  [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md), and the ROADMAP. Profiles and scheduled backups are
  in [0010](0010-profiles-and-backups.md).

## Context

Hard rule 2 makes saves a contract, but before this nothing enforced it: `SaveManager` wrote a
hardcoded `version: '0.2.0'` never read back; `loadFromGameState` filled missing fields ad hoc and
renamed stats inline on every load (ledger #1–#3); a field the running build didn't know was lost
on the next autosave; `clearSave()` called `localStorage.clear()`, deleting everything on the
origin. Adventure ([0005](0005-adventure-mode.md)–[0008](0008-quests.md)) adds a lot of saved
state, so the operator wanted this pipeline first.

**Operator's requirements (2026-12-12):**

1. Adding a field is trivial: it gets a default, old saves load with it, older builds don't break on it.
2. A breaking change converts the save automatically, keeps the old one, and tells the player.
3. The version is `MAJOR.MINOR`, so a save shows what it contains.
4. Saves store progress, not upgrade definitions.
5. The live save keeps autosaving every 15 s.

## Goals / Non-goals

- Goal: adding a saved field is a default, a minor bump, a changelog line and a test. No migration.
- Goal: a breaking change is an ordered, tested, pure conversion step, with the old save kept.
- Goal: no path silently destroys data: not a failed migration, not an older build, not a hard reset.
- Non-goal: profiles, scheduled backups, backups on disk (0010), cloud saves.

## Prior art

A version number plus ordered upgrade steps is the standard pattern for persisted client state
(IndexedDB's `onupgradeneeded`, redux-persist's numbered `migrate` map). As far as I know,
Antimatter Dimensions applies numbered patches in order (not checked against its source).

## Decision

### 1. Save version: `MAJOR.MINOR` (operator, 2026-12-12)

| Change       | Examples                                                | Bump              | What you write                                                 |
| ------------ | ------------------------------------------------------- | ----------------- | -------------------------------------------------------------- |
| **Additive** | A new setting, a new map of counts, a new upgrade id    | Minor (2.0 → 2.1) | A default in the schema, a changelog line, and a test          |
| **Breaking** | Rename, retype or move a field, or change what it means | Major (2.x → 3.0) | A migration step, a fixture save, a changelog line, and a test |

Rule: if an older save given only the defaults is still correct, the change is additive;
otherwise breaking.

- **Major** decides compatibility. A build plays any save with its own major and migrates older
  majors (§4).
- **Minor** tells a person or tool what the save contains (a 2.1 save has fields a 2.0 build
  doesn't know). The compatibility rule doesn't depend on it, since unknown fields are always kept.
- No patch number: a change that doesn't alter the save's shape bumps nothing.

**Across builds:**

- A newer build, older minor (2.1 build, 2.0 save): missing fields take defaults; the next save writes 2.1.
- An older build, newer minor (2.0 build, 2.1 save): unknown fields are kept (§3) and the save
  **stays 2.1**. A build writes the higher of its own minor and the save's.

**Additive rules** (a reviewer checks): only add fields; every new field has a default; never
reuse a removed field's name. A retired field is simply no longer read; it stays in old saves as
an unknown field.

**Enforcement**: a snapshot test of the schema's field names fails when a field is added or
removed without a `SAVE_VERSION` bump and a changelog entry.

### 2. Save envelope and the format changelog

```json
{
	"saveVersion": "2.1",
	"appVersion": "0.7.0",
	"timestamp": 1765500000000,
	"migrations": [
		{ "from": "1.0", "to": "2.0", "at": "<timestamp>", "appVersion": "<app version>" }
	],
	"gameState": { "...": "..." }
}
```

- `SAVE_VERSION` is a build constant, separate from the app's semver (which semantic-release
  bumps every release). `appVersion` is informational, for bug reports.
- `migrations` records the save's own history; each migration step appends one entry (see §4).
- An existing save with `version: '0.2.0'` and no `saveVersion` is **1.0**.
- **The format changelog** is a short table in [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md): each
  save version, the fields it added or the migration it ran, and the app release that shipped
  it. The snapshot test keeps it honest.

### 3. Loading: defaults in, unknown fields kept

- One zod schema for `gameState` with `.default()` on every field replaces `validateSaveData` and
  the falsy-fallback defaults. Missing fields take their default; present fields are type-checked.
- **Unknown fields are kept** in the envelope's `extra` bag, written back on every save and
  included in exports. A save from a newer build with the same `saveVersion` survives being played
  on an older one; when a later build learns a field, it picks it back up from `extra`.
- **The unknown-value policy follows the version** (operator, 2026-12-13). Within a major, any
  value the build doesn't recognize is kept and written back verbatim, and the save keeps the
  higher minor: unknown `gameState` fields, unknown top-level envelope fields, and unknown ids
  inside known maps (upgrades, actions, story entries). A known id's value wins and ids are never
  duplicated. **A major migration clears every unknown value**, so a field or id can be properly
  deleted in a major: `v1ToV2` drops `extra`, unknown envelope fields, and ids 2.0 doesn't know,
  using a frozen snapshot (`V2_KNOWN`). Every future `vNToVN+1` follows the same rule (ledger #6).
- A save with no `exp` or `lifetimeExp` is rejected rather than defaulted: defaulting would load
  a blank game, and the next autosave would overwrite the player's real save.

### 4. Breaking changes: migration steps

```ts
// Each step is pure, takes raw JSON, and is never edited once shipped.
// Keyed by the major version the step starts from.
const migrations: Record<number, (save: unknown) => unknown> = {
	1: v1ToV2, // 1.x → 2.0: slim upgrades and actions, rename legacy stats
	2: v2ToV3
};
```

Order on load: parse the envelope; if the save's major is below the build's, copy the raw save to
`tomeclicker_save_premigration_v{major}` and apply the steps in order (each result is `N+1.0`);
validate with the schema (§3); hydrate `Game`.

- **The pre-migration copy** is one slot per old major, written after the conversion succeeds and
  **write-once** (never replaced, so nothing later can overwrite the original). It survives until
  a hard reset. 0010's scheduled backups build on it.
- **On success** (operator, 2026-12-13): no conversion notice yet; its text waits for the
  profiles and settings work (0010). Instead the envelope's `migrations` list
  (`{ from, to, at, appVersion }`) records each step, and **Settings shows it**
  read-only: the save version, the migration history, and whether a
  pre-migration copy exists (by key name). **Draft notice text (open, the
  operator's to write)**: "Your save was converted to a new format. The old save
  was kept."
- **On failure** (a step throws, or validation fails): write nothing, leave the original save
  untouched, don't autosave over it, and show an error with an **Export save** button.
- A load that fails (corrupt JSON, failed validation, a failed step, a newer major) **pauses
  saving**: nothing writes the live save key until a successful import or a hard reset. Export
  save then returns the stored string as it was, not the blank game that replaced it. The game
  opens on Settings, since a blank game may not have the nav unlocked yet. If the game throws
  while hydrating an import, saving is paused too.
- **Imports write no pre-migration copy**: the imported file is already the player's backup, and a
  junk file must not replace the real copy.

### 5. A save from a newer major

A newer **minor** is fine (§1). If the save's **major** is greater than the build's (a cached old
build, or a rollback past a migration), the build can't interpret it and must not write it: don't
load it, don't autosave over it, show "This save is from a newer version of TomeClicker. Reload to
update." (The planned offer to play the matching pre-migration copy is not built.)

### 6. Hard reset covers every version

`clearSave()` removes every version of the save: the v2 key, every older live key and all
`premigration_v*` copies (operator, 2026-12-13, second round; it first kept the copies). Only
`tomeclicker_config` stays (and tips still reset). Removing only the v2 key would let the next
load convert the old save again and resurrect pre-reset progress. A separate **Reset settings**
button clears only `tomeclicker_config` and applies defaults. Each has its own confirm. Nothing
calls `localStorage.clear()` (a test enforces this). Backups of old versions are to be files (0010).

### 7. Slim saves: store progress, not definitions

A fresh save was about 8.8 KB (measured 2026-12-12): `upgrades` 5.9, `studyingActions` 1.3,
`story` 0.7, `meditationActions` 0.3. Each upgrade and action was saved as its full definition,
though `migrateUpgrades` already discarded those on load. **The save stores only progress**:
`{ "click-power": 3 }` for upgrades (ids at level 0 left out) and each action's level and
progress. The game supplies the rest from config, so balance changes in YAML apply to existing
saves with no migration (hard rule 3).

### 8. The first migration: 1.0 → 2.0

Shipped in a minor app release (operator, 2026-12-11), clearing the [ledger](../SAVE-MIGRATIONS.md):

| Ledger | Fix                                                                                                    | Kind                                  |
| ------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| #1     | This doc's machinery                                                                                   | —                                     |
| —      | Slim upgrades and idle actions to progress only (§7)                                                   | Major (`v1ToV2`)                      |
| #5     | Rename the pre-rebrand study action ids once, then delete the remap map                                | Major (`v1ToV2`)                      |
| #2     | Rename the legacy stat keys once, then delete the inline aliasing                                      | Major (`v1ToV2`)                      |
| #3     | Falsy-fallback defaults become schema defaults                                                         | Absorbed by §3                        |
| #4     | `seenNotes`                                                                                            | A field defaulting to `[]` in 2.0     |
| —      | Adventure state (0005–0008): defeat counts, item mastery, zone progress, map pieces, `adventureViewed` | Minor bumps (2.1, 2.2, …) as it lands |

Also in 2.0 (operator, 2026-12-13): `playTimeMs` counts active play only (real elapsed time per
tick, capped per tick so a backgrounded tab's gap and offline time don't count); the derived
`clickMultiplier`, `idleExpRate` (the load always recalculates it) and the crit fields
`critChance`, `critDamage`, `studyingCritChance` are dropped by `dropDerived`; `adventureViewed`
isn't needed ([0003](0003-ui-cue-vocabulary.md) replaced it with `Game.nextGoal()`); the unused
`STUDYING_CRIT_MULTIPLIER` constant and `crit.studyingMultiplier` key are deleted; the
upgrade-level rescale ([0015](0015-early-upgrade-structure.md)) ships in the same release.

`v1ToV2` is a list of small named sub-steps (`slimUpgrades`, `renameStats`, `remapActionIds`,
`slimActions`, `dropDerived`), so the rescale slots in right after `slimUpgrades`, where levels
are plain numbers. A present-but-wrong-type section (`upgrades`, `stats`, either actions map), or
a missing `name` or `upgrades`, throws so the load locks. Nulls count as absent (as the old
loader treated them), and a level of 0 becomes 1. The first migration also proves the conversion
path on real player saves.

### A live key per major (lead decision 2026-12-13, accepted by the operator 2026-12-14)

Review found a total-loss path in a single key: a 2.x build migrates `tomeclicker_save`; an older
1.x build on the same origin (Pages restoring main when a preview ends, another preview PR, a
prod rollback, a cached `index.html`) rejects the 2.0 envelope, starts blank, and its 15 s
autosave writes a blank 1.0 save over the key, which the next 2.x load would migrate and copy over
`premigration_v1` too.

So **2.0 lives under a new key, `tomeclicker_save_v2`**, and a 2.x build never writes or deletes
`tomeclicker_save` except on a hard reset:

- Load order: the v2 key if present; otherwise the 1.0 key, converted in memory, then the v2 key
  is written once the game has loaded it. The 1.0 key is not touched.
- An older build finds its own intact (stale, never blank) 1.0 save and can't see the v2 key. The
  untouched 1.0 key is effectively the pre-migration copy; the `premigration_v{major}` slot is a
  safety net on top.
- Settings' save-format card shows the live key and whether an older save is present.
- Deploy hazard: any pre-2.0 build served on the same origin plays the old 1.0 save, and what it
  earns there never reaches 2.0.

Rejected: defaults only with no version (can't express a rename); a major-only integer (the save
wouldn't say which fields it carries); a patch number (no shape change, no version); full
definitions in the save (dead weight and stale balance); bumping on every change (additive would
need a migration); dropping unknown fields (an older build destroys newer data on autosave);
loading a newer major best-effort (writing it corrupts the save).

## Rollout & verification

1. **Machinery, no behavior change**: envelope, `SAVE_VERSION`, schema with defaults, the `extra`
   bag, the `migrations` map, the pre-migration copy, `clearSave` scoping. Tests: a current save
   round-trips unchanged; a missing field loads its default; an unknown field survives load →
   save → export; a legacy `version: '0.2.0'` save loads as 1.0; a newer-minor save keeps its
   unknown fields and minor; a newer-major save is neither loaded nor overwritten; the schema
   snapshot fails on an unversioned field change; a hard reset removes every save version and keeps config.
2. **Fixtures**: real exported saves in `tests/fixtures/saves/`, one per meaningful shape,
   including a legacy one with `dexterity`/`intelligence`/`wisdom` stat keys. Every fixture must
   load through the whole chain into a valid current state. Fixtures are never deleted.
3. **Failure path**: a throwing migration leaves the stored save unchanged and reports an error.
4. **First migration**: playtested on a Pages preview with the operator's real save (passed 2026-12-13).
5. **Ledger**: remove each entry in the commit that resolves it.

Rollback: reverting the code is enough for an additive change (older builds keep the new fields).
A breaking step can't be undone by reverting, so the pre-migration copy is the rollback.

## Open questions

- **Notice text** (the operator's), and whether it is a toast or a StoryModal-style dialog.
  Deferred to the profiles and settings work.
- **Where the format changelog lives**: SAVE-MIGRATIONS.md has a "Save format reference"
  documenting 1.0 field by field and sketching 2.0. Should a player-facing page come later (for
  example in Notes, 0004)?

## Fresh start at 0.100.0 (operator, 2026-12-29)

Not designed or built. The operator wants to tell every player of an earlier version to reset, with a notice after the update that
either strongly recommends it or forces it. In return they get a **one-time credit** for how far they had got, perhaps in KP, as
a reward for playing the very early version. A large credit is paid out over time, so nobody opens KP with 500 in hand.

Proposed (staffy-boi):

- **Force it.** Then no old save needs supporting past zone 2's early opening. The notice offers the old save as an export first.
- **Base the credit on retreats made and bosses beaten**, which the save records.
- **Pay it as bonus KP at each of the new save's first retreats** until it runs out, so KP opens when it normally does.
- The envelope's `firstVersion` tells a new save from an old one. An imported old save takes the same path, and must not be
  a way to claim the credit twice.

Dropping saved data needs his approval of the final design ([policy](../SAVE-MIGRATIONS.md)), and a test that loads an old save.
