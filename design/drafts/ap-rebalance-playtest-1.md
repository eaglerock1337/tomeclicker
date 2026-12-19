# AP grid and zone-1 difficulty after playtest 1 (2026-12-17): proposal, not approved

Gamey-boi's answer to the operator's 2026-12-17 Pages playtest of the AP
stack ([0018](../decisions/0018-ap-upgrades.md),
[ap-upgrades-and-bestiary.md](ap-upgrades-and-bestiary.md)):

- **AP upgrades are overpowered.** Shortcuts comes too early ("maybe 500 AP").
- **Stats 16–18 at Midtown Bodega (zone 1, area 3) with no gear**, never close
  to dying. "You absolutely should need some gear."
- **Auto-retry comes too easily**: "after like 25–50 successful runs".

Standing targets: zone 1 takes 1–2 h, later zones lean more on levelled gear,
adventure is the slog, and victories and AP reset at retreat.

> **Status.** What 0018 round 4 applied (2026-12-17, `ap-upgrades.yaml`,
> `zones.yaml`): the grid rebalance (§2), zone-1 kill stat EXP ×1.5, area-5
> `perVictory: 0.05`, auto-retry as a 600 AP cell (not the 25-lifetime-runs
> rule of Q1), shortcuts at 500 + 1,500, light pack in small steps, field
> guide on hold (Q6). **Not applied:** §3's λ steepening (waits for gear, Q4)
> and the sim re-run of §4 on the applied grid (needs the sim to buy AP
> upgrades). 0018 round 4 has the applied cell table; the proposed YAML here
> was replaced by the real `ap-upgrades.yaml`.

**In one paragraph.** The player is over-strong because the training column
multiplies kill stat EXP ×10 for 775 AP: ×5 from hard lessons (bought by about
55 min) and ×2 from seasoned. With Second Wind that is ×20, while the enemy
curve was sized for ×2. The model reproduces the report: stats 17/18/18/17 at
the first area-3 clear. Without the grid the enemy curve is about right for a
gearless player but leaves no room for gear. Three parts:

1. **Move stat power out of the grid and into the enemies.** Zone-1 kill stat
   EXP ×1.5 in data; hard lessons +25% a level (×2 at max); seasoned ×1.5. The
   zone-1 grid's stat stack falls from ×10 to ×3.
2. **Steepen zone 1 from enemy 3 on** (λ 6.5/9/12/13 → 7.5/10.5/14/17). A
   gearless 90% win line becomes 9/13/17/19/24 by area.
3. **Make the grid a long-term goal.** Shortcuts moves to the bottom of
   supplies at 500 + 1,500 AP; every other price roughly doubles; a full
   journey's grid is 7,170 AP against about 1,300 at the zone-1 boss.

Auto-retry leaves the grid and unlocks after **25 won runs, counted for life**
(proposal; the operator chose a 600 AP cell instead). Under these numbers an
active player with the gear budget in §3 beats the zone-1 boss at about 2.4 h
with stats 19–20; without gear it takes 11 h and stats 23–24.

**Measured and analytic.** Win rates and 90% lines are **measured** with the
real combat core (`estimateAdventure`, seed 1, 400–800 runs a cell);
`npm run sim` ran unchanged for the baseline. **Pacing is a scratch
progression model** (not committed): real seeded runs with `resolveRun`,
`StatsManager`, the zones loader and phase times, plus the AP grid bought
greedily, bestiary tiers, Second Wind from 15 min, echo at Discipline 9
(×512), fuel analytically from round 6's R6.1 incomes, idle-persona waits and
gear as a uniform +k (§3). Seeds 7 and 11 agree within 4 min at every
milestone; tables give seed 7 (seed 11 beside it where they differ).

## 1. Why he's over-strong

```
kill stat EXP to stat s = rewards.statExp × share(s) × SW × (1 + Σ hard lessons) × seasoned × echo × bestiary
share(s)                = favouredShare / |favoured| for a favoured stat (0.4 each in areas 1–4), else (1 − favouredShare) / |others|
EXP for level L → L+1   = 100 × 1.5^L            (balance.yaml)
```

