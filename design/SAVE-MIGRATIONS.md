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

## Ledger

Add an entry whenever you choose a workaround over changing the save shape.
Remove it in the commit whose migration resolves it.

Each entry gives:

- **Where**: file and function.
- **Workaround**: what the code does instead of changing the save.
- **Migration fix**: what the migration would change.

### 1. No versioned migration pipeline

- **Where**: `src/lib/managers/save-manager.ts` (`CURRENT_VERSION`,
  `importSave`) and `src/lib/game.ts` (`loadFromGameState`).
- **Workaround**: `CURRENT_VERSION` is hardcoded to `'0.2.0'` and never read
  back on load. Instead of stepping through versions, `loadFromGameState`
  fills in missing fields with defaults (`||`/`??`) and merges upgrades and
  actions by id.
- **Migration fix**: a schema version number, plus an ordered list of
  `vN → vN+1` steps run on load. Each step gets a fixture save and a test.
  Keep a backup of the pre-migration save (see ROADMAP).

### 2. Legacy stat names aliased inline

- **Where**: `src/lib/game.ts`, `loadFromGameState` (the `migratedStats`
  block).
- **Workaround**: old names are mapped on every load
  (`dexterity→agility`, `intelligence→willpower`, `wisdom→endurance`), with
  `as any` casts. Old `intelligence`/`wisdom` keys are ambiguous: they now
  name the magic stats too, so in a legacy save they fill both the physical
  stat and the magic one.
- **Migration fix**: rename the keys once, in a versioned step. Then delete
  the aliasing, the casts and the ambiguity.

### 3. Falsy defaults treat 0 as missing

- **Where**: `src/lib/game.ts`, `loadFromGameState` (`state.level || 1`,
  `state.critDamage || 1.5`, and similar).
- **Workaround**: `||` stands in for a schema with required fields. Today
  that's harmless, because none of these fields is legitimately 0.
- **Migration fix**: with versioned saves the fields are always present.
  Drop the defaults, or switch to `??`.

### 4. Notes have no read/unread state

- **Where**: the Notes view ([0004](decisions/0004-notes-page.md)), once built.
- **Workaround**: which topics show is derived from current game state on
  every load, so nothing about Notes is saved, and there is no "new note"
  cue.
- **Migration fix**: persist the ids of notes the player has seen
  (`seenNotes`), then add a blue "new note" cue (0003) to the nav button.
