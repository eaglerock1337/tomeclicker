# Adventure scaling, round 6 (2026-12-15): proposal, not approved

Round 6 answers 0006 §15 (the operator's playtest round 2): character EXP is
fuel, a run costs EXP to start and pays none back in v1, entry starts slow
and tough, and rising costs push the player to retreat. It also fills in
[0017](../decisions/0017-gear-v1.md)'s gear numbers and proposes when the
Retreat page first appears. **Every number is a proposal**; the operator's
answers are at the end of R6.7 and in 0006 §16. Rounds 1–5
([adventure-scaling.md](adventure-scaling.md)) stand except where this round
says otherwise.

**Sources.**

- **Income** is measured: a scratch probe ran the act-1 sim's personas
  (`src/lib/sim/personas.ts`, the real `Game` and greedy policy) past L5 and
  read `estimateIncome` (R6.1).
- **Win rates and thresholds with gear** are from the real combat core
  (`estimateAdventure`, seed 1, 300–1,000 runs a cell).
- **Pacing** is from a scratch progression model, not the harness (not
  committed): the real combat core, `zones.yaml`, `adventure.yaml` and
  `StatsManager`, plus the fuel loop (Research while the bank is short,
  Practice income during runs), check-in visits (a death idles the slot until
  the next visit), Second Wind, the gear rules below and the two AP nodes in
  R6.2. The policy farms the deepest open area it wins at least 80% of the
  time (90% for check-ins), starts at L5 with every stat 5, seeds 7 and 11.
  R6.8 lists what the harness needs to reproduce it.

**Round 6 in one paragraph.** Research income at the L5 cap is a fixed
1,496 × 10^(L−1) × D EXP/s for an idle player (D = the Discipline-and-
Breakthrough multiplier). Entry already scales with 10^(L−1) × D, so an
entry cost is a fixed number of seconds of Research at any level: designable,
so **keep the level scaling**. Proposal: **double every `entryCharExp`** (the
entry equals what the run's kills used to pay) and **stop the character-EXP
payout**; each enemy's `charExp` goes dead and should be removed, and the
later KP payback becomes a multiple of the entry. A zone-1/area-1 run then
costs 2.5 min of Research; an idle player spends about 45% of their time
researching at the start and about 80% at the zone-1 boss. **Without an AP
sink for stat EXP, v1 never reaches stats 25**: with no fuel the most active
persona caps at about 15 h, with any fuel not within 16 h. Proposed:
**Provisions** (cheaper entry, the operator's stated AP role, 0006 §15) and
**round 2's stat-EXP node**, 8 levels each; stats 25 then lands 3.8 h (8/s
tapper) to 8.5 h (30-minute check-in) after L5. **Gear** adds fixed
percentages to combat stats (best zone-1 set +7% a stat at item level 0, +35%
at level 100; **the operator replaced percentages with flat stats**, R6.7).
At stats 25 with no gear zone-2/area-1 is 0%; with the set the player has by
then it is **13–30%**, the "low but real" target. **The Retreat page should
appear on the first zone-1 boss kill**, 2–6 h after L5 and 1.7–2.5 h before
retreat-ready.

## R6.1 The income yardstick (measured)

At L5, with Act I's Research upgrades as the greedy sim buys them, the cycle
is 10 s and pays 6,300 × M before crits (crit ×1.375). M = 10^(L−1) × D,
where D is Discipline's 2ⁿ times Breakthrough's 3. Settled Mind doubles an
idle cycle and is cancelled by clicked EXP. Income per second, in units of M:

| Persona         | While Research runs | While a run is going (Practice only) | Source                    |
| --------------- | ------------------- | ------------------------------------ | ------------------------- |
| Idle / check-in | **1,496**           | 0                                    | probe, every idle persona |
| Holder (5/s)    | 1,567               | 701                                  | probe, `holder`           |
| Tapper (8/s)    | 1,988               | 1,122                                | probe, `fast-clicker`     |

- **Constant after L5:** every persona hits the same per-M values once
  Research is upgraded; only D keeps growing: 768 at L5 (1,536 for the
  30-minute check-in), 3,072 by about L5+10–30 min, 6,144 by about L5+60–90
  min, then the next level takes about 15 h. Absolute income at L5 arrival is
  about 1.15e10 EXP/s, idle.
- **One idle slot** (0006 §8a, `game.ts` `startAdventure`): a run stops
  Research; only Practice clicks earn during a run, so an active player partly
  funds runs as they go and an idle player funds them from time in Research.

## R6.2 Entry cost: EXP as fuel

### Formulas

```
entry E(area)     = s × entryCharExp(area) × 10^(L−1) × D × P          (P = Provisions discount)
research seconds  c = max(0, E − p·T) / I                              (I, p from R6.1, both × M)
runs per hour     N = 3600 / (T + c)                                   (T = run seconds, R5.4)
fuel share        c / (T + c)                                          (time spent in Research)
```

`entryCharExp` is already 7,500 × Σρ (half the old expected run payout), so
s = 2 makes E = 15,000 × Σρ × M, the old expected payout.

**Keep powerMultiplier^(L−1):** Research income scales by the same factor, so
c doesn't depend on character level. Without it a run would cost 10× as many
seconds of Research at L4 as at L5 and each retreat's +1 level would cut every
zone's price ×10 for free. The relief valves are §15's: AP makes entry
cheaper, KP makes it pay.

**Discipline in the entry (the D factor) is the open part** (R6.6 conflict 2).
With D in the entry and no payback, a Discipline level bought after L5
doubles both income and entry, so for adventure it does nothing. Without D,
Discipline becomes a ×8 entry discount within about an hour of L5, handing
AP's job to an Act I upgrade. **Recommended: keep D** (as the code does) and
accept that Discipline's job ends at the level cap.

### Proposed: s = 2

Seconds of idle Research per run, no discount:

| Area          | s = 1 (today) | **s = 2 (proposed)** | Proposed `entryCharExp` |
| ------------- | ------------- | -------------------- | ----------------------- |
| zone-1/area-1 | 74 s          | **149 s**            | 222,750                 |
| zone-1/area-2 | 103 s         | 207 s                | 309,375                 |
| zone-1/area-3 | 155 s         | 310 s                | 464,062                 |
| zone-1/area-4 | 225 s         | 450 s                | 673,312                 |
| zone-1/area-5 | 378 s         | 756 s                | 1,131,469               |
| zone-2/area-1 | 744 s         | 1,489 s              | 2,227,500               |
| zone-2/area-2 |               | 2,068 s              | 3,093,750               |
| zone-2/area-3 |               | 3,102 s              | 4,640,625               |
| zone-2/area-4 |               | 4,501 s              | 6,733,125               |
| zone-2/area-5 | 3,782 s       | 7,563 s              | 11,314,688              |

Runs per hour each persona can fund (analytic; T = round 4–5 run seconds; R =
fuel share):

| Case                  | T     | Win  | Tapper 8/s, s = 2      | Holder, s = 2    | **Idle / check-in, s = 2** | Idle, s = 1 |
| --------------------- | ----- | ---- | ---------------------- | ---------------- | -------------------------- | ----------- |
| z1/a1 first wins (L6) | 195 s | 50%  | 18.3 /h, R 1%          | 14.4 /h, R 22%   | **10.5 /h, R 43%**         | 13.4, R 28% |
| z1/a1 at 90% (L8)     | 166 s | 99%  | 19.5, R 10%            | 15.4, R 29%      | **11.4, R 47%**            | 15.0, R 31% |
| z1/a1 capped (L25)    | 62 s  | 100% | 25.9, R 55%            | 20.4, R 65%      | 17.1, R 71%                | 26.4, R 55% |
| z1/a3 at 90% (L15)    | 180 s | 99%  | 11.5, R 42%            | 9.1, R 55%       | 7.3, R 63%                 | 10.7, R 46% |
| z1/a5 at 90% (L19)    | 258 s | 99%  | 5.3, R 62%             | 4.2, R 70%       | **3.5, R 75%**             | 5.7, R 59%  |
| z2/a1, L25 + gear     | 260 s | ~20% | 2.9 (0.6 wins), R 79%  | 2.3 (0.5), R 83% | 2.1 (0.4 wins), R 85%      | 3.6, R 74%  |
| same, Provisions 8    |       |      | 12.0 (2.4 wins), R 14% | 9.4 (1.9), R 32% | 7.1 (1.4 wins), R 49%      |             |

- **"Slow and tough to start" is felt by idle players** (about 45% of time in
  Research in area 1). Active players mostly fund area 1 from Practice during
  the run (a tapper earns 1,122 × M a second, more than an area-1 entry over
  195 s). Making the start tough for tappers too needs s ≈ 3–4, and then
  zone-1/area-5 costs 19–25 min a run idle (R6.7 Q2).
- **Costs rise with depth:** entry grows with Σρ (×5 across zone 1, ×10 a
  zone) while run time stays 2–4 min. Undiscounted, the idle fuel share goes
  from 43% in area 1 to 75–83% in area 5 and 85% in zone 2; Provisions pulls
  it down. In zone 2, even fully discounted, deep areas take 20+ min of
  Research a run: the wall a retreat (KP payback) breaks, where 0006 §11 wants
  run 1 to end.
- **Fuel doesn't change efficiency between areas:** stat EXP and entry both
  scale with Σρ, so stat EXP per unit of fuel is 400 / (s × 7,500) per unit of
  M everywhere. A fuel-bound player's stat EXP rate tends to I × 400 / (s ×
  7,500) × M_stat = 40 × M_stat/s idle at s = 2. That ceiling, not run speed,
  makes v1 slow.

### The v1 AP slice: Provisions and the stat-EXP node

Stats 5 → 25 cost about 20.2M stat EXP (round 2 §1), 87% above 20. Round 2
paid for it with ×50–85 on adventure stat EXP, nearly all from AP nodes; v1
has only Second Wind (×2). Scratch model, time to stats 25 from L5:

| Setup                                    | Tapper            | Holder      | Check-in 10 | Check-in 30 |
| ---------------------------------------- | ----------------- | ----------- | ----------- | ----------- |
| No fuel, no AP sink (v1 as built + gear) | ≈ 15 h            | ≈ 15 h      | > 16 h      | > 16 h      |
| s = 1, no AP sink                        | > 16 h (stats 23) | > 16 h (22) | > 16 h (21) | > 16 h (21) |
| s = 2, no AP sink                        | > 16 h (21)       | > 16 h (20) | > 16 h (20) | > 16 h (20) |
| No fuel, stat node only                  | 2.8 h             | 2.8 h       | 3.5 h       | 5.0 h       |
| **s = 2, Provisions + stat node**        | **3.8 h**         | **4.8 h**   | **6.8 h**   | **8.5 h**   |

(`npm run sim`'s progression has no fuel, gear, Second Wind or AP spending and
reaches the zone-1 boss at 365 min with stats 19–20 at 8 h: the same finding.)
**A v1 without an AP stat-EXP sink can't produce the stat-capped player** that
0017's zone-2 target assumes.

| Node (proposal)           | Effect                                 | Cost (AP)  | v1 cap             | AP to max |
| ------------------------- | -------------------------------------- | ---------- | ------------------ | --------- |
| **Provisions** (§15)      | entry × 0.8 per level, compounding     | 20 × 1.75ⁿ | 8 levels (× 0.168) | 2,324     |
| **Stat EXP** (round 2 §5) | adventure stat EXP +100% a level, adds | 15 × 1.6ⁿ  | 8 levels (× 9)     | 1,049     |

- Area 1 pays about 15 AP a won run, so the first Provisions level comes after
  two clears. Both nodes cost 3,373 AP; every persona bought both out
  (12,000–26,000 AP over 16 h). They move unchanged into the AP tree when it
  lands (0018).
- **"A chance of getting some back" (§15) as a node:** a chance q of refunding
  a share r of the entry (average q·r a run), left for the AP tree.
- **The later KP payback (§15, replacing §8b):** a won run pays π × E. With
  deaths forfeiting the entry, a run at win rate w is profitable when π·w > 1,
  so π is the KP lever with an exact threshold.

### Character-EXP fields that go dead in v1

- `zones.yaml`: `rewards.charExp` on all 10 regular enemies and 4 bosses of
  zones 1–2; nothing reads it once the payout stops.
- Code (buildy-boi): the win payout in `adventure-manager.ts` (`charExp ×
getCharExpMultiplier()` on completion), `RunRewards.charExp` and its net in
  `rewards.ts`, and the sim's char-EXP column.
- **Recommendation: remove `rewards.charExp`** and define the later KP payback
  as π × entry; `entryCharExp` stays as the only character-EXP number per
  area. (Operator: yes, R6.7 Q4.) _Alternative:_ keep the fields dormant
  (optional in the zod schema, ignored by code).

## R6.3 Gear v1 numbers (0017)

### Stat shape

> **Replaced by the operator (R6.7 Q5):** flat stats plus NGU-style special
> properties that grow with the item's level. The percentage shape below
> (`attack = Strength × (1 + Σ gear%)`, item%(L) = base% × (1 + (5 − 1) ×
> (L/100)^0.75)) is kept as the sizing analysis; gamey-boi re-sizes for flat
> stats (ROADMAP §3, 0017, 0006 §19).

- **Why percentages were proposed:** scale-free (round 2 §2.1); they don't
  trivialize early zone 1 (at stats 8, +7% is half a level where a flat +1.5
  levels would skip half an area); they peak at the cap between zones (0006
  §14). Cost: a first-kill item in area 1 is a small number (+2% attack).
- **Slots.** The weapon gives attack; the offhand defense with a little HP;
  helm HP and defense; gauntlets attack and speed; breastplate HP and defense;
  legs speed and HP; boots speed. The best zone-1 set (weapon 3, shield 2, five
  armour pieces) totals +7% on each stat at level 0.
- **Level curve:** ×5 at level 100, inside 0006 §5's ×2–×10 (the operator leans
  higher), with exponent 0.75 instead of linear because run 1 lives at levels
  0–20 and a linear ×2 would make them worthless (§14's "levelled somewhat").

| Item level          | 0   | 1    | 5    | 10   | 20    | 25    | 50    | 100  |
| ------------------- | --- | ---- | ---- | ---- | ----- | ----- | ----- | ---- |
| × base              | 1   | 1.13 | 1.42 | 1.71 | 2.20  | 2.41  | 3.38  | 5.00 |
| Best set, each stat | 7%  | 7.9% | 10%  | 12%  | 15.4% | 16.9% | 23.6% | 35%  |

Prior art: NGU Idle doubles an item's stats at level 100, 1% a level
([ngu-idle.md](../reference/ngu-idle.md)); its merge-to-raise-the-level and
boost-to-fill-it become our drop-to-raise-the-ceiling and item-EXP-to-fill-it.

### Zone-2/area-1 against the set (stats 25, combat core, 1,000 runs)

Uniform gear g on all four stats is exactly an effective stat level of 25 × (1

- g), since every combat stat is linear in its stat:

| Gear on each stat | 0%  | 7% (set L0) | 10% (L5) | 12% (L10) | 14% | 16% | 18% | 22% | 24% (L50) | 28% | 35% (L100) |
| ----------------- | --- | ----------- | -------- | --------- | --- | --- | --- | --- | --------- | --- | ---------- |
| z2/a1 win         | 0%  | 0%          | 3%       | 9%        | 40% | 45% | 53% | 80% | 87%       | 99% | 100%       |
| z2/a2 win         | 0%  | 0%          | 0%       | 0%        | 0%  | 0%  | 1%  | 1%  | 2%        | 12% | 53%        |

- Without gear 0%; a just-found set at level 0 still 0%; "most of the set,
  partly levelled" (12–14%) gives 9–40% (13%: 34%), "low but real". The jump
  from 12% to 14% is whole hits (hits to kill drop by one). A sim player
  reaches stats 25 with 13–14%, reading 13–30%. Farming the set to about level
  50 makes zone-2/area-1 farmable (87%); a mastered zone-1 set reaches into
  zone-2/area-2.
- **Below the cap gear doesn't open zone 2:** stats 22 needs +30% (42% win),
  stats 20 needs +40% (9%). Gear and stats both gate it (0006 §11).
- **Inside zone 1 gear moves each area's 90% threshold by 1–3 levels** (+10%:
  7 / 10 / 13 / 15 / 18; +20%: 7 / 9 / 12 / 14 / 16; against 8 / 11 / 15 / 17 /
  19 without).