An area-3 run (12 fights, spawns 20/45/30/5 over enemies 2–5) pays a base of
12 × 1,031 = **12,375** stat EXP: **4,950 to each favoured stat**, 1,238 to
each of the others.

Analytic, area 3, one favoured stat per won run (Second Wind ×2 in every row):

| Owned                                          | Stack × | Stat EXP per run | Runs per level at 15→16 (43,790) | at 17→18 (98,526) |
| ---------------------------------------------- | ------- | ---------------- | -------------------------------- | ----------------- |
| none                                           | 2       | 9,900            | 4.4                              | 10.0              |
| hard lessons ×1 (15 AP)                        | 4       | 19,800           | 2.2                              | 5.0               |
| hard lessons ×4 (225 AP)                       | 10      | 49,500           | 0.9                              | 2.0               |
| + seasoned (+250 AP)                           | 20      | 99,000           | 0.4                              | 1.0               |
| + echo ×5 at Discipline 9 (S2 opens at 775 AP) | 66      | 326,000          | 0.1                              | 0.3               |

Hard lessons' first level costs one area-1 run (about 15 AP) and doubles stat
growth: a +1 level every one or two runs within the first hour reads as
"overpowered". (An earlier draft modelled win rate as a step around fixed
thresholds and pooled stat EXP over four stats, which hid this.)

Model, active persona:

| Milestone (min)           | No grid          | Current grid        |
| ------------------------- | ---------------- | ------------------- |
| hard lessons ×4 bought    | n/a              | 53–56               |
| area-3 first clear, stats | 82, 14/15/14/14  | 75, **17/18/18/17** |
| zone-1 boss, stats        | 402, 18/18/19/19 | 118, 20/20/20/20    |

The current-grid row matches the operator's 16–18 at Midtown Bodega.

**Is the enemy curve too soft without AP?** Not by itself. Measured 90% lines
(uniform stats, no gear) are 8/11/15/17/19; with no grid the area-3 clear
lands at its line (14–15 against 15) and the boss takes 6.7 h. The fault is
**no room for gear**: an area-5 player adding +4 from gear is 4 levels over
the line. To need gear, the gearless line must sit above where stats alone
get you in time.

## 2. Revised AP grid

- **Stat cells weaker, more of them, priced as a climb.**
  - **Hard lessons**: +25% a level, ×2 at max, 375 AP.
  - **Seasoned**: ×1.5, 600 AP.
  - **Field guide** (new): ×1.5 on the bestiary bonus, tying the stat column to
    the slog of farming defeats. (On hold, Q6.)
  - **Discipline's echo** opens later (the training column costs 2,075 AP) and
    climbs slower (decay 0.85: ×1.26 / ×2.4 / ×3.5 at 1 / 5 / 10 levels and
    Discipline 9): a zone-2 and journey-2 scaler.
- **Shortcuts at 500 AP, behind three cells.** Supplies row 4 ("travel"):
  packed lunch, haggling and light pack each need a level first (425 AP), so
  the first shortcut is about 925 AP in, about 2 h for an active player,
  around the zone-1 boss. It shortens zone 2's chain and journey 2's replay of
  zone 1 rather than zone 1's first pass. The second level costs 1,500.
- **Auto-retry leaves the grid** (proposal; see below). Training keeps 4 cells
  with field guide; passive row 2 stays empty.
- **Active and passive** kept, rows 3–4 exclusive; prices ×2, so the choice
  comes at about 600 AP: past the zone-1 boss for an idle player, around area
  4 for an active one, so it bites in journey 1.
- **Totals** (proposed grid): supplies 2,775, training 2,075, active 2,110,
  passive 1,810; a journey's grid (one side) 7,170 AP. The model earns about
  1,300 AP by the zone-1 boss and about 5,900 by stats 25; zone 2's ×10 AP
  finishes the grid ("long-term goal across zone 1 and beyond").

### Auto-retry: two options

| Option                                        | For                                                                                                               | Against                                                                                                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Unlock after 25 won runs** (recommended) | It's what he said. Independent of AP income, which varies ×5 by area. Frees a grid cell. Teaches the loop by hand | A new rule and counter                                                                                                                                                                     |
| B. AP cell priced at about 25–50 runs         | No new rule                                                                                                       | 25–50 runs is 400–1,000 AP (area 1–2 runs pay 15–20). It competes with seasoned and shortcuts, so players buy it before or instead of power. Its price in runs shifts with the area farmed |

