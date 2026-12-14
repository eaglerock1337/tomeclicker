# 0002: Act I canonical progression curve (levels 1–5)

- **Status**: Implemented (levels 1–5 in 0.10.0; the next-level preview in 0.11.0 and level 5's additions in 0.12.0). Still open: the Antimatter Dimensions-style card sentences (Decision round 3)
- **Date**: 2026-12-10
- **Scope**: `src/lib/constants/game.ts`, `src/lib/config/upgrades.yaml`, `game.ts`, stats/upgrade managers, `design/OUTLINE.md`

## Context

Four sources describe the Act I curve, and they disagree. The code (0.3.0)
is what players actually get. This doc picks one canon, moves its numbers
into data (hard rule 3), and becomes the reference that OUTLINE.md and the
archived 0.1.5 session give way to.

| Topic                       | OUTLINE.md               | 0.1.5 session (archived)       | MVP.md (archived)               | Code (0.3.0)                                                                                                                            |
| --------------------------- | ------------------------ | ------------------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Level-up cost               | L2 ≈ 1k, then ~10×/level | 100 → 10k → 1M (100×)          | —                               | 1k × 1000^(L−1): 1k, 1M, 1B (`constants/game.ts:38-44`)                                                                                 |
| Per-level power multiplier  | —                        | —                              | —                               | 8^(L−1) on click and idle, hardcoded (`game.ts:371,399,468`). **10^(L−1) since round 2**, as `levels.powerMultiplier` in `balance.yaml` |
| Discipline                  | —                        | 5× all EXP                     | "satisfying mid-level upgrade"  | 2^level (`game.ts:377,405,449`)                                                                                                         |
| Stats trainable in Act I    | all 6                    | STR/AGI/WIL/END; INT/WIS later | —                               | INT/WIS locked, matching 0.1.5                                                                                                          |
| Stat cap by character level | 5 × level, from level 1  | 0 until L3, then 5 × level     | —                               | 0 until L3, then 5 × level (`calculations.ts:289`)                                                                                      |
| Adventure gate              | every stat at 1          | —                              | L3 + all stats ≥ 5 → meditation | L4 to see the page (`game.ts:887`), STR/AGI/WIL/END ≥ 5 (`game.ts:896`), and a name set in `adventure.svelte`. No meditation step.      |
| First-run level cap         | 5                        | 4                              | —                               | none at 0.3.0. **L5, enforced since 2026-12-13** (`levels.cap`)                                                                         |
| Upgrades page unlock        | 50 EXP (and "Level 2")   | —                              | —                               | 50 EXP                                                                                                                                  |

## Goals / Non-goals

- Goal: one table of Act I numbers, all in YAML/config, with a pacing target.
- Goal: pacing target from MVP.md, to be confirmed: **~30 min of active play +
  1–2 h of idle play** from a fresh save to the end-of-demo (adventure unlock).
- Operator input (2026-12-10):
  - The pacing target above still stands.
  - 0.3.0 starts to feel grindy around L3, before L4.
  - Stat training should start slow but compound, as in Antimatter Dimensions.
  - Act I must have enough depth (new decisions, not just longer waits) to
    stay interesting before the adventure unlock.
  - Operator (2026-12-13): players who check in less often may take longer
    than the target (the sim's 30-minute check-in persona reaches adventure
    in about 5.5 h). Not ideal, but acceptable: they still make progress.
- Non-goal: adventure, equipment, or retreat numbers (later docs). This doc
  only fixes the hand-off point and the first-run cap they build on.

## Prior art

- Antimatter Dimensions: the first prestige (Dimension Boost/Galaxy) comes
  within minutes; a previewable milestone list sets expectations.
- Grimoire: _operator to supply examples_.

## Brainstorm (2026-12-10)

### Findings

These come from gamey-boi's optimal-play simulator, which uses the 0.3.0
formulas and leaves stats out. The numbers are estimates.

| Player                | L2      | L3       | L4           |
| --------------------- | ------- | -------- | ------------ |
| 5 clicks/s + research | 1.8 min | 9.5 min  | **40.5 min** |
| 2 clicks/s + research | 4.6 min | 19.9 min | **77 min**   |

- **The wall is L3→L4, about 75% of the time to L4.** The level cost rises
  1000× per level against an 8× level multiplier (10× since round 2), and Discipline gives 2×
  for 10× its cost. Both work out to an EXP rate of about spend^0.3. By L3
  the flat upgrades are used up, and nothing new arrives.
- **Stat training is a pure sink in Act I.** It costs EXP, takes the only
  idle slot away from Research, and feeds nothing back.
- **Bugs**, confirmed in the code:
  - Research completion pays `10^(L−1)` (`idle-action-manager.ts:504`),
    while the displayed rate used `8^(L−1)` (`game.ts:468`). Fixed in round 2: both use `LEVEL_POWER_MULTIPLIER` (now 10).
  - The Research speed calc assumes a 10 s base (`calculations.ts:214`),
    but `RUMINATE_BASE_DURATION` is 15 s.

### Operator direction

1. **Level cost growth**: keep 1000× for now. gamey-boi may propose a
   change after the rebalance.
2. **Adventure gate**: unchanged for now.
3. **Stats**: they boost **combat** EXP (adventure), not Act I EXP.
4. **L3/L4 depth**: a mini-reset is welcome. The preferred first move is
   more upgrades around L3/L4 to shape the curve, or a plain rebalance.
5. **Playstyle forks**: from adventure mode onward, not in Act I.

### Ideas kept for later acts

- **Second idle slot** (Grimoire Magic loadout). It becomes the
  meditation and spell slot; the tomes have about 110 leveled techniques.
- **Playstyle fork** (Grimoire Society), from adventure onward (direction 5).
- **Feats** (Grimoire Legacies, AD challenges): restricted runs that reward
  UI or automation, feeding the achievements page.
- **Level milestone preview** (AD; OUTLINE asks for it).
- **Training momentum**: consecutive sessions on one stat stack.

## Decision

_Pending: gamey-boi proposes 2–3 coherent options with pacing tables; the
operator picks one._

### Decision (round 1, 2026-12-10)

Approved by the operator:

- **One level multiplier**: `LEVEL_POWER_MULTIPLIER = 8` in
  `constants/game.ts`, used by click, idle, the displayed Research rate and
  the Research completion reward (which paid 10^(L−1) before).
- **Research speed base** reads `RUMINATE_BASE_DURATION` (15 s) instead of a
  hardcoded 10 s; the studying speed base reads `STUDYING_BASE_DURATION`.
- **Speed Reading bug fixed**: studying duration is
  `baseDuration / (studyingSpeed × globalSpeed)`. It was multiplied, so
  buying the upgrade made studying slower.
- **Stat EXP per session**: `STUDYING_REWARD` is 20 and is what completion pays.
- **Discipline generalised**: the EXP multiplier is the product over all
  upgrades with effectType `discipline` of effectValue^level.
- **Breakthrough** (new, special, L3): 3× all EXP, cost 30M, one level.
- **Settled Mind** (new, special, L3): cost 100M, one level. Each Research
  completion pays a bonus of `max(0, (2 − 1) × researchReward − clickExpSinceResearch)`,
  so every cycle pays at least 2× the Research reward and clicking is never a
  net loss. The accumulator is transient (not saved) and resets on every
  Research completion. Research only, not stat studying.

Pacing (gamey-boi sim, estimates, foreground tab; superseded by round 2):

| Profile                                   | L4       | Adventure unlock | Longest dead air |
| ----------------------------------------- | -------- | ---------------- | ---------------- |
| Optimal (5 clicks/s, smart idle)          | ~36 min  | ~46 min          | ~6 min           |
| Casual (2 clicks/s for 30 min, then idle) | ~105 min | ~124 min         | ~23 min          |
| Mostly idle                               | ~144 min | ~163 min         | ~30 min          |

Without Settled Mind: casual ~142 min with 47 min dead air; idle ~180 min.

### Decision (round 2, 2026-12-11; supersedes round 1's numbers)

The operator's playtest of round 1 still felt slow. gamey-boi's sim
(`sim3.py`, kept outside the repo) showed that at 8× more than half of an
active run is the stat segment (L4 → all four stats at 5). Neither 8× nor 10×
affects that segment, because stat training has no level term.

The operator picked "variant D, but keep the study bump to 25":

- `LEVEL_POWER_MULTIPLIER = 10` (was 8).
- `STUDYING_REWARD = 25` (was 20).
- Breakthrough cost 100M (was 30M). Settled Mind stays at 100M.
- **Bug fix**: idle-action speed is reapplied on every restart, on load and
  after any upgrade purchase. Before this, Research Speed and Speed Reading
  never reached an action that was already running.
- **Bug fix**: the displayed Research and stat rewards use the same helpers
  as the amounts actually paid. The Library had shown a stat base of 10.
- **Auto-Research fallback**: if stat training can't restart (unaffordable
  or at the stat cap), Research starts instead of the action freezing.
