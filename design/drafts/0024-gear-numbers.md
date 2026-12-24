# 0024 gear numbers and pacing (gamey-boi draft)

- **Status**: Proposal for the operator. Only the items marked "operator" are
  settled; every number stays provisional.
- **Date**: 2026-12-21, round 2 on 2026-12-22
- **For**: [0024](../decisions/0024-arsenal-and-item-mastery.md) §2 (retreats),
  §4 (numbers and pacing) and §5 (jewelry).
- **Model**: the operator's rulings of 2026-12-21 and 2026-12-22. Item level
  (refine +N) comes from drops. It scales main stats ×1 → ×2 and caps the
  specials linearly. Mastery EXP fills the specials up to that cap and is banked
  past it. Every equipped item gets the enemy's full EXP. Refining is a click,
  and duplicates pile up as a count. The page is the **arsenal**.
- **Round 2** (2026-12-22) answers the operator's follow-ups: retreat mastery
  (§6.2), re-finding (§6.3), jewelry both ways (§7), training slots (§8) and
  the small levelling bonus (§9). Round 1's questions are in §11 with his
  answers; what is still open is §12. The operator's answers of 2026-12-22 are
  marked "operator, 2026-12-22" in §6.2, §11 and §12. Where they differ from
  the recommendations in §1, the answers win, and 0024 §2 is the record.

## 1. Recommendation

- **Cap shape: linear** (operator, 2026-12-22). Mastery can't pass the item's
  refine level, so "+40" means "specials up to 40%". It is the most readable
  rule, and the sim shows a concave cap would overshoot the zone 2 gate (§3.3).
- **Mastery EXP: the kill's base stat EXP** with its own multipliers
  (operator, 2026-12-22), the full amount to every equipped item. Costs grow
  gently: level m → m+1 costs `E_tier × (1 + m/50)`.
- **Bank mastery EXP past the cap** (operator, 2026-12-22). A refine then jumps
  mastery up at once, and wearing a low-refine item is never wasted time.
- **Keep the 3% drop chance and the guaranteed chest.** The chest supplies
  three-quarters of all copies.
- **Size zone 1 specials at 5% each at 100%** (today's +1% grows to +10.9% at
  level 100). Mastery 1 is then +0.05%, which is near nothing.
