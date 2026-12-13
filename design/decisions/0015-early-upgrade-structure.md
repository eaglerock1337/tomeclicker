# 0015: Early upgrade structure

- **Status**: Implemented (0.10.0, Variant B; accepted by the operator 2026-12-13). Numbers still to be tuned after playtests
- **Date**: 2026-12-13
- **Scope**: `src/lib/config/upgrades.yaml` (the 15 repeatable upgrades), the save migration
  ([0009](0009-save-migrations.md)), `tests/unit/upgrade-manager.test.ts`. Builds on
  [0002](0002-act-1-progression.md) and is measured with the simulator ([0014](0014-balance-simulator.md)).

## Context

Operator, 2026-12-13: early buys come too fast to read what each one does. He asked for fewer
levels per upgrade, with more effect in each.

The sim (0014, seeded, greedy policy) shows the cadence in the first 20 minutes:

| Persona          | Buys 0–10 min | Buys 10–20 min | Largest burst in 1 s | Median income gain per buy |
| ---------------- | ------------- | -------------- | -------------------- | -------------------------- |
| Holder (5/s)     | 141           | 286            | 58                   | 0.3%                       |
| Casual, watching | 46            | 100            | 8                    | 0.3%                       |

The Holder makes 158 buys in the minute after reaching L4.

**Root cause: upgrade costs are flat while income jumps.** The cost is `baseCost × m^n` and
doesn't depend on character level. Income rises ×10 per level, ×2 per Discipline and ×3 for
Breakthrough. Any income jump of J× makes log J / log m more levels of every upgrade affordable:

| Jump       | J   | m = 1.4 (today) | m = 5.4 | m = 10 | m = 12 |
| ---------- | --- | --------------- | ------- | ------ | ------ |
| Level-up   | 10  | 6.8             | 1.4     | 1.0    | 0.93   |
| Discipline | 2   | 2.1             | 0.41    | 0.30   | 0.28   |

A second effect makes it worse. Base costs are set for L1 prices (50–50,000), but `minLevel` opens
many upgrades at L3 or L4, where income is 10³ to 10⁶ times higher. Those upgrades arrive nearly
free and are bought at once.

The effect of each level is also too small to notice. A level of crit chance adds about +0.5%
income, a level of Research Speed +0.67%, and Click Power level 40 +2.4%.

## Goals / Non-goals

Pacing target, for the Holder and Casual, watching personas:

- Goal: at most 30 upgrade buys in the first 10 min, and at most 80 in the first 20.
- Goal: the median buy raises income by at least 5%, enough to see the EXP/s figure move.
- Goal: a level-up opens about one level per visible upgrade, so the largest 1 s burst is about 10 or fewer.
- Goal: L3, L4, adventure and L5 stay within ±10% of today for the four watching personas.
  Check-in personas stay within one check-in interval, because their milestones snap to the 10 or 30 min
  grid. L2 is exempt, since it's a 1–3 minute milestone (a change of at most 0.7 min).
- Non-goal: removing the burst of buys after a level-up. Flat costs make that impossible from YAML alone
  (see the level-scaled-costs alternative).
- Non-goal: Discipline, Breakthrough and Settled Mind. They stay unchanged.

## Prior art

- **Grimoire, Creations** ([grimoire.md](../reference/grimoire.md)). Each card has a big, round effect
  ("+100% tap rune gain", "Comprehension (+20%)") and shows its live total "(xN)". We take the round
  effects per level. The card should show its total, e.g. "Critical Clicks 3/5 · +15%". The note
  infers that Creation costs scale together, which supports pricing each upgrade for the tier it unlocks at.
- **Grimoire, Research and Legacies** ([grimoire.md](../reference/grimoire.md)). An Available/Purchased
  split keeps the list short, and Max Buy is earned as a reward. With 5–10 levels per upgrade, Act I
  doesn't need bulk buying, so it stays free to become a later reward.
- **Antimatter Dimensions, Time Studies** ([antimatter-dimensions.md](../reference/antimatter-dimensions.md)).
  "Modest fixed node prices, with growth carried by the currency that buys them." There are few
  distinct buys, and the growth sits in the currency. Cost multipliers of ×10–16 move us that way.
- **OUTLINE, upgrades page**: "fast boost at beginning but quickly have diminishing returns". This is
  kept. Flat Click Power still gives +500%, +83%, +45% and so on, now in 10 readable steps instead of 50.