### Drops, ceilings, item EXP and mastery

```
per kill:      drop chance 3% → one of the creature's two items, 50/50
first kill:    one of the two, guaranteed (banked on a safe return, carried over on a death)
chest:         1 item per completed run, from the run's regular kills, weighted by kills, then 50/50
ceiling:       +1 per drop, up to 100 (0006 §5)
item EXP:      per kill, the enemy's ρ (its AP reward before any boss bonus), split evenly over the
               equipped items below their ceiling (an item at its ceiling passes its share on, 0006 §5),
               each share × drops^0.5 (mastery: 1 drop ×1, 4 ×2, 25 ×5, 100 ×10)
level L→L+1:   20 × 1.08^L × 10^(zone−1) item EXP
```

- **Drops per won run in area 5** (e4 30%, e5 70%): weapon 3 and boots about
  0.47 each (0.35 chest, 0.12 kills), shield 2 and legs about 0.20. In area 1:
  e1's items 0.41, e2's 0.24, e3's 0.03.
- **+1 per drop confirmed.** Common area-5 items reach ceiling 100 after about
  250–300 area-5 runs (12–16 h); early pieces (helm, gauntlets, breastplate)
  stay at ceilings 5–15 unless the player returns to areas 1–3, whose cheap
  entries make that a sensible loop. A bonus drop comes about every three
  runs; the chest carries the pace (0006 §4).