- **Stop at goal**: when a stat crosses `ADVENTURE_STAT_REQUIREMENT` (5) and
  adventure is still locked, training stops and Research starts. The
  operator chose this over moving on to the next stat, to keep the choice
  manual. Both rules leave a transient "paused" marker; nothing new is
  saved.
  **Superseded 2026-12-11 (operator):** players may train past 5 before
  adventure, so crossing the goal no longer stops training. The Library card
  shows a persistent "goal reached" badge, and the crossing raises the
  transient Library nav notice once.

Pacing (gamey-boi sim, minutes, foreground tab):

| Profile                  | L4  | Adventure | L5  | Stat segment | Longest dead air before adventure |
| ------------------------ | --- | --------- | --- | ------------ | --------------------------------- |
| Active (5 clicks/s)      | 21  | 36        | 53  | 16           | 6 (L3→L4)                         |
| Casual, watching         | 55  | 81        | 105 | 26           | 16 (L3→L4)                        |
| Idle, watching           | 96  | 122       | 145 | 26           | 24 (L2→L3)                        |
| Casual, 10-min check-ins | 70  | 126       | 160 | 46           | = check-in gap                    |
| Idle, 30-min check-ins   | 210 | 337       | 390 | 97           | = check-in gap                    |

For comparison, the round-1 branch reached adventure at 47 / 112 / 157 min
(active / casual / idle, watching).