- **Redefine the zone 2 gate as a full 7-piece set (5 armor and 2 hands) at
  +20 refine and mastery 20** (operator: "+20, whatever gives the scaling
  feel"). That clears Hoboken about 10% of the time, against about 0.5% for
  the same set fresh. This meets the operator's 10%/1% targets with **no zone
  data change** (Pigeon λ stays 19.6).
- **Retreats (round 2, §6.2): keep refine and duplicates; keep the mastery
  you carried into the run plus half of what the run earned**, rising to 75%
  for a 24 h run. Benched items never decay. The zone 1 set at the run 1 gate
  drops from mastery 20 to 11, which is about 2 h of a later run to win back.
- **Re-finding (round 2, §6.3): ordinary drops are enough** at today's area
  unlock rule: a zone's 10 items are back in a median of about 410 kills,
  which the player makes anyway while reopening the areas. An early 1 KP
  Collector node, **Homecoming** (placeholder name), makes the chest prefer
  locked items, cutting that to about 290. A second level covers faster area
  unlocks later.
- **Jewelry (round 2, §7): J1.** Specials scale with the drop level alone, on
  a square-root curve so early drops show. No jewelry mastery.
- **Training slots (round 2, §8):** the first at retreat 1, about 9 by zone 10,
  from retreat milestones, KP and zone bosses, at 50% of kill EXP rising to
  100% through a KP node.
- **Levelling bonus (round 2, §9):** each refine level adds +0.25% to that
  item's mastery EXP, so +25% at +100.
- **Slot bonus: keep it** (operator, 2026-12-22), **tied to effective
  mastery**, and count it from the whole arsenal at 20% of each item's full
  special.
- **Auto-refine: a Collector KP node** (operator, 2026-12-22). AP resets at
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
- Mastery EXP is kept on a death, like stat EXP (0017). Retreat rule: §6.2.
- Cost of level m → m+1 = `E_tier × (1 + m/50)`. Cumulative to level m:
  `M(m) = E_tier × [(m − 1) + (m − 1)·m/100]`.
- Effective mastery = `min(level from banked EXP, L)`.
- `special = F × effective mastery / 100`.
- **`E_tier` = 100 × the tier's mean regular-enemy base stat EXP.** Zone 1:
  the mean of 600, 900, 1,350, 2,025 and 3,040 is 1,583, so `E_1` ≈ 158,000.
  Zone 2's stat EXP is ×6.67, so `E_2` ≈ 1,055,000.
- Training slots (arsenal extras): **50% of the kill's EXP** at first. An
  upgrade later raises it to 100% (§8).
- Each refine level adds +0.25% to the item's own mastery EXP (§9).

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

- **Run 1:** zone 1 boss in about 3–5 h (operator, 2026-12-24; was 1–2 h). Zone 2
  gate around 10–12 h, which is about when stats reach 25 and retreat opens
  (0012 §26). That gives "partway into zone 2" in run 1 (0006 Goals).
- **Each later run** replays zones 1…k fast at 400 kills/h. A zone's 7-piece
  set is re-found in a median of about 380 kills (§6.3), so about an hour per
  zone, while the areas reopen. It comes back at full refine and with the
  mastery §6.2 keeps. Replays then push refine on early sets.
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

### 6.1 Round 1 options

| Option                   | What survives                                                                                        | Verdict (round 2)                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| R1 (round 1's pick)      | Refine, mastery, duplicate stock. The item is locked in the arsenal until it re-drops once this run. | Superseded: the operator wants about half the mastery lost (0024 §2, 2026-12-22)                     |
| R2                       | Everything, usable at once                                                                           | Drops the 0006 §3 / 0012 §2 re-find                                                                  |
| R3 (0006's literal rule) | Refine only; mastery resets                                                                          | Rejected: M(100) is about 110 home-zone hours, so a full reset every run keeps specials low for good |
| R4                       | Refine, plus half of all mastery                                                                     | Replaced by §6.2's rule: half of the total decays benched items geometrically (table in §6.2)        |

Everything else from R1 stands: refine and held duplicates survive, the
arsenal remembers every item, and a retreated item is locked until it drops
once in the new run (§6.3).

### 6.2 Retreat mastery rule (round 2, item A)

**Operator choice (operator, 2026-12-22): A3, Progress Knight carry-over, not
the recommended A1 below.** 0024 §2 records it. A1 and A2 stay as the record
of what was considered.

**Recommended: keep what you carried in, plus a share of what this run
earned.**

- `kept = C + s × G`, where `C` is the mastery EXP the item carried into the
  run (what the last retreat kept), `G` the mastery EXP it earned this run,
  and `s` the kept share.
- **`s = 50% + 25% × min(1, run hours / 24)`**: 50% for a short run, 62.5% at
  12 h, 75% for a run of a day or more. Run hours are the time since the last
  retreat on whatever clock the retreat screen shows. A day is the idle target
  0012 §21 already uses, so the long-run reward lands in the same place as
  overflow KP. This is the "long runs farm" half of 0012 §19 applied to gear.
- **The rule is in EXP, not levels.** Mastery costs grow with the level, so
  half the EXP keeps more than half the levels: 56% of them at mastery 20, 62%
  at mastery 100. Half the levels would cost 13–26% more EXP to win back, and
  it reads as harsher than "half".
- **Banked EXP follows the same rule.** It is mastery EXP like any other, as
  is the bonus EXP from surplus copies past +100. Refine is untouched, so a
  re-climb is always back up to the same cap.
- **Floor**: mastery never ends a retreat below where it started the run (`C`
  is kept whole), and an item never drops below mastery 1.
- **A later Collector KP node**, **Keepsake** (placeholder name), raises the
  base share by +5% per level for 5 levels, to 75% at once and 100% for a day
  run. The loss teaches, then fades: mechanical obsolescence of the retreat
  cost, which finally meets 0006 §3's "never feel like a loss".

**Why this shape.** The operator wants a small step back that isn't harsh.
Halving only the run's gain gives a step back on what you just used, and
nothing else. A benched item loses nothing, so the slot bonus (§2.4), which
follows mastery, never shrinks across retreats.

**Cost of a retreat**, worst case: all of an item's mastery earned in one run
from 0 (`C` = 0). Kills are home-zone kill equivalents (E = 100).

| Mastery at retreat | Kept, s = 50% | Kept, s = 62.5% (12 h) | Kept, s = 75% (24 h) | Kept, half the levels | EXP lost at 50% (kills) |
| -----------------: | ------------: | ---------------------: | -------------------: | --------------------: | ----------------------: |
|                 10 |             6 |                      7 |                    8 |                     5 |                     495 |
|                 20 |            11 |                     14 |                   16 |                    10 |                   1,140 |
|                 50 |            29 |                     35 |                   40 |                    25 |                   3,675 |
|                100 |            62 |                     73 |                   82 |                    50 |                   9,900 |

Hours to win back the 50% loss, by where the item earns:

| Mastery at retreat | Home zone, 180/h | Home zone replay, 400/h | Worn one zone deeper, 180/h | Training slot, two zones deeper (×22.2), 180/h |
| -----------------: | ---------------: | ----------------------: | --------------------------: | ---------------------------------------------: |
|                 10 |              2.8 |                     1.2 |                        0.41 |                                           0.12 |
|                 20 |              6.3 |                     2.9 |                        0.95 |                                           0.29 |
|                 50 |               20 |                     9.2 |                         3.1 |                                           0.92 |
|                100 |               55 |                      25 |                         8.3 |                                            2.5 |

Reading it against the climb:

- **Run 1 → run 2.** The zone 1 set leaves run 1 at about +20 / mastery 20
  and starts run 2 at +20 / mastery 11 (14 after a 12 h run). Its specials
  fall from 1% to 0.55%. The zone 1 replay (about 600 kills, §6.3) wins back
  about half the loss, and wearing the set into zone 2 earns the rest in under
  an hour. That is the operator's small step back: about 2 h of a run that is
  doing other things anyway.
- **The frontier set** pays the most, because it is mastered in its own zone
  and retreated before it moves deeper. Old sets win their loss back within
  minutes once they earn deeper EXP, so the cost shrinks as a set ages.
- **Benched items, compared across rules**, for an item at mastery 50 from run
  1 that is never worn again:

| Rule                                     | After retreat 1 |   2 |   3 |   4 |
| ---------------------------------------- | --------------: | --: | --: | --: |
| Kept + half the run's gain (recommended) |              29 |  29 |  29 |  29 |
| Half of the total EXP                    |              29 |  17 |   9 |   5 |
| Half the levels                          |              25 |  12 |   6 |   3 |

Halving the total also taxes frequent retreats, and short runs are how the
frontier is pushed (0012 §19), so it punishes the style 0012 wants to pay.

**Alternatives**

- **A2: a flat 50% of the run's gain**, no run-length ramp. Simplest. Long
  runs still keep more in absolute terms, but each hour of mastery is worth
  the same in any run, so it doesn't reward long runs as the operator floated.
- **A3: Progress Knight carry-over.** Keep half the levels, then re-level ×3
  faster up to the best mastery ever reached, as 0013's meditations do with
  `1 + best level / 10` (0012 §17,
  [reference](../reference/progress-knight.md)). Familiar from meditation,
  but the step back disappears within a few hours of a run, and it is a second
  progress model on the same bar.

### 6.3 Re-finding by ordinary drops (round 2, item B)

**Method.** A scratch Monte Carlo outside the repo (not committed; 20,000
seeds). It uses zones.yaml's spawn weights (zones 1 and 2 share them), 12
fights a run, area 5's last fight being the boss, 3% per kill split 50/50
between the enemy's two items, and one chest item per won run weighted by
fights. Replays are assumed always won. The path is the natural re-run:
10 won runs to open each next area (`areaUnlockCompletions`), then 10 runs of
area 5, which is 600 kills. The combat sim (`npm run sim`) doesn't model
drops, so this is the evidence.

| Areas open after | Rule                                       | 7-piece set: median kills | p90 | Not found on the path | All 10 items: median | Found before area 5 |
| ---------------: | ------------------------------------------ | ------------------------: | --: | --------------------: | -------------------: | ------------------: |
|  10 runs (today) | Ordinary drops                             |                       384 | 456 |                  0.8% |                  408 |                 88% |
|          10 runs | Homecoming 1: chest prefers locked         |                       276 | 312 |                    0% |                  288 |                100% |
|          10 runs | Homecoming 2: first kill per enemy per run |                       266 | 308 |                    0% |                  278 |                100% |
|  3 runs (faster) | Ordinary drops                             |                       151 | 196 |                   57% |                  168 |                  7% |
|           3 runs | Homecoming 1                               |                       120 | 132 |                    3% |                  120 |                 97% |
|           3 runs | Homecoming 2                               |                        97 | 114 |                    0% |                  109 |                100% |
|   1 run (rushed) | Ordinary drops                             |                        72 | 132 |                 99.5% |                   96 |                  0% |
|            1 run | Homecoming 2                               |                        39 |  49 |                  4.2% |                   48 |                 55% |

Medians count only the seeds that found everything. Other rules tried and
dropped: locked items at ×5 drop chance (still 10% missing at 3 runs), and a
pickup re-armed once per journey (37% missing at 3 runs).

**Verdict: ordinary drops alone are acceptable today.** A zone's items come
back in a median of about 410 kills, roughly an hour at replay pace, and the
player makes those kills anyway while reopening the areas. Enemy 5's items
are the last to come, since that enemy is 5% of area 3 and absent before it.
A missed item costs about 30 kills of targeted farming in its best area.

**It breaks once areas open faster** (Pathfinder's faster area unlocks, 0012
§22, or a milestone that keeps area progress). At 3 runs an area, more than
half the re-runs leave items locked, mostly enemy 1's, which then means going
back to area 1.

**Recommended upgrade: Homecoming** (placeholder name), a Collector KP node
with 2 levels:

1. **Level 1 (1 KP): the end-of-run chest picks a locked item when the run
   fought any creature that has one.** It cuts re-finding by about 30% at
   today's pace and keeps it whole at 3 runs an area. One of the cheapest
   nodes, so it can be among the first KP buys, as the operator suggested.
2. **Level 2 (a few KP, deeper): the first kill of each enemy in each run
   drops one of its locked items**, a re-armed bestiary pickup. This is the
   one that survives rushed area unlocks. Price it next to whatever speeds up
   area unlocks.

**Currency: KP.** It is persistent and a choice. The alternative is a
retreat-count milestone (0012 §5 keys QoL to retreat count). Run 2's first
re-find teaches the beat, and the node then removes it: mechanical
obsolescence again.

**A re-found item's first drop also refines it +1**, so the goal "every drop
of an owned item makes it stronger" holds from the first drop.

### 6.4 Does keeping refine flatten re-progression?

Yes, for zones already passed, and by design: 0012's goal is that the early
game shrinks with each retreat. The frontier still gates, because each new
zone's set starts at +1 / mastery 0 and the next gate is set against that
zone's own set.

Replays keep a job: zone N drops only come from zone N, so refine on early
sets only grows by replaying them, and surplus copies past +100 feed mastery.
This is where "short runs push, long runs farm" (0012 §19) meets gear. A long
run farms refine and keeps more of its mastery (§6.2).

### 6.5 Slot bonus

It still makes sense: it is the part of an item that keeps paying after the
item is benched. Tie it to effective mastery (§2.4), not refine. Refine
already pays through main stats, and mastery is the track that rewards long
use. Under §6.2 the bonus dips with the frontier set's mastery at a retreat,
and never with a benched item's.

## 7. Jewelry both ways (round 2, item C)

Common to both variants (0006 §7, 0024 §5):

- **Drop level** = the drop total, up to about 1,000; later drops count for
  more (for example +3), and the KP drop level adds +n.
- **Main stats ×1 → ×10**: `1 + 9 × (L − 1)/999`.
- **Specials**: a broad bonus to every stat plus a large bonus to one stat
  (0006 §19). Zone 1 size at full: **+5% to every stat and +20% to one**,
  growing ×1.2 a zone like gear (§5). Not sim-verified: the sim has no
  jewelry.
- **Drop rates (assumed; not in any doc):** the zone boss rolls the same 3% as
  regular enemies for its amulet, and wins the chest 1 time in 12 (it is 1 of
  a run's 12 fights). That is 0.113 amulets a boss kill: **1.7 an hour**
  farming area 5 at the frontier (15 runs/h), **3.75 an hour** at replay pace
  (33 runs/h). Charms and rings aren't modelled (no charm chance is set, and
  the roaming boss isn't in v1).

**J1: specials scale with the drop level alone.** No jewelry mastery.
`special = F_j × g(L)`. Recommended `g(L) = √(L/1000)`.

**J2: the drop level caps specials, and mastery fills them like gear.** The cap
is `L/1000` (linear, as for gear), and mastery runs 0–100 on the gear cost
curve against the boss zone's `E_tier`, reaching the cap at mastery `L/10`.

| Drop level | Main stats | J1 specials, √ | J1 linear (= J2's cap) | Hours of area 5, 1.7/h | Hours, 3.75/h | Hours, 3.75/h at +3 a drop |
| ---------: | ---------: | -------------: | ---------------------: | ---------------------: | ------------: | -------------------------: |
|         10 |      ×1.08 |            10% |                     1% |                    5.3 |           2.4 |                        0.8 |
|         25 |      ×1.22 |            16% |                   2.5% |                     14 |           6.4 |                        2.1 |
|        100 |      ×1.89 |            32% |                    10% |                     58 |            26 |                        8.8 |
|        250 |      ×3.24 |            50% |                    25% |                    147 |            66 |                         22 |
|        500 |       ×5.5 |            71% |                    50% |                    294 |           133 |                         44 |
|      1,000 |        ×10 |           100% |                   100% |                    588 |           266 |                         89 |

**What J2 actually does.** Worn at home, mastery climbs about 2–3 levels an
hour (one level costs 100–200 home-zone kills), while the cap climbs 0.17–0.4
mastery levels an hour from drops. Mastery outruns the cap 5–10×, so the cap
binds nearly always and J2 behaves like J1 linear with a lag. It differs in
two places only:

1. **After a retreat**, J2 cuts the specials by §6.2's loss. That contradicts
   0006 §7, "a re-found piece comes back at its full level at once", the
   game's passive track.
2. **Unworn jewelry** has dead specials until it is worn or trained. With 1
   amulet and 2 ring slots against 3 pieces per zone, most jewelry sits
   unworn.

**Recommendation: J1 with the square-root curve.** It keeps jewelry the
passive, collect-many track (0006 §7) and gives the gear and jewelry tracks
different jobs: gear asks you to use it, jewelry asks you to farm it. The
square root is there because jewelry has one slow track: under a linear curve
the first 25 drops (6–14 h of boss farming) give 2.5% of the special, which
nobody would notice. Under √ they give 16%, and the last 750 drops still
double it. Gear can stay linear because refine climbs ten times faster.

What would argue for J2: one model for every item (every arsenal card shows
the same two bars), and jewelry sharing the retreat step back. If the
operator wants that, J2 should use the √ cap too, or it inherits J1 linear's
invisible start.

## 8. Training slots (round 2, item D)

**What a slot does.** An arsenal item in a training slot earns `share ×` the
kill's base stat EXP as mastery EXP, from the same kills as the loadout, with
the same mastery multipliers. Every slot gets the full share. It earns only
while adventure runs.

**When they matter.** Refine caps mastery, so a training slot's job is to keep
benched items at their refine cap: after a refine from replays, after a
retreat's loss (§6.2), and for items never worn. The first need is zone 2,
when the zone 1 set comes off piece by piece.

**Sources** (operator: milestones, KP and something else persistent, never AP):

| Slot | Source                                                     | Arrives about      |
| ---: | ---------------------------------------------------------- | ------------------ |
|    1 | Retreat-count milestone: retreat 1 (0012 §5 ladder)        | Start of run 2     |
|    2 | First lifetime defeat of the zone 3 boss                   | Run 2–4            |
|    3 | Collector KP node **Home Training** (placeholder), level 1 | First few retreats |
|    4 | Retreat milestone: retreat 5                               | Run 6              |
|    5 | Home Training level 2                                      | Mid adventure      |
|    6 | First lifetime defeat of the zone 6 boss                   | Mid adventure      |
|    7 | Retreat milestone: retreat 10                              | Run 11             |
|    8 | Home Training level 3                                      | Late adventure     |
|    9 | First lifetime defeat of the zone 9 boss                   | Late adventure     |

Nine slots by zone 10 holds about one old set (7 worn pieces, with room for 2
spare weapons), enough to train the zone just left behind while the frontier
set is worn. The "something else persistent" is the farthest zone ever
beaten, which pays pushers (0012 §19), while KP and retreat count pay farmers
and veterans. Achievements (OUTLINE) can add slots once they exist.

**Share upgrade: Drills** (placeholder), a Collector node of 5 levels at +10%
each, 50% → 100%. Early-node pricing (1 KP a level, 0012 §4) fits, because the
share matters most for the previous zone's set and least for older sets:

| Training job (from → to mastery)                   | Kills of EXP |   50% |   70% |  100% |
| -------------------------------------------------- | -----------: | ----: | ----: | ----: |
| Zone N−1 item after a retreat (11 → 20), in zone N |        1,170 | 1.9 h | 1.4 h | 1.0 h |
| Zone N−1 item after replays to +50 (20 → 50)       |        5,070 | 8.4 h | 6.0 h | 4.2 h |
| Zone N−2 item at +100 (50 → 100)                   |       12,450 | 3.1 h | 2.2 h | 1.6 h |

Hours at the frontier's 180 kills/h; zone N−1 items earn ×6.67 the home rate
and zone N−2 items ×44, before the share.

**Why 50% to start.** At 100% from the start, a training slot is a free
equipment slot for mastery, and wearing an item loses its point. At 50% the
loadout is still where mastery is fastest, and the upgrade is a visible step.
NGU's Daycare (reference) is the precedent for levelling parked items; we take
the slot idea and pay it from kills, not time, so it follows the rest of
mastery.

## 9. Small levelling bonus (round 2, item E)

0017's "mastery speeds up levelling" kept small (operator, 2026-12-22):
**each refine level above +1 adds +0.25% to that item's own mastery EXP**,
`× (1 + 0.0025 × (L − 1))`.

| Refine      | +1  | +20   | +50   | +100  |
| ----------- | --- | ----- | ----- | ----- |
| Mastery EXP | ×1  | ×1.05 | ×1.12 | ×1.25 |

It keeps 0017's intent, "farming copies pays twice", in the new terms: copies
raise the cap and make the climb to it a little faster. At the gate (+20) it
saves about 35 minutes of the 12 h. Its real effect is late: a +100 item wins
back a retreat's loss 20% sooner. It multiplies with the other mastery EXP
multipliers (a separate source, 0006 Open questions: add within a source,
multiply across). Surplus copies past +100 still turn into mastery EXP
(§2.1), which is the other half of copies helping mastery.

## 10. Conflicts with existing docs

- **0017 uses the terms the other way round.** There, "mastery is the drop
  count" and "item EXP raises the level". In 0024, drops give the item level
  (refine) and EXP gives mastery. 0017 §Decision, 0006 §3 ("mastery is
  concretely the 100 item levels") and 0012 §2/§11 ("item mastery (drops
  past 100)") all need rewording when 0024 is accepted.
- **0017 "mastery speeds up levelling"** (more copies, faster EXP): kept small
  as refine → mastery EXP, +25% at +100 (§9).
- **0006 §5 "a maxed item is about ×2 to ×10".** The operator has now fixed
  main stats at ×2. `gear.yaml` `growthPerLevel: 0.1` (×10.9) must become
  1/99, and specials need their own scaling in `src/lib/adventure/gear.ts`,
  which today scales base and specials by one `levelScale`.
- **0006 §5 "Its ceiling survives, its level resets"** and **0012 §11 "focus
  one item or spread evenly"**: superseded by §6.2 (refine kept, mastery
  partly kept) and full EXP to each item.
- **0006 §3 "Prestige should never feel like a loss"** against the operator's
  2026-12-22 ruling that mastery is partly lost. The newer ruling wins; §6.2
  keeps the loss to the run's own gains and lets the Keepsake node remove it
  over time. 0006 §3 needs a note when 0024 is accepted.
- **0006 Open questions: "Kept and lost items aren't listed"** on the retreat
  screen. With a mastery loss the player may want to see it. Proposal: one
  line with the kept share ("mastery kept: 62%"), not a per-item list.
- **0006 §5 "items in the inventory earn nothing"**: superseded by training
  slots.
- **0024 §1 "every item ever found"** against **0006 §3 / 0012 §2 "found gear
  resets; items must be re-found"**. The arsenal remembers everything, but a
  retreated item is locked until it re-drops (0024 §2).
- **The 0023 zone 2 gate** ("partly levelled" = six pieces at level 5) was
  set on the old curve. Under 0024 it becomes seven pieces at +20 / mastery
  20, at the same λ. Update the 0023 numbers draft §6 and
  `tests/sim/gear-scenarios.yaml` when the sim gains mastery.
- **Bestiary pickup is once per lifetime** (0017). A retreated player
  re-finds through ordinary drops (operator, 2026-12-22); Homecoming level 2
  re-arms a pickup per run as a KP upgrade (§6.3).
- **Jewelry (0006 §7)**: level = drop count up to about 1,000, ×10, no EXP.
  J1 (§7) keeps that whole. J2 would contradict §7's "re-found at full level
  at once".
- **0012 §22 tree themes**: Homecoming level 2 and Home Training are placed in
  Collector (drops, item EXP). Homecoming level 2 matters most to fast
  pushers, so Pathfinder is a fair home for it too.
- **Jewelry drop chances are in no doc.** §7 assumes the regular 3% plus the
  chest share for the zone boss.
- **The 0006 §5 KP drop-level upgrade** (+n per drop) fits refine unchanged.
- **Save shape**: save 2.7's items hold a level (always 1). 0024 needs refine,
  a duplicate count, banked mastery EXP, the mastery EXP carried into the run
  (`C`, §6.2), a re-found-this-run flag per item, the run's start time and the
  training slot assignments.
  That is a minor migration under hard rule 2 (every existing item → +1,
  0 duplicates, 0 EXP, found).

## 11. Round 1 questions, answered (operator, 2026-12-22)

1. **Cap shape**: linear, as recommended.
2. **Mastery EXP past the cap**: banked, as recommended.
3. **Mastery EXP source**: the kill's base stat EXP with its own multipliers
   and upgrades, as recommended.
4. **Retreat**: keep refine; keep about half the mastery, a small step back
   that could reward longer runs. Rule in §6.2. The operator then chose A3
   (Progress Knight style), see §12.1.
5. **Re-finding**: ordinary drops only, if the pacing allows, with an early
   upgrade if it is too slow. See §6.3.
6. **Jewelry**: keep drop count as the level, add main and special stats, and
   try specials with and without mastery. See §7.
7. **Zone 2 gate**: "+20, whatever gives the scaling feel": the 7-piece set at
   +20 / mastery 20.
8. **Slot bonus**: kept.
9. **Auto-refine**: a KP upgrade.
10. **Training slots**: from milestones, KP and other persistent sources, never
    AP, with upgrades that improve them (50% → 100% of kill EXP). See §8.
11. **0017's levelling bonus**: keep it small. See §9.

## 12. Questions for the operator (round 2)

Recommendation first in each.

1. **Retreat mastery rule (§6.2).** (a) Keep the mastery carried into the run
   plus 50% of the run's gain, rising to 75% for a 24 h run (recommended).
   (b) The same at a flat 50%, no run-length ramp. (c) Progress Knight style:
   keep half the levels, re-level ×3 faster up to the best ever.
   **Answer (operator, 2026-12-22): (c), Progress Knight style (A3).** Keep
   half of each item's mastery levels, then earn mastery EXP ×3 faster until
   back at the best ever. Recorded in 0024 §2.
2. **Re-find upgrade (§6.3).** (a) Homecoming as a cheap Collector KP node
   (level 1 chest prefers locked items, level 2 first kill re-arms a pickup)
   (recommended). (b) The same effects from retreat-count milestones. (c) No
   upgrade until area unlocks get faster.
   **Answer (operator, 2026-12-22): (a), Homecoming as a cheap early
   Collector KP node** (placeholder name). Its two levels are as recommended;
   prices are still to set. Recorded in 0024 §2.
3. **Jewelry specials (§7).** (a) J1, drop level alone, on a square-root curve
   (recommended). (b) J1 on a linear curve. (c) J2, drop level caps and
   mastery fills.
   **Answer (operator, 2026-12-22): (a), J1.** Specials scale with the drop
   level alone, on a square-root curve, with no jewelry mastery. Recorded in
   0024 §5.
4. **Keepsake (§6.2), a KP node that shrinks the retreat loss to nothing over
   time.** (a) Yes, deep in Collector (recommended). (b) No: the step back is
   permanent.
   **Answer (operator, 2026-12-22): (a), yes, deep in Collector.** The name
   Keepsake is a placeholder. Recorded in 0024 §2.
