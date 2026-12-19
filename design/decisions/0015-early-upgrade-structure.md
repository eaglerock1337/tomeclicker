# 0015: Early upgrade structure

- **Status**: Implemented (0.10.0, Variant B; accepted by the operator 2026-12-13). Numbers still to be tuned after playtests
- **Date**: 2026-12-13
- **Scope**: `src/lib/config/upgrades.yaml` (the 15 repeatable upgrades), the save migration
  ([0009](0009-save-migrations.md)), `tests/unit/upgrade-manager.test.ts`. Builds on
  [0002](0002-act-1-progression.md) and is measured with the simulator ([0014](0014-balance-simulator.md)).

## Context

Operator, 2026-12-13: early buys come too fast to read what each one does. He asked for fewer
levels per upgrade, with more effect in each.

The sim (0014, seeded, greedy policy) showed, in the first 20 minutes, 141 + 286 buys for the
Holder (5/s) with a 1 s burst of 58 and a median income gain of 0.3% per buy (Casual, watching:
46 + 100 buys, burst 8, 0.3%). The Holder made 158 buys in the minute after reaching L4.

**Root cause: upgrade costs are flat while income jumps.** The cost is `baseCost × m^n` and
doesn't depend on character level. Income rises ×10 per level, ×2 per Discipline and ×3 for
Breakthrough, so an income jump of J× makes log J / log m more levels of every upgrade
affordable:

| Jump       | J   | m = 1.4 (then) | m = 5.4 | m = 10 | m = 12 |
| ---------- | --- | -------------- | ------- | ------ | ------ |
| Level-up   | 10  | 6.8            | 1.4     | 1.0    | 0.93   |
| Discipline | 2   | 2.1            | 0.41    | 0.30   | 0.28   |

Also, base costs were set for L1 prices (50–50,000), but `minLevel` opens many upgrades at L3
or L4, where income is 10³ to 10⁶ times higher, so they arrived nearly free. And each level's
effect was too small to notice (crit chance +0.5% income per level, Research Speed +0.67%,
Click Power level 40 +2.4%).

## Goals / Non-goals

Pacing target, for the Holder and Casual, watching personas:

- Goal: at most 30 upgrade buys in the first 10 min, and at most 80 in the first 20.
- Goal: the median buy raises income by at least 5%, enough to see the EXP/s figure move.
- Goal: a level-up opens about one level per visible upgrade, so the largest 1 s burst is about 10 or fewer.
- Goal: L3, L4, adventure and L5 stay within ±10% of before for the four watching personas.
  Check-in personas stay within one check-in interval (their milestones snap to the 10 or 30 min
  grid). L2 is exempt (a 1–3 minute milestone; change at most 0.7 min).
- Non-goal: removing the burst of buys after a level-up. Flat costs make that impossible from
  YAML alone (see level-scaled costs, below).
- Non-goal: Discipline, Breakthrough and Settled Mind. They stay unchanged.

## Prior art

- **Grimoire, Creations** ([grimoire.md](../reference/grimoire.md)): big, round effect per level
  and a live total "(xN)". We take round effects per level; the card should show its total, e.g.
  "Critical Clicks 3/5 · +15%". Creation costs scale together, which supports pricing each
  upgrade for the tier it unlocks at.
- **Grimoire, Research and Legacies**: an Available/Purchased split keeps the list short, and Max
  Buy is earned as a reward. With 5–10 levels per upgrade, Act I doesn't need bulk buying, so it
  stays free to become a later reward.
- **Antimatter Dimensions, Time Studies** ([antimatter-dimensions.md](../reference/antimatter-dimensions.md)):
  modest fixed node prices, with growth carried by the currency that buys them. Cost multipliers
  of ×10–16 move us that way.
- **OUTLINE, upgrades page**: "fast boost at beginning but quickly have diminishing returns" is
  kept. Flat Click Power still gives +500%, +83%, +45% and so on, now in 10 readable steps
  instead of 50.

## Decision

_Accepted (operator, 2026-12-13)._ **Variant B: fewer, bigger levels, priced at unlock.**

- Secondary upgrades drop to **5 levels**: crit chance, crit damage, speed and cost. Each level
  gets a round effect: +5% crit chance, +20% crit damage, −1 s duration, −10% cost. The cost
  multiplier per level is ×12.
- The flat power upgrades keep **10 levels**. Click Power is ×10 per level and Research Power ×6.5.
  The masteries get 5 levels at ×16.
- **The effect at max level is unchanged** for every upgrade. Crit chance reaches its 25% cap and
  crit damage its 1.5 cap.
