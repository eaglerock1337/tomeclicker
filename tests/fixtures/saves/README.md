# Save fixtures

`tests/unit/save-fixtures.test.ts` loads every `*.json` here. A 1.x or 2.x save opens the
fresh start notice with its credit (design 0028). A 3.0 or later one must load, through the
migration chain once there is one (design 0009). **Never delete a fixture.**
Add one per meaningful save shape.

| File                                     | Origin        | Shape                                                                                          |
| ---------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------- |
| `save-level-2.json`                      | real export   | 1.0 save at level 2                                                                            |
| `save-level-3.json`                      | real export   | 1.0 save at level 3                                                                            |
| `save-adventure-unlocked.json`           | real export   | 1.0 save just before adventure, with every stat trained                                        |
| `save-synthetic-legacy.json`             | **synthetic** | Hand-built from `save-level-3.json`, not a player export (see below)                           |
| `save-adventure-v22-zone1-midrun.json`   | **generated** | 2.2: zone 1 areas 1-2 played, a run in area 2 at 29 s, AP                                      |
| `save-adventure-v22-zone2-reached.json`  | **generated** | 2.2: zone 1 boss beaten, zone 2 area 1 open and selected, no run                               |
| `save-adventure-v21-no-adventure.json`   | **generated** | 2.1: adventure unlocked, no `adventure` section                                                |
| `save-adventure-v23-zone1-midfight.json` | **generated** | 2.3: met enemies, a zone 1 area 1 run mid-fight at 23 s, AP                                    |
| `save-v29-zone1-bosses-beaten.json`      | **generated** | 2.9: zone 1 played through, both bosses beaten, so it is owed boss KP                          |
| `save-v29-zone1-no-boss.json`            | **generated** | 2.9: zone 1 area 1 won a few times, no boss met                                                |
| `save-adventure-v24-zone1-area2.json`    | **generated** | 2.4: zone 1 area 1 won 10 times, area 2 twice, a run in area 2 at 40 s, met enemies, AP        |
| `save-v30-zone1-midrun.json`             | **generated** | 3.0: zone 1 area 1 won 10 times, a run in area 2 mid-fight, auto-retry                         |
| `save-v30-zone1-bosses-beaten.json`      | **converted** | 3.0: `save-v29-zone1-bosses-beaten.json` as 0.70.0 loaded it, with a fresh run at Penn Station |

## Generated adventure fixtures

The `save-adventure-v2*` files were produced by playing a seeded `Game`
through its real API (`tests/helpers/adventure-fixtures.ts`, written out by
`GEN_FIXTURES=1 npx vitest run tests/unit/adventure-fixtures-gen.test.ts`),
so every number is one the game itself wrote. They are frozen: regenerating
one to fix a failing test defeats it. Add a fixture per zone as zones land.
The `save-v29-*` files were written the same way by the 2.9 build. The generator
now writes only the 3.0 one: the older formats came from the builds of their time.

`adventure-fixtures.test.ts` replays the 3.0 run. `npm run perf -- --save <fixture>`
can load a 3.0 fixture. The baselines of the older ones went with the fresh start, since
their saves no longer load: record a new one with `--update-baseline` before comparing.

## `save-synthetic-legacy.json` is synthetic

No real player export carries the oldest shapes any more, so this one was
built by hand from `save-level-3.json`. It covers what the 1.0 → 2.0
migration handled until the fresh start:

- stat keys `dexterity`, `intelligence`, `wisdom` (and their `…Exp` values),
  where `intelligence`/`wisdom` also name the magic stats (ledger #2)
- pre-rebrand study action ids (`practice-ruminate`, `train-strength`, …),
  with one action absent entirely (ledger #5)
- no `story`, `adventureUnlockAttempted`, `nameChangeUnlocked` or `nameChanged`
- an upgrade id the current build no longer has (`removed-upgrade`)