- **Item EXP curve:** 290 to level 10, 915 to 20, 11,500 to 50, 550,000 to 100.
  A zone-1 item at level 50–100 needs zone-2 fights (×10 ρ), so a set finishes
  levelling about when the player outgrows it. By level 30–50 item EXP lags
  the ceiling (weapon 3 at 66–70 of 100 at the model's end).
- **Mastery speeds levelling** as √drops: a higher ceiling and a faster climb
  (0017); a square root keeps a 100-drop item at ×10, not ×100.
- **Inventory items earn nothing** (0006 §5). A new better item at level 0 can
  be weaker than the old levelled one, and greedily keeping the old strands
  the new one, so the loadout view should flag "can become better" (R6.7 Q7).

### Time to a zone-2-ready set (scratch model, s = 2 with the AP slice, minutes from L5)

| Milestone                           | Tapper 8/s | Holder  | Check-in 10 | Check-in 30 |
| ----------------------------------- | ---------- | ------- | ----------- | ----------- |
| Second Wind bought                  | 11         | 14      | 20          | 30          |
| First clear, zone-1/area-1          | 23–25      | 28–31   | 53–63       | 93–123      |
| All 7 slots filled                  | 72–93      | 90–118  | 160–200     | 240–270     |
| First clear, zone-1/area-3          | 68         | 85–86   | 142         | 212–242     |
| All four stats at 20                | 100–105    | 126–132 | 200–210     | 300–330     |
| **Zone-1 boss** (zone 2 opens)      | 125–127    | 158–160 | 243–253     | 333–363     |
| z2/a1 win at the boss kill          | 0%         | 0%      | 0%          | 0%          |
| Set mean level 10 (6+ slots)        | 215–217    | 273–275 | 370–380     | 420–450     |
| **All four stats at 25**            | 227–229    | 287–290 | 400–410     | 480–510     |
| z2/a1 win when stats reach 25       | 20–21%     | 20–21%  | 13–17%      | 24–30%      |
| z2/a1 win ≥ 50%                     | 347–364    | 439–461 | 650–720     | 600–750     |
| Fuel share (time in Research), 16 h | 20–21%     | 37–38%  | 52%         | 49–50%      |

- **Stats bind first, gear second:** z2/a1 reaches 10% exactly when the stats
  reach 25, for every persona; the set by then is "most of the set, partly
  levelled" (e4/e5 pieces at levels 13–20, early pieces 5–11): 13–30%.
- **From "low but real" to farmable (50%) takes another 2–5 h** of area-5
  farming, mostly item EXP on the e4/e5 pieces (returning for the helm,
  gauntlets and breastplate gets there sooner; the model's policy doesn't).
- **Versus 0006 §11's anchors** (1 h very active, 2–3 h most players): v1 sits
  at 3.8–8.5 h to the stat cap. The full AP tree (Discipline share, boss
  bonus) closes the rest (round 2 §5). Without the AP slice, v1 doesn't reach
  the cap in 16 h. From the adventure unlock rather than L5, add the L4 window
  (11–60 min, act-1 sim).

## R6.4 When the Retreat page appears

Today at L5 ([0012](../decisions/0012-retreat-and-knowledge.md) §27); §15 moves
it later.

| Candidate milestone                    | Minutes after L5 | Before retreat-ready | What the player knows by then                                     |
| -------------------------------------- | ---------------- | -------------------- | ----------------------------------------------------------------- |
| First won run (the operator's example) | 23–123           | 3.4–6.5 h            | entry, deaths, the readout; not yet drops, gear or the area chain |
| All four stats at 20                   | 100–330          | 1.7–3 h              | + the area chain, gear, Provisions; the stat curve steepening     |
| **First zone-1 boss kill**             | **125–363**      | **1.7–2.5 h**        | + the whole zone-1 loop; zone 2 opens at 0%: the first wall       |

**Recommendation: the first zone-1 boss kill.**

- The page text ("My progress is slowing to a crawl", 0012 §27) fits: zone 2
  opens at 0% with entries ×10.
- About 2 h at "Strength 21/25" matches 0012 §26's "big lead-up" without
  hanging there for half the run (the first won run would sit 3–6 h at 6/25).
- Derived trigger: the boss kill is already in the save (area-5 completion
  count), so no save field. It is the same moment 0006 §13 pays the boss's
  first-defeat KP.
- _Alternatives:_ all four stats at 20 (the most literal "crawl", 20–30 min
  before the boss, but not a visible event); the first won run (earliest and
  simplest, but the page appears before the player sees why).
- Edge cases: 0003 allows a single next-goal cue and the boss kill also opens
  zone 2 in the area carousel (content, not a nav cue, but they land together;
  R6.6 conflict 6). Preview players who saw the page at L5 lose it until their
  boss kill (accepted, like §15's first-death journal).

## R6.5 Proposed data (all YAML)

```yaml
# zones.yaml: every area's entryCharExp × 2 (R6.2 table); enemy rewards.charExp removed;
# each item gains its fixed level-0 bonus (R6.3 table, now flat stats), for example:
#   hand: { name: subway weapon 3, kind: weapon, stats: { attack: 0.05 } }

# adventure.yaml (new blocks)
gear:
  levelCurve: { maxMultiplier: 5, exponent: 0.75 } # item% × (1 + (max − 1)(L/100)^exp)
  maxLevel: 100
  ceilingPerDrop: 1
drops:
  perKillChance: 0.03
  chestItems: 1 # upgrades raise it later (§15)
  handShare: 0.5 # chance the hand item is picked over the armour piece
itemExp:
  perKillPerRho: 1 # ρ = the enemy's AP reward before boss bonus
  levelBase: 20
  levelGrowth: 1.08
  zoneGrowth: 10 # per zone of the item
  masteryExponent: 0.5 # item EXP × drops^0.5
apNodes: # v1 slice, ahead of the AP tree (R6.2); not taken in v1 (R6.7 Q1)
  provisions: { entryFactorPerLevel: 0.8, baseCost: 20, costGrowth: 1.75, maxLevel: 8 }
  statExp: { bonusPerLevel: 1.0, baseCost: 15, costGrowth: 1.6, maxLevel: 8 }

# balance.yaml unlocks
retreatPageAfter: zone-1/area-5 # first completion (the zone-1 boss), replacing level 5
```

No change to `balance.yaml` levels or stats, Act I or combat constants.
`powerMultiplier` stays on the entry.

## R6.6 Conflicts

1. **The AP slice against 0005's v1 scope and "AP tree deferred".** Without
   the two nodes v1 can't reach the stat cap or zone 2; the other way is to
   scope v1's playtest to zone 1 (chosen, R6.7 Q1).
2. **D in the entry against 0006 §12** ("Discipline multiplies the payback
   and the entry scales with it"). With no payback, keeping D makes Discipline
   worth nothing to adventure past L5; dropping it makes a ×8 discount.
   _Recommend keeping D_ and amending §12's reason.
3. **0006 §8b and §10's "starts about level with Research, nets half the
   reward"** are retired for v1 by §15, with round 2's "break-even at a 50%
   death rate".
4. **"Levelled up somewhat with AP"** (0006 §14, 0005 Rollout) against 0017's
   item EXP from fighting: follow 0017 (AP doesn't level items). An "item EXP
   for AP" node would compete with Provisions.
5. **Round 2 §5's flat gear** is replaced by percentages (R6.3), which the
   operator then replaced with flat stats plus properties.
6. **0003's single next-goal cue**: the Retreat page appears the moment zone 2
   opens (R6.4).
7. **0006 §4: a boss's first kill always drops its item**, but jewelry is a v1
   non-goal (0017): either the zone-1 boss drops nothing in v1, or it banks the
   amulet with no stats. The model leaves the boss out of the chest pool.

## R6.7 Still open (operator)

1. **The v1 AP slice (Provisions + stat EXP, 8 levels each)?** _Recommend yes;_
   otherwise v1 stops at stats 20–23.
2. **s = 2?** Tough for idle (45% of time in Research), barely for an 8/s
   tapper; tough for tappers too needs s ≈ 3–4.
3. **Keep Discipline in the entry?** _Recommend yes_ (R6.6 conflict 2).
4. **Remove the enemies' `charExp`, with the later KP payback as π × entry?**
   _Recommend yes._
5. **Gear as percentages?** _Recommend yes_ (cost: first drops are small
   numbers; flat stats are the alternative).
6. **The Retreat page on the first zone-1 boss kill?** _Recommend yes_,
   all-stats-at-20 as the fallback.
7. **A new item that starts weaker than the levelled one it replaces:** a "can
   become better" marker in the loadout, or let inventory items earn a small
   share later (0006 §5: "later, if at all")?
8. **Item EXP on a death:** keep, like stat EXP? _Recommend keep_ (EXP, not
   loot); the model paid it only on won runs, understating levels slightly.
9. **Idle players stop at the first unaffordable entry** (the slot goes to
   Research until a visit). Should a later upgrade auto-resume once the bank
   covers it?

### Operator's answers (2026-12-15)

Recorded in [0006 §16](../decisions/0006-combat-ap-equipment.md) and
[0017](../decisions/0017-gear-v1.md):

1. No AP slice in v1; zone 2 waits for AP upgrades, and the playtest stays in
   zone 1.
2. Tough for idle, slightly easier for active; partly active play is still
   expected for the best pace.
3. Open: scale the entry by each area's victories instead of Discipline?
4. Yes, remove `charExp`.
5. Flat stats, plus NGU Idle-style special properties that grow with the
   item's level. R6.3's percentage shape is replaced.
6. Open: also the first defeat, or the first few defeats.
7. Yes, mark it. A new item starts weaker than or close to the levelled one;
   gear is curated.
8. Keep.
9. No; runs stay idle, and QoL upgrades come later.

## R6.8 Harness needs (for buildy-boi)

1. The fuel loop in `progression.ts`: an EXP bank, Research income while the
   bank is short (R6.1, per persona), Practice income during runs, deaths
   forfeiting the entry, and check-in visits (a death idles the slot until the
   next visit).
2. Second Wind and the two AP nodes, bought greedily.
3. Gear: R6.3's items, drops (first kill, per kill, chest), ceilings, item EXP
   with even split and pass-on, mastery, and equip-by-ceiling.
4. Milestones: R6.3's table, plus z2/a1's win rate when the stats reach 25,
   and the fuel share.
5. Seeds 7 and 11 at least; the check-ins vary most.