- **Staggered unlocks** (accepted): Click Power alone at L1. Research Power and Critical Clicks at
  L2. Devastating Click, Research Speed, Click Mastery, Focus Flow and the Library upgrades at L3.
  L4 is unchanged.
- **L3 and L4 upgrades are priced for L3/L4 income.** Studying upgrades cost about 100–150× the old base.
- Each upgrade's `effect` text is updated to match its new value.
- **First Click Power at 100** (accepted).
- **Focus Flow, Intense Thoughts and Mnemonic Devices stay**, at B's numbers. They can be
  reworked when a later act gives them a job.
- **The burst after a level-up is accepted for now** as the RPG level-up moment: 7–13 buys in a
  minute, then 1–3 a minute until the next level. Level-scaled costs are revisited only if a
  playtest still feels too fast.
- The sim reports the fraction of time an upgrade is affordable, so the green cue's meaning can
  be measured.

Full numbers are in the appendix. Cadence, from the sim:

| Persona          | Buys 0–10 min | Buys 10–20 min | Largest burst in 1 s | Median gain per buy |
| ---------------- | ------------- | -------------- | -------------------- | ------------------- |
| Holder           | 27            | 42             | 7                    | 5.8%                |
| Casual, watching | 10            | 19             | 2                    | 11.1%               |

Pacing, as sim minutes (change from before):

| Persona                  | L2         | L3         | L4         | Adventure   | L5          |
| ------------------------ | ---------- | ---------- | ---------- | ----------- | ----------- |
| Fast clicker             | 0.6 (−24%) | 4.1 (−6%)  | 11.8 (+2%) | 25.6 (−2%)  | 36.5 (+2%)  |
| Holder                   | 0.9 (−24%) | 6.2 (−7%)  | 18.0 (+2%) | 34.1 (+3%)  | 49.5 (+2%)  |
| Casual, watching         | 2.2 (−24%) | 13.0 (−8%) | 40.6 (−4%) | 67.8 (+2%)  | 88.2 (+1%)  |
| Idle, watching           | 2.2 (−24%) | 35.7 (+6%) | 86.0 (+1%) | 113.2 (+3%) | 133.8 (+3%) |
| Casual, 10-min check-ins | 2.2        | 40 (−1)    | 100 (−1)   | 140 (−1)    | 170 (−2)    |
| Idle, 30-min check-ins   | 2.2        | 90         | 210        | 330 (−1)    | 390         |

For the check-in personas, the bracketed figure is the change in check-in visits. Earlier times
were 2.9 / 50 / 110 / 150 / 190 and 2.9 / 90 / 210 / 360 / 390.

**Sim caveats.** The greedy policy buys everything it can afford in the same second, so burst
sizes are an upper bound. It also ignores studying upgrades until L4, which inflates the burst at L4.

Rejected alternatives:

- **A. Bundle ×5** (50 → 10 levels, masteries 20 → 5): the Holder still makes 33 / 75 buys, median gain only +2.0%, Casual L4 −13%.
- **C. B minus Mnemonic Devices, Intense Thoughts and Focus Flow**: disabling each moves adventure time today by 0.0%, ≤0.5% and ≤2%. Median gain +8.5% but L5 +11%; it removes names the operator chose, and saved levels are dropped. A possible follow-up, the operator's call.
- **Cap on levels per character level**: needs a schema field and code. At 2 per level adventure is +16–56% and L5 +25–78%; at 3 the cadence barely changes.
- **Level-scaled costs** (cost × 10^(level − minLevel)): the only way to make every buy cost ~30 s of income and remove the post-level-up burst, but it needs code and "prices go up when I level" feels bad. Not simulated; revisit only if B's burst still feels fast.

## Rollout & verification

