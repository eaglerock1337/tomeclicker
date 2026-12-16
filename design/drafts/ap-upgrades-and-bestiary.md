# AP upgrades, victory-scaled entry and bestiary tiers (2026-12-16): proposal, not approved

Gamey-boi's draft behind [0018](../decisions/0018-ap-upgrades.md) and the
bestiary bonus in [0007](../decisions/0007-bestiary-and-mastery.md). It works
inside the operator's 2026-12-16 decisions (0006 §8 and §16, 0007 "a second
story", 0017 Open questions):

- an AD-style grid page after Upgrades: many upgrades of 1–5 levels, plus a
  few permanent scalers with no hard cap, diminishing returns and rising cost;
- everything AP resets at retreat, KP persists, and permanence and autobuyers
  come later from KP;
- free features may move behind AP;
- each area's entry scales with its victories;
- bestiary defeat counts become bonus tiers;
- zone 1 only.

**Every number here is a proposal**, destined for YAML (§8). Names are
placeholders, lowercase per 0016.

**Sources of the numbers.**

- **Income** is round 6's measured yardstick (R6.1): Research 1,496 / 1,567 /
  1,988 × M EXP/s (idle / holder 5/s / tapper 8/s), and Practice during a run
  0 / 701 / 1,122 × M, where M = 10^(L−1) × D.
