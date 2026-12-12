# 0014: Headless balance simulator

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: a new `src/lib/sim/` module, `npm run sim`, `src/lib/game.ts`,
  `src/lib/managers/idle-action-manager.ts`, `src/lib/views/practice.svelte`
  (click logic moves out), `src/lib/utils/calculations.ts`,
  `src/lib/constants/game.ts` → YAML ([0002](0002-act-1-progression.md)), tests

## Context

Pacing is checked today by playtests and by gamey-boi's throwaway scripts.
Round 2 of 0002 came from `sim3.py`, which was never committed. So:

- **No reproducible numbers.** Nobody can re-run the 0002 round-2 table.
  The Python copy of the formulas can drift from the TypeScript game, and
  the round-2 idle-speed bug is the kind it can't see.
- **Pacing can't be a test.** A balance change can quietly move adventure
  from 36 to 60 minutes, and nothing fails.
- **0006 is blocked.** The AP rate, the zone and area pacing, and the KP
  and Renown numbers (0012) all need time-to-milestone figures, and so does
  meditation (0013).

How the code runs today (as of 0.6.1):

- `Game` is a plain TypeScript class with no Svelte imports. It ticks every
  `GAME_TICK_RATE` (1000 ms). Persistence goes through `SaveManager`, which
  already no-ops when `localStorage` is missing.
- **Idle actions read `Date.now()` directly** (`idle-action-manager.ts`, ~15
  call sites). Studying crits use `Math.random()`.
- **Click handling lives in the view.** `practice.svelte` `clickMe()` reads
  `getClickValue()` and rolls the crit with `Math.random()` before calling
  `game.addClickExp()`. A headless sim can't click without copying that code.
- Balance numbers are split between `constants/game.ts`, `upgrades.yaml` and
  a few hardcoded factors. Moving them to YAML is 0002's rollout step 1.
- Code imports use the `$lib` alias and load YAML through
  `@rollup/plugin-yaml`, so plain `node` can't run them without Vite.

ROADMAP item 5 holds the decisions so far (operator and gamey-boi,
2026-12-12): v1 scope, a seeded RNG, a golden run, and v2 combat.

## Goals / Non-goals

- Goal: `npm run sim` prints time to each milestone (L2–L5, adventure
  unlock, key upgrades) for a fixed set of player models, in seconds of game
  time, and runs in seconds of wall time.
- Goal: **the sim runs the real game code.** It uses the same `Game`,
  managers, formulas and YAML the browser uses, never a second copy.
- Goal: **pacing targets become tests.** A balance change that moves a
  milestone outside its tolerance fails `npm run validate`.
- Goal: deterministic. One seed gives one exact run, so a regression can
  be replayed.
- Goal: it grows one mechanic at a time: adventure, combat (v2), retreat
  and KP, meditation.
- Non-goal: replacing playtests. The operator's playtest data wins
  (hard rule 5). The sim says where to look.
- Non-goal: a balance optimizer or auto-tuner. It measures; people decide.
- Non-goal: v1 Monte Carlo or percentiles. Those come with combat (v2).
- Non-goal: simulating rendering or browser timer throttling. Background-tab
  behaviour is a separate question (ROADMAP: offline catch-up).

## Prior art

- **gamey-boi's `sim3.py`** (0002 round 2) is the direct precedent:
  per-profile time to milestone. We keep its player profiles and output
  table, and drop the separate copy of the formulas.
- **Incremental-game communities** commonly use spreadsheets and
  "time to next purchase" greedy solvers to model optimal play. This is
  general practice, not a documented spec, and nothing in
  `design/reference/` covers a simulator. Treat it as background, not
  citation.
- **Vitest fake timers** (`vi.useFakeTimers`, `vi.setSystemTime`,
  `vi.advanceTimersByTime`) control `Date.now()` and timers in tests
  (vitest.dev, "Mocking: Dates" and "Timers"). That is one way to drive the
  idle manager without changing it; option B below doesn't need it.

## Decision (proposed; needs the operator's input on the open questions)

### 1. Drive the real `Game` headless, with an injected clock and RNG

- **Clock.** A tiny `Clock` interface (`now(): number`), with `Date.now`
  as the default. `Game` and `IdleActionManager` take it in their
  constructors and replace their `Date.now()` calls with it. The sim passes
  a manual clock it advances itself. This is a mechanical change with no
  behaviour change in the browser.
- **RNG.** One seedable `Rng` (`next(): number` in [0, 1)), with
  `Math.random` as the default and a small seeded PRNG (such as mulberry32)
  for the sim. Every roll goes through it: click crits, studying crits, and
  later combat and drops.
- **Clicks move into `Game`.** `Game.click()` does the crit roll and the
  EXP add, and returns `{ value, isCrit }`. `practice.svelte` calls it and
  keeps only the floats and the hold tip. The sim calls the same method.

### 2. Sim loop

A fixed step (the game tick, 1 s of game time). Each step does three things:

1. advance the clock
2. call the tick
3. apply the player model's actions for that step: clicks at its rate,
   then its purchase policy

No real timers are involved, so a 6-hour idle run is a few hundred thousand
loop iterations. Its wall-time cost is unmeasured; it's checked in rollout
step 2.

### 3. Player models

These start from 0002's round-2 profiles:

