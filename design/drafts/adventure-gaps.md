# Adventure: gap list for the operator

Draft, not decisions: answers get folded in through `/ideate` and then moved
into the design docs they belong to. gamey-boi, 2026-12-13. A read-only review of ROADMAP §3–4, OUTLINE, 0005, 0006,
0007, 0008, 0012 §26–28 and 0003, checked against `balance.yaml`, `upgrades.yaml`,
`calculations.ts` and `npm run sim` (act-1).

## Summary

Adventure can't be built or simulated yet. Nothing defines how kills become
stat EXP, the combat math, the drop rates, or a price anchor for the EXP
economy. Three findings matter most:

1. **The stretch is extremely sensitive to area depth.** If stat EXP grows
   ×1.6 per area like the other rewards, depth alone gives ×280–4,700 over
   the L5 stretch. AP upgrades on top would shrink "a few hours" to minutes
   (ADV-02).
2. **Without auto-repeat, a 10-minute check-in player can't adventure.**
   Run 1 needs about 220 runs. One run per check-in takes about 37 h. Auto-repeat
   appears only on the unapproved retreat-6 rung of 0012 §7 (ADV-05).
3. **A fixed ×1.6 per area can't track ×10-per-level income.** Entry costs
   fall out of step within run 1 and are trivial by run 3 (ADV-07).

### Contradictions found

- 0006 §1's "20–50× the Act I rate" is stale. ROADMAP §3, 0012 §26 and
  0006's own revisit note set 2.5× maxed studying.
- 0012 §27 sized the stretch as stats 20→25 (17.5M stat EXP). At L5, players
  hold about 5–8 in each stat: reaching 20 by studying takes 2.66M stat EXP,
  about 86 h. So the real need is 5→25, which is **20.2M (+15%)**.
- `calculateStatGainMultiplierPercent` (required for every stat EXP source,
  0012 §27) also applies the "from studying" upgrades to adventure, worth
  ×2.5 (ADV-03).
- 0012 §1 says zones have no unlock flags. 0006 §8a gates areas at 10
  completions and zones at the first boss kill. 0012 §16 flagged this, and
  it is still unresolved.
- 0006 §4 has per-enemy drop rates. 0006 §8a's focus run ends with "a
  chance at an item" (ADV-16).
- 0006 §5's Lead+share (50/50) conflicts with the operator's Focus/Even
  answer in 0012 §11–12 (75/25) (ADV-20).
- 0006 §3's "~100 copies" and slot bonus vs §5's item levels. 0006 says the
  slot bonus is still open (ADV-19).
- 0007 §3 assumes 6 enemies per zone (60 records). 0006 §8a round 6 has 15
  per zone (150 records) (ADV-24).
- 0012 §3 says the first retreat pays about 2 KP. 0012 §22's table pays 4
  (ADV-27).
- 0012 §7's ladder puts auto-repeat at retreat 6, which can't support 0012
  §26's 10-minute check-in stretch (ADV-05).
- 0012 §8's Supply Cache node (keep 2–20% of AP) only makes sense if
  unspent AP resets, which 0006 §8 leaves open (ADV-23).

### Derivation constants used below

- **Maxed studying: 8.6 stat EXP/s.**
  - Reward: 25 × (1 + 10·0.05 + 5·0.2) = 62.5 per study.
  - Expected crit: 25% chance at +150%, so × 1.375, giving 85.9.
  - A study takes 15 − 5 = 10 s.
  - Cross-check: 20.2M ÷ 8.6 ≈ 650 h, matching 0012 §26.
- **Stat EXP to go from level 0 to n**: 200·(1.5ⁿ − 1). For one stat, 5→25 is
  5.05M, so all four stats take 20.2M.
- **The 3 h stretch** needs 20.2M ÷ 10,800 s = 1,870/s on average, which is
  **217× maxed studying**.
  - Adventure at 2.5×, times Second Wind's ×2, gives 5×. The rest has to
    average ×43.5.
  - On an exponential ramp, (M − 1)/ln M = 43.5 gives **M ≈ ×240 by the end of
    the stretch**.