## Decision

_Accepted (operator, 2026-12-13)._ **Variant B: fewer, bigger levels, priced at unlock.**

- Secondary upgrades drop to **5 levels**: crit chance, crit damage, speed and cost. Each level
  gets a round effect: +5% crit chance, +20% crit damage, −1 s duration, −10% cost. The cost
  multiplier per level is ×12.
- The flat power upgrades keep **10 levels**. Click Power is ×10 per level and Research Power ×6.5.
  The masteries get 5 levels at ×16.
- **The effect at max level is unchanged** for every upgrade. Crit chance reaches its 25% cap and
  crit damage its 1.5 cap.
- **Staggered unlocks**: Click Power alone at L1. Research Power and Critical Clicks at L2. Devastating
  Click, Research Speed, Click Mastery, Focus Flow and the Library upgrades at L3. L4 is unchanged.
- **L3 and L4 upgrades are priced for L3/L4 income.** Studying upgrades cost about 100–150× today's base.
- Each upgrade's `effect` text is updated to match its new value.

Full numbers are in the appendix.

Cadence, from the sim:

| Persona          | Buys 0–10 min | Buys 10–20 min | Largest burst in 1 s | Median gain per buy |
| ---------------- | ------------- | -------------- | -------------------- | ------------------- |
| Holder           | 27            | 42             | 7                    | 5.8%                |
| Casual, watching | 10            | 19             | 2                    | 11.1%               |

Pacing, as sim minutes (change from today):

| Persona                  | L2         | L3         | L4         | Adventure   | L5          |
| ------------------------ | ---------- | ---------- | ---------- | ----------- | ----------- |
| Fast clicker             | 0.6 (−24%) | 4.1 (−6%)  | 11.8 (+2%) | 25.6 (−2%)  | 36.5 (+2%)  |
| Holder                   | 0.9 (−24%) | 6.2 (−7%)  | 18.0 (+2%) | 34.1 (+3%)  | 49.5 (+2%)  |
| Casual, watching         | 2.2 (−24%) | 13.0 (−8%) | 40.6 (−4%) | 67.8 (+2%)  | 88.2 (+1%)  |
| Idle, watching           | 2.2 (−24%) | 35.7 (+6%) | 86.0 (+1%) | 113.2 (+3%) | 133.8 (+3%) |
| Casual, 10-min check-ins | 2.2        | 40 (−1)    | 100 (−1)   | 140 (−1)    | 170 (−2)    |
| Idle, 30-min check-ins   | 2.2        | 90         | 210        | 330 (−1)    | 390         |

For the check-in personas, the bracketed figure is the change in check-in visits. Today's times are
2.9 / 50 / 110 / 150 / 190 and 2.9 / 90 / 210 / 360 / 390.

Every level-up still opens a burst of about one level per upgrade: 7–13 buys in a minute, then 1–3 buys
a minute until the next level. This proposal accepts that as the RPG level-up moment (open question 2).

**Sim caveats.** The greedy policy buys everything it can afford in the same second, so the burst
sizes are an upper bound. It also ignores studying upgrades until L4, which inflates the burst at L4.

## Alternatives considered

| Option                                                                                                                                                    | Pros                                                                                      | Cons                                                                                                                 | Why not                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **A. Bundle ×5**: every 50 levels → 10 (×5 effect, ×5.4 cost); masteries 20 → 5                                                                           | Smallest diff; same structure                                                             | Holder still makes 33 / 75 buys; median gain only +2.0%; Casual L4 −13%                                              | Only half fixes the readability                                         |
| **C. B minus three upgrades**: remove Mnemonic Devices, Intense Thoughts and Focus Flow. Disabling each moves adventure time today by 0.0%, ≤0.5% and ≤2% | Shorter menu; median gain +8.5%                                                           | L5 +11%; removes names the operator chose; saved levels are dropped                                                  | Possible follow-up; the operator's call (open question 5)               |
| **Cap on levels per character level**, like the stat cap of 5 × level                                                                                     | Meters buys without repricing                                                             | Needs a schema field and code. At 2 per level: adventure +16–56%, L5 +25–78%. At 3 per level: cadence barely changes | Slows the stat segment and doesn't beat B                               |
| **Level-scaled costs**: cost × 10^(level − minLevel)                                                                                                      | The only way to make every buy cost ~30 s of income and remove the burst after a level-up | Code change; "prices go up when I level" feels bad                                                                   | Not simulated. Revisit only if B's burst still feels fast in a playtest |

