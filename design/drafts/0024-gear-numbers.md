# 0024 gear numbers and pacing (gamey-boi draft)

- **Status**: Proposal for the operator. Nothing here is approved.
- **Date**: 2026-12-21
- **For**: [0024](../decisions/0024-arsenal-and-item-mastery.md) §2 (retreats)
  and §4 (numbers and pacing).
- **Model**: the operator's rulings of 2026-12-21. Item level (refine +N) comes
  from drops. It scales main stats ×1 → ×2 and caps the specials. Mastery EXP
  fills the specials up to that cap. Every equipped item gets the enemy's full
  EXP. Refining is a click, and duplicates pile up as a count. The page is the
  **arsenal**.

## 1. Recommendation

- **Cap shape: linear.** Mastery can't pass the item's refine level, so "+40"
  means "specials up to 40%". It is the most readable rule, and the sim shows a
  concave cap would overshoot the zone 2 gate (§3.3).
- **Mastery EXP: the kill's base stat EXP**, the full amount to every equipped
  item. Costs grow gently: level m → m+1 costs `E_tier × (1 + m/50)`.
- **Bank mastery EXP past the cap.** A refine then jumps mastery up at once,
  and wearing a low-refine item is never wasted time.
- **Keep the 3% drop chance and the guaranteed chest.** The chest supplies
  three-quarters of all copies.
- **Size zone 1 specials at 5% each at 100%** (today's +1% grows to +10.9% at
  level 100). Mastery 1 is then +0.05%, which is near nothing.
- **Redefine the zone 2 gate as a full 7-piece set (5 armor and 2 hands) at
  +20 refine and mastery 20.** That clears Hoboken about 10% of the time,
  against about 0.5% for the same set fresh. This meets the operator's
  10%/1% targets with **no zone data change** (Pigeon λ stays 19.6).
- **Retreats: keep both refine and mastery** (the operator's lean), and keep
  the duplicate stock. The arsenal lists every item ever found. A retreated
  item shows as known but locked until it drops once in the new run.
- **Slot bonus: keep it, tie it to effective mastery**, and count it from the
  whole arsenal at 20% of each item's full special.
- **Auto-refine: from a retreat-count milestone** (0012 §5). AP resets at
  retreat, so it can't hold a permanent QoL unlock.

## 2. Formulas

### 2.1 Item level (refine)

- `stat(L) = base × (1 + (L − 1)/99)`: ×1 at +1, ×2 at +100
  (`growthPerLevel` 0.1 → 1/99 ≈ 0.0101 in `gear.yaml`).
- `cap(L) = L / 100` (linear, recommended).
- Each refine click spends one held duplicate for +1. Past +100 a click turns
  a duplicate into bonus mastery EXP: **25 home-zone kills' worth**
  (0.25 × `E_tier`).

### 2.2 Mastery

- Mastery EXP per kill = the enemy's **base** `statExp` (zones.yaml), paid in
  full to every equipped item, before the bestiary, AP and other stat EXP
  multipliers. It gets its own multipliers instead: the Collector tree, and
  perhaps the armor set bonus (0006 §19 lists item EXP as a candidate). That
  keeps stat EXP upgrades from also doubling mastery without anyone noticing.
- Mastery EXP is kept on a death, like stat EXP (0017).
- Cost of level m → m+1 = `E_tier × (1 + m/50)`. Cumulative to level m:
  `M(m) = E_tier × [(m − 1) + (m − 1)·m/100]`.
- Effective mastery = `min(level from banked EXP, L)`.
- `special = F × effective mastery / 100`.
- **`E_tier` = 100 × the tier's mean regular-enemy base stat EXP.** Zone 1:
  the mean of 600, 900, 1,350, 2,025 and 3,040 is 1,583, so `E_1` ≈ 158,000.
  Zone 2's stat EXP is ×6.67, so `E_2` ≈ 1,055,000.
- Training slots (arsenal extras): **50% of the kill's EXP** at first. An
  upgrade later raises it to 100%.

| Mastery | M(m) / E | Home-zone kills | Hours at 180 kills/h (zone 1) | Same, farmed one zone deeper (×6.67) |
| ------: | -------: | --------------: | ----------------------------: | -----------------------------------: |
|      10 |      9.9 |             990 |                           5.5 |                                  0.8 |
|      20 |     22.8 |           2,280 |                          12.7 |                                  1.9 |
|      50 |     73.5 |           7,350 |                            41 |                                  6.1 |
|     100 |      198 |          19,800 |                           110 |                                 16.5 |

E here is in home-zone kills (E = 100 kills).

### 2.3 Drops behind refining

Sources (0006 §4, 0017): 3% per kill of that enemy's item, picked 50/50
between its two items, plus one chest item per won run, weighted by kills.
Per kill of enemy e:

- drops of e = 0.03 + 1/12 (the chest share) = **0.113**
- copies of one item = 0.057, which is **17.6 kills of that enemy per copy**

The task's estimate of 3,300 kills per 100 copies ignored the 50/50 split.
From the 3% alone it is **6,700 kills per item**. With the chest it is
**~1,750 kills of that enemy for +100**. Judgment: 3% is fine as a bonus
source. The chest carries the pace (74% of copies). Defeats and voluntary
returns forfeit the chest, so in practice the 3% is what a struggling player
gets.

Kill rates, from `npm run sim -- adventure`:

- **Frontier, about 180 kills/h.** At 90% win, runs take 3.6–5.8 min
  (Concentration ×1). The progression run averaged 3.75 min a run, deaths
  included.
- **Overpowered replay, about 400 kills/h.** At "+10 levels", runs take
  1.1–2.2 min.

Adventure is fully idle, and v1 runs pause offline, so "hours" means hours
with the game open. Clicking doesn't change adventure pace (the AP active
branch speeds Practice only). There is one player model: **online idle**.