- **Run unit**: 12 fights × 2.5 s = 30 s (0006 §8a round 6). Run 1 is about
  23 areas, which is 22 unlocks × 10 completions = **about 220 runs**, or
  2,640 kills.
- **Sim (act-1, today)**: adventure unlocks 11–60 min before L5 (10-min
  check-ins: unlock at 140 min, L5 at 170 min). So run 1 adventures from L4,
  not L5.

---

## 1. 0006 §1/§8 × 0012 §26–27: the stat EXP stretch

### ADV-01: How does adventure turn into stat EXP?

- **Context**: OUTLINE says AP is spent on stat EXP. 0006 §8 and 0012 §24 make
  AP the currency of an upgrade tree. ROADMAP §3 states the 2.5× as a _rate_.
- **Question**: What is the source of adventure's stat EXP?
- **Options**:
  - **A (Recommended)**: Kills award stat EXP directly, split evenly across
    the four physical stats. AP buys only the AP tree.
    - Why: the 2.5× is then a plain rate the sim can model. Retreat needs all
      four at 25, so an even split wastes nothing. It also avoids a trap
      choice between spending and investing AP.
  - **B**: Kills award AP only, and the player converts AP to stat EXP on the
    Stats page (OUTLINE).
    - Why not: it competes with the tree, and compounding tree nodes beat
      direct conversion, so B becomes a trap. It also needs manual
      conversion at every check-in.
  - **C**: Both. Kills give a direct trickle, and AP can buy bulk stat EXP.
    - Why not: two knobs on one rate, harder to tune.
- **Blocks**: the adventure manager, the Stats page, the sim's post-L5 model,
  and every number below.

### ADV-02: Does area depth multiply stat EXP?

- **Context**: 0006 §8a round 6 (not approved) has all rewards grow ×1.6 per
  area. The operator's model in 0012 §26–27 is "2.5× base, then AP upgrades
  take it far beyond".
- **Derivation**: the stretch spans roughly 12–18 areas. Depth alone then
  gives 1.6¹² to 1.6¹⁸, which is ×280 to ×4,700.
  - That already meets or overshoots the ×240 target.
  - With AP upgrades on top, the stretch collapses to minutes.
- **Question**: Should stat EXP per kill grow with area?
- **Options**:
  - **A (Recommended)**: No. Stat EXP per kill stays flat at 2.5× maxed
    studying in every area. Depth pays more AP, character EXP and drops, so
    it speeds stat EXP only through AP upgrades.
    - Why: it matches the operator's stated model and leaves one lever (the
      AP tree, about ×240 by retreat) to set the stretch length.
  - **B**: Yes, ×1.5 per area, matching the stat cost curve, so one area is
    about one stat level.
    - Why not: elegant, but the AP tree then has to stay below about ×2 or
      the stretch is under an hour.
  - **C**: Yes, ×1.6 per area (round 6).
    - Why not: it overshoots, and 2.5× becomes a meaningless area-1 figure.
- **Blocks**: the reward table schema, AP tree sizing, and the stretch target.

### ADV-03: Which multipliers apply on top of the 2.5×?

- **Context**: 0012 §27 says every stat EXP source must go through
  `calculateStatGainMultiplierPercent`. That function also adds Reading
  Comprehension and Study Mastery (+150% at max), whose text says "from
  studying".
- **Question**: What does adventure's stat EXP pass through?
- **Options**:
  - **A (Recommended)**: The base is 21.5/s (2.5 × 8.6). Only Second Wind and
    later global stat multipliers apply. The function splits into a
    "studying" part and a "global" part.
    - Why: the upgrade text stays true, and studying obsolesces as intended.
  - **B**: The full function applies, with the base cut to 8.6/s so the
    result is still 2.5× once the study upgrades are maxed.
    - Why not: study upgrades stay mandatory in every future run, so they
      never obsolesce.
  - **C**: The full function on a 21.5/s base, giving an effective 6.25×.
    - Why not: it silently breaks the operator's 2.5×.
- **Blocks**: the stat EXP code path, and the sim baseline.

