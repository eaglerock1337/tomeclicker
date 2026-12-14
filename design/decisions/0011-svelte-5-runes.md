# 0011: Svelte 5 runes migration, performance first

- **Status**: Implemented (0.10.0; accepted by the operator 2026-12-12). The tick-signal bridge (§4 step 1) has landed alongside `game = game`; the root page stays legacy until the leaves are migrated: see ROADMAP § Later
- **Date**: 2026-12-12
- **Scope**: every `.svelte` file in `src/lib` and `src/routes`, a new
  reactivity bridge module, a Playwright performance harness. `src/lib/game.ts`
  and the managers are deliberately **not** in scope (§1).

## Context

The repo runs Svelte 5.60 (5.39.6 when this was written) with components in mixed modes. In Svelte 5, a
component is either in runes mode or legacy mode, and the two can coexist.

| Mode                                   | Components                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Runes (`$props`, `$state`, `$derived`) | `header`, `ViewLayout`, `UnlockHint`, views `about`, `adventure`, `journal`, `practice`, `settings`                 |
| Legacy (`export let`, `$:`)            | `+page.svelte` (root), `view`, `navbar`, `StoryModal`, `Switch`, views `library`, `meditation`, `stats`, `upgrades` |

**How state reaches the UI today.** `Game` is a plain TypeScript class.
The root (`+page.svelte`, legacy) runs:

```ts
setInterval(() => {
	game.updateIdleActions();
	game = game; // force Svelte reactivity
	checkStoryUnlocks();
}, 100);
```

Every 100 ms, `game = game` invalidates **everything** that reads `game`,
in every mounted component, whether or not the values it uses changed.
For example:

- `navbar` re-runs about 8 `$:` queries per tick (`hasAvailableUpgrades()`,
  `nextGoal()`, …)
- `upgrades` rebuilds its card models, category lists and affordable
  counts per tick

This is coarse, but it has one cost centre that is easy to reason about.