### 2.4 Set bonus and slot bonus

- Armor set bonus: `F_set × lowest armor refine / 100`, with `F_set` = 5% per
  stat in zone 1. It is +1% at +20, which is what the sim's 7-piece rows
  assume. Today it is 1% × `levelScale(lowest)`.
- Slot bonus: each arsenal item adds `0.2 × F × effective mastery / 100` to
  its slot's stat, whether worn or not. It grows monotonically and survives
  retreat. Zone 1 adds 1% per item at 100. Runaway check: an armor slot holds
  10 items over adventure. With F rising 5% → 26% (§5), the slot total is
  about +26% at full mastery of everything, inside the gear source (adds
  within gear, 0006 §19). The 4 weapons per zone are the largest pool, at
  about +100% across 40 weapons, all at 100, split between the two hand slots. **It needs a sim check before
  zone 5.**

## 3. Sim evidence

### 3.1 Method

Scratch harness on the real combat code at `2ce9648`; the file was removed
afterwards and nothing was committed. It runs `gearSizing` (the same code as
`npm run sim -- gear`) at zone 2 area 1 (Hoboken), all four stats at 25, with
2,000 paired seeds.

- `growthPerLevel` 1/99.
- Every item's percent special is set to an exact effective value s after
  level scaling, so s stands for `F × min(mastery, L)/100`.
- In the 7-piece rows the set bonus is also s.
- "six" is the shipped gate loadout: heavy main, shield, armor 1–4.
- "seven" adds the boots, which completes the armor set.

### 3.2 Hoboken clear %

| Effective special s | six +1 | six +20 | six +40 | six +100 | seven +1 | seven +10 | seven +20 | seven +40 | seven +60 | seven +100 |
| ------------------: | -----: | ------: | ------: | -------: | -------: | --------: | --------: | --------: | --------: | ---------: |
|         ≈0 (0.0001) |   0.30 |    0.45 |    1.65 |    23.25 |     0.50 |      0.70 |      1.30 |      3.45 |      8.95 |      40.05 |
|                  1% |   0.80 |    2.10 |    5.50 |    32.20 |     4.25 |      6.40 | **10.25** |     26.25 |     41.00 |      60.35 |
|                  3% |  11.80 |   18.65 |   26.80 |    54.80 |    50.85 |     55.40 |     60.80 |     71.85 |     80.95 |      94.85 |
|                  5% |  28.50 |   37.70 |   47.30 |    78.70 |    88.80 |     91.90 |     94.55 |     97.80 |     99.45 |     100.00 |
|                 10% |  85.70 |   92.60 |   97.85 |    99.90 |   100.00 |    100.00 |    100.00 |    100.00 |    100.00 |     100.00 |