### ADV-04: When does the "few hours" clock start?

- **Context**: 0012 §26 says "the L5-to-retreat stretch: a few hours". The sim
  shows adventure open 11–60 min before L5. 0012 §27's 17.5M assumed stats of
  20 at L5. It is really about 20.2M from stats of about 5.
- **Question**: Which interval is the 3 h target?
- **Options**:
  - **A (Recommended)**: L5 to retreat, as written, sized on 20.2M.
    - Why: these are the operator's words. The L4–L5 adventuring is a bonus
      head start.
  - **B**: Adventure unlock to retreat.
    - Why not: the target then shifts with Act I tuning.
  - **C**: The whole of run 1 at about 3 h (0012 §7).
    - Why not: Act I already takes 36–390 min in the sim, so it can't fit.
- **Blocks**: the sim's pass/fail target for adventure.

### ADV-05: Do runs auto-repeat in run 1?

- **Context**: 0012 §7's ladder (not approved) unlocks "auto-repeat in
  cleared zones" at retreat 6. 0012 §26 sizes the stretch for a player
  checking in every 10 minutes.
- **Derivation**: run 1 is about 220 runs of 30 s, which is 110 min of
  fighting. One manual run per 10-minute check-in stretches that to about
  37 h.
- **Question**: What repeats while the player is away?
- **Options**:
  - **A (Recommended)**: Runs auto-repeat on the current area from the
    start, until death (which drops back an area) or the EXP stall (0012 §23).
    - Why: without it, adventure isn't an idle action, and the 3 h target is
      impossible.
  - **B**: Auto-repeat only on areas already completed once.
    - Why not: workable, but a frontier push needs a manual tap per run.
  - **C**: Manual until the retreat-6 milestone.
    - Why not: it breaks every idle persona.
- **Blocks**: the core adventure loop and its state machine.

## 2. 0006 §8b: adventure's character EXP economy

### ADV-06: How much net character EXP does adventure pay compared with Research?

- **Context**: adventure takes the single idle slot (OUTLINE; 0012 §23).
  While it runs, Research stops, so 0006 §8b's payback is the player's only
  idle EXP income.
- **Question**: At a comfortable area, what is adventure's net EXP per
  second as a share of Research at the same level?
- **Options**:
  - **A**: About 100%.
    - Why not: adventure is then strictly better, so Research is dead the
      moment adventure opens.
  - **B (Recommended)**: About 50%.
    - Why: adventure funds itself, so idle play never stalls. Research still
      has a reason to exist: OUTLINE's "switching between research and
      adventure", and Discipline levels for the AP Discipline-share node.
  - **C**: About 0%, at best break-even.
    - Why not: idle adventure drains the reserve and stalls overnight.
- **Blocks**: 8b's reward formula, and the sim's EXP flow.

### ADV-07: What sets the entry price, given income grows ×10 per level?

- **Context**: the operator decided in 0006 §8b that cost and reward grow
  ×1.6 per area.
- **Derivation**:
  - **Run 1**: area 1 vs area 23 is 1.6²² ≈ 3.1e4. Price area 1 at 30 s of
    L4 income (about 1e9/s), which is 3e10. Area 23 then costs 9e14, about
    26 h of L5 income (about 1e10/s, 0012 §27).
  - **Later runs**: L5→L20 multiplies income by about 1e15, but areas 23→50
    add only 1.6²⁷ ≈ 3e5. Costs become trivial by about run 3.
- **Question**: How are entry cost and reward priced?
- **Options**:
  - **A**: A fixed ×1.6 per area, as decided.
    - Why not: unaffordable at the end of run 1 and meaningless later.
  - **B (Recommended)**: N seconds of the player's current Research income,
    times a small per-area factor.
    - Why: it scales itself, like Cookie Clicker's golden cookies ("N
      minutes of CpS"). Keep ×1.6 per area for AP and drops.
  - **C**: ×1.6 per area, re-anchored every retreat to 10^(retreats).
    - Why not: brittle, and it breaks once Discipline and the KP
      multipliers diverge from the level.
