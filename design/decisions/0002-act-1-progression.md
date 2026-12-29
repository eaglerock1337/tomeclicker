# 0002: Act I canonical progression curve (levels 1–5)

- **Status**: Implemented (levels 1–5 in 0.10.0; the next-level preview in 0.11.0 and level 5's additions in 0.12.0). Still open: the Antimatter Dimensions-style card sentences (Decision round 3)
- **Date**: 2026-12-10
- **Scope**: `src/lib/constants/game.ts`, `src/lib/config/upgrades.yaml`, `game.ts`, stats/upgrade managers, `design/OUTLINE.md`

## Context

OUTLINE.md, the 0.1.5 session, MVP.md and the 0.3.0 code disagreed on the Act I curve. This doc
is the canon; numbers live in data (hard rule 3, `balance.yaml`). Where OUTLINE disagrees, this
doc wins (operator, 2026-12-12: OUTLINE stays a snapshot of the original ideas).

## Goals / Non-goals

- Goal: one table of Act I numbers, all in YAML/config, with a pacing target.
- Pacing target: **~30 min of active play + 1–2 h of idle play** from a fresh save to the
  end-of-demo (adventure unlock). Operator input (2026-12-10):
  - 0.3.0 started to feel grindy around L3, before L4.
  - Stat training should start slow but compound, as in Antimatter Dimensions.
  - Act I needs depth (new decisions, not just longer waits) before the adventure unlock.
  - Operator (2026-12-13): players who check in less often may take longer (the sim's 30-minute
    check-in persona reaches adventure in about 5.5 h). Not ideal, but acceptable.
- Non-goal: adventure, equipment, or retreat numbers (later docs). This doc only fixes the
  hand-off point and the first-run cap they build on.

## Prior art

- Antimatter Dimensions: the first prestige (Dimension Boost/Galaxy) comes within minutes; a
  previewable milestone list sets expectations.
- Grimoire: _operator to supply examples_.

## Brainstorm (2026-12-10)

### Findings

From gamey-boi's optimal-play simulator on the 0.3.0 formulas (stats left out; estimates):

| Player                | L2      | L3       | L4           |
| --------------------- | ------- | -------- | ------------ |
| 5 clicks/s + research | 1.8 min | 9.5 min  | **40.5 min** |
| 2 clicks/s + research | 4.6 min | 19.9 min | **77 min**   |

- **The wall is L3→L4, about 75% of the time to L4.** Level cost rose 1000× per level against an
  8× level multiplier, and Discipline gave 2× for 10× its cost; both work out to an EXP rate of
  about spend^0.3. By L3 the flat upgrades are used up and nothing new arrives.
- **Stat training is a pure sink in Act I.** It costs EXP, takes the only idle slot from
  Research, and feeds nothing back.
- Two bugs found and fixed (round 1/2): Research completion paid `10^(L−1)` while the displayed
  rate used `8^(L−1)` (now both use `LEVEL_POWER_MULTIPLIER`); the Research speed calc assumed a
  10 s base but `RUMINATE_BASE_DURATION` is 15 s.

### Operator direction (2026-12-10)

1. Level cost growth stays 1000× for now.
2. Adventure gate unchanged for now.
3. Stats boost **combat** EXP (adventure), not Act I EXP.
4. L3/L4 depth: a mini-reset is welcome; the preferred first move is more upgrades around L3/L4
   to shape the curve, or a plain rebalance.
5. Playstyle forks start at adventure mode, not in Act I.

### Ideas kept for later acts

- **Second idle slot** (Grimoire Magic loadout): becomes the meditation and spell slot; the
  tomes have about 110 leveled techniques.
- **Playstyle fork** (Grimoire Society), from adventure onward.
- **Feats** (Grimoire Legacies, AD challenges): restricted runs that reward UI or automation,
  feeding the achievements page.
- **Level milestone preview** (AD; OUTLINE asks for it): built, see round 3.
- **Training momentum**: consecutive sessions on one stat stack (ROADMAP).

## Decision

### Decision (round 1, 2026-12-10)

Approved by the operator:

- **One level multiplier**, `LEVEL_POWER_MULTIPLIER` in `constants/game.ts`, used by click, idle,
  the displayed Research rate and the Research completion reward. (8 here; 10 since round 2.)
- **Research speed base** reads `RUMINATE_BASE_DURATION` (15 s); the studying speed base reads
  `STUDYING_BASE_DURATION`.
- **Speed Reading bug fixed**: studying duration is `baseDuration / (studyingSpeed × globalSpeed)`.
  It had been multiplied, so buying the upgrade slowed studying.
- **Stat EXP per session**: `STUDYING_REWARD`, which is what completion pays.
- **Discipline generalised**: the EXP multiplier is the product over all upgrades with
  effectType `discipline` of effectValue^level.
- **Breakthrough** (special, L3): 3× all EXP, one level.
- **Settled Mind** (special, L3): cost 100M, one level. Each Research completion pays a bonus of
  `max(0, (2 − 1) × researchReward − clickExpSinceResearch)`, so every cycle pays at least 2× the
  Research reward and clicking is never a net loss. The accumulator is transient (not saved) and
  resets on every Research completion. Research only, not stat studying.

### Decision (round 2, 2026-12-11)

The operator's playtest of round 1 still felt slow. gamey-boi's sim showed that more than half of
an active run was the stat segment (L4 → all four stats at 5), which no level multiplier affects
because stat training has no level term. The operator picked "variant D, but keep the study bump
to 25":

- `LEVEL_POWER_MULTIPLIER = 10`.
- `STUDYING_REWARD = 25`.
- Breakthrough cost 100M (Settled Mind stays 100M).
- **Bug fix**: idle-action speed is reapplied on every restart, on load and after any upgrade
  purchase (Research Speed and Speed Reading never reached an already-running action).
- **Bug fix**: displayed Research and stat rewards use the same helpers as the amounts paid.
- **Auto-Research fallback**: if stat training can't restart (unaffordable or at the stat cap),
  Research starts instead of the action freezing.
- **Stat goal**: crossing `ADVENTURE_STAT_REQUIREMENT` (5) does not stop training (operator,
  2026-12-11); players may train past 5 before adventure. The Library card shows a persistent
  "goal reached" badge, and the crossing raises the transient Library nav notice once. The
  "paused" marker from the fallback is transient; nothing new is saved.

Pacing (gamey-boi sim, minutes, foreground tab):

| Profile                  | L4  | Adventure | L5  | Stat segment | Longest dead air before adventure |
| ------------------------ | --- | --------- | --- | ------------ | --------------------------------- |
| Active (5 clicks/s)      | 21  | 36        | 53  | 16           | 6 (L3→L4)                         |
| Casual, watching         | 55  | 81        | 105 | 26           | 16 (L3→L4)                        |
| Idle, watching           | 96  | 122       | 145 | 26           | 24 (L2→L3)                        |
| Casual, 10-min check-ins | 70  | 126       | 160 | 46           | = check-in gap                    |
| Idle, 30-min check-ins   | 210 | 337       | 390 | 97           | = check-in gap                    |

(0015 retuned these slightly.) Breakthrough comes 5.5 / 11.5 / 30 min after L3, at 3.7 / 7.8 / 21
min of income. A 5 clicks/s player never buys Settled Mind, because clicking out-earns its
top-up: it is the idle player's upgrade, as intended.

The first stat level takes about 27 s for an active player, and a full stat to 5 about 4.5 min.
Reward values alone can't produce "start slow, then compound"; that needs a mechanic (ROADMAP:
training momentum).

