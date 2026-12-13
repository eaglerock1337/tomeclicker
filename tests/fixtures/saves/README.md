# Save fixtures

Every `*.json` here is loaded through the whole migration chain by
`tests/unit/save-fixtures.test.ts` (design 0009). **Never delete a fixture.**
Add one per meaningful save shape.

| File                           | Origin        | Shape                                                                |
| ------------------------------ | ------------- | -------------------------------------------------------------------- |
| `save-level-2.json`            | real export   | 1.0 save at level 2                                                  |
| `save-level-3.json`            | real export   | 1.0 save at level 3                                                  |
| `save-adventure-unlocked.json` | real export   | 1.0 save just before adventure, with every stat trained              |
| `save-synthetic-legacy.json`   | **synthetic** | Hand-built from `save-level-3.json`, not a player export (see below) |

## `save-synthetic-legacy.json` is synthetic

No real player export carries the oldest shapes any more, so this one was
built by hand from `save-level-3.json`. It covers what the 1.0 → 2.0
migration must still handle:

- stat keys `dexterity`, `intelligence`, `wisdom` (and their `…Exp` values),
  where `intelligence`/`wisdom` also name the magic stats (ledger #2)
- pre-rebrand study action ids (`practice-ruminate`, `train-strength`, …),
  with one action absent entirely (ledger #5)
- no `story`, `adventureUnlockAttempted`, `nameChangeUnlocked` or `nameChanged`
- an upgrade id the current build no longer has (`removed-upgrade`)

`tests/fixtures/save-expected/<fixture>.json` holds the game state each
fixture must restore. They were generated with the 1.0 loader before the
migration existed, so a match proves 2.0 loads the same game.