- **Blocks**: the entry cost and reward formulas. This conflicts with an
  operator decision in 0006 §8b.

### ADV-08: What does a death cost?

- **Context**: 0006 §8a says a death loses the run's EXP and sends the player
  back to "random training in the previous zone". 0006 §8b leaves open
  whether the entry cost is forfeited.
- **Question**: What is lost and kept on a death?
- **Options**:
  - **A (Recommended)**: The entry cost and the run's EXP are forfeited. AP,
    stat EXP and drops earned so far are kept. The player auto-continues
    with mixed runs one area back.
    - Why: it punishes once, keeps the journey AP and stat progress, and
      stays safe while idle.
  - **B**: Same as A, but the entry cost is refunded.
    - Why not: a death then costs almost nothing, so pushing to the edge
      carries no risk.
  - **C**: AP from the run is also lost.
    - Why not: it doubles the punishment and fights 0012 §28's journey AP
      gate.
- **Blocks**: the death handler, and "previous zone" vs "previous area"
  wording.

## 3. 0006 §9: combat

### ADV-09: How does combat resolve?

- **Context**: 0006 §9 lists "NGU-style idle vs manual moves" as the
  reference. OUTLINE says adventure runs alongside Practice "to encourage
  active play". 0012 §24 puts an active vs passive split in the AP tree.
- **Question**: What is the combat model?
- **Options**:
  - **A**: Fully idle auto-battle, with clicks having no effect.
    - Why not: the AP tree's "active" branch has nothing to buff.
  - **B (Recommended)**: Idle auto-battle, where an active input (for example,
    tapping the adventure panel) adds attacks or speed.
    - Why: it gives the active branch something to multiply, and idle play
      stays complete.
  - **C**: Manual moves (NGU manual mode).
    - Why not: it conflicts with check-ins every 10 minutes.
- **Blocks**: the combat engine and the AP tree's content.

### ADV-10: What is the damage formula?

- **Context**: 0006 §1 says Strength is attack and Willpower is defence.
  0006 §8b targets 2–3 hits per foe at a comfortable area.
- **Derivation**:
  - **Subtractive**, max(1, atk − def): at atk 10 vs def 10 it does 1 damage.
    Gear swings of ×2–×10 flip fights between immune and one-shot.
  - **Ratio**, atk²/(atk + def): at atk = def it does atk/2. At atk = 2·def it
    does 0.67·atk, and at atk = def/2 it does 0.33·atk. It stays bounded.
- **Question**: Which formula?
- **Options**:
  - **A**: Subtractive.
    - Why not: cliff edges across ×10 gear.
  - **B (Recommended)**: Ratio, atk·atk/(atk + def). Enemy HP is about 2.5×
    the player's damage at the comfortable area.
    - Why: smooth across the multiplicative gear, mastery and AP layers.
  - **C**: NGU-style power vs toughness, with hits = ⌈HP/power⌉ and defence
    as a % reduction.
    - Why not: fine, but a second ratio for defence makes it two formulas to
      tune.
- **Blocks**: enemy stats in YAML, and the sim's win/loss model.

### ADV-11: How does stat level turn into power?

- **Context**: 0006 §1 says both "actual stat = its level" (OUTLINE stands)
  and "stat 70 far stronger than 60, not 17%". The two conflict for
  Strength, Agility and Willpower.
- **Derivation** (stat 70 vs 60):
  - linear: ×1.17
  - level²: ×1.36
  - 1.072^level: ×2.0, and ×1,060 from level 0 to 100
- **Question**: What is the base power curve?
- **Options**:
  - **A**: Linear, with all the steepness from gear, mastery and AP
    multipliers.
    - Why not: it contradicts the operator's "far stronger".
  - **B (Recommended)**: power = level × 1.072^level. The display still
    shows the level.
    - Why: it meets "far stronger" (about ×2 per 10 levels) and keeps
      OUTLINE's displayed value.
  - **C**: level².
    - Why not: only ×1.36, still short of "far".
- **Blocks**: combat math and enemy scaling per area.

### ADV-12: How does Agility set attack speed?

