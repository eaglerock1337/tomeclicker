# 0014: Headless balance simulator

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12)
- **Date**: 2026-12-12
- **Scope**: a new `src/lib/sim/` module, `npm run sim`, `src/lib/game.ts`, `src/lib/views/practice.svelte`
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
- Code imports use the `#lib` subpath alias (`$lib` before SvelteKit 3) and load YAML through
  `@rollup/plugin-yaml`, so plain `node` can't run them without Vite.

The ROADMAP held the decisions so far (operator and gamey-boi,
2026-12-12): v1 scope, a seeded RNG, a golden run, and v2 combat.

## Goals / Non-goals

- Goal: `npm run sim` prints time to each milestone (L2–L5, adventure
  unlock, key upgrades) for a fixed set of personas, in seconds of game
  time, and runs in seconds of wall time.
- Goal: **the sim runs the real game code.** It uses the same `Game`,
  managers, formulas and YAML the browser uses, never a second copy.
- Goal: **pacing targets can become tests** once the numbers are trusted.
  v1 only reports (targets deferred, §5).
- Goal: prepare for adventure without knowing its implementation: milestones,
  personas, phases, RNG streams and mechanic hooks are all extension points (§3–4).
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
  (vitest.dev, "Mocking: Dates" and "Timers"). This is how the sim drives the
  idle manager without changing it (§1).

## Decision

Operator answers, 2026-12-12: use Vitest for the clock and as the host; run
it in CI on a PR label; start with the five player models, built so more can
be added; targets aren't a concern yet; the sim work does 0002's move to
YAML; cover everything in the game today and prepare for adventure.

### 1. Drive the real `Game` under Vitest fake timers

- **Clock: Vitest fake timers** (`vi.useFakeTimers`, `vi.setSystemTime`,
  `vi.advanceTimersByTime`; vitest.dev, "Mocking: Dates" and "Timers").
  They control `Date.now()`, so the idle manager's ~15 call sites run
  unchanged. The sim calls the game tick itself and advances the fake time
  between ticks. There's no `Clock` interface in production code. If fake
  timers turn out too slow or too leaky, injecting a clock (option A) is
  the fallback.
- **RNG: one seedable `Rng`** (`next(): number` in [0, 1)). The browser
  default is `Math.random`; the sim uses a small seeded PRNG (such as
  mulberry32). Fake timers don't cover randomness, so this seam is needed
  either way. It has **named streams** (`crit` now; `combat` and `drops`
  later), each derived from the run seed. Adding a new random mechanic then
  doesn't shift the rolls of the existing ones, so earlier results stay
  comparable as mechanics land.
- **Clicks move into `Game`.** `Game.click()` does the crit roll and the
  EXP add, and returns `{ value, isCrit }`. `practice.svelte` calls it and
  keeps only the floats and the hold tip. The sim calls the same method.

### 2. Sim loop

A fixed step (the game tick, 1 s of game time). Each step does three things:

1. advance the fake time
2. call the tick
3. let the persona act for that step: clicks at its rate, then its
   decisions

A run ends at a scenario's end condition. For v1 that's the first-run level
cap (L5) or a time limit. Wall-time cost is unmeasured; it's checked in
rollout step 2.

### 3. Personas, built to grow

A **persona** is a named player type (operator, 2026-12-12). Its name
says what it does. It has three parts, so new ones compose instead of
forking:

- **Input**: clicks/s over time, whether the clicks are taps or
  press-and-hold, and a presence schedule (watching, or check-ins every N
  minutes).
- **Policy**: what it buys and which idle action it runs. v1 has one
  greedy policy: buy the affordable action with the shortest payback, or the
  next unlock; study the cheapest stat below its goal, else Research.
- **Phases**: the game phases it is meant for, such as `act-1` and later
  `adventure` or `retreat-loop`. A phase is defined once (§4), and each
  persona lists the phases it runs in, so one persona covers several
  phases without copies. Its policy can differ by phase.

The v1 personas start from 0002 round 2, with the active player split in
two (operator, 2026-12-12):

| Persona                  | Input                          | Policy               | Phases |
| ------------------------ | ------------------------------ | -------------------- | ------ |
| Fast clicker             | taps at 8/s, watching          | greedy               | act-1  |
| Holder                   | press-and-hold (5/s), watching | greedy               | act-1  |
| Casual, watching         | 2/s for 30 min, then 0         | greedy               | act-1  |
| Idle, watching           | 0, watching                    | greedy               | act-1  |
| Casual, 10-min check-ins | 2/s while present              | greedy, at check-ins | act-1  |
| Idle, 30-min check-ins   | 0                              | greedy, at check-ins | act-1  |

