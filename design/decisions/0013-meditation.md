# 0013: Meditation

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: The meditation system (OUTLINE's "focus page"): its leveling
  bars, best-level carry-over, idle slots, and Hindsight as the first
  meditation. Touches `idle-action-manager.ts`, `src/lib/views/meditation.svelte`,
  a meditation YAML, and save fields (meditation levels and best levels,
  idle slots). Builds on [0012](0012-retreat-and-knowledge.md) §17–18
  (retreat and Hindsight) and [0009](0009-save-migrations.md) (saves).

## Context

What exists today (read 2026-12-12):

- `IdleActionManager` defines one meditation, **Disassociate**: a 30 s
  repeating action costing 100 EXP to start
  (`MEDITATION_DISASSOCIATE_*` in `constants/game.ts`). Its description
  says it "increases offline progress time", but nothing reads it, and
  offline progress doesn't exist yet (ROADMAP "Later").
- `MEDITATION_FUTURE_*` constants ("Meditate on Your Future", a one-time
  meditation that unlocks adventure) existed, but no action used them.
  Removed 2026-12-14 (operator); the idea is kept in §5.
- `Game.meditationUnlocked` is initialised to `false` and loaded from
  saves, but nothing sets it to `true`. There's a view,
  `views/meditation.svelte`.
- OUTLINE's focus page says: unlocks after the second retreat (tweakable),
  "meditation on certain techniques", "costs exp and takes the idle
  action", early meditations come from adventuring and later ones from
  the Tomes.

What changed in this session's design (0012 §17–18):

- The level-cost curve needs a lever. **Hindsight**, which lowers the
  cost growth per level, is now a meditation.
- The operator wants meditations to **level like Progress Knight's jobs
  and skills**, with the best level carrying forward.

## Goals / Non-goals

- Goal: a **long-running, idle-friendly progression track** that gets
  faster every retreat. Run 1's meditation is slow; later runs blow
  through the early levels.
- Goal: **EXP is the fuel for every system.** Meditation drains EXP while
  it runs, like training and adventure, so the player keeps a reserve
  charged.
- Goal: **one model for meditations now and spells later** (operator).
- Goal: Hindsight lets later runs keep a steady frontier (0012 §16), with
  its floor at about ×200 level-cost growth.
- Non-goal: Tome meditations and spells. They're Act III, but they reuse
  this model.
- Non-goal: offline progress. It's a separate decision (ROADMAP "Later").

## Prior art

- **Progress Knight** ([reference](../reference/progress-knight.md),
  verified from source):
  - XP to the next level is `maxXp · (L + 1) · 1.01^L`.
  - Each task's **best level ever** speeds up its leveling in later lives
    by **1 + best ÷ 10**.
  - Bars fill with in-game time.
- **NGU Idle**: idle resources split across parallel bars. Idle slots
  that grow over time are the closest analogue. The reference doesn't
  cover NGU's specific slot counts.

## Decision

### 1. Meditations are leveled bars (operator, 2026-12-12)

- Each meditation has a **level** and an **EXP bar**. While it's the
  active idle action, the bar fills over time. When it's full, the
  meditation levels up, and **each level needs more EXP than the last**.
- **The bar drains character EXP while it runs.** It needs no upfront
  cost: it consumes the reserve at a rate, the way training does. If the
  reserve runs dry, the bar stalls. This is the "minor maintenance" the
  operator described.
- Each meditation's **effect scales with its level**, as defined in YAML
  (hard rule 3).

### 2. Best level carries over (operator)

- At retreat, a meditation's level resets, but its **best level ever** is
  kept. That's the maximum of the current level and the stored best, as
  in Progress Knight.
- The best level gives a **leveling-speed multiplier** for that meditation
  in later runs. Progress Knight uses 1 + best ÷ 10. Our constant is to
  be tuned.
- Meditations level faster every run, while their effect still has to be
  re-earned each run. That's what makes them "get better over time".

### 3. Idle slots (operator)

- A meditation **uses an idle-action slot**, competing with studying and
  training.
- **More idle slots come from retreat-count QoL milestones** (0012 §5).
  One slot at first, then two, then more.
- This replaces OUTLINE's strict "selecting an idle action cancels any
  other" once the second slot unlocks. It also covers gamey-boi's Hermit
  capstone, which ran two idle actions at once (0012 §8).

### 4. Hindsight: the first meditation (operator)

- **Effect**: lowers the level-cost growth above level 5, from ×1000
  toward a floor of about **×200** (0012 §16 sized the floor; the operator
  wants it mild).
- **Unlock**: open. Candidates are OUTLINE's "after the second retreat"
  or the first retreat itself. The first retreat is when the cost curve
  starts to bite, at level 6.
- **Flavor**: the amnesiac looking back on the last run. The operator
  owns the text.

### 5. Later meditations

- OUTLINE: early ones come from adventuring (quests, bosses, areas), and
  later ones from the Tomes.
- Candidates for the operator, none decided:
  - **Disassociate** (exists): could become the offline-progress
    meditation once offline progress is designed
  - a meditation that **speeds up item EXP**, for long, farming runs
  - one that **raises KP per retreat**
  - one that **raises AP gain**
  - **Meditate on Your Future** (operator, 2026-12-14: a possible later
    meditation). It was once planned as a one-time meditation that
    unlocked adventure, costing 50 EXP and taking 60 s; its constants
    were removed from the code until it's designed

### 6. Numbers (pending gamey-boi)

- The EXP curve per level, and its base and growth rate.
- The EXP drain rate, set against the reserve at each level.
- The best-level multiplier constant.
- Hindsight's level-to-cost-growth curve, including the level at which it
  reaches its floor in run 1, run 2 and run 5.
- A pacing table: meditation level by time, active vs idle.

### 7. Operator responses (2026-12-12)

- **Name**: OUTLINE's "focus page" gets a better name, such as
  "meditation room". The operator owns the final name.
- **Unlock: probably the second retreat**, as OUTLINE says. The operator
  is open to moving it.
- **Progress Knight's level scaling feels right**: `maxXp·(L+1)·1.01^L`
  and best ÷ 10.
- **When the EXP reserve runs dry, the action stalls** (operator,
  2026-12-12). This applies to **every EXP-consuming action**: studying,
  stat training, meditation and adventure.
- **Later QoL, from retreat-count milestones:**
  - first, fall back to Practice when EXP runs out
  - eventually, a **smart switcher** that picks an action, such as
    training something else, based on the current EXP
- **Resuming automatically once the reserve refills** could be a later
  upgrade, not part of the first version.
- **Disassociate becomes the offline-progress meditation.** It trains the
  player's offline progress and catch-up, so time away from the game pays
  too. It levels like any other meditation.
- **Meditations come in categories from the start**, with Tome
  meditations added later.
- **Each meditation improves a different part of the game.**

### 8. Operator direction (2026-12-13): unlock and the first meditations

- **Meditation unlocks at the first or the second retreat**, not at L5
  (L5 adds the Retreat page and Second Wind instead, 0012 §27). Which of
  the two is still open. §7's "probably the second retreat" stands until
  it's decided.
- **The unlock opens a few basic meditations:**
  - **Disassociate**, for offline time (§7)
  - meditations that boost a style of play: **click** (active),
    **passive** (idle), and the different skill types (studying, stat
    training, adventure)
- This matches §7's "each meditation improves a different part of the
  game" and its categories from the start.
- **The page will be redesigned** (operator, 2026-12-13): the current
  Meditation page goes. The new one is a list of meditations to select and
  level up, like Progress Knight's list, with its own design pass before
  code.
- **The dev-only unlock is removed** (every physical stat at 5, dev builds
  only). Meditation stays hidden until its retreat unlock exists.

## Alternatives considered

| Option                                            | Pros                          | Cons                                             | Why not                                        |
| ------------------------------------------------- | ----------------------------- | ------------------------------------------------ | ---------------------------------------------- |
| Hindsight from areas completed (0012 §16)         | Tracks real progress, no slot | No idle play, no "levels over time" feel         | Operator chose meditation                      |
| Hindsight from all-time KP (0012 §12)             | Nothing new to track          | Saturates erratically, double-dips with KP       | Superseded                                     |
| Upfront EXP cost per cycle (today's Disassociate) | Simple                        | A fixed fee, not maintenance; no leveling        | Replaced by a drain and levels                 |
| Meditation in its own slot, outside idle slots    | No competition                | No choice; OUTLINE says it takes the idle action | Operator: it uses an idle slot, and slots grow |

## Rollout & verification

1. **Saves first** (0009): add per-meditation `level`, `exp`,
   `bestLevel`, plus `idleSlots`. These are additive fields with defaults,
   in a minor version bump.
2. **Meditation YAML and loader**: the curve, drain, effect and unlock
   for each meditation. Zod-validated, like `upgrades.yaml`.
3. **Manager**: bars fill per tick, with drain, level-up, and best-level
   carry-over at retreat. Unit tests cover the curve, drain stalling,
   best-level max(), and the multiplier.
4. **Hindsight**: hook it into the level-cost calculation
   (`calculations.ts`). Tests show the cost growth reaching its floor.
5. **Idle slots**: generalise the single active idle action to N slots.
   This touches studying and training too, so it needs its own tests.
6. **View**: `meditation.svelte` shows bars, levels and the best-level
   bonus. It follows 0011's rule of deriving primitives, so the bars don't
   cause per-tick re-renders.
7. **Sim**: check Hindsight's pacing against 0012's frontier targets.

Rollback: meditations sit behind `meditationUnlocked`, and the fields are
additive, so older builds ignore them (0009 minor-version rule).

## Open questions

- Unlock: probably the second retreat (§7). Confirm with the simulator.
- The best-level multiplier constant: Progress Knight's ÷10, or something
  else?
- The idle-slot milestone schedule, by retreat count.
- Disassociate depends on the offline-progress design (ROADMAP "Later"):
  its level could set the offline cap or the catch-up rate.
- Resolved (operator, 2026-12-14): the unused "Meditate on Your Future"
  constants are removed; the meditation stays an idea in §5.
- Do spells (Act III) share the exact same bar model, or a variant?