- **Context**: 0006 §1 says Agility gives attack speed. 0006 §8a assumes about
  2.5 s per fight and 2–3 hits, which is about 1 s per attack. The engine tick
  is 100 ms.
- **Question**: What is the attack interval formula?
- **Options**:
  - **A (Recommended)**: 1 s ÷ (1 + 0.04·Agility), with a 0.1 s floor.
    - Values: 0.83 s at Agility 5, 0.5 s at 25, 0.2 s at 100.
    - Why: ×2 by the end of run 1, ×5 at the endgame, and it never beats
      the tick.
  - **B**: A fixed interval, with Agility adding hit or crit chance.
    - Why not: it drops OUTLINE's "attack speed".
  - **C**: 1 s × 0.98^Agility.
    - Why not: 0.13 s at Agility 100, which hits the tick floor early with
      gear.
- **Blocks**: fight duration, and with it every time-based pacing figure.

### ADV-13: How does HP work?

- **Context**: OUTLINE says "failure is loss of HP". 0006 §1 sets HP at 5 ×
  Endurance, which is 25 at Endurance 5. 0006 §8a makes the 12-fight run the
  unit of death.
- **Question**: What is HP's scope?
- **Options**:
  - **A (Recommended)**: HP carries across the 12 fights and refills between
    runs.
    - Why: the run becomes the unit of risk, matching 8a's run-level death.
  - **B**: HP refills every fight.
    - Why not: a death needs a single lost fight, so Endurance matters less.
  - **C**: HP carries across runs and regenerates over time.
    - Why not: the idle state gets complex, and offline catch-up gets harder.
- **Blocks**: the combat loop and the role of Endurance.

## 4. 0005 §3 / 0006 §8a / 0012 §1: areas and gating

### ADV-14: Confirm the area layout

- **Context**: the operator fixed 5 areas per zone (0006 §8a). Round 6 (not
  approved) has areas 1–4 with 3 enemies each, and area 5 with 2 enemies plus
  the zone boss, for 15 per zone. Round 5 had a boss in every area.
- **Question**: Which layout goes into the YAML schema?
- **Options**:
  - **A (Recommended)**: Round 6, with no area bosses.
    - Why: it's simplest, and the zone boss stays an event.
  - **B**: A mini-boss in every area, 20 per zone.
    - Why not: 200 bestiary records, and boss farming dilutes.
  - **C**: Round 6 plus an elite in area 3.
    - Why not: it adds a rank, for one 0007 threshold row.
- **Blocks**: the zone/enemy YAML schema and the bestiary count.

### ADV-15: What happens to area unlocks across retreats?

- **Context**: 0012 §1 says "zones gated only by difficulty, no flags".
  0006 §8a uses 10 completions per area, and 0012 §2 resets zone progress.
- **Derivation**: replaying 23 areas × 10 completions × 30 s takes about
  115 min per run. 0012 §7's replay target at run 5 is about 25 min.
- **Question**: What reopens each area in a new run?
- **Options**:
  - **A (Recommended)**: An area ever completed in a previous run needs only
    1 completion to open the next one. About 23 × 30 s ≈ 12 min at run-1
    speed.
    - Why: it fits the replay target. 0012 §1 is then restated as "flags
      within a run, difficulty across runs".
  - **B**: Unlocks persist, so difficulty is the only gate on replay.
    - Why: it is closest to 0012 §1, but it has no ritual at all.
  - **C**: A full reset, 10 completions each.
    - Why not: replay is longer than the frontier.
- **Note**: this also decides whether zone 10's "needs level 20" (0005 §4) is
  a hard gate or emerges from difficulty. Emergent is recommended, per 0012
  §1.
- **Blocks**: what is saved for zone progress, the retreat reset, and
  restating 0012 §1.

## 5. 0006 §4–7: drops and items

### ADV-16: When are drops rolled?

- **Context**: 0006 §4 says each enemy has fixed drop rates. 0006 §8a says a
  focus run ends with "a chance at an item".
