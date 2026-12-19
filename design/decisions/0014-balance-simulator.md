# 0014: Headless balance simulator

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12)
- **Date**: 2026-12-12
- **Scope**: `src/lib/sim/`, `npm run sim`, `src/lib/game.ts`, `src/lib/views/practice.svelte`
  (click logic moved out), `src/lib/utils/calculations.ts`, `src/lib/constants/game.ts` → YAML
  ([0002](0002-act-1-progression.md)), tests

## Context

Pacing was checked by playtests and gamey-boi's throwaway scripts (0002 round 2 came from
`sim3.py`, never committed). So there were no reproducible numbers (a Python copy of the formulas
drifts from the TypeScript game, and can't see bugs like the round-2 idle-speed one), pacing
couldn't be a test (a balance change could move adventure from 36 to 60 minutes with nothing
failing), and 0006 was blocked (AP rate, zone and area pacing, KP and Renown in 0012, and
meditation in 0013 all need time-to-milestone figures).

Constraints from the code (as of 0.6.1): `Game` is plain TypeScript with no Svelte imports, ticking
every `GAME_TICK_RATE` (1000 ms); `SaveManager` already no-ops without `localStorage`; **idle
actions read `Date.now()` directly** (`idle-action-manager.ts`, ~15 call sites) and studying crits
used `Math.random()`; **click handling lived in the view** (`practice.svelte` `clickMe()`); imports
use the `#lib` alias and YAML via `@rollup/plugin-yaml`, so plain `node` can't run them without Vite.

## Goals / Non-goals

- Goal: `npm run sim` prints time to each milestone (L2–L5, adventure unlock, key upgrades) for a
  fixed set of personas, in game seconds, running in seconds of wall time.
- Goal: **the sim runs the real game code**: the same `Game`, managers, formulas and YAML, never a copy.
- Goal: pacing targets can become tests once the numbers are trusted; v1 only reports (§5).
- Goal: prepare for adventure: milestones, personas, phases, RNG streams and mechanic hooks are
  extension points (§3–4). It grows one mechanic at a time: adventure, combat (v2), retreat and
  KP, meditation.
- Goal: deterministic. One seed gives one exact run.
- Non-goal: replacing playtests (operator data wins, hard rule 5; the sim says where to look), a
  balance optimizer, v1 Monte Carlo or percentiles (come with combat v2), simulating rendering or
  browser timer throttling (ROADMAP: offline catch-up).

## Prior art

- **gamey-boi's `sim3.py`** (0002 round 2): per-profile time to milestone. We keep its profiles
  and output table, and drop the separate copy of the formulas.
- Incremental-game communities use spreadsheets and "time to next purchase" greedy solvers; this
  is general practice, not a documented spec (nothing in `design/reference/` covers a simulator).
- **Vitest fake timers** (`vi.useFakeTimers`, `vi.setSystemTime`, `vi.advanceTimersByTime`;
  vitest.dev "Mocking: Dates" and "Timers") control `Date.now()` and timers: how the sim drives
  the idle manager unchanged (§1).

## Decision

Operator answers, 2026-12-12: Vitest for the clock and as the host; run in CI on a PR label; start
with the player models, built so more can be added; targets aren't a concern yet; the sim work does
0002's move to YAML; cover everything in the game today and prepare for adventure.

### 1. Drive the real `Game` under Vitest fake timers

- **Clock: Vitest fake timers.** The idle manager's ~15 `Date.now()` sites run unchanged; the sim
  calls the game tick and advances fake time between ticks. No `Clock` interface in production
  code. Fallback if fake timers prove too slow or leaky: inject a clock.
- **RNG: one seedable `Rng`** (`next(): number` in [0, 1); `src/lib/utils/rng.ts`). The browser
  default is `Math.random`; the sim uses a small seeded PRNG (such as mulberry32). It has **named
  streams** (`crit` now; `combat` and `drops` later), each derived from the run seed, so a new
  random mechanic doesn't shift the rolls of existing ones and earlier results stay comparable.
- **Clicks live in `Game`.** `Game.click()` does the crit roll and the EXP add and returns
  `{ value, isCrit }`. `practice.svelte` calls it and keeps only the floats and the hold tip; the
  sim calls the same method.