- **AP per won run** is computed from `zones.yaml` (spawn weights × each
  enemy's `ap`, 12 fights, area 5 ending on the boss): 14.85 / 20.6 / 30.9 /
  44.9 / 75.4 for areas 1–5.
- **Run times and thresholds** are round 6's (R6.2, R6.3): 166 / 175 / 180 /
  220 / 258 s per run at an area's 90% win threshold, which is uniform stats
  8 / 11 / 15 / 17 / 19 with no gear and no Concentration.
- **`npm run sim` (2026-12-16)**, with no fuel, gear, Second Wind or AP
  spending: zone-1 boss at 365 min, final stats 19–20 at 481 min, 152 runs,
  5,885 AP earned (about 734 AP/h, 39 AP a run). It can't buy AP upgrades
  yet.
- **Pacing (§7) comes from a scratch progression model**, not the harness. It
  combines the numbers above with the stat EXP curve (`balance.yaml`), the
  fuel loop, Second Wind at 15 min, Discipline's growth after L5 (R6.1), and
  the grid and scalers bought greedily. It doesn't run the combat core (win
  rate is a step model around each area's threshold), and it pools stat EXP
  over the four stats. It isn't committed. §7 says what the harness needs to
  check it.

**In one paragraph.** The entry becomes **base × (1 + 0.1 × victories)**,
where victories are that area's won runs this journey: each win adds 10% of
the area's base price. Discipline stays in the price as a normaliser, so a
price always reads as seconds of Research. The grid has **four columns of
four cells**, 16 cells and 2,780 AP for a full journey's grid:

- **supplies**: entry and travel;
- **training**: stat EXP and the area chain;
- **active**: Practice;
- **passive**: Research.

Rows 3–4 of active and passive are an AD-style exclusive choice, re-made
each journey. **Three scalers** sit in a bottom row:

- **supply lines**: entry ÷ (1 + 0.1n);
- **Discipline's echo**: stat EXP × Discipline^share, the share rising
  towards 25%, the operator's 0006 §8 node;
- **bounty**: AP × (1 + 0.1n).

Each opens when the column above it is complete, as AD's IP multiplier opens
once the grid is full. Auto-retry becomes the first cell (10 AP, the first
won run buys it). Under the model, a tapper reaches stats 25 about 3.9 h
after L5, a holder 4.3 h and an idle player 6.4 h, spending 15 / 24 / 47% of
their time on fuel. Without the grid nobody gets past stats 20–21 in 16 h.
**The bestiary keeps +2% a completed record and ×1.10 a completed zone**, paid
in three tiers (+0.5 / +0.5 / +1.0%) at 1 / 10 / 100 defeats for regulars,
1 / 5 / 25 for the zone boss, and a new 1 / 3 / 10 for the roaming boss.

## 1. Entry: scaled by each area's victories

### Formula

```
E(area, v) = entryCharExp(area) × M × V(v) × 0.85^A2 / (1 + 0.1 × S1)
M          = powerMultiplier^(L−1) × D          (today's getCharExpMultiplier, kept)
V(v)       = (1 + perVictory × v)^exponent       perVictory 0.1, exponent 1
v          = the area's won runs this journey     (areaCompletions; resets at retreat with zone progress, 0012 §2)
```

- **Linear, so returns diminish per win**: the 1st win adds 10% of the base,
  and the 11th adds 10% of the base onto a price already twice the base (5%).
  The exponent is in YAML so the sim can bend it.
- **Why keep D (the Discipline factor) in M.** Research income is also
  1,496 × M, so with D in both, a price is a fixed number of seconds of
  Research at any level and any Discipline (R6.2). The base stays at today's
  s = 1 (`zones.yaml` was never doubled), and the victories do the scaling
  instead. After 10 wins an area costs round 6's s = 2 price, which is when
  the next area opens. 0006 §16 says "rather than Discipline": I read that as
  victories replacing Discipline as what makes entry _grow_, not as removing
  the normaliser. If D leaves M, Discipline becomes a free ×8 discount within
  about 90 min of L5 (R6.6 conflict 2). See Q2.
- **What it does to play** (the reasons the operator gave, and two more):
  - **EXP gain stays important**: fuel share rises through a journey (§7).
  - **Costs push the player to retreat**: once every area has many wins,
    every run is dear.
  - **It breaks round 6's symmetry** ("fuel doesn't change efficiency
    between areas"). A lightly farmed area is now cheaper per stat EXP, so
    fuel-bound players rotate areas. That is the mixing 0006 §10 wants (the
    retreat needs all four stats at the cap).
  - **Mechanical obsolescence inside a zone**: farming one area forever gets
    expensive, so the player moves on.

### Seconds of idle Research per run (one D, no Research upgrades)

| Victories in the area | Area 1 | Area 2 | Area 3 | Area 4 | Area 5 |
| --------------------- | ------ | ------ | ------ | ------ | ------ |
| 0                     | 74     | 103    | 155    | 225    | 378    |
| 10                    | 148    | 206    | 310    | 450    | 756    |
| 25                    | 259    | 360    | 542    | 788    | 1,323  |
| 50                    | 444    | 618    | 930    | 1,350  | 2,268  |
| 25, A2 ×3 + S1 ×3     | 122    | 170    | 256    | 372    | 625    |

(Discount row: 0.85³ / 1.3 = 0.47.)

## 2. The grid

### Layout and rules

```
             supplies (A)      training (B)       active (C)            passive (D)
   row 1     A1 auto-retry     B1 hard lessons    C1 elbow grease       D1 quiet study
   row 2     A2 packed lunch   B2 shortcuts       C2 steady hand        D2 restless
   row 3     A3 haggling       B3 well rounded    C3 in the zone    <x> D3 deep study
   row 4     A4 light pack     B4 seasoned        C4 quick march    <x> D4 long haul
   ------------------------------------------------------------------------------------
   scalers   S1 supply lines   S2 Discipline's echo                     S3 bounty
             (A complete)      (B complete)                             (grid complete)
```

- **Top to bottom within a column** (AD's rule, quoted in
  [antimatter-dimensions.md](../reference/antimatter-dimensions.md)). A cell
  opens once the cell above it has its **first** level, and the cell above
  can keep levelling after that. AD's cells are one-time, so "bought" and
  "maxed" are the same there; ours have levels, and waiting for the maximum
  would stall a column. No cross-column prerequisites, as in AD.
- **A column is complete when all its cells are at their maximum.** That
  opens the scaler below it.
- **The active/passive choice (§4)**: rows 3–4 of C and D are exclusive.
  Buying C3 or D3 locks the other side's rows 3 and 4 until the retreat. This
  is AD's exclusive Time Study paths (121–123, already in the reference).
  Rows 1–2 of both are open to everyone.
- **Grid complete** = columns A and B, rows 1–2 of C and D, and rows 3–4 of
  the chosen side. That opens S3, as AD's 16th upgrade (achievement 41) opens
  the IP multiplier.
- **Scale**: 16 cells, 14 of them bought in a journey. A full journey's grid
  costs 2,780 AP: 1,980 for the shared part and 800 for one side.

### Cells

| Cell | Name (placeholder) | Effect                                                                                | Levels | Cost (AP) by level | Total |
| ---- | ------------------ | ------------------------------------------------------------------------------------- | ------ | ------------------ | ----- |
| A1   | auto-retry         | unlocks the auto-retry toggle (0006 §17); today it's free                             | 1      | 10                 | 10    |
| A2   | packed lunch       | entry × 0.85 a level (0006 §15 "cheaper"; round 6's Provisions)                       | 3      | 20, 40, 80         | 140   |
| A3   | haggling           | a won run has a 25% chance a level to refund half its entry (§15 "some back")         | 2      | 60, 120            | 180   |
| A4   | light pack         | prepare and recover phases × 0.7, on top of Agility's (0006 §14 "a mid-game upgrade") | 1      | 150                | 150   |
| B1   | hard lessons       | adventure stat EXP +100% a level, adding (round 6's stat node, shortened)             | 4      | 15, 30, 60, 120    | 225   |
| B2   | shortcuts          | completions to open the next area 10 → 8 → 6 (`areaUnlockCompletions`)                | 2      | 40, 80             | 120   |
| B3   | well rounded       | the favoured stats' share 0.8 → 0.7 → 0.6 (`favouredShare`), so the others catch up   | 2      | 60, 120            | 180   |
| B4   | seasoned           | adventure stat EXP × 2                                                                | 1      | 250                | 250   |
| C1   | elbow grease       | Practice EXP during a run +25% a level                                                | 3      | 25, 50, 100        | 175   |
| C2   | steady hand        | hold rate +1 click/s a level (5 → 7/s; 0006 §13 "upgradable later")                   | 2      | 75, 150            | 225   |
| C3   | in the zone        | Practice EXP during a run × 1.5. Exclusive with D3–D4                                 | 1      | 300                | 300   |
| C4   | quick march        | clicking during prepare and recover halves what's left of them. Exclusive             | 1      | 500                | 500   |
| D1   | quiet study        | Research EXP +25% a level                                                             | 3      | 25, 50, 100        | 175   |
| D2   | restless           | after an "unaffordable" stop, adventure resumes the same area once the bank covers it | 1      | 150                | 150   |
| D3   | deep study         | Research EXP × 1.5. Exclusive with C3–C4                                              | 1      | 300                | 300   |
| D4   | long haul          | auto-retried runs skip the recover phase. Exclusive                                   | 1      | 500                | 500   |

- **Sums**: A 480, B 775, C 1,200 (rows 1–2: 400), D 1,125 (rows 1–2: 325).
- **Costs roughly double a level** inside a cell, like AD's column 4
  (20 / 40 / 80). Row 1 is cheap (10–25 AP, one area-1 run's worth or less),
  so the first visit to the page buys something, as AD's 1-IP first row does.
- **Stacking** (0006 Open questions: add within a source, multiply across
  sources):
  - stat EXP is B1 (adds) × B4 × S2 × Second Wind × the bestiary;
  - entry is A2 × S1 × V(v);
  - Research is D1 (adds) × D3;
  - Practice is C1 (adds) × C3 × C2's rate.
- **Why no combat stats in the grid.** The operator's rule is "difficulty
  scales via stats and equipment". AP buys economy (fuel, stat EXP, time,
  the chain), so the win-chance readout stays a function of stats and gear.

### Free features moved behind AP, and the ones held back

| Feature                                     | Where         | Note                                                                                |
| ------------------------------------------- | ------------- | ----------------------------------------------------------------------------------- |
| Auto-retry (free toggle, 0006 §17)          | A1, 10 AP     | The first won run (≈15 AP) buys it. Re-bought each journey until KP keeps it (Q4)   |
| Entry discount and refund (§15)             | A2, A3, S1    |                                                                                     |
| Discipline → stat EXP share (§8)            | S2            | The operator's own node, as a scaler                                                |
| Auto-resume when the bank refills           | D2            | Round 6 Q9 said "later"; this is that QoL, priced in AP (Q5)                        |
| Phase shortening (§14)                      | A4, C4, D4    | §14 says AP or KP                                                                   |
| More charm slots (0017)                     | **held back** | Gear isn't built, and charms are "not scheduled". Reserve a later column            |
| Offline share (§9a, §12: AP share, KP time) | **held back** | Worthless until a KP duration exists, so it goes in with the first KP duration node |
| Chest items above one (§15)                 | **held back** | Belongs with gear                                                                   |

## 3. Permanent scalers

All three have no purchase cap and cost `base × growth^n` for the (n+1)-th
purchase, the cost shape of AD's rebuyables. **Where they differ from AD**:
AD's forever-scalers are a constant ratio per purchase (×2 IP for ×10 cost),
with returns diminishing only against an exponentially growing currency.
AP doesn't grow by orders of magnitude within a journey: about ×5 across
zone 1, then ×10 a zone. So the operator's "diminishing returns" is built
into the effect: additive in S1 and S3, asymptotic in S2. One zone's ×10 AP
then buys about log₁.₅ 10 ≈ 5.7 more levels, not a runaway.

### S1 supply lines (opens when column A is complete)

```
entry ÷ (1 + 0.10 × n)          cost 100 × 1.5^n
```

| n               | 1     | 2     | 3     | 5     | 10     | 20      |
| --------------- | ----- | ----- | ----- | ----- | ------ | ------- |
| Entry ×         | 0.909 | 0.833 | 0.769 | 0.667 | 0.500  | 0.333   |
| Cost of level n | 100   | 150   | 225   | 506   | 3,844  | 221,684 |
| Total AP to n   | 100   | 250   | 475   | 1,319 | 11,333 | 664,851 |

It is the counterweight to V(v), and each level cancels less of it: n levels
offset about n victories' worth at low n, and much less later.

### S2 Discipline's echo (opens when column B is complete)

```
adventure stat EXP × Discipline^share(n),  share(n) = 0.25 × (1 − 0.75^n)     cost 100 × 1.5^n
```

Discipline here is Discipline's own 2^level, without Breakthrough (0006 §8's
example uses Discipline level 9 = ×512). L5 players hold Discipline 8–11
(R6.1: D = 768 → 6,144 including Breakthrough's ×3).

| n                  | 1    | 2     | 3     | 5     | 10    | 20      |
| ------------------ | ---- | ----- | ----- | ----- | ----- | ------- |
| Share              | 6.3% | 10.9% | 14.5% | 19.1% | 23.6% | 24.9%   |
| × at Discipline 9  | 1.48 | 1.98  | 2.46  | 3.29  | 4.36  | 4.73    |
| × at Discipline 11 | 1.61 | 2.30  | 3.01  | 4.28  | 6.04  | 6.69    |
| Cost of level n    | 100  | 150   | 225   | 506   | 3,844 | 221,684 |

- **Bounded within a journey, unbounded across them.** The share approaches
  0006 §8's "about 25%" and never reaches it, so every purchase still does
  something. Its value grows with Discipline, which climbs in later runs, so
  the same AP buys more each journey with no cap.
- **It ties AP to EXP gain**: the more Discipline, the more each share is
  worth. That is the operator's "EXP gain stays important" from the stat
  side.
- **The exponent form** is the lead's recommendation in 0006 §8. The linear
  form would be ×129 at 25% and would flatten the stat wall alone.

### S3 bounty (opens when the grid is complete)

```
AP × (1 + 0.10 × n)             cost 400 × 1.6^n
```

| n               | 1   | 2   | 3     | 5     | 10     | 20        |
| --------------- | --- | --- | ----- | ----- | ------ | --------- |
| AP ×            | 1.1 | 1.2 | 1.3   | 1.5   | 2.0    | 3.0       |
| Cost of level n | 400 | 640 | 1,024 | 2,621 | 27,488 | 3,022,315 |

- **The late sink**: in run 1 it opens after the stat cap (§7), so it is
  really for later journeys, where zone 2's ×10 AP fills the grid quickly and
  the scalers take the rest. That is AD's IP multiplier exactly: the one thing
  left to buy once the grid is full.
- **No runaway feedback**: each level adds 0.1 to the multiplier, so the
  relative gain falls (+10%, +9.1%, +8.3%…, +5% at the 10th), while the
  cost rises ×1.6 a level.
- **It touches the retreat gate**, since journey AP counts earnings (0012
  §28), so it speeds up meeting the AP gate slightly. Q6 asks whether the
  gate should count AP before S3.

## 4. Active and passive

**Proposal: one grid, with an active column (C, Practice) and a passive
column (D, Research), and rows 3–4 of the two exclusive for a journey.**

- **0006 §10 already fixes the content**: "the AP tree's active branch speeds
  up Practice clicking, and its passive branch speeds up Research". With fuel
  as EXP (§15), that makes the split clean. Active players fuel runs with
  Practice during the run, and idle players fuel them with Research between
  runs, so each column is that player's discount.
- **Why rows 1–2 are open to all**: a mostly idle player who clicks during
  check-ins still benefits from C1. Exclusivity only at the top keeps it a
  real choice (0012 §25: "the active vs passive choice lives in the AP tree")
  without punishing mixed play.
- **Why it suits a reset**: AP resets at retreat, so the choice is re-made
  every journey, with no respec cost. 0012 §9's "respec is free" comes for
  free.
- **Balance check, and a weakness** (§7 model, each persona on each side):

  | Stats 25 in min, fuel share | Side C (active) | Side D (passive) |
  | --------------------------- | --------------- | ---------------- |
  | Tapper                      | 235, 15%        | 235, 15%         |
  | Holder                      | 259, 24%        | 262, 25%         |
  | Idle                        | 385, 47%        | 382, 47%         |

  Neither side is a trap, but **in run 1 the choice is worth at most 3 min**.
  Rows 3–4 (300 and 500 AP) land after stats 20, when stat EXP, not fuel,
  binds. The choice starts to matter in later journeys, or after stats 25
  when fuel climbs. If the operator wants it felt in run 1, rows 3–4 need to
  be cheaper or stronger (Q9).

- **The alternative**: two separate grids, or two halves of the page. That
  is more UI and less AD, and it doubles the cells to tune.

## 5. Retreat

| What                                               | At retreat | Why                                                           |
| -------------------------------------------------- | ---------- | ------------------------------------------------------------- |
| Unspent AP, every cell and scaler level            | Reset      | Operator, 2026-12-16 (0006 §8)                                |
| Area victories (V(v))                              | Reset      | They're zone progress (0012 §2), so each journey starts cheap |
| Bestiary defeat counts and tiers                   | Kept       | 0007 §1 Persistence                                           |
| Making cells permanent; autobuyers for the scalers | KP, later  | 0006 §8                                                       |

The AD precedent (sourced in the reference) is nearly one-to-one:

- Eternity clears the Infinity grid and always resets the ×2 IP scaler;
- 4 Eternities keep the grid, and 8 keep the Break upgrades;
- 1 Eternity gives the IP multiplier an autobuyer.

A matching KP shape (for 0012, not this draft): a total-retreats milestone
that keeps columns A and B, a later one that keeps the whole grid, and the
scalers' autobuyers as KP nodes.

## 6. Bestiary bonus tiers

**Keep 0007 §3's shape**: `adventureMult = (1 + 0.02 × completedRecords
(in tier units below)) × 1.10^completedZones`. I don't see a case for changing
it: it is small in run 1 (§7) and compounds across zones and quests to the
accepted ×6.2 ceiling. What changes is that each record now pays in three
tiers, matching the tier bar in fronty-boi's layout draft
([bestiary-ap-interlude-layouts.md](bestiary-ap-interlude-layouts.md)).

```
record bonus = 0.02 × (0.25 [tier 1] + 0.25 [tier 2] + 0.50 [tier 3])
adventureMult = (1 + Σ record bonus) × 1.10^(zones with every record at tier 3)
```

| Rank (zone 1)          | Tier 1 (+0.5%) | Tier 2 (+0.5%) | Tier 3, complete (+1.0%) | Source                                  |
| ---------------------- | -------------- | -------------- | ------------------------ | --------------------------------------- |
| Regular (enemies 1–5)  | 1              | 10             | 100                      | 0007 §3 "fodder", accepted 2026-12-14   |
| Elite (none in zone 1) | 1              | 10             | 50                       | 0007 §3, kept for later zones or quests |
| Zone boss              | 1              | 5              | 25                       | 0007 §3 "boss"                          |
| Roaming boss           | 1              | 3              | 10                       | **new**: it spawns only by chance       |

- **Tier 1 is the first defeat**, which already unlocks the story, the
  guaranteed item and 1 KP (0007 §1). The +0.5% makes the first tick on the
  bar do something.
- **Defeats count every kill as it happens**, deaths included, like stat EXP.
  Only the story unlock waits for the safe return (0007).
- **Reachability in run 1** (the §7 tapper path: area wins 11 / 9 / 9 / 7 /
  28; won runs only, so a lower bound):

  | Enemy        | Kills at stats 25 | Tier reached            |
  | ------------ | ----------------- | ----------------------- |
  | #001         | ≈101              | 3 (just)                |
  | #002         | ≈117              | 3                       |
  | #003         | ≈105              | 3 (just)                |
  | #004         | ≈167              | 3                       |
  | #005         | ≈250              | 3                       |
  | zone boss    | 28                | 3                       |
  | roaming boss | 0                 | none: not spawned in v1 |

- **So zone 1's six spawning records complete around the stat cap**, giving
  +12% (×1.12). The zone's ×1.10 waits for the roaming boss. Records #001 and
  #003 sit right at 100, so a player who leaves area 1 early (B2 shortcuts)
  finishes them in journey 2. That is fine, since records persist.
- **What it multiplies: proposal, adventure stat EXP and AP, not combat
  stats** (Q7). 0007's resolved scope says "combat, drops, AP". Multiplying
  combat would make a third power source beside stats and gear, against
  "difficulty scales via stats and equipment", and it would move the
  win-chance readout with the bestiary.

## 7. Zone-1 pacing

### Player models

- **Tapper**: 8 clicks/s during runs, Practice income from R6.1.
- **Holder**: holds at 5/s during runs.
- **Idle**: the game stays open and nobody clicks. The model resumes runs
  as soon as the bank covers the entry, as D2 does, so before D2 this is
  closer to a player who checks in often (§9 conflict 4).
- All start at L5 with stats 5, like round 6.
- Win rate is 0.95 at or above an area's 90% threshold, 0.30 lower per
  missing stat level. A death takes half a run, skips recover, keeps half the
  run's stat EXP and forfeits the entry and AP.
- The policy farms the deepest open area at its threshold.
- Purchases follow this order: A1, B1, A2, own side 1, B2, B3, A3, A4, own
  side 2, B4, S2, S1, other side 1, own side 3, other side 2, own side 4, S3.
- The tapper and holder take C, the idle player D.

### AP income (the derivation)

```
runs/h   = 3600 / (T_eff + c),  T_eff = w·T + (1−w)·max(30, T/2 − 30)
c        = max(0, E − Practice·T_eff) / Research        (seconds of Research per run)
AP/h     = runs/h × w × AP_run
```

| Point                            | Fuel c  | Runs/h | AP/h |
| -------------------------------- | ------- | ------ | ---- |
| Area 1, v = 0, idle, no grid     | 74 s    | 15.3   | 216  |
| Area 1, v = 0, holder or tapper  | 0       | 22.5   | 317  |
| Area 5, v = 28, idle, no grid    | 1,437 s | 2.1    | 153  |
| Area 5, v = 28, idle, D1 ×3 + D3 | 259 s   | 7.1    | 507  |
| Area 5, v = 28, holder, C1–C3    | 237 s   | 7.4    | 530  |
| Area 5, v = 28, tapper, C1 + C3  | 140 s   | 9.2    | 661  |

(Area-5 rows use A2 ×3 and S1 ×3, except "no grid".)

### Milestones (minutes after L5)

| Milestone                                      | Tapper 8/s | Holder 5/s | Idle    |
| ---------------------------------------------- | ---------- | ---------- | ------- |
| First won run, first upgrade (A1, 10 AP)       | 5–7        | 6–8        | 8–11    |
| Row 1 bought (A1, B1, C1/D1 first levels)      | 28         | 32         | 45      |
| First column's 480 AP earned (if bought first) | 73         | 79         | 112     |
| Column A complete (modelled order)             | 139        | 151        | 221     |
| Stats 20                                       | 112        | 120        | 174     |
| Zone-1 boss (first area-5 win)                 | 116        | 124        | 180     |
| Journey AP ≥ 1,000 (0006 §13's first gate)     | 116        | 124        | 180     |
| Column B complete, S2 opens                    | 184        | 202        | 299     |
| **Stats 25 (retreat-ready on stats)**          | **235**    | **259**    | **382** |
| AP earned by then                              | 3,051      | 3,051      | 3,051   |
| Fuel share up to stats 25                      | 15%        | 24%        | 47%     |
| Grid complete, S3 opens (no retreat taken)     | 381        | 430        | > 480   |

- **The first-win times are optimistic.** Round 6, starting the same way but
  with check-in visits, had the first area-1 clear at 23–25 / 28–31 / 53–63
  min. My step win model lets stat-5 deaths win too early. Read the first row
  as "the first won run", whenever that lands.
- **AP at stats 25 is the same for every persona.** Stats and AP are both
  functions of runs, so only fuel and run time separate the personas.
- **The victory scaling's cost**:

  | Stats 25 in min               | Tapper  | Holder  | Idle    |
  | ----------------------------- | ------- | ------- | ------- |
  | V(v) = 1 (no scaling)         | 212     | 211     | 311     |
  | exponent 0.5                  | 211     | 220     | 339     |
  | **perVictory 0.1 (proposed)** | **235** | **259** | **382** |
  | exponent 1.5                  | 279     | 324     | 450     |

  It costs idle +71 min, the holder +48 and the tapper +23. That is "tough
  for idle, slightly easier for active" (0006 §16): without it, active
  players' fuel share drops to 0–1% once the active column is bought, and
  Practice alone pays every entry.

- **After stats 25 the fuel share climbs** (the tapper's runs from 15% to 35% by 8 h,
  as area 5's wins pile up). That's the "rising costs push the player to retreat" the
  operator asked for (§15).
- **Without the grid** (same model): stats 20 only at 554 / 687 / 831 min,
  stats 20–21 at 16 h, fuel share 60–68%. Round 6's finding stands: v1 needs
  an AP sink.
- **Against 0006 §11's anchors** (1 h very active, 2–3 h for most players,
  from the adventure unlock to the retreat): the grid gets within about
  ×2–2.5. **The area chain sets a floor**: 4 areas × 6–10 wins × about 3 min
  is 1.2–2 h before area 5, whatever the stat EXP. In the model, stats
  outrun the chain from about 30 min on. Concentration (sim: area 5's 90%
  threshold drops from 17 at ×1.2 to 12 at ×2.0), gear (0017) and the boss
  bonus (0006 §9a) aren't in the model, and they close part of the gap. The
  rest is either the anchor or the chain (Q8).

### What the harness needs to check this (for buildy-boi)

1. Round 6's R6.8 fuel loop: an EXP bank, Research while short, Practice
   during runs, deaths forfeiting the entry.
2. The grid from YAML, bought by the order above, with prerequisites and the
   exclusive side.
3. V(v) on the entry, keyed on `areaCompletions`.
4. The milestones in the table, with seeds 7 and 11 as in round 6.

## 8. Proposed data (all YAML)

```yaml
# zones.yaml (rules)
rules:
  areaUnlockCompletions: 10 # B2 lowers it
  favouredShare: 0.8 # B3 lowers it
  entryScaling: { perVictory: 0.1, exponent: 1 } # V(v) = (1 + perVictory·v)^exponent; v = journey wins of the area

# ap-upgrades.yaml (new; zod-validated like upgrades.yaml)
grid:
  columns: [supplies, training, active, passive]
  exclusive: { rows: [3, 4], columns: [active, passive] } # first bought locks the other side until retreat
  openRule: firstLevelAbove # a cell opens once the cell above has 1 level
cells:
  auto-retry: { column: supplies, row: 1, levels: 1, costs: [10], effect: { unlock: autoRetry } }
  packed-lunch:
    { column: supplies, row: 2, levels: 3, costs: [20, 40, 80], effect: { entryFactor: 0.85 } }
  haggling:
    {
      column: supplies,
      row: 3,
      levels: 2,
      costs: [60, 120],
      effect: { refundChance: 0.25, refundShare: 0.5 }
    }
  light-pack: { column: supplies, row: 4, levels: 1, costs: [150], effect: { phaseFactor: 0.7 } }
  hard-lessons:
    { column: training, row: 1, levels: 4, costs: [15, 30, 60, 120], effect: { statExpAdd: 1.0 } }
  shortcuts:
    { column: training, row: 2, levels: 2, costs: [40, 80], effect: { unlockCompletionsMinus: 2 } }
  well-rounded:
    { column: training, row: 3, levels: 2, costs: [60, 120], effect: { favouredShareMinus: 0.1 } }
  seasoned: { column: training, row: 4, levels: 1, costs: [250], effect: { statExpFactor: 2 } }
  elbow-grease:
    { column: active, row: 1, levels: 3, costs: [25, 50, 100], effect: { practiceInRunAdd: 0.25 } }
  steady-hand: { column: active, row: 2, levels: 2, costs: [75, 150], effect: { holdRateAdd: 1 } }
  in-the-zone:
    { column: active, row: 3, levels: 1, costs: [300], effect: { practiceInRunFactor: 1.5 } }
  quick-march:
    { column: active, row: 4, levels: 1, costs: [500], effect: { clickedPhaseFactor: 0.5 } }
  quiet-study:
    { column: passive, row: 1, levels: 3, costs: [25, 50, 100], effect: { researchAdd: 0.25 } }
  restless: { column: passive, row: 2, levels: 1, costs: [150], effect: { unlock: autoResume } }
  deep-study: { column: passive, row: 3, levels: 1, costs: [300], effect: { researchFactor: 1.5 } }
  long-haul:
    { column: passive, row: 4, levels: 1, costs: [500], effect: { skipRecoverOnRetry: true } }
scalers:
  supply-lines:
    {
      opensWith: column-supplies,
      baseCost: 100,
      costGrowth: 1.5,
      effect: { entryDivisorPerLevel: 0.1 }
    }
  disciplines-echo:
    {
      opensWith: column-training,
      baseCost: 100,
      costGrowth: 1.5,
      effect: { shareCap: 0.25, shareDecay: 0.75 }
    }
  bounty: { opensWith: grid, baseCost: 400, costGrowth: 1.6, effect: { apAddPerLevel: 0.1 } }

# bestiary (in zones.yaml rules or its own block)
bestiary:
  perRecordBonus: 0.02
  tierShares: [0.25, 0.25, 0.5]
  zoneCompleteFactor: 1.10
  thresholds:
    { regular: [1, 10, 100], elite: [1, 10, 50], boss: [1, 5, 25], roamingBoss: [1, 3, 10] }
  applies: [statExp, ap] # Q7
```

The effect keys are illustrative. Buildy-boi picks the schema; the numbers
are the proposal. `entryCharExp` stays as it is (s = 1), and no `balance.yaml`
change is needed.

## 9. Conflicts

1. **0006 §16 "rather than Discipline" against keeping D in M** (§1). I keep
   D as a normaliser and let victories do the scaling. If D must go, the
   entry needs a fixed reference instead (for example D = 768), and Discipline
   becomes a ×8 discount within 90 min of L5 (Q2).
2. **0006 §8's "capped at about 25%" against "no hard cap"**. S2 approaches
   25% and never reaches it. I read that as both, but it's the operator's
   number (Q3).
3. **Auto-retry is a config preference, not save state** (0006 §17: "not in
   the save"). Gating it on an AP cell that lives in the save means the toggle
   shows only when A1 is owned, and the effect is "owned and on". After a
   retreat it disappears until re-bought (Q4).
4. **Round 6 Q9's "QoL upgrades come later"** against D2 restless now. D2 is
   that QoL upgrade, and it's what makes the always-on idle player viable.
   The §7 idle model assumes runs resume once the bank refills from the
   start, so before D2 it really describes a player who checks in often.
   Without D2, a truly unattended player stalls at the first unaffordable
   entry until they come back.
5. **0007's resolved scope, "combat, drops, AP"**, against my proposal to
   apply the bestiary to stat EXP and AP only (§6, Q7).
6. **0007 §3's "elite" rank** has no zone-1 enemy. Zone 1 has 5 regulars and
   2 bosses, so I add a roaming-boss rank and park "elite".
7. **0006 §11's 1 h and 2–3 h anchors** against the area chain's floor
   (§7). The model can't reach them in v1 without Concentration, gear and the
   boss bonus, and maybe not with them (Q8).
8. **0006 §14 "levelled up somewhat with AP"**: nothing here spends AP on
   item EXP, as in round 6 (conflict 4 there). A gear column can come with 0017.

## 10. Questions for the operator

1. **Entry**: +10% of the base per win (linear, journey-scoped, resetting at
   retreat), so an area costs double its base after the 10 wins that open the
   next one? _Recommend yes._
2. **Keep Discipline in the entry** as the normaliser (a price stays "N
   seconds of Research"), with victories as the thing that scales it?
   _Recommend yes_ (§9 conflict 1).
3. **Discipline's echo**: a share that approaches 25% and never reaches it,
   good as "no hard cap"? Or should it pass 25% slowly (for example a share
   that keeps rising past it at a slower rate)?
4. **Auto-retry as the first cell (10 AP)**, re-bought each journey until a
   KP or retreat milestone keeps it? _Recommend yes_: the first purchase then
   teaches the page.
5. **D2 restless (auto-resume once the bank refills) in v1's grid?** It
   reverses round 6's "later" answer.
6. **Should the retreat's journey-AP gate count AP before bounty (S3)?**
   Otherwise S3 shortens the gate a little.
7. **What the bestiary multiplies**: adventure stat EXP and AP (my
   proposal), or combat stats too (0007's resolved scope)?
8. **The anchors against the chain**: 10 wins to open each area at about
   3 min a run puts area 5 at least 1.2–2 h in. Relax the anchor for v1, or
   lower `areaUnlockCompletions` (B2 already takes it to 6)?
9. **Active/passive**: rows 3–4 exclusive per journey (§4)? Or no
   exclusivity, or exclusivity across the whole of C and D? As priced, the
   choice is worth at most 3 min in run 1, so it matters from journey 2 on.
   Should it bite in run 1 (cheaper or stronger rows 3–4)?
10. **The roaming boss's tiers** at 1 / 3 / 10, since it spawns only by
    chance?