- **Question**: When does a drop roll happen?
- **Options**:
  - **A (Recommended)**: On every kill, from that enemy's table. Bosses
    have their own table.
    - Why: it is NGU's model, the operator's reference.
  - **B**: One roll at the end of a run.
    - Why not: coarse, and dying mid-run feels worse.
  - **C**: Per kill, plus a bonus roll at the end of a focus run.
    - Why not: fine later, as a Collector node.
- **Blocks**: the drop code and the YAML schema.

### ADV-17: What is the base drop rate, and is the first copy special?

- **Context**: 0006 §5 has each drop add +1 to a 100-level ceiling.
  0012 §21 sets "once a day" as the idle target.
- **Derivation**: per-kill rate from the time a focus farm (2.5 s per kill)
  takes to push one item's ceiling to 100:

  | Target | Kills   | Per-kill rate |
  | ------ | ------- | ------------- |
  | 3 h    | 4,320   | 2.3%          |
  | 24 h   | 34,560  | 0.29%         |
  | 1 week | 241,920 | 0.041%        |

  Run 1 is about 115 kills per area, about 38 per enemy. At 0.29% the player
  expects 0.11 copies of each item, so about 90% of the junk gear never
  appears in run 1.

- **Question**: Which rates?
- **Options**:
  - **A (Recommended)**: The first copy each journey drops at 10% per kill
    (98% chance to see it within 38 kills). Repeat copies drop at 0.29%.
    - Why: gear tells the story in run 1 and gets re-found quickly after a
      retreat (0006 §5), while ceilings remain a daily idle goal.
  - **B**: A flat 2.3%.
    - Why not: ceilings max within hours, so mastery is trivial by run 3.
  - **C**: A flat 0.29%.
    - Why not: run 1 sees almost no gear.
- **Blocks**: the drop tables, the sim, and whether the save tracks first
  copies per journey.

### ADV-18: How strong is a maxed item?

- **Context**: 0006 §5 allows ×2 (NGU) to ×10. The operator leans higher.
- **Derivation**: enemies scale ×1.6 per area, so ×1.6⁵ ≈ ×10.5 per zone. A
  maxed item is worth this many areas of reach:
  - ×10: about 5 areas, one zone
  - ×3: log 3 / log 1.6 ≈ 2.3 areas
  - ×2: about 1.5 areas
- **Question**: What is the level-100 multiplier over level 0?
- **Options**:
  - **A (Recommended)**: ×10, with stats from different slots adding
    together (not multiplying).
    - Why: a maxed zone-N item equals a fresh zone N+1 item, which makes
      mastery the lever that pushes deeper (0005 §4, 0007 Goals).
  - **B**: ×3.
    - Why not: mastery feels marginal.
  - **C**: ×2 (NGU).
    - Why not: the same problem, more strongly.
- **Blocks**: item stat formulas.

### ADV-19: Does 0006 §3's slot bonus survive?

- **Context**: 0006 §5 replaced "~100 copies" with item levels, and left the
  slot bonus open.
- **Question**: Is there a slot bonus?
- **Options**:
  - **A (Recommended)**: Drop it. The persistent ceiling already carries
    progress forward.
    - Why: no double-dip, which 0007's goal is to avoid.
  - **B**: Keep it, taking the best item in the slot.
    - Why not: a second mastery number per slot.
  - **C**: Keep it, adding up every item in the slot.
    - Why not: runaway power through completionism.
- **Blocks**: equipment math.

### ADV-20: How is item EXP split?

- **Context**: 0006 §5 has gamey-boi's "Lead+share" at 50/50. The operator
  answered in 0012 §11 ("focus one item or spread evenly"), and 0012 §12
  proposed Focus 75/25 or Even.
- **Question**: Which split ships?
- **Options**:
  - **A (Recommended)**: Focus (75% to one item, 25% split among the rest)
    or Even, as a toggle. An item at its ceiling passes its share on.
    - Why: it matches the operator's answer. Collector can raise the 75% to
      90%.
  - **B**: Lead+share 50/50.
    - Why not: it is superseded.
  - **C**: Even only.
    - Why not: no player choice.
- **Blocks**: item EXP code. Not needed for the zones 1–2 slice.

