# 0011: Svelte 5 runes migration, performance first

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12). The tick-signal bridge (§4 step 1) has landed alongside `game = game`; the root page stays legacy until the leaves are migrated: see ROADMAP § Later
- **Date**: 2026-12-12
- **Scope**: every `.svelte` file in `src/lib` and `src/routes`, a reactivity bridge module
  (`src/lib/game-tick.svelte.ts`), a Playwright performance harness. `src/lib/game.ts` and the
  managers are deliberately **not** in scope (§1).

## Context

The repo runs Svelte 5 with components in mixed modes (runes: `header`, `ViewLayout`,
`UnlockHint`, views `about`, `adventure`, `journal`, `practice`, `settings`; legacy `export
let`/`$:`: `+page.svelte` root, `view`, `navbar`, `StoryModal`, `Switch`, views `library`,
`meditation`, `stats`, `upgrades`, at the time of writing).

`Game` is a plain TypeScript class. The root (`+page.svelte`, legacy) runs, every 100 ms:

```ts
game.updateIdleActions();
game = game; // force Svelte reactivity
checkStoryUnlocks();
```

`game = game` invalidates **everything** that reads `game`, in every mounted component, whether or
not its values changed (`navbar` re-runs about 8 `$:` queries per tick; `upgrades` rebuilds its
card models, category lists and affordable counts). It is coarse but has one cost centre that is
easy to reason about. It has caused bugs: a stale level-up card in 0.4.0 (a legacy template call
with no reactive argument never re-ran) and the nav snap-back (a `$:` side effect fired every tick).

**An earlier runes attempt made the game noticeably slower**; it isn't in git history and the
cause is unknown. Hence the requirement to measure (§5) so a regression can't slip through.

## Goals / Non-goals

- Goal: **at least as fast and fluid as before**, measured, not assumed. This is the operator's
  main constraint.
- Goal: every component on runes with explicit dependencies, so the 0.4.0 and nav bug classes go away.
- Goal: each tick does less work, updating only what changed.
- Non-goal: making `Game` or the managers reactive. They stay plain TypeScript, which the
  simulator ([0014](0014-balance-simulator.md)) and the tests need.
- Non-goal: visual or behavior changes. This is a refactor.

## Prior art

From the Svelte docs (read 2026-12-12):

- **`$state` on a plain object or array makes a deep proxy**; every read and write goes through
  proxy traps. **Class instances are not proxied.**
- **`$state.raw`** skips the proxy and can help with large arrays and objects you don't mutate.
- **`$derived` is push-pull**: dependents are notified on change but re-evaluated only when read;
  a referentially identical new value skips downstream updates.
- **`$effect` is "an escape hatch"**; avoid it for synchronising state (extra update passes, loops).
- **`createSubscriber`** (`svelte/reactivity`, 5.7.0+) is the official bridge for a mutable
  external object Svelte doesn't own.

**Likely causes of the earlier slowdown** (hypotheses, unverifiable): `Game` data in deep
`$state` (proxies in the hot loop); `$effect` used to sync state between components (cascading
passes); many fine-grained signals written every tick; snapshots or clones of game state per tick.

## Decision

### 1. `Game` stays plain; one bridge signal

- **No runes in `game.ts` or `managers/`**: the hot loop, simulator and tests run without signal overhead.
- **One coarse "tick" signal** is the only bridge. Components read game data **through it**, e.g.
  `const exp = $derived.by(() => (tick.current, game.exp))`, or a typed helper that makes a read
  without the signal hard to write (a read without it is a bug).
- This replaces `game = game` with the same coarse invalidation, made explicit: **per-tick cost
  starts equal to before**, not worse.