Shipped gear sim for comparison: six at level 5 under the old ×10.9 curve
(scale 1.4, specials 1.4%) clears 9.55%, and fresh clears 0.80%.

### 3.3 Readings

- **Under the ×2 curve, main stats alone barely move the gate.** A full
  7-piece set at +40 with no specials clears 3.45%. The old "level 5" scale of
  1.4 now takes +40. Refining is a slow, steady +1% per copy, as the operator
  wants, and so the specials do the gating.
- **Specials are very strong per percent.** Seven pieces at 5% each make
  Hoboken a 90% zone. Zone 1 specials at 100% must therefore stay small. At
  F = 5%, a fully mastered zone 1 set trivialises Hoboken, which is the payoff
  for finishing it.
- **The gate: seven at +20 with 1% (mastery 20 of F 5%) gives 10.25%**, and
  fresh gives about 0.5%. That is the operator's 10%/1%. Six pieces at the
  same refine give only 2.1%, so the boots, and with them the set bonus,
  become part of the gate.
- A concave cap, for example `0.01 + 0.99·((L−1)/99)^0.5`, gives 45% at +20,
  so s ≈ 2.25%. That lands between the 1% and 3% rows (roughly 35–45%) and
  overshoots the gate. Keeping it would need F ≈ 2.2%, and the late game
  would then be weak. Linear wins.

## 4. Pacing target

### 4.1 Assumptions

Base rates, with no Collector or chest upgrades. Frontier 180 kills/h, replay
400 kills/h. "+20 set" means the gate set at +20 refine and mastery 20.

The sim doesn't model drops, refine or mastery over time (0014's progression
holds gear fixed). The hours below are derived from §2.3, not simulated, and
need a drop-and-mastery progression in the sim before they can be trusted.

Drops to +20 on the 7-piece set: 19 copies each. Enemies 1–2 supply both
items of the set, and enemies 3–5 only their armor (the other half is
off-set). Each enemy needs about 38 drops, so 335 kills each and 1,680
kills in all. Add about 30% for the spawn mix not matching what you need
(enemy 5 is 5% of area 3 and absent before it) and for runs lost to death:
**about 2,200 kills**. That is the same kill count as M(20), which is
deliberate: refine and mastery reach 20 together at the gate.

### 4.2 Per zone, first time through

| Milestone in zone N                                 | Zone kills | Hours in zone (frontier) | Refine / mastery of zone N set                                  |
| --------------------------------------------------- | ---------: | -----------------------: | --------------------------------------------------------------- |
| First 2 pieces (bestiary pickups, 0017 teaching)    |       5–30 |                0.1–0.3 h | +1 / 1                                                          |
| First viable loadout: 4–5 pieces (pickups + chests) |       ~200 |                     ~1 h | +1 / 2                                                          |
| Full 7-piece set found                              |   ~400–600 |                    2–3 h | +2–3 / 4                                                        |
| Set at +10 / mastery 10                             |     ~1,100 |                     ~6 h | +10 / 10                                                        |
| **Gate for zone N+1 (~10% clear of its area 1)**    | **~2,200** |                **~12 h** | **+20 / 20**                                                    |
| Zone N gear still worn early in zone N+1            |          — |                   +1–3 h | mastery hits the refine cap; refine stalls (needs zone N drops) |
| Refine +50 on the set (replays after retreats)      |     ~5,700 | ~14 h of replay at 400/h | +50 / 50 (mastery is cheap from deeper EXP)                     |
| Refine +100 on the set                              |    ~11,400 | ~28 h of replay at 400/h | +100 / 100                                                      |

### 4.3 Whole adventure

- **Run 1:** zone 1 boss in 1–2 h (0006 scaling note, unchanged). Zone 2
  gate around 10–12 h, which is about when stats reach 25 and retreat opens
  (0012 §26). That gives "partway into zone 2" in run 1 (0006 Goals).
- **Each later run** replays zones 1…k fast at 400 kills/h. The first
  re-drop of each set item takes about 18 kills of its enemy, so the set is
  back in under an hour per zone. Replays then push refine on early sets.
  Refine is the binding constraint after a zone is left behind. Mastery
  catches up quickly from deeper EXP or a training slot: zone N gear in zone
  N+2 earns ×44.