## 6. 0006 §8: AP

### ADV-21: What does the AP tree hold in v1, and what is its target?

- **Context**: 0006 §8 leaves the tree's contents open. Under ADV-01 A and
  ADV-02 A, the tree has to reach about ×240 stat EXP by the run-1 retreat
  (see the derivation constants).
- **Question**: What is in the v1 tree?
- **Options**:
  - **A (Recommended)**: A minimal tree, with three node lines:
    - a geometric stat EXP multiplier
    - the Discipline share (ADV-22)
    - an AP gain node
    - Sized so a 10-minute player reaches about ×240 by 3 h after L5. The sim
      solves for AP per kill.
    - Why: it is the smallest tree that hits the target.
  - **B**: The full active/passive tree now.
    - Why not: more surface than zones 1–2 need.
  - **C**: Direct stat EXP purchases only.
    - Why not: that is ADV-01 B by another name.
- **Blocks**: AP prices, and AP per kill.

### ADV-22: Should the Discipline share be an exponent or linear?

- **Context**: 0006 §8 caps the share at 25%, and the lead recommends an
  exponent. At L5, Discipline is about level 9–10, ×512–1,024.
- **Derivation**:
  - exponent: Discipline^0.25 gives ×4.8–5.7
  - linear: 1 + 0.25 × 511 gives ×129, which flattens the stat wall alone
- **Question**: Which form?
- **Options**:
  - **A (Recommended)**: The exponent.
    - Why: a meaningful slice, about ×1.19 per Discipline level, that
      doesn't replace the rest of the tree.
  - **B**: Linear.
    - Why not: this one node is half the ×240 target.
  - **C**: Exponent, with a lower 15% cap.
    - Why not: only ×2.8–2.9, weak.
- **Blocks**: this node.

### ADV-23: Does unspent AP carry over a retreat?

- **Context**: 0006 §8 says AP purchases persist and leaves unspent AP open.
  0012 §8's Supply Cache node depends on the answer.
- **Question**: What happens to unspent AP?
- **Options**:
  - **A (Recommended)**: It carries over.
    - Why: no "spend everything before you retreat" chore, prestige never
      feels like a loss (0006 §3), and 0012 §28's gate counts AP earned,
      not held. It also drops the Supply Cache node.
  - **B**: It resets, and Supply Cache keeps 2–20%.
    - Why not: it adds a chore and a weak node.
  - **C**: It resets, with no keep.
    - Why not: it punishes idling at the cap.
- **Blocks**: the retreat reset, and the save.

## 7. 0007: bestiary

### ADV-24: What is the bestiary bonus per record now that there are 150 records?

- **Context**: 0007 §3 sized +2% per record on 60 records. Round 6 has 150.
- **Derivation**: the bonus at full completion is (1 + rate × 150) × 1.10¹⁰:
  - +2%: 4.0 × 2.59 = ×10.4
  - +0.8%: 2.2 × 2.59 = ×5.7
- **Question**: What rate and thresholds?
- **Options**:
  - **A (Recommended)**: +0.8% per record and ×1.10 per zone. Thresholds:
    fodder 1/10/100, boss 1/5/25.
    - Why: it keeps 0007's tested ×5.7 cap. There's no elite rank under
      round 6.
  - **B**: +2% per record.
    - Why not: ×10.4 nearly doubles the bestiary slice in 0012 §12's budget.
  - **C**: Flat 100 for every rank.
    - Why not: a boss needs 100 boss fights.
- **Blocks**: the bonus formula. The tab itself can ship first.

### ADV-25: How do the global multipliers combine?

- **Context**: this is open in 0007 and 0012. The candidates are the
  bestiary, gear mastery, achievements, and the lifetime KP multiplier.
- **Question**: What is the one combining rule?
- **Options**:
  - **A (Recommended)**: Separate terms multiplied together. The bestiary
    is scoped to adventure (speed and stat EXP from adventure). Only
    achievements and lifetime KP are global.
    - Why: each slice in 0012 §12 stays legible, with no triple pay from
      one kill.
  - **B**: The mastery sources add into one pool.
    - Why not: each new source matters less.
  - **C**: Everything is global.
    - Why not: the 0007 runaway, compounding through KP.