- **As built (lead, 2026-12-13; accepted by the operator 2026-12-14): a plain `$state(0)`
  counter** in `src/lib/game-tick.svelte.ts`, not `createSubscriber`. Decided from the Svelte
  5.60.2 sources, not by timing (the two cost the same per tick, so a prototype couldn't separate
  them):
  - `createSubscriber` is for an external _event source_ that Svelte should listen to only while
    something reads it. Ours is the root's own 100 ms loop, which always runs and which we call.
  - It tracks only when `effect_tracking()` is true and creates a `render_effect` per tracked
    read; a counter adds no effect, and reads outside an effect (tests, handlers) are plain.
  - Its teardown increments the version after a microtask when the last reader goes: churn for no gain.
  - The counter is module-level, not per `Game`, so it survives the tab lock swapping in a new
    `Game`: the root bumps after each load and tick regardless of instance.
  - `Game` itself holds no version (that would force `game.ts` to import a rune); the caller that
    mutates bumps instead, which for now is the root.
  - Revisit only if §5 shows the bridge matters (it shouldn't: one signal).

### 2. Make each tick cheaper with `$derived`

- **Derive primitives** (booleans, numbers, short strings): an unchanged primitive stops the
  update there, so the nav's green dot doesn't touch the DOM unless affordability flips.
- **Expensive lists** (Upgrades cards, category lists) derive from a cheap key first (level,
  which upgrades are affordable, `showOwned`) and rebuild only when the key changes.
- **Keyed `{#each}`** everywhere a list renders.

### 3. Rules (reviewy-boi checks these)

- No `$state` on `Game` or manager data; `$state` only for local UI state (hover, open accordion, hold state).
- **`$state.raw`** for any large view-local array or object that is replaced, not mutated.
- **No `$effect` to sync state.** Effects are for DOM work and external APIs (scroll position,
  timers, storage), with a guard on change, as the nav fix did.
- No snapshots or clones of game state in the render path.
- No `bind:game`. Children receive `game` read-only and call its methods. (`bind:` on the root's
  `game` exists only so `game = game` reaches children.)

### 4. Order: leaves first, root last

Mixed mode keeps working throughout. **The root must be migrated last**: legacy children with
`export let game` update only when the root reassigns `game`, so `game = game` stays until no
legacy child is left.

1. **The bridge**: add the tick signal alongside `game = game`, no behavior change.
2. **Small leaves**: `Switch`, `StoryModal`, `stats`.
3. `library`, `meditation`.
4. **The hot views**: `upgrades`, `navbar` (where §2's savings live).
5. **The existing runes views**: switch from `bind:game`/`game = game` to the tick signal.
6. `view`, then the **root**. Remove `game = game` and `bind:game`.

**One component per commit, each measured (§5).**

### 5. Performance harness and budget, before any migration

- **`npm run perf`** builds a production build, serves it with `vite preview`, and a Playwright
  script (Chromium preinstalled):
  - loads a **fixture save** (a mid-game save with many upgrades and active idle actions; a fresh
    save is too light). May share 0009's `tests/fixtures/saves/`
  - with the RNG seeded (0014), visits Practice, Upgrades and Stats for 20 s each
  - records via CDP `Performance.getMetrics` (`ScriptDuration`, `LayoutDuration`,
    `RecalcStyleDuration`), long tasks (`PerformanceObserver`, `longtask`), and a frame-time
    distribution from `requestAnimationFrame`
  - runs twice: unthrottled, and with **4× CPU throttling** (`Emulation.setCPUThrottlingRate`)
    as a stand-in for a low-end phone
- **The baseline** is recorded on `main` before any migration commit and committed as `perf/baseline.json`.
- **The budget** (operator, 2026-12-12: measurement first, start with a recommended budget and
  adjust): every run prints each metric against the baseline as a delta. **Soft budget**: a p95
  regression over 10% on any metric is flagged; the commit is investigated before the next one
  and fixed or reverted unless the cause is understood and accepted. It tightens once real
  numbers show the noise (e.g. 3 runs per scenario, compare medians).
- **Fixture saves** (operator, 2026-12-12): the operator exports saves at chosen checkpoints when
  the runes work starts: (1) upgrades just unlocked (~L2), a light page; (2) L3 with studying
  actions running; (3) adventure unlocked (L4–5) with every upgrade category visible, the heaviest
  Upgrades page and nav; (4) later, saves from adventure.
- **Not a CI gate at first**: timing on shared runners is noisy. Runs locally or in this
  container; once stable it can become a CI job that comments the numbers on the PR.

Rejected: making `Game` fields `$state` (signals in the hot loop, sim and tests; likely cause of
the old slowdown); Svelte `writable` stores (legacy API, same coarse invalidation); one big PR (a
regression can't be traced to a component; probably how the last attempt went); staying in mixed
mode (keeps the bug classes and two mental models); throttling rendering separately from the
100 ms logic tick (revisit only if §5's numbers say so).

### 6. Story checks: cheaper, not event-driven (yet)

`checkStoryUnlocks()` runs every 100 ms over about 34 locked entries. **The evaluation is cheap;
the waste is around it:** `checkForNewUnlocks()` returns a copy of the whole pending queue every
call (`[...this.unlockedQueue]`, its field misleadingly named `newlyUnlocked`); while any story is
pending the root reassigns `storyQueue` to that new array every tick; and it recounts unread
entries every call.

**A fully event-driven model doesn't fit**: many triggers are EXP thresholds (`exp`,
`lifetimeExp`, `level`) that idle EXP crosses with no player event, and a state-changing path that
forgot to emit would silently skip a story beat (which gate progression: "adventure unlocked", the
name prompt).

**Decision**: keep the per-tick check, but return only **entries that are actually new**, plus a
queue version number. The root updates its queue only when that version changes. The unread count
becomes a derived value.

**Optional, if the perf harness shows it matters**: a hybrid. Discrete events (purchase,
level-up, stat level, name set, load, adventure) trigger an immediate check; the tick checks only a
precomputed "next EXP threshold" (O(1)); a slow full sweep every few seconds remains as a safety net.

| Option                                   | Effort (est.) | Risk                                                                                            |
| ---------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| Cheaper check (above)                    | ~2–3 hours    | Low. Same trigger logic, and existing story-manager tests cover unlocks                         |
| Hybrid events + threshold + safety sweep | ~1 day        | Medium. Every state-changing path must emit; mitigated by the sweep and a test per trigger type |
| Fully event-driven                       | ~1–2 days     | High. EXP thresholds still need polling, and a missed event silently skips a story beat         |

## Rollout & verification

1. **Harness and baseline** (§5) on `main`. No app changes.
2. **The bridge** (§4 step 1). The harness should show no change.
3. **Components in §4 order**, one per commit. Each passes `npm run validate`, the perf budget,
   and a quick manual check in `npm run dev`.
4. **Root last**: `game = game` and `bind:game` removed. A final perf run against the baseline goes
   in the PR description.
5. A Pages preview playtest by the operator, on desktop and phone, for "fluid and fast".

Rollback: each step is one commit. Revert it.

## Open questions

- **The hybrid story check** (§6): adopt it only if the harness shows the cheaper check isn't enough?