1. **Prerequisite: the 0009 save migration machinery** (stack PR #5). `migrateUpgrades` copies
   `currentLevel` by id without capping at `maxLevel`; an old save with Click Power 50 would load
   under B as +250 click power. Rescaling changes what a saved level means, which 0009 counts as
   a breaking change.
2. **Migration step**: the rescale lands in the 1.0 → 2.0 migration, with everything else the
   ledger owes. B ships in the same release as 2.0 (stack PRs #5 and #6 merge together). No
   removals, so no refund question. Each saved level is rescaled, rounded and capped at the new maximum:
   - ÷5 for upgrades going from 50 to 10 levels.
   - ÷10 for upgrades going from 50 to 5 levels.
   - ÷4 for masteries going from 20 to 5 levels.

   It ships with a fixture save and a test that loads an old save.

   **As built** (`rescaleUpgradesVariantB` in `save-migrations.ts`, right after `slimUpgrades`):
   - It divides by an explicit old → new level table inside the step, not by the live YAML, so
     later tuning can't change what a shipped step does.
   - **Rounding: to the nearest level (`Math.round`, 2.5 → 3), but any level above 0 keeps at
     least 1** (judgement call, not an operator decision). A purchase must never vanish: without
     the floor, levels 1–4 of a ÷10 upgrade (1–2 of a ÷5 one, 1 of a ÷4 one) would round to 0.
     Cost of the floor: a player with a fraction of a level gets a whole level's effect (at most
     +5% crit chance, +20% crit damage, −1 s, −10% study cost, or one flat or mastery step),
     capped at the new maximum.
   - Apart from the floor, rounding moves a saved level by at most half a new-unit level, up or
     down. The effect at max level is unchanged.
   - `migrateUpgrades` now also caps a saved level at the current `maxLevel` (defence in depth).

3. **YAML change**: the appendix numbers and the `effect` texts, plus updated assertions in
   `upgrade-manager.test.ts`.
4. **Verification**: `npm run sim` reproduces the two tables above within rounding, then the
   operator playtests on a Pages preview.

   **Checked 2026-12-13**: all six personas reproduce the pacing table to 0.1 min, and the
   cadence counts and median gains (over buys that raise income). The sim also reports the share
   of time an upgrade is affordable: 86–99% across the six personas up to the adventure unlock
   (Fast clicker 93%, Holder 91%, Casual watching 86%, Idle watching 95%, Casual check-ins 96%,
   Idle check-ins 99%), so the cue is lit almost all the time. Not yet investigated why; the
   greedy policy's wait-plus-payback scoring (which can skip an affordable upgrade) is a
   suspect, not a finding.

5. **Rollback**: revert the YAML. Already-migrated saves would need the inverse step, so
   rollback is only clean before release.

Related (operator, same day, recorded in [0002](0002-act-1-progression.md) and
[0012](0012-retreat-and-knowledge.md)): L5 is the first run's hard level cap, shown as "Max
level"; the first retreat needs L5 and the four physical stats maxed.

## Appendix: Variant B numbers (accepted to try, 2026-12-13; tuned after the playtest)

Discipline, Breakthrough and Settled Mind are unchanged.

```yaml
click-power: { maxLevel: 10, effectValue: 5, baseCost: 100, costMultiplier: 10, minLevel: 1 }
critical-clicks: { maxLevel: 5, effectValue: 0.05, baseCost: 1600, costMultiplier: 12, minLevel: 2 }
devastating-click:
  { maxLevel: 5, effectValue: 0.2, baseCost: 20000, costMultiplier: 12, minLevel: 3 }
click-mastery: { maxLevel: 5, effectValue: 0.2, baseCost: 100000, costMultiplier: 16, minLevel: 3 }
research-power: { maxLevel: 10, effectValue: 125, baseCost: 2500, costMultiplier: 6.5, minLevel: 2 }
research-speed: { maxLevel: 5, effectValue: 1.0, baseCost: 15000, costMultiplier: 12, minLevel: 3 }
focus-flow: { maxLevel: 5, effectValue: 0.05, baseCost: 50000, costMultiplier: 12, minLevel: 3 }
intense-thoughts:
  { maxLevel: 5, effectValue: 0.2, baseCost: 200000, costMultiplier: 12, minLevel: 4 }
research-mastery:
  { maxLevel: 5, effectValue: 0.8, baseCost: 1000000, costMultiplier: 16, minLevel: 4 }
studying-power:
  { maxLevel: 10, effectValue: 0.05, baseCost: 300000, costMultiplier: 5.4, minLevel: 3 }
studying-speed: { maxLevel: 5, effectValue: 1.0, baseCost: 500000, costMultiplier: 12, minLevel: 3 }
studying-efficiency:
  { maxLevel: 5, effectValue: 0.1, baseCost: 600000, costMultiplier: 12, minLevel: 3 }
perfect-form: { maxLevel: 5, effectValue: 0.05, baseCost: 800000, costMultiplier: 12, minLevel: 4 }
devastating-studying:
  { maxLevel: 5, effectValue: 0.2, baseCost: 1000000, costMultiplier: 12, minLevel: 4 }
studying-mastery:
  { maxLevel: 5, effectValue: 0.2, baseCost: 3000000, costMultiplier: 16, minLevel: 4 }
```