- **Blocks**: `calculations.ts` structure, and the sim.

## 8. 0012: retreat interactions

### ADV-26: Where do the journey EXP and AP gates sit?

- **Context**: 0012 §28 says both thresholds scale per retreat, and leaves
  the numbers open.
- **Question**: How are the thresholds set?
- **Options**:
  - **A (Recommended)**: About 50% of what the sim's median 10-minute player
    has earned when the stats reach the cap, re-derived each retreat.
    - Why: it doesn't bind for normal play, and it binds for one-system
      farming, which is its purpose.
  - **B**: About 100%.
    - Why not: it binds for normal players and lengthens every run.
  - **C**: A fixed base × k per retreat.
    - Why not: it drifts from the real income curve.
- **Blocks**: retreat. Not adventure v1, but the AP counter should start
  with adventure.

### ADV-27: How much KP does the first retreat pay, 2 or 4?

- **Context**: 0012 §3 says about 2 KP. 0012 §22 pays 1 KP per zone boss, and
  run 1 clears zones 1–4 (about 23 areas), so 4 KP.
- **Question**: Which one stands?
- **Options**:
  - **A**: A flat 2 for retreat 1, with zone KP from run 2.
    - Why not: a special case.
  - **B**: 0.5 KP per zone in zones 1–4.
    - Why not: fractional KP.
  - **C (Recommended)**: Accept 4, and update §3 and the Retreat page's "0 → 2"
    example.
    - Why: one rule, and 4 is still "a precious few".
- **Blocks**: the KP formula and the Retreat page copy.

## 9. 0003: UI cues

### ADV-28: What do the Adventure nav colours mean once adventure runs?

- **Context**: in 0003, green means "can act", yellow means "stalled", blue
  means "new to read", and red is never a navigation cue. Retreat is the
  next goal at L5 (0012 §27).
- **Question**: Which states map to which cue?
- **Options**:
  - **A (Recommended)**:
    - green when the idle slot is free and an area can be entered
    - yellow when adventure stalls (no EXP, 0012 §23) or after 3 deaths in a
      row on one area
    - blue on the Bestiary for a new record tier
    - a death alone gets no cue
    - Why: each colour keeps its single meaning, and the pulse budget holds.
  - **B**: Also pulse green whenever a new area unlocks.
    - Why not: during auto-repeat it pulses about every 5 min, which is cue
      fatigue.
  - **C**: A red flash on death.
    - Why not: it violates 0003's "red is never a nav cue".
- **Blocks**: `nextGoal()`/navbar wiring only.

## 10. 0008 / 0005: later layers and content

### ADV-29: Do quests reuse adventure's engine?

- **Context**: open in 0008.
- **Question**: Should the adventure engine be built generic now?
- **Options**:
  - **A (Recommended)**: The same zone/area/run/combat engine and AP, with
    quests as data (a layer field in the YAML).
    - Why: the schema is built once, and quests only change register and
      gear.
  - **B**: Separate quest mechanics and a separate resource.
    - Why not: a second engine.
  - **C**: Decide later.
    - Why not: risks a schema migration.
- **Blocks**: whether v1's YAML schema carries a layer field.

### ADV-30: How do zones 1–2 get their text?

- **Context**: 0005 rollout step 3 uses placeholder text. The operator owns
  area names, enemies, items and snark. Story-boi drafting is still an open
  question in 0005.
- **Question**: How is the playtest slice's content produced?
- **Options**:
  - **A (Recommended)**: Ship the playtest on clearly marked placeholders.
    Story-boi drafts candidates in parallel for the operator to rewrite.
    - Why: it unblocks the engine and the sim, and keeps the operator as
      the author.
  - **B**: Wait for the operator's text.
    - Why not: it serializes the build behind writing.
  - **C**: Structure only (names), with no snark until later.
    - Why not: workable, but the bestiary feels empty in playtest.
- **Blocks**: the zones 1–2 playtest (0005 rollout step 4).