- **Zone 10:** the target is the worn sets of zones 8–10 at **refine ≥ +50
  and mastery ≥ 50 on most pieces**, with specials at about half strength,
  and a few at +100. That is "most gear well into mastery, not all" (0005
  §4). At base rates that is about 14 h of replay per old set. Collector
  upgrades (drop chance, a second chest item, KP drop level +n) should
  bring it to about 5–7 h, so the 15 retreats to L20 carry it.

### 4.4 Knobs if the gate is too slow

| Change                                | Drops per kill of e | Kills to the gate | Hours |
| ------------------------------------- | ------------------: | ----------------: | ----: |
| Base (3% + 1 chest)                   |               0.113 |             2,200 |    12 |
| 5% per kill                           |               0.133 |             1,870 |    10 |
| 1 chest + 25% second item             |               0.134 |             1,860 |    10 |
| 2 chest items                         |               0.197 |             1,270 |     7 |
| Gate at +15 / 15 (re-size F to ~6.5%) |               0.113 |             1,650 |     9 |

If drops speed up, lower `E_1` by the same factor so refine and mastery still
meet at the gate.

## 5. Specials at 100%

- **Zone 1: F = 5% per special, one special per item.** At mastery 1 that is
  0.05%, at 20 it is 1%, at 100 it is 5%.
- **Growth: F_N = 5% × 1.2^(N−1)**: zone 5 ≈ 10%, zone 10 ≈ 26%.
- **Count**: 1 special per item in zones 1–2, 2 in zones 3–5, 3 in zones 6–9,
  4 in zone 10 (0006 §19 "grows with the tier"). Multiplier specials start in
  zone 5 (§19 "how gear bridges the big gaps").
- Rough size at zone 10: 7 worn items × 4 specials × 26%, spread over 4 stats,
  is about +180% per stat at full mastery (×2.8 inside the gear source), and
  about ×1.9 at mastery 50. Jewelry comes on top.
- **Unverified past zone 2**: the sim has two zones. Re-size with each new
  zone's data.

Why this size: at mastery 1–10 a special is invisible (≤0.5%), which is the
operator's "almost nothing at first". Base stats carry the opening (0017's
fixed-stat trial still holds at +1). Mastery 20 is what tips the gate, and
mastery 100 turns the next zone's opening into a farm, which is mechanical
obsolescence for that zone.

## 6. Retreats (0024 §2)

### 6.1 Options

