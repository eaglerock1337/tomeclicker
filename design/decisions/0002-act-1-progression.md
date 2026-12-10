# 0002: Act I canonical progression curve (levels 1–5)

- **Status**: Draft
- **Date**: 2026-12-10
- **Scope**: `src/lib/constants/game.ts`, `src/lib/config/upgrades.yaml`, `game.ts`, stats/upgrade managers, `design/OUTLINE.md`

## Context

Four sources describe the Act I curve, and they disagree. The code (0.3.0)
is what players actually get. This doc picks one canon, moves its numbers
into data (hard rule 3), and becomes the reference that OUTLINE.md and the
archived 0.1.5 session give way to.

| Topic                       | OUTLINE.md               | 0.1.5 session (archived)       | MVP.md (archived)               | Code (0.3.0)                                                 |
| --------------------------- | ------------------------ | ------------------------------ | ------------------------------- | ------------------------------------------------------------ |
| Level-up cost               | L2 ≈ 1k, then ~10×/level | 100 → 10k → 1M (100×)          | —                               | 1k × 1000^(L−1): 1k, 1M, 1B (`constants/game.ts:38-44`)      |
| Per-level power multiplier  | —                        | —                              | —                               | 8^(L−1) on click and idle, hardcoded (`game.ts:371,399,468`) |
| Discipline                  | —                        | 5× all EXP                     | "satisfying mid-level upgrade"  | 2^level (`game.ts:377,405,449`)                              |
| Stats trainable in Act I    | all 6                    | STR/AGI/WIL/END; INT/WIS later | —                               | INT/WIS locked, matching 0.1.5                               |
| Stat cap by character level | 5 × level, from level 1  | 0 until L3, then 5 × level     | —                               | 0 until L3, then 5 × level (`calculations.ts:289`)           |
| Adventure gate              | every stat at 1          | —                              | L3 + all stats ≥ 5 → meditation | via the "Meditate on the Future" result (`game.ts:828`)      |
| First-run level cap         | 5                        | 4                              | —                               | _to verify_                                                  |
| Upgrades page unlock        | 50 EXP (and "Level 2")   | —                              | —                               | 50 EXP                                                       |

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
- Non-goal: adventure, equipment, or retreat numbers (later docs). This doc
  only fixes the hand-off point and the first-run cap they build on.

## Prior art

- Antimatter Dimensions: the first prestige (Dimension Boost/Galaxy) comes
  within minutes; a previewable milestone list sets expectations.
- Grimoire: _operator to supply examples_.

## Decision

_Pending: gamey-boi proposes 2–3 coherent options with pacing tables; the
operator picks one._

## Alternatives considered

| Option | Pros | Cons | Why not |
| ------ | ---- | ---- | ------- |

## Rollout & verification

1. Move the chosen numbers into YAML (incl. the hardcoded 8^(L−1) and
   discipline factors).
2. Save migration, if any persisted field changes.
3. Verify the pacing with the simulator (design 0003), then playtest on the Pages preview.

## Open questions

- Should OUTLINE.md be updated to point here, or keep its original wording as the vision?
- First-run level cap. 0.3.0 has no hard cap, but its content stops at L4,
  and L5 costs 1T EXP at 1000× per level. Operator (2026-12-10): keep what
  0.3.0 effectively does, i.e. **4**, unless gamey-boi's rebalance argues
  otherwise. Retreat would then raise the cap from there.
