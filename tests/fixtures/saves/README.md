# Save fixtures

Every `*.json` here is loaded through the whole migration chain by
`tests/unit/save-fixtures.test.ts` (design 0009). **Never delete a fixture.**
Add one per meaningful save shape.

| File                                     | Origin        | Shape                                                                                   |
| ---------------------------------------- | ------------- | --------------------------------------------------------------------------------------- |
| `save-level-2.json`                      | real export   | 1.0 save at level 2                                                                     |
| `save-level-3.json`                      | real export   | 1.0 save at level 3                                                                     |
| `save-adventure-unlocked.json`           | real export   | 1.0 save just before adventure, with every stat trained                                 |
| `save-synthetic-legacy.json`             | **synthetic** | Hand-built from `save-level-3.json`, not a player export (see below)                    |
| `save-adventure-v22-zone1-midrun.json`   | **generated** | 2.2: zone 1 areas 1-2 played, a run in area 2 at 29 s, AP                               |
| `save-adventure-v22-zone2-reached.json`  | **generated** | 2.2: zone 1 boss beaten, zone 2 area 1 open and selected, no run                        |
| `save-adventure-v21-no-adventure.json`   | **generated** | 2.1: adventure unlocked, no `adventure` section                                         |
| `save-adventure-v23-zone1-midfight.json` | **generated** | 2.3: met enemies, a zone 1 area 1 run mid-fight at 23 s, AP                             |
| `save-v29-zone1-bosses-beaten.json`      | **generated** | 2.9: zone 1 played through, both bosses beaten, so it is owed boss KP                   |
| `save-v29-zone1-no-boss.json`            | **generated** | 2.9: zone 1 area 1 won a few times, no boss met                                         |
| `save-adventure-v24-zone1-area2.json`    | **generated** | 2.4: zone 1 area 1 won 10 times, area 2 twice, a run in area 2 at 40 s, met enemies, AP |

## Generated adventure fixtures

The `save-adventure-v2*` files were produced by playing a seeded `Game`
through its real API (`tests/helpers/adventure-fixtures.ts`, written out by
`GEN_FIXTURES=1 npx vitest run tests/unit/adventure-fixtures-gen.test.ts`),
so every number is one the game itself wrote. They are frozen: regenerating
one to fix a failing test defeats it. Add a fixture per zone as zones land.
They have no golden file (that is 1.0-loader output); `adventure-fixtures.test.ts`
asserts on their contents instead. `npm run perf -- --save <fixture>` can load
them, and `perf/baselines/` holds the baseline for the mid-run one.

The `save-v29-*` files were written the same way by the 2.9 build (the commit
before knowledge), so no current code shaped them. `knowledge.test.ts` reads them.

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