The holder's rate comes from the hold-clicker's config, so the persona
follows any change to it. The fast clicker's rate is a persona setting.

Personas and policies live in their own files under the sim, so gamey-boi
can add them without touching the game. Later examples: an
adventure-focused player, and 0012's "push the frontier" versus "farm
overnight" runs.

### 4. Phases, scenarios and milestones

- **Milestones are named checks on game state**, e.g. `level:3`,
  `upgrade:breakthrough`, `adventure:unlocked`, `stat:all-at-5`. They are
  defined in one registry, so each new mechanic registers its own:
  `zone:3:area:5`, `boss:2`, `retreat:1`, `kp:10`.
- **A phase** names a start state, an end condition and the milestones to
  report. A **scenario** is one phase run with a set of personas. v1 has
  one phase, `act-1`: a fresh save through to the L5 cap. Later scenarios can start from a **checkpoint save**, the same
  fixtures 0009 and 0011 use, so an adventure sim doesn't replay Act I
  every time. That depends on 0009's save loading.
- **Mechanic hooks**: each step calls the registered systems (today: idle
  actions, studying, clicks). Adventure adds a combat resolver, first as
  expected values and later as seeded Monte Carlo (0006, v2), without
  changing the loop.

### 5. Output, targets and CI

- The report prints one table per persona: minutes to each milestone, the
  longest dead air, and the seed. A JSON file carries the same data for
  gamey-boi.
- **Targets are deferred** (operator). v1 reports and doesn't fail on
  pacing. Tolerances and a golden run come once the numbers have been
  reviewed against playtests. The hooks for them (a fixed seed per persona,
  results keyed by milestone ID) exist from v1.
- **Where it runs:**
  - The sim lives outside the default test glob, so `npm run validate`
    stays fast. `npm run sim` runs it with its own Vitest config.
  - One short smoke run (Holder to L2) stays in the default suite, so a
    refactor can't silently break the sim.
  - **CI on the `persona` PR label** (operator, 2026-12-12): a workflow job runs `npm run sim`
    and attaches the report as an artifact, or as a PR comment.
    The 0011 performance harness gets its own label (`perf`), since it is a
    different job with a different cost.
    This is a CI workflow change, so it needs operator approval when it
    lands.

### 6. Constants move to YAML as part of the sim work

0002 rollout step 1 moves the constants, the hardcoded level power and the
discipline factors from `constants/game.ts` to YAML, behind the zod loader.
The sim shows the move changed nothing: the same seed gives identical
milestone times before and after.

## Alternatives considered

| Option                                           | Pros                                            | Cons                                                                                                  | Why not                                  |
| ------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **C. Real `Game` + Vitest fake timers** (chosen) | No production clock change; one source of truth | Only runs inside Vitest; still needs the RNG seam and clicks moved out of the view                    | —                                        |
| A. Real `Game` + an injected clock               | Runs anywhere, not only under Vitest            | Touches ~15 call sites in the idle manager                                                            | Fallback if fake timers don't hold up    |
| B. Re-implement the loop on `calculations.ts`    | Fastest runs; no changes to `Game`              | A second copy of the game logic: unlock rules, idle restarts and the Research fallback live in `Game` | It's `sim3.py` again, just in TypeScript |
| D. Python or a spreadsheet                       | Familiar to the balance workflow                | Duplicates formulas, and drifts                                                                       | That's how we got here                   |

Runner: **Vitest-hosted** (operator). It needs no new dependency, and `#lib`
and the YAML imports resolve through the existing Vite config. Rejected:
a `vite-node` script (its future after Vitest 3 is unverified) and `tsx`
(new dependencies, plus duplicated alias config).

## Rollout & verification

Each step is one PR, with `npm run validate` green.

1. **Seams, no behaviour change.**
   - `Rng` with named streams
   - `Game.click()`, called from `practice.svelte`
   - **Coordinate with runes ([0011](0011-svelte-5-runes.md)):** both touch
     `practice.svelte`. Land this first, or migrate Practice after it.
   - Tests: a seed replays the same crit sequence; under fake timers, an
     idle action completes at exactly its duration; the existing tests
     stay green.
   - Playtest: clicking, crits and hold-to-click feel unchanged on a preview.