| Option                   | What survives                                                                                        | Re-progression feel                                                                                                   | Verdict                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **R1 (recommended)**     | Refine, mastery, duplicate stock. The item is locked in the arsenal until it re-drops once this run. | Zone N gear is back about 18 kills of its enemy later, at full power. Run starts feel fast, then the frontier is new. | Never a loss (0012 Goals). The re-find keeps a short "gathering my kit" beat.      |
| R2                       | Everything, usable at once                                                                           | Zones 1–k are trivial from minute one                                                                                 | Drops the 0006 §3 / 0012 §2 re-find and the replay's reason to look at drops early |
| R3 (0006's literal rule) | Refine only; mastery resets                                                                          | M(100) is about 110 home-zone hours. Resetting it every run (about a day) leaves specials permanently low             | Rejected: kills the long climb                                                     |
| R4                       | Refine, plus a share of mastery (for example half, refilling ×3 faster)                              | Some texture                                                                                                          | Feels like a loss; complexity for little gain                                      |

### 6.2 Does keeping everything flatten re-progression?

Yes, for zones already passed, and that is by design: 0012's goal is that the
early game shrinks with each retreat. The frontier still gates, because each
new zone's set starts at +1 / mastery 0 and the next gate is set against
that zone's own set.

Replays keep a job: zone N drops only come from zone N, so refine on early
sets only grows by replaying them, and surplus copies past +100 feed mastery.
This is where "short runs push, long runs farm" (0012 §19) meets gear. A long
run farms refine.

### 6.3 Slot bonus under R1

It still makes sense: it is the part of an item that keeps paying after the
item is benched, and under R1 it is never lost. Tie it to effective mastery
(§2.4), not refine. Refine already pays through main stats, and mastery is
the track that rewards long use.

## 7. Conflicts with existing docs

- **0017 uses the terms the other way round.** There, "mastery is the drop
  count" and "item EXP raises the level". In 0024, drops give the item level
  (refine) and EXP gives mastery. 0017 §Decision, 0006 §3 ("mastery is
  concretely the 100 item levels") and 0012 §2/§11 ("item mastery (drops
  past 100)") all need rewording when 0024 is accepted.
- **0017 "mastery speeds up levelling"** (more copies, faster EXP) has no
  counterpart now. The nearest is surplus copies past +100 turning into
  mastery EXP. Drop it, or keep it as a small bonus?
- **0006 §5 "a maxed item is about ×2 to ×10".** The operator has now fixed
  main stats at ×2. `gear.yaml` `growthPerLevel: 0.1` (×10.9) must become
  1/99, and specials need their own scaling in `src/lib/adventure/gear.ts`,
  which today scales base and specials by one `levelScale`.
- **0006 §5 "Its ceiling survives, its level resets"** and **0012 §11 "focus
  one item or spread evenly"**: superseded by R1 and full EXP to each item.
- **0006 §5 "items in the inventory earn nothing"**: superseded by training
  slots.
- **0024 §1 "every item ever found"** against **0006 §3 / 0012 §2 "found gear
  resets; items must be re-found"**. R1 reconciles them: the arsenal
  remembers everything, but a retreated item is locked until it re-drops.
- **The 0023 zone 2 gate** ("partly levelled" = six pieces at level 5) was
  set on the old curve. Under 0024 it becomes seven pieces at +20 / mastery
  20, at the same λ. Update the 0023 numbers draft §6 and
  `tests/sim/gear-scenarios.yaml` when the sim gains mastery.
- **Bestiary pickup is once per lifetime** (0017). Under R1 a retreated
  player re-finds through ordinary drops only. See Q5.
- **Jewelry (0006 §7)**: level = drop count up to about 1,000, ×10, no EXP.
  It has specials (§19) too. If gear specials need mastery and jewelry's
  don't, jewelry stays the passive track (consistent with §7). See Q6.
- **The 0006 §5 KP drop-level upgrade** (+n per drop) fits refine unchanged.
- **Save shape**: save 2.7's items hold a level (always 1). 0024 needs refine,
  a duplicate count, banked mastery EXP and a re-found-this-run flag per item.
  That is a minor migration under hard rule 2 (every existing item → +1,
  0 duplicates, 0 EXP, found).

## 8. Questions for the operator

1. **Cap shape.** (a) Linear, mastery ≤ refine, "+40 caps specials at 40%"
   (recommended). (b) Concave, front-loaded. (c) Stepped every 10 levels.
2. **Mastery EXP past the cap.** (a) Banked, so a refine jumps mastery at
   once (recommended). (b) Lost while capped.
3. **Mastery EXP source.** (a) The kill's base stat EXP, with its own
   multipliers (recommended). (b) Stat EXP after the bestiary/AP multipliers.
   (c) Character EXP.
4. **Retreat.** (a) R1: keep refine, mastery and duplicates, re-find once per
   run (recommended). (b) R2: keep everything, no re-find. (c) R4: keep
   refine, keep half the mastery.
5. **Re-finding after a retreat.** (a) Ordinary drops only, about 18 kills of
   that enemy (recommended). (b) The bestiary pickup re-arms each run. (c) A
   later milestone re-arms it.
6. **Jewelry and charms.** (a) Keep 0006 §7: level = drops to about 1,000, no
   mastery (recommended). (b) Give them mastery too.
7. **Zone 2 gate definition.** (a) Full 7-piece set at +20 / mastery 20, about
   12 h of zone 1 (recommended). (b) Faster, about 7 h, with 2 chest items
   from the start. (c) +15 / 15 with F ≈ 6.5%.
8. **Slot bonus.** (a) Keep it, tied to mastery, counted across the arsenal
   (recommended). (b) Only items at mastery 100 count (NGU "MAXXED").
   (c) Drop it.
9. **Auto-refine.** (a) A retreat-count milestone, for example retreat 2
   (recommended; AD eternity milestones, 0012 §5). (b) A Collector KP node.
   (c) An AP upgrade. Not recommended: AP resets every retreat.
10. **Training slots.** (a) 50% of kill EXP, upgradable to 100% (recommended).
    (b) 100% from the start. Where do they come from: AP, KP or milestones?
11. **0017 "mastery speeds up levelling".** (a) Drop it (recommended).
    (b) Keep a small refine → mastery EXP bonus.