### Decision (round 3, 2026-12-13): what fills level 5, and the unlock preview

- The first run caps at L5. The lowercase “max level” label follows
  [0020](0020-ui-consistency-pass.md). Level 5 adds the mystery Retreat
  tab and Second Wind (×2 stat EXP from every source). See
  [0012 §26–27](0012-retreat-and-knowledge.md). Meditation remains deferred.
- `ch2-max-level` uses the level 5 trigger independently of Adventure.
  The [Act II interlude](0019-act-interludes.md) replaced the old Adventure
  unlock entry and sits before chapter 2.

- **Next-level preview** (operator, 2026-12-13):
  - From L2, show the upgrades and categories the **next** level unlocks, greyed, with their
    level requirement. Label (operator text): "Unlocks at level {level}", under the upgrade's
    name (spelled out: it fits without wrapping).
  - A whole category that first appears at the next level shows as a greyed header: its name and
    "Unlocks at level {level}", no description, no cards.
  - **One-level upgrades stay simple**, Antimatter Dimensions style: what it does and what it
    costs, no stats block. The card drops the level badge and the "total"; the details panel
    shows description, effect and cost (the Status row was removed 2026-12-14, since the button
    already says owned).
  - **Later polish: Antimatter Dimensions-style cards.** Each one-level card speaks in a plain
    sentence about what it does (for example "Triples character EXP") and still shows its
    benefit as a value. The sentences are operator text. Not for 0.11; still open.
  - **Normal upgrades only.** Special upgrades (Discipline, Breakthrough, Settled Mind, Second
    Wind and later ones) stay hidden until they unlock, as surprises.
  - Next level only, so the staggered unlocks still drip in.
  - A quiet look, not a cue ([0003](0003-ui-cue-vocabulary.md): green means "act now", one
    next-goal cue at a time).
  - No save change.