Breakthrough comes 5.5 / 11.5 / 30 min after L3, at 3.7 / 7.8 / 21 min of
income. A 5 clicks/s player never buys Settled Mind, because clicking out-earns
its top-up. It is the idle player's upgrade, as intended.

The first stat level takes about 27 s for an active player, and a full stat
to 5 about 4.5 min. Reward values alone can't produce "start slow, then
compound"; that needs a mechanic. See ROADMAP: training momentum.

### Decision (round 3, 2026-12-13): what fills level 5, and the unlock preview

- **The first run caps at L5**, shown as "Max level: 5" (see Open questions).
- **L5 adds** a Retreat page (what a retreat needs), **Second Wind** (a
  special upgrade, about ×2–2.5 stat EXP from every source) and a journal
  entry about reaching one's peak. The detail is in
  [0012](0012-retreat-and-knowledge.md) §26–27. Meditation is not an L5
  unlock ([0013](0013-meditation.md) §8).
- **The L5 journal entry** (`ch2-max-level`) sits in chapter 2 (Adventure)
  with a plain level-5 trigger (operator, 2026-12-13). A player who reaches L5
  before adventure sees chapter 2 open early with only this entry; the
  chapter's title then nudges them toward adventure. The entry sorts after
  `ch2-adventure-unlock`, so the usual player reads them in order.