### 2. Sim loop

A fixed step (the game tick, 1 s of game time): advance the fake time; call the tick; let the
persona act (clicks at its rate, then its decisions). A run ends at a scenario's end condition
(v1: the first-run level cap L5, or a time limit).

### 3. Personas, built to grow

A **persona** is a named player type (operator, 2026-12-12) with three parts, so new ones compose
instead of forking:

- **Input**: clicks/s over time, taps or press-and-hold, and a presence schedule (watching, or
  check-ins every N minutes).
- **Policy**: what it buys and which idle action it runs. v1 has one greedy policy: buy by
  shortest payback or the next unlock; study the cheapest stat below its goal, else Research.
- **Phases**: the game phases it is meant for (`act-1`, later `adventure`, `retreat-loop`),
  defined once (§4); its policy can differ by phase.

The v1 personas start from 0002 round 2, with the active player split in two (operator, 2026-12-12):

| Persona                  | Input                          | Policy               | Phases |
| ------------------------ | ------------------------------ | -------------------- | ------ |
| Fast clicker             | taps at 8/s, watching          | greedy               | act-1  |
| Holder                   | press-and-hold (5/s), watching | greedy               | act-1  |
| Casual, watching         | 2/s for 30 min, then 0         | greedy               | act-1  |
| Idle, watching           | 0, watching                    | greedy               | act-1  |
| Casual, 10-min check-ins | 2/s while present              | greedy, at check-ins | act-1  |
| Idle, 30-min check-ins   | 0                              | greedy, at check-ins | act-1  |