### Name bank

For future one-off upgrades: Sudden Clarity, Muscle Memory, Old Habits, Second Wind, Steady
Rhythm, Deliberate Practice, Margin Notes (may collide with the Ch4 notebook), Quiet Hours, Slow
Reading, Let It Simmer, Fresh Eyes, Studious Solitude, Patient Study.

## Rollout & verification

1. Chosen numbers are in YAML, including the level power (`10^(L−1)`) and the discipline
   factors: `balance.yaml`.
2. Save migration if any persisted field changes.
3. Verify pacing with the simulator ([0014](0014-balance-simulator.md)), then playtest on the
   Pages preview.

## Open questions

- Antimatter Dimensions-style card sentences (round 3): still open, operator text.
- **First-run level cap: resolved (operator, 2026-12-13): L5, shown as "Max level".** History:
  4 (2026-12-10), then 5 (2026-12-12), because round 2's 10× put an empty L5 17–24 min after
  adventure. `levels.cap: 5` in `balance.yaml`; `Game.canLevelUp()` is false at the cap, and a
  save already above it keeps its level but can't level further. The stat cap stays 5 × level
  (25 at L5). The first retreat needs L5 and the four physical stats maxed
  ([0012](0012-retreat-and-knowledge.md) §26); fifteen retreats reach max level 20
  ([0006](0006-combat-ap-equipment.md) §1). L4 → L5 is mostly training up to adventure and
  then its first levels; L5 adds a few upgrades that carry the player to the first retreat.

### First training goal (2026-12-29)

The "?" page ([0003](0003-ui-cue-vocabulary.md)) asks for one level in each stat at level 3. The sim's
personas used to train nothing before level 4 and now follow it. Minutes, seeds 1001 to 1006:

| Persona                  | L4 before | L4 after | Adventure before | Adventure after |
| ------------------------ | --------- | -------- | ---------------- | --------------- |
| Fast clicker             | 11.8      | 12.7     | 26.2             | 25.6            |
| Holder                   | 18.0      | 19.4     | 33.4             | 32.9            |
| Casual, watching         | 40.4      | 45.5     | 67.8             | 69.8            |
| Idle, watching           | 85.5      | 94.6     | 112.7            | 119.5           |
| Casual, 10-min check-ins | 100.0     | 110.0    | 140.0            | 150.0           |
| Idle, 30-min check-ins   | 210.0     | 210.0    | 330.0            | 330.0           |

## Appendix: where Act I started (0.3.0), for reference

What the 0.3.0 code did (OUTLINE, the archived 0.1.5 session and MVP.md disagreed with it and
each other; this doc is the canon). Unless noted, still true:

- Level-up cost 1k × 1000^(L−1) (OUTLINE said L2 ≈ 1k then ~10×/level; 0.1.5 said 100× steps).
- Per-level power multiplier was 8^(L−1), hardcoded; now 10^(L−1) as `levels.powerMultiplier` in `balance.yaml`.
- Discipline 2^level (0.1.5 had 5× all EXP).
- Stats trainable in Act I: STR/AGI/WIL/END; INT/WIS locked (OUTLINE said all 6).
- Stat cap by level: 0 until L3, then 5 × level (`calculations.ts`; OUTLINE said 5 × level from L1).
- Adventure gate: L4 and one level in each stat to see the page (since 2026-12-29, [0003](0003-ui-cue-vocabulary.md)), STR/AGI/WIL/END ≥ 5, and a name set; no meditation step
  (MVP.md had L3 + all stats ≥ 5 → meditation; OUTLINE had every stat at 1).
- First-run level cap: none at 0.3.0; now L5 (`levels.cap`), since 2026-12-13.
- Upgrades page unlock: 50 EXP (OUTLINE also said "Level 2").