## Rollout & verification

1. **Prerequisite: the save migration machinery from 0009** (stack PR #5). `migrateUpgrades` copies
   `currentLevel` by id and doesn't cap it at `maxLevel`. An old save with Click Power 50 would load
   under B as +250 click power. Rescaling changes what a saved level means, which 0009 counts as a
   breaking change.
2. **Migration step**: rescale each saved level, rounded and capped at the new maximum:
   - ÷5 for upgrades going from 50 to 10 levels.
   - ÷10 for upgrades going from 50 to 5 levels.
   - ÷4 for masteries going from 20 to 5 levels.

   The step ships with a fixture save and a test that loads an old save. If B is approved before
   2.0 ships, fold the step into the 1.0 → 2.0 migration (the SAVE-MIGRATIONS.md batching policy).

   **As built** (`rescaleUpgradesVariantB` in `save-migrations.ts`, right after `slimUpgrades`):
   - It divides by an explicit old → new level table inside the step, not by the live YAML, so
     later tuning can't change what a shipped step does.
   - **Rounding: to the nearest level, but any level above 0 keeps at least 1** (judgement call,
     not in the operator's decisions). A purchase must never vanish: without the floor, levels 1–4
     of a ÷10 upgrade (1–2 of a ÷5 one, 1 of a ÷4 one) would round to 0 and the player would lose the
     upgrade and what they paid for it. Cost of the floor: a player with a fraction of a level
     gets a whole level's effect. That's at most +5% crit chance, +20% crit damage, −1 s, −10% study
     cost, or one step of a flat or mastery bonus, and it is capped at the new maximum.
     Rounding half up (`Math.round`) means 2.5 → 3.
   - Apart from the floor, rounding moves a saved level by at most half a level in the new unit,
     up or down, so a migrated player can land a little above or below their old effect. The
     effect at max level is unchanged.
   - `migrateUpgrades` now also caps a saved level at the current `maxLevel` (defence in depth).

3. **YAML change**: the appendix numbers and the `effect` texts, plus updated assertions in
   `upgrade-manager.test.ts`. `npm run validate` must pass.
4. **Verification**: `npm run sim` must reproduce the two tables above within rounding. Then the
   operator playtests on a Pages preview.

   **Checked 2026-12-13** against the implementation: all six personas reproduce the pacing table
   to the 0.1 min, and the cadence table's counts (27 / 42 buys and a burst of 7 for the Holder,
   10 / 19 and 2 for Casual) and median gains (5.8% and 11.1%, over buys that raise income). The
   sim also reports the share of time an upgrade is affordable (decision 6): 86–99% across the six
   personas, up to the adventure unlock (Fast clicker 93%, Holder 91%, Casual watching 86%, Idle
   watching 95%, Casual check-ins 96%, Idle check-ins 99%). So the cue is lit almost all the time. Not yet
   investigated why; the greedy policy's wait-plus-payback scoring (which can skip an affordable upgrade) is a
   suspect, not a finding.

5. **Rollback**: revert the YAML. Saves that were already migrated would need the inverse step, so
   rollback is only clean before release.

## Operator decisions (2026-12-13)

Accepted: Variant B, to try. Open questions resolved:

1. **The rescale lands in the 1.0 → 2.0 migration**, with everything else the
   ledger owes. B ships in the same release as 2.0 (stack PRs #5 and #6 merge
   together). There are no removals, so there is no refund question.
2. **The burst after a level-up is accepted for now.** Level-scaled costs are
   revisited only if the playtest still feels too fast.
3. **Staggered unlocks: accepted.**
4. **First Click Power at 100: accepted.**
5. **Focus Flow, Intense Thoughts and Mnemonic Devices stay**, at B's numbers.
   They can be reworked when a later act gives them a job.
6. **Yes**: the sim reports the fraction of time an upgrade is affordable, so
   the green cue's meaning can be measured.

Related (operator, same day, recorded in [0002](0002-act-1-progression.md) and
[0012](0012-retreat-and-knowledge.md) with the implementation): L5 is the first
run's hard level cap, shown as "Max level"; the first retreat needs L5 and the
four physical stats maxed.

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