2. **Sim core**: the loop, the milestone registry, the `act-1` phase, the
   Holder persona and the smoke test. Measure wall time.
3. **All six personas + the JSON report.** Compare against 0002 round 2 for
   the operator, for information only (targets are deferred).
4. **Constants to YAML** (§6), checked for an identical seeded result.
5. **CI label job** (needs approval: a workflow change).
6. **Later, one per mechanic:** adventure structure (0005), combat (0006
   v2), retreat and KP (0012), meditation (0013). Then targets and the
   golden run, once the numbers are trusted.

No save change. The sim only reads saves, and only once checkpoint
scenarios exist.

## Implementation notes (rollout steps 2-3, 2026-12-13)

Decisions the doc left open:

- **Wiring**: `npm run sim` is `vitest run --config vitest.sim.config.ts`. That
  config only includes `tests/sim/**/*.sim.ts`, which the default config's
  `*.test.ts` glob never matches, so the full run stays out of `validate`. The
  table prints to the terminal and the JSON goes to `sim-report/act-1.json`
  (gitignored).
- **Idle tick**: the sim step is 1 s, but the real tick (`updateIdleActions`)
  runs every 100 ms inside it, as `+page.svelte` does. At 1 s per call, idle
  actions finish up to a second late and drop the overshoot, which skews every
  speed upgrade.
- **Opening clicks**: nothing earns EXP at level 1 (Research opens at L2), so
  idle personas click at the casual rate until L2. A casual check-in visit lasts
  60 s.
- **Greedy scoring**: candidates (level-up and each upgrade) are ranked by
  wait + payback and bought once affordable, rather than "affordable with the
  shortest payback". The shortest-payback rule lets cheap upgrades keep eating
  the EXP a 1000x level-up needs.
- **Studying upgrades** have no EXP payback, so they are valued by the
  stat-training time they save (a heuristic). Stat training starts when the
  Adventure goal appears (L4), since the idle slot earns nothing while training.
- **Check-ins assume an open tab**: while a check-in persona is away, the idle
  tick keeps running every 100 ms, as in a tab left open. These are not offline
  numbers; offline catch-up is a separate question (ROADMAP).
- **0002 round 2 comparison** (step 3): delivered in the PR description for the
  operator, for information only.

## Implementation notes (rollout step 4, 2026-12-13)

Constants moved to `src/lib/config/balance.yaml`, validated by a strict zod
schema (`loadBalance`). `constants/game.ts` re-exports them under the old
names, so call sites are unchanged. Split:

- **Moved (balance)**: unlock thresholds, level and stat cost curves, level
  power multiplier, adventure stat requirement, studying/Research/meditation
  costs, rewards and durations, crit base/caps, and the stat EXP, studying
  cost and stat-cap-per-level curves that `calculations.ts` hardcoded.
- **Kept in code (engine/UI)**: `GAME_TICK_RATE`, `HOLD_CLICK_INTERVAL_MS`
  and the hold-tip constants.
- **Discipline factors** already live in `upgrades.yaml` as `effectValue`;
  the level power was already one constant.
- **Unlock levels** (`Game.show*`), the Meditation stat level, the Research
  minimum duration and the stat EXP rounding step moved too (review). The
  stats manager's uncapped fallback of 100 stays: only a manager built without
  a `Game` uses it.
- Verified: `npm run sim` milestones identical before and after (only
  `wallMs` differs); `config-loader.test.ts` pins the values.

## Implementation notes (rollout step 5, 2026-12-13)

- `.github/workflows/balance-sim.yml` runs on PRs labelled `persona`: on the
  label being added, and on every push while it's on. It runs `npm run sim` on
  the PR and on its base, then `scripts/sim-compare.mjs` writes one markdown
  table with the change per milestone. Changes of 10% or more are bold; that
  is a highlight, not a target (§5).
- The report goes to the job summary and to one PR comment, updated in place.
  A fork PR's token can't comment, so there the summary is the only copy.
  Both JSON reports are uploaded as an artifact.
- The job never fails on numbers. It fails only if the sim itself breaks.
- It uses `pull_request`, not `pull_request_target`, so a fork's code never
  runs with a write token.

## Open questions

- Resolved (operator, 2026-12-12): the fast clicker taps at 8/s.
- Deferred (operator, 2026-12-12): targets and a golden run come once the
  numbers are trusted.