**Bugs this has caused** (see the repo's tooling notes):

- a stale level-up card in 0.4.0: a legacy template call with no reactive
  argument never re-ran
- the nav snap-back bug: a `$:` side effect fired on every tick

**An earlier runes attempt made the game noticeably slower.** It isn't in
the git history, and the operator doesn't remember what it changed, so
the cause is unknown. This doc assumes the likeliest causes (§Prior art)
and requires measurement (§5) so that a regression can't slip through
unnoticed.

## Goals / Non-goals

- Goal: **the game is at least as fast and fluid as today**, measured, not
  assumed. This is the operator's main constraint.
- Goal: every component on runes, with explicit dependencies, so the
  0.4.0 and nav bug classes go away.
- Goal: each tick does less work than today, by updating only what
  changed.
- Non-goal: making `Game` or the managers reactive. They stay plain
  TypeScript, which the simulator ([0014](0014-balance-simulator.md)) and the tests need.
- Non-goal: visual or behavior changes. This is a refactor.

## Prior art

From the Svelte docs (`documentation/docs/02-runes/*` in the Svelte repo,
read 2026-12-12):

- **`$state` on a plain object or array makes a deep proxy.** Every read
  and write goes through proxy traps, recursively. **Class instances are
  not proxied.** Recursion stops at a class.
- **`$state.raw`** skips the proxy. It "can improve performance with large
  arrays and objects that you weren't planning to mutate anyway".
- **`$derived` is push-pull.** Dependents are notified on change, but
  re-evaluated only when read. "If the new value of a derived is
  referentially identical to its previous value, downstream updates will
  be skipped."
- **`$effect` is "an escape hatch"**, and the docs say to "avoid using it
  to synchronise state". State updated in effects causes extra update
  passes and possible loops.
- **`createSubscriber`** (`svelte/reactivity`, since 5.7.0) "integrates
  external event-based systems with Svelte's reactivity". It is the
  official bridge for a mutable object that Svelte doesn't own, like our
  `Game`.

**Likely causes of the earlier slowdown**, which are hypotheses and can't
be verified:

1. `Game` data (upgrade maps, actions, stats) put into deep `$state`, so
   the 100 ms loop and every manager read went through proxies.
2. `$effect` used to copy or sync state between components, so each tick
   triggered cascading update passes.
3. Many fine-grained signals written every tick, which is more bookkeeping
   than one coarse invalidation.
4. Snapshots or clones (`$state.snapshot`, `structuredClone`) of game
   state per tick.

## Decision

### 1. `Game` stays plain; one bridge signal

- **No runes in `game.ts` or `managers/`.** The hot loop, the simulator and
  the tests run without any signal overhead.
- **One coarse "tick" signal** is the only bridge. `Game` increments an
  internal version counter after `updateIdleActions()` and after every
  player action (click, purchase, level-up, load). A small
  `game-store.svelte.ts` wraps it with `createSubscriber`, or with a single
  `$state(0)` counter. The doc's first prototype decides which, by
  measurement.
- Components read game data **through that signal**. For example,
  `const exp = $derived.by(() => (tick.current, game.exp))`, or a typed
  helper that hides the pattern. A read without the signal is a bug, so
  the helper's API should make that hard to write.
- This replaces `game = game` with the same coarse invalidation, made
  explicit. **Per-tick cost starts equal to today's**, not worse.

### 2. Make each tick cheaper with `$derived`

- **Derive primitives** (booleans, numbers, short strings). An unchanged
  primitive stops the update right there, so, for example, the nav's
  green dot doesn't touch the DOM unless affordability actually flips.
- **Expensive lists** (Upgrades cards, category lists) derive from a cheap
  key first, such as the level, which upgrades are affordable, and
  `showOwned`. The list rebuilds only when the key changes, not on every
  tick.
- **Keyed `{#each}`** everywhere a list renders, as Upgrades already does.

### 3. Rules (reviewy-boi checks these)

- No `$state` on `Game` or manager data. Use `$state` only for local UI
  state (hover, open accordion, hold state).
- **`$state.raw`** for any large view-local array or object that is
  replaced, not mutated.
- **No `$effect` to sync state.** Effects are for DOM work and external
  APIs (scroll position, timers, storage), with a guard on change,
  as the nav fix did.
- No snapshots or clones of game state in the render path.
- No `bind:game`. Children receive `game` read-only and call its methods.
  `bind:` on the root's `game` exists today only so `game = game` reaches
  the children.

### 4. Order: leaves first, root last

Mixed mode keeps working throughout. **The root must be migrated last**:
legacy children with `export let game` update only when the root
reassigns `game`. So `game = game` has to stay until no legacy child is
left.

1. **The bridge**: add the tick signal alongside `game = game`, with no
   behavior change.
2. **Small leaves**: `Switch`, `StoryModal`, `stats`.
3. `library`, `meditation`.
4. **The hot views**: `upgrades`, `navbar`. This is where §2's savings
   live.
5. **The existing runes views**: switch from the `bind:game` and
   `game = game` dependency to the tick signal.
6. `view`, then the **root**. Remove `game = game` and `bind:game`.

**One component per commit, each measured (§5).**

### 5. Performance harness and budget, before any migration

- **`npm run perf`** builds a production build and serves it with
  `vite preview`. A Playwright script (Chromium is preinstalled) then:
  - loads a **fixture save**: a mid-game save with many upgrades and
    active idle actions. A fresh save is too light to show anything. This
    can share 0009's `tests/fixtures/saves/`
  - with the RNG seeded, once 0014's seeded RNG lands, visits
    Practice, Upgrades and Stats for 20 s each
  - records, via the Chrome DevTools Protocol (CDP), `Performance.getMetrics`
    (`ScriptDuration`, `LayoutDuration`, `RecalcStyleDuration`), long
    tasks (`PerformanceObserver`, `longtask`), and a frame-time
    distribution from `requestAnimationFrame`
  - runs twice: unthrottled, and with **4× CPU throttling**
    (`Emulation.setCPUThrottlingRate`) as a stand-in for a low-end phone
- **The baseline** is recorded on `main` before any migration commit, and
  committed as `perf/baseline.json`.
- **The budget** (operator, 2026-12-12: measurement first, start with a
  recommended budget and adjust):
  - Every run prints each metric against the baseline as a delta.
  - **Soft budget**: a p95 regression over 10% on any metric is flagged.
    The commit is investigated before the next one, and fixed or reverted
    unless the cause is understood and accepted.
  - The budget tightens once real numbers show how noisy the runs are, for
    example by running each scenario 3 times and comparing medians.
- **Fixture saves** (operator, 2026-12-12): the operator plays through and
  exports saves at chosen checkpoints when the runes work starts:
  1. Upgrades just unlocked (~L2), a light page
  2. L3 with studying actions running
  3. adventure unlocked (L4–5) with every upgrade category visible, the
     heaviest Upgrades page and nav
  4. later, saves from adventure, once it exists
- **Not a CI gate at first.** Timing on shared CI runners is noisy. It runs
  locally or in this container. Once it proves stable, it can become a
  CI job that comments the numbers on the PR.

## Alternatives considered

| Option                                                     | Pros                            | Cons                                                                              | Why not                                                                |
| ---------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Make `Game` fields `$state` (fine-grained, the Svelte way) | Precise updates, no tick signal | Signals in the hot loop, sim and tests; likely cause #1 or #3 of the old slowdown | Couples logic to Svelte; risk of exactly the regression we're avoiding |
| Svelte stores (`writable`) around `Game`                   | Familiar                        | Legacy API in Svelte 5; the same coarse invalidation with more ceremony           | `createSubscriber` or a counter is the runes-native bridge             |
| Migrate everything in one PR                               | Fast                            | A regression can't be traced to a component; probably how the last attempt went   | §4 order and §5 per-commit measurement                                 |
| Stay in mixed mode indefinitely                            | Zero work                       | Keeps the legacy bug classes; two mental models                                   | The goal is one model                                                  |
| Throttle rendering separately from the 100 ms logic tick   | Fewer renders                   | Adds complexity; may not be needed once §2 lands                                  | Revisit only if §5's numbers say so                                    |

### 6. Story checks: cheaper, not event-driven (yet)

Today `checkStoryUnlocks()` runs every 100 ms. It evaluates each locked
entry's trigger, about 34 entries. **The evaluation itself is cheap.** The
waste is in what happens around it:

- `checkForNewUnlocks()` returns a **copy of the whole pending queue** on
  every call (`[...this.unlockedQueue]`), and its field is misleadingly
  named `newlyUnlocked`.
- While any story is pending, the root reassigns `storyQueue` to that new
  array **every tick**, which re-renders whatever depends on it.
- It also recounts unread entries on every call.

**A fully event-driven model doesn't fit.** Many triggers are EXP
thresholds (`exp`, `lifetimeExp`, `level`), and idle EXP crosses them with
no player event. Those would need polling anyway. Any state-changing path
that forgot to emit its event would silently skip a story beat, and story
beats gate progression ("adventure unlocked", the name prompt).

**Decision**:

- Keep the per-tick check, but return only **entries that are actually
  new**, plus a queue version number. The root updates its queue only when
  that version changes. The unread count becomes a derived value.
- **Optional, if the perf harness shows it matters**: a hybrid.
  - Discrete events trigger an immediate check: purchase, level-up, stat
    level, name set, load, adventure.
  - The tick checks only a precomputed "next EXP threshold", an O(1)
    comparison.
  - A slow full sweep (every few seconds) remains as a safety net.

**Effort and risk:**

| Option                                   | Effort     | Risk                                                                                            |
| ---------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| Cheaper check (above)                    | ~2–3 hours | Low. Same trigger logic, and existing story-manager tests cover unlocks                         |
| Hybrid events + threshold + safety sweep | ~1 day     | Medium. Every state-changing path must emit; mitigated by the sweep and a test per trigger type |
| Fully event-driven                       | ~1–2 days  | High. EXP thresholds still need polling, and a missed event silently skips a story beat         |

These are estimates.

## Rollout & verification

1. **Harness and baseline** (§5) on `main`. No app changes.
2. **The bridge** (§4 step 1). The harness should show no change.
3. **Components in §4 order**, one per commit. Each commit passes `npm run
validate`, passes the perf budget, and gets a quick manual check in
   `npm run dev`.
4. **Root last**: `game = game` and `bind:game` removed. A final perf run
   compared with the baseline goes in the PR description.
5. A Pages preview playtest by the operator, on desktop and a phone, for
   "fluid and fast".

Rollback: each step is one commit. Revert it.

## Open questions

- ~~**`createSubscriber` or a plain `$state` counter** for the bridge?~~
  **Resolved: a plain `$state(0)` counter** (lead, 2026-12-13; accepted by
  the operator 2026-12-14), in `src/lib/game-tick.svelte.ts`. Decided from the
  Svelte 5.60.2 sources and JSDoc in `node_modules/svelte` (svelte.dev
  wasn't reachable), not by timing: the two cost the same per tick, so a
  prototype couldn't separate them.
  - `createSubscriber` exists for an external _event source_ that Svelte
    should start listening to only while something reads it ("`start` will
    only be called once as long as the effects are active"). Our source is
    the root's own 100 ms loop, which always runs and which we call; there
    is nothing to start or stop.
  - Its tracking happens only when `effect_tracking()` is true, and it
    creates a `render_effect` per tracked read. A counter adds no effect,
    and reads outside an effect (tests, event handlers) are plain.
  - Teardown increments the version after a microtask when the last reader
    goes, which is churn we'd have to reason about for no gain.
  - The counter is module-level, not per `Game`, so it survives the tab
    lock swapping in a `new Game()`: the root bumps after each load and
    tick regardless of instance.
  - `Game` itself doesn't hold a version (§1 sketched one): that would
    leave `game.ts` unable to bump without importing a rune. The caller
    that mutates bumps instead, which for now is the root.
  - Revisit only if §5 shows the bridge matters (it shouldn't: one signal).
- **The hybrid story check** (§6): adopt it only if the harness shows the
  cheaper check isn't enough?