| Model                    | Clicks                 | Purchases                  |
| ------------------------ | ---------------------- | -------------------------- |
| Active                   | 5/s                    | greedy, checked every step |
| Casual, watching         | 2/s for 30 min, then 0 | greedy, every step         |
| Idle, watching           | 0                      | greedy, every step         |
| Casual, 10-min check-ins | 2/s while present      | at check-ins only          |
| Idle, 30-min check-ins   | 0                      | at check-ins only          |

**Greedy policy:** buy the affordable action with the shortest payback, or
the next unlock. Keep the right idle action running: study the cheapest
stat below its goal, else Research.

The policy is the most debatable part of any optimal-play sim. Keep it in
one file so gamey-boi can tune it without touching the game.

### 4. Output and tests

- `npm run sim` prints one table per model: minutes to each milestone, the
  longest dead air, and the seed. `--json` emits the same data for
  gamey-boi's analysis.
- **Pacing test**: each model's milestones within ±20% of its target.
- **Golden run**: one fixed seed per model, with recorded milestone times.
  A change that moves them fails until the golden file is updated in the
  same commit. That makes every balance shift visible in review.

### 5. Where the targets come from

The first sim run on real code will almost certainly disagree with the
round-2 table, which came from `sim3.py`. Proposal:

1. Run v1 and report the differences against 0002.
2. The operator reviews them against his playtests. Where the sim is wrong,
   fix the sim. Where the game is wrong, fix the game. Where both are right,
   the targets move.
3. Record the accepted numbers as 0002's targets, and as the golden run.

## Alternatives considered

| Option                                              | Pros                                                                        | Cons                                                                                                                                         | Why not                                                     |
| --------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **A. Real `Game` + injected clock/RNG** (proposed)  | One source of truth; catches integration bugs like round 2's idle-speed bug | Small refactor of `Game`, the idle manager and `practice.svelte`                                                                             | —                                                           |
| B. Re-implement the loop on `calculations.ts` only  | Fastest runs; no changes to `Game`                                          | A second copy of the game logic: unlock rules, idle restarts and the Research fallback live in `Game` and the managers, not in pure formulas | It's `sim3.py` again, just in TypeScript                    |
| C. Real `Game` with Vitest fake timers, no refactor | No production-code change for the clock                                     | Only runs inside Vitest; still needs clicks moved out of the view and an RNG seam                                                            | Worth it as a fallback if the clock refactor is contentious |
| D. Python or a spreadsheet                          | Familiar to the balance workflow                                            | Duplicates formulas, and drifts                                                                                                              | That's how we got here                                      |

**Runner** (separate question):

| Runner                                                                                | Pros                                                                                                             | Cons                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Vitest-hosted** (`vitest run` with a sim config; the report is printed by the test) | No new dependency; `$lib` and YAML resolve through the existing Vite config; the pacing test is an ordinary test | Output goes through the test reporter; CLI flags are awkward                                                                                     |
| `vite-node` script                                                                    | A real CLI; same Vite resolution                                                                                 | vite-node is a Vitest 3 dependency. Whether Vitest 4+ still ships it is **not verified**, and that matters with the Vitest major upgrade pending |
| `tsx` + path mapping + a YAML loader                                                  | A plain Node script                                                                                              | New dependencies and duplicated alias config                                                                                                     |

Leaning Vitest-hosted for v1, because it has no new dependency, and
revisiting once the major upgrades land.

## Rollout & verification

Each step is one PR, `npm run validate` green.

1. **Seams, no behaviour change.**
   - add `Clock` and `Rng`
   - add `Game.click()`, and have `practice.svelte` call it
   - **Coordinate with the runes migration ([0011](0011-svelte-5-runes.md)):**
     `practice.svelte` is touched by both. Land this first, or migrate
     Practice after it.
   - Tests: a seeded RNG replays the same crit sequence; a manual clock
     completes an idle action at exactly its duration; the existing 920
     tests stay green.
   - Playtest: clicking, crits and hold-to-click feel unchanged on a preview.
2. **Sim core plus one model** (Active). Print the table and measure wall
   time. If a full Act I run costs more than ~2 s, the pacing test goes in a
   separate `npm run sim:test`, kept out of the default suite.
3. **All five models + `--json`**, then the comparison report against 0002
   round 2 for the operator (§5).
4. **0002 numbers to YAML** (0002 rollout step 1). The sim confirms the
   move changed nothing: the golden run is identical before and after.
5. **Pacing test + golden run** committed with the accepted targets.
6. **Later, one per mechanic:** adventure structure (0005), combat as
   expected values, then seeded Monte Carlo p50/p90 (0006, v2), retreat and
   KP (0012), meditation (0013).

No save change: the sim never reads or writes saves.

## Open questions

- **Engine choice:** A (inject a clock) or C (fake timers, no
  production change)?
- **Runner:** Vitest-hosted for v1, as proposed?
- **Player models:** keep 0002's five profiles? Should "active" be 5
  clicks/s, or hold-to-click's 5/s plus real taps?
- **Targets:** accept §5 (sim v1 output, reviewed against your playtests,
  becomes the target), with ±20% tolerance?
- **0002 to YAML:** part of sim v1 (step 4) or its own PR?
- Does the sim model the first-run level cap of 5 as the end of Act I, or
  stop at adventure unlock?