- **Next-level preview** (operator, 2026-12-13):
  - From L2, show the upgrades and categories the **next** level unlocks,
    greyed, with their level requirement, so players can see what's ahead.
    Label (operator text): "Unlocks at level {level}", under the upgrade's
    name (spelled out, operator 2026-12-13: it fits without wrapping).
  - A whole category that first appears at the next level shows as a
    greyed header: its name and "Unlocks at level {level}", with no
    description and no cards (operator, 2026-12-13).
  - **One-level upgrades stay simple** (operator, 2026-12-13), in the
    Antimatter Dimensions style: say what it does and what it costs, with no
    stats block. Today the card already drops the level badge and the
    "total"; the details panel still lists Effect, Cost and a Status row.
    Done (2026-12-14): the Status row is gone (the button already says
    owned), leaving description, effect and cost.
  - **Later polish: Antimatter Dimensions-style cards** (operator,
    2026-12-13). Each one-level card speaks in a plain sentence about what
    it does (for example "Triples character EXP"), and still shows its
    benefit as a value, the way an Antimatter Dimensions upgrade card
    states its effect and the current multiplier. The sentences are
    operator text. Not for 0.11.
  - **Normal upgrades only.** Special upgrades (Discipline, Breakthrough,
    Settled Mind, Second Wind and later ones) stay hidden until they
    unlock, as surprises.
  - Next level only, so the staggered unlocks still drip in.
  - A quiet look, not a cue ([0003](0003-ui-cue-vocabulary.md): green means
    "act now", one next-goal cue at a time).
  - No save change.

### Name bank

For future one-off upgrades: Sudden Clarity, Muscle Memory, Old Habits,
Second Wind, Steady Rhythm, Deliberate Practice, Margin Notes (may collide
with the Ch4 notebook), Quiet Hours, Slow Reading, Let It Simmer, Fresh Eyes,
Studious Solitude, Patient Study.

## Alternatives considered

The brainstorm and rounds 1–2 above record the curves that were tried.

## Rollout & verification

1. Move the chosen numbers into YAML (incl. the level power, `10^(L−1)`
   since round 2, and the discipline factors). Done: `balance.yaml`.
2. Save migration, if any persisted field changes.
3. Verify the pacing with the simulator ([0014](0014-balance-simulator.md)), then playtest on the Pages preview.

## Open questions

- Resolved (operator, 2026-12-12): OUTLINE stays a snapshot of the
  original ideas. Where it disagrees, this doc wins.
- First-run level cap. 0.3.0 has no hard cap, but its content stops at L4,
  and L5 costs 1T EXP at 1000× per level. Operator (2026-12-10): keep what
  0.3.0 effectively does, i.e. **4**, unless gamey-boi's rebalance argues
  otherwise. Retreat would then raise the cap from there.
  Round 2 (10×) puts an empty L5 about 17–24 min after adventure, so this
  needs a decision before more content lands.
  **Decided (operator, 2026-12-12): the first-run cap is 5.** This replaces
  the 2026-12-10 answer of 4. Fifteen retreats then reach max level 20
  ([0006](0006-combat-ap-equipment.md) §1). Still open: what fills L5, so
  it isn't the empty level that round 2 found.
  **Direction (operator, 2026-12-12), to be sized by gamey-boi's pacing:**
  L4 → L5 is mostly training up to adventure and then its first levels.
  Reaching L5 likely unlocks a few extra upgrades that carry the player a
  little further before the first retreat. The stat cap stays 5 × level
  (20 at L4, 25 at L5). The operator leans toward 20 as the first run's
  ceiling, which leaves more room to scale up; that reopens a first-run
  level cap of 4 versus 5. The simulator decides.
  **Resolved (operator, 2026-12-13): the first run's level cap is L5, shown
  as "Max level".** `levels.cap: 5` in `balance.yaml`; `Game.canLevelUp()` is
  false at the cap, and a save already above it keeps its level but can't
  level further. The stat cap is 25 at L5. The first retreat needs L5 and the
  four physical stats maxed ([0012](0012-retreat-and-knowledge.md) §26).
  The level card shows "Max level" at the cap.