(0018 round 4 chose B, at 600 AP.)

- **Count lifetime won runs, not journey won runs:** the idle player's wait
  before auto-retry is the biggest single cost (§4: area 2 at 111 min against
  the active player's 37), re-imposing it each journey multiplies that and
  clashes with 0006 §12's "idle is the primary way to play". A lifetime count
  also makes 0018's tentative "re-bought each journey until KP keeps it"
  unnecessary.
- **25, not 50:** at 50, auto-retry arrives after the zone-1 boss for the idle
  persona (505 min against 237 at 25), gating all of zone 1's idle play.
- **Save:** a lifetime count is new persisted state (a field and migration, or
  a [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md) workaround, hard rule 2); a
  journey count could use the existing `areaCompletions`. For buildy-boi.

### The grid as proposed

Costs per level; all else as 0018's applied table.

| Column   | Row   | Cell (proposed)                                                                       | Costs (AP)                     |
| -------- | ----- | ------------------------------------------------------------------------------------- | ------------------------------ |
| supplies | 1–3   | packed lunch ×0.9 a level, haggling (25%/level refund of half entry), light pack ×0.7 | 25/50/100, 100/200, 300        |
| supplies | 4     | shortcuts, −2 wins a level (id kept for saves; moved from training)                   | 500, 1,500                     |
| training | 1     | hard lessons, +25% stat EXP a level                                                   | 25, 50, 100, 200               |
| training | 2     | well rounded, favoured share −10% a level                                             | 100, 200                       |
| training | 3     | seasoned, stat EXP ×1.5                                                               | 600                            |
| training | 4     | field guide, bestiary bonus ×1.5 (new effect key `bestiaryFactor`)                    | 800                            |
| active   | 1–4   | elbow grease, steady hand, in the zone, quick march                                   | 30/60/120, 100/200, 600, 1,000 |
| passive  | 1,3,4 | quiet study, deep study, long haul                                                    | 30/60/120, 600, 1,000          |

Scalers: supply lines 200 × 1.5ⁿ (entry ÷ (1 + 0.1n)), discipline's echo 300 ×
1.6ⁿ (`shareCap: 0.25`, `shareDecay: 0.85`), bounty 500 × 1.6ⁿ (+10% AP a
level). Zone-1 stat stack at the grid's maximum: hard lessons 2 × seasoned 1.5
× bestiary about 1.18 with field guide = **×3.5 before Second Wind**, down from
×10.6. (The full proposed YAML is superseded by `ap-upgrades.yaml`.)

## 3. Zone-1 enemy difficulty

### Target and gear budget

- **Gearless:** starts dying at area 3, can't reliably clear area 4, can't beat
  the boss short of stats 24.
- **With the gear budget below:** each area sits at about the stats a player
  has when it opens.
- **Gear in 0017 has no numbers yet**, so a loadout is a **uniform +k** (+k
  attack, defense, speed and +5k HP: exactly +k levels in every stat, since
  `combatantFromStats` is linear), and the lines below read "stats needed =
  gearless line − k".
- **Assumed budget** (the gear round should size items to it): **k = number of
  zone-1 areas cleared**, so 1 / 2 / 3 / 4 entering areas 2 / 3 / 4 / 5. Plausible
  from 0017's drop rules: five first-kill guarantees by area 3, one chest item
  a won run (about 35 by area 5), item EXP from use.
- **Caveat:** real items aren't uniform. Round 6's sensitivity run shows +3 to
  one stat at area 5 (all 18) is worth +71 to +79 points, so the gear round
  must verify with the combat core.

### Proposal: λ for enemy 3 and up, and stat EXP ×1.5 across zone 1

| Enemy        | λ now → proposed | statExp now → proposed | AP     |
| ------------ | ---------------- | ---------------------- | ------ |
| enemy-1      | 3.2              | 400 → 600              | as now |
| enemy-2      | 4.3              | 600 → 900              | as now |
| enemy-3      | 6.5 → **7.5**    | 900 → 1,350            | as now |
| enemy-4      | 9 → **10.5**     | 1,350 → 2,025          | as now |
| enemy-5      | 12 → **14**      | 2,025 → 3,040          | as now |
| boss         | 13 → **17**      | 10,125 → 15,200        | as now |
| roaming boss | 12 (not spawned) | 6,075 → 9,115          | as now |

The stat EXP raise is where the grid's lost power goes: in data, visible as
"tougher enemies pay more", and active before AP exists. (Applied; the λ
column is not.) Proposed rule: `autoRetryWonRuns: 25` (not applied).

### Measured win-rate lines (uniform stats, no gear, combat core, 800 runs)

| Area | 90% now | 90% proposed | 50% proposed | Win rate at the stats a player has on arrival (proposed, gearless)                          |
| ---- | ------- | ------------ | ------------ | ------------------------------------------------------------------------------------------- |
| 1    | 8       | 9            | 8            | n/a                                                                                         |
| 2    | 11      | 13           | 11           | 85% at 12                                                                                   |
| 3    | 15      | **17**       | 15           | 14: 46%, 15: 53%, 16: 82%                                                                   |
| 4    | 17      | **19**       | 19           | 17: 5%, 18: 40%                                                                             |
| 5    | 19      | **24**       | 24           | 0% up to 22, 10% at 23; the boss is a wall that gear (k=4: needs 20) or the stat cap breaks |

- **Zone 2 is unchanged:** its area-1 90% line stays 32, so the zone-1 boss (24)
  to zone 2 (32) step is 8 levels. At the cap of 25, with k of 5–7 from a
  levelled zone-1 set, zone-2/area-1 is a low-to-mid win chance: 0017's
  "barely survives" target.
- **Zone 2's stat EXP is now ×6.7 zone 1's, not ×10.** Revisit it with gear.

## 4. Pacing: zone 1, minutes from the adventure unlock

**Personas** (both start at L5 with stats 5, Second Wind from 15 min, farm the
deepest open area they win at 80%+, buy cells greedily: stat cells first, own
side, echo after field guide, shortcuts last once zone 1 is open):

- **Active:** holds at 5/s through runs (R6.1 Practice 701 × M/s, Research
  1,567 × M/s); always present, so a won run restarts at once.
- **Idle:** 10-min check-ins, Research only (1,496 × M/s); each won run
  without auto-retry, and each death, waits 5 min on average.

"Before" is the current grid, zones and free-at-10-AP auto-retry, no gear (what
the preview played). "After" is §2 and §3 with the k budget, plus a gearless
column (what the build plays if §3 ships before gear).

| Milestone                   | Active before | Active after (gear k) | Active after (no gear) | Idle before   | Idle after (gear k) |
| --------------------------- | ------------- | --------------------- | ---------------------- | ------------- | ------------------- |
| clear area 1                | 16 (12)       | 13 (9)                | 13                     | 44 (28)       | 27                  |
| auto-retry                  | 16            | 81                    | 84                     | 44 (28)       | 237 (242)           |
| clear area 2                | 45            | 38                    | 39                     | 80 (66)       | 111                 |
| clear area 3                | 75            | 67                    | 80                     | 121 (107)     | 199                 |
| … stats then                | 17/18/18/17   | 16/16/16/15 + k2      | 16/17/17/15            | 17/18/18/17   | 16/16/16/15 + k2    |
| clear area 4                | 98            | 105                   | 196                    | 149 (136)     | 267                 |
| AP ≥ 1,000                  | 124 (118)     | 129 (123)             | 152                    | 184 (165)     | 296                 |
| **zone-1 boss**             | **119**       | **147 (144)**         | 658 (680)              | **178 (165)** | **319 (321)**       |
| … stats then                | 20/20/20/20   | 19/19/20/20 + k4      | 23/23/24/24            | 20/20/20/20   | 19/19/20/20 + k4    |
| stats 25 (retreat on stats) | 233 (223)     | 776 (773)             | 735                    | 286 (272)     | 760 (752)           |
| deaths by the end           | 4–5           | 2–4                   | 4                      | 2–4           | 2                   |
| fuel share (end)            | 33–35%        | 65%                   | 48%                    | 43%           | 48%                 |

- **Zone-1 boss:** about 2.4 h active (1–2 h target, top end) and 5.3 h idle;
  the idle gap is mostly the 25 manual restarts (18–22% of idle time waiting).
  Levers if 2.4 h is too long: a gear budget of k = 5 at area 5, or boss λ 16.5
  (a gearless line of about 23).
- **Deaths stay low** because the policy farms only at 80%+. A player who pushes
  in early dies: 46–53% at area 3 with stats 14–15, 40% at area 4 with 18.
- **Stats 25 moves from 4 h to about 13 h:** after the boss it is a fuel-bound
  slog (area 5's victories push V(v) to about 6.6; fuel takes 65% of the
  time). Q5.
- **Shipping the grid alone on the current zones** (measured, active): area 3
  clears at 72 min with stats 15/15/15/14 and the boss falls at 160 min with
  stats 18–19, just under the line: a reasonable interim build until gear
  ships.

## 5. Conflicts and open questions

**Conflicts**

1. **§3 needs gear to exist.** 0017 gear "ships after the other mechanics".
   Shipping §3 without it puts the zone-1 boss at about 11 h gearless. Recommend
   shipping §2 now and §3 with gear v1.
2. **Auto-retry gated on 25 runs against 0006 §12** ("idle is the primary way
   to play") and 0006 §17's auto-retry as a free preference. The idle persona
   takes 4 h to reach it; a lifetime count limits the damage to journey 1.
3. **0018 "auto-retry is the first cell (10 AP), re-bought each journey"** is
   replaced by Q1; the 2.5 migration's "existing players buy auto-retry"
   answer needs revisiting (saves holding `auto-retry: 1` keep an orphan id
   that round-trips harmlessly).
4. **0006 §11's "run 1 ends short of clearing zone 1, or just dipping into zone
   2"** and the retreat's stats-25 gate (0012 §26): with stat power in check,
   run 1 runs to about 13 h. 0018 said the anchors no longer bind, but 13 h is
   far past "several hours per zone".
5. **Field guide adds a bestiary multiplier.** 0007 sized the bestiary as
   small, compounding to ×6.2; ×1.5 on its share lifts the ceiling to about
   ×8.0 over all zones ((1 + 1.5 × 0.02 × 70) × 1.1^10). Alternative: leave
   training row 4 empty, as passive row 2 is.

**Questions** (recommendation first; operator's answers in 0018 round 4)

1. **Auto-retry: unlock after 25 lifetime won runs, outside the grid?**
   _Recommend yes._ Alternative: an AP cell at about 600 AP (about 30 runs'
   AP) competing with seasoned and shortcuts; 50 runs puts it past the zone-1
   boss for idle play. (Operator: a cell at about 600 AP.)
2. **Shortcuts at 500 + 1,500 AP at the foot of supplies**, arriving around the
   zone-1 boss? _Recommend yes._ (Operator: yes.)
3. **Move stat power from the grid into enemy stat EXP** (zone 1 ×1.5, hard
   lessons ×2 at max, seasoned ×1.5)? _Recommend yes._ (Applied.)
4. **Ship the grid now and the enemy curve with gear v1?** _Recommend yes_
   (conflict 1). Gear round: size zone-1 items to the k budget (k = areas
   cleared, 4 by the boss).
5. **Stats 25 at about 13 h of journey 1: shorten it?** _Recommend_ easing area
   5's victory scaling (perVictory 0.05 there) or lowering run 1's retreat
   stat gate to 22; either is one YAML number. Rather not hand power back to
   the grid. (Operator: ease area 5; applied.)
6. **Field guide (×1.5 bestiary) in training row 4, or leave the row empty?**
   _Recommend field guide_, with conflict 5 in mind. (Operator: on hold.)
7. **Disambiguating data point** (hard rule 5): how long had you played at
   Midtown Bodega, and did you own hard lessons ×4 and seasoned? The model puts
   the matching state at about 75 min with hard lessons ×4 and no seasoned. If
   earlier or with less, something else is adding stat EXP.