The holder's rate comes from the hold-clicker's config; the fast clicker's is a persona setting.
Personas and policies live in their own files under the sim so gamey-boi can add them without
touching the game (later: an adventure-focused player, 0012's "push the frontier" vs "farm overnight").

### 4. Phases, scenarios and milestones

- **Milestones are named checks on game state** (`level:3`, `upgrade:breakthrough`,
  `adventure:unlocked`, `stat:all-at-5`) in one registry; each new mechanic registers its own
  (`zone:3:area:5`, `boss:2`, `retreat:1`, `kp:10`).
- **A phase** names a start state, an end condition and the milestones to report. A **scenario**
  is one phase run with a set of personas. v1 has one phase, `act-1` (fresh save to the L5 cap).
  Later scenarios can start from a **checkpoint save** (the fixtures of 0009 and 0011) so an
  adventure sim doesn't replay Act I.
- **Mechanic hooks**: each step calls the registered systems (idle actions, studying, clicks).
  Adventure adds a combat resolver, first as expected values and later as seeded Monte Carlo
  (0006, v2), without changing the loop.

### 5. Output, targets and CI

- One table per persona: minutes to each milestone, the longest dead air, and the seed. A JSON
  file carries the same data for gamey-boi.
- **Targets are deferred** (operator). v1 reports and doesn't fail on pacing. Tolerances and a
  golden run come once the numbers are reviewed against playtests; the hooks (a fixed seed per
  persona, results keyed by milestone ID) exist from v1.
- The sim lives outside the default test glob so `npm run validate` stays fast; `npm run sim`
  runs it with its own Vitest config. One short smoke run (Holder to L2) stays in the default suite.
- **CI on the `persona` PR label** (operator, 2026-12-12); the 0011 perf harness gets its own label
  (`perf`), being a different job at a different cost.

### 6. Constants move to YAML as part of the sim work

0002 rollout step 1 moved the constants, the level power and the discipline factors from
`constants/game.ts` to YAML behind the zod loader. The sim showed the move changed nothing: the
same seed gives identical milestone times before and after.

Rejected: real `Game` plus an injected clock (touches ~15 call sites; the fallback); re-implementing
the loop on `calculations.ts` (a second copy of unlock rules, idle restarts and the Research
fallback: `sim3.py` again in TypeScript); Python or a spreadsheet (duplicates formulas and drifts);
a `vite-node` script (future after Vitest 3 unverified) or `tsx` (new dependency, duplicated alias
config). The runner is Vitest-hosted (operator): no new dependency, `#lib` and YAML resolve through
the existing Vite config.

## Rollout & verification

Each step is one PR with `npm run validate` green. All shipped except the later per-mechanic steps.

1. **Seams, no behaviour change**: `Rng` with named streams; `Game.click()` called from
   `practice.svelte` (coordinate with [0011](0011-svelte-5-runes.md), which also touches Practice).
   Tests: a seed replays the same crit sequence; under fake timers an idle action completes at
   exactly its duration; existing tests stay green.
2. **Sim core**: the loop, milestone registry, `act-1` phase, Holder persona, smoke test.
3. **All six personas + the JSON report**, compared against 0002 round 2 for information only.
4. **Constants to YAML** (§6), identical seeded result.
5. **CI label job** (a workflow change, needed operator approval).
6. **Later, one per mechanic**: adventure structure (0005), combat (0006 v2), retreat and KP
   (0012), meditation (0013); then targets and the golden run.

No save change: the sim only reads saves, and only once checkpoint scenarios exist.

## Implementation notes

**Steps 2–3 (2026-12-13)**, decisions the doc left open:

- **Wiring**: `npm run sim` is `vitest run --config vitest.sim.config.ts`, which only includes
  `tests/sim/**/*.sim.ts` (never matched by the default `*.test.ts` glob). The table prints to the
  terminal; JSON goes to `sim-report/act-1.json` (gitignored).
- **Idle tick**: the sim step is 1 s, but `updateIdleActions` runs every 100 ms inside it, as
  `+page.svelte` does. At 1 s per call, idle actions finish up to a second late and drop the
  overshoot, which skews every speed upgrade.
- **Opening clicks**: nothing earns EXP at level 1 (Research opens at L2), so idle personas click
  at the casual rate until L2. A casual check-in visit lasts 60 s.
- **Greedy scoring**: candidates (level-up and each upgrade) are ranked by wait + payback and
  bought once affordable, rather than "affordable with the shortest payback", which lets cheap
  upgrades keep eating the EXP a 1000× level-up needs.
- **Studying upgrades** have no EXP payback, so they are valued by the stat-training time they save
  (a heuristic). Stat training starts when the Adventure goal appears (L4), since the idle slot
  earns nothing while training.
- **Check-ins assume an open tab**: while a check-in persona is away, the idle tick keeps running
  every 100 ms. These are not offline numbers (offline catch-up is separate, ROADMAP).

**Step 4 (2026-12-13)**: constants moved to `src/lib/config/balance.yaml`, validated by a strict
zod schema (`loadBalance`); `constants/game.ts` re-exports them under the old names.

- **Moved (balance)**: unlock thresholds, level and stat cost curves, level power multiplier,
  adventure stat requirement, studying/Research/meditation costs, rewards and durations, crit
  base/caps, and the stat EXP, studying cost and stat-cap-per-level curves `calculations.ts`
  hardcoded; also the unlock levels (`Game.show*`), Meditation stat level, Research minimum
  duration and stat EXP rounding step.
- **Kept in code (engine/UI)**: `GAME_TICK_RATE`, `HOLD_CLICK_INTERVAL_MS` and the hold-tip
  constants. Discipline factors already live in `upgrades.yaml` as `effectValue`. The stats
  manager's uncapped fallback of 100 stays (only a manager built without a `Game` uses it).
- Verified: `npm run sim` milestones identical before and after (only `wallMs` differs);
  `config-loader.test.ts` pins the values.

**Step 5 (2026-12-13)**: `.github/workflows/balance-sim.yml` runs on PRs labelled `persona` (on
the label being added, and on every push while it's on). It runs `npm run sim` on the PR and its
base, then `scripts/sim-compare.mjs` writes one markdown table with the change per milestone;
changes of 10% or more are bold (a highlight, not a target). The report goes to the job summary
and one PR comment updated in place (a fork PR's token can't comment, so there the summary is the
only copy); both JSON reports upload as an artifact. The job fails only if the sim itself breaks,
never on numbers. It uses `pull_request`, not `pull_request_target`, so a fork's code never runs
with a write token.

## Open questions

- Deferred (operator, 2026-12-12): targets and a golden run come once the numbers are trusted.
  (The fast clicker's 8/s is resolved.)
