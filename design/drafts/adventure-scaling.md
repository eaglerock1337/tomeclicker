# Adventure scaling: gamey-boi rounds 2–5 (proposal, not approved)

Newest round first. **Every number is a proposal** unless a decision doc
(0006 §11–§17, 0012 §29, 0017, 0018) says otherwise. Each round stands
except where a later one says so. Round 6 (fuel, gear, the Retreat page)
is in [adventure-scaling-round-6.md](adventure-scaling-round-6.md).
Sections that a later round replaced keep their heading and a one-line
pointer, because code and docs cite them (§2.1, §3, §4.1–§4.3, §16).

| Round | Date       | What it did                                                                                          |
| ----- | ---------- | ---------------------------------------------------------------------------------------------------- |
| 2     | 2026-12-14 | Anchors to numbers: combat formulas, zones 1–2, rewards, pacing, KP, Renown                          |
| 3     | 2026-12-14 | Concentration as momentum, pacing for it, the §16.4 reconciliation, the concrete KP resize           |
| 4     | 2026-12-15 | Prepare and recover phases replace travel (0006 §14)                                                 |
| 5     | 2026-12-15 | Hits-to-kill curve check; recommends a minimal gear slice (resolved by 0017); no recover after death |

# Round 5 (2026-12-15)

Checks the hits-to-kill curve against 0006 §14: at first a fight is a long
exchange of small hits and the player isn't killed at once either; a very
strong player kills in one or two hits. Gear is the main thing that moves
the player between areas and zones.

**Sources.** Hits to kill and hits to die are exact (damage has no
randomness). Per-fight averages, win rates and run times come from the real
combat core (`combat.ts`, `spawns.ts`) in a scratch script outside the
harness (seed 1, 1,000–2,000 runs a cell). Per-area thresholds are from
`npm run sim` (2026-12-15); `*` marks levels above the run-1 stat cap of 25. All four stats at L, no gear, no Concentration (v1 scope, 0005
Rollout).

**Result: no combat or HP change.** Today's numbers already have the
operator's shape. A fresh zone-1 entrant needs 10–15 hits for area 1's
common enemies (27 for rare e3) and loses about 10% of its HP a fight, so a
death is a slow wear-down. At an area's 90% threshold enemies take 5–17
hits (27 for the zone-1 boss). Stats 25 in area 1 kill e1 in 2 hits (53% of
its HP a hit) and e2 in 3. One-hit kills need 14× the enemy's λ in attack
and come only from multiplicative layers (gear, Concentration, the KP
curve). **The real finding is scope:** without gear or Concentration every
zone-2 area sits above the stat cap (zone-2/area-1 wins 0% at stats 25), so
a "zones 1–2" playtest can't play zone 2 (R5.3).

## R5.1 The hits curve today

```
player damage  = max(0.1 A, A − 0.5 D_enemy)          A = L (Strength), D_enemy = 0.8 λ
hits to kill   = ceil(14 λ / damage) = ceil(14 / (s − 0.4))       s = L / λ, regular template
                 (boss: ceil(28 / (s − 0.4)))
enemy damage   = max(0.075 λ, 0.75 λ − 0.5 L)
hits to die    = ceil(5 L / enemy damage)            (from full HP, one enemy type)
               = ceil(5t / (0.75 − 0.5t)) for t = L/λ < 1.35, then ceil(66.7 t) (the floor)
```

Subtractive defense (0006 §9a) makes hits to kill fall hyperbolically in s:
s = 2 → 4 cuts hits from 9 to 4, 4 → 8 only from 4 to 2. Two hits need
s ≥ 7.4, one hit s ≥ 14.4. Once the player's level is 1.35× an enemy's λ,
that enemy does floor damage (10% of its attack), so a run is lost by
attrition across 12 fights, mostly to the area's top enemy. The round cap
(50) never binds below.

| Area      | Player         | L    | Win  | Hits to kill (share of enemy HP per hit) | Hits to die           |
| --------- | -------------- | ---- | ---- | ---------------------------------------- | --------------------- |
| z1/area-1 | Fresh, dying   | 5    | 0%   | e1 13 (8%), e2 19 (5%), e3 38 (3%)       | e1 105, e2 35, e3 11  |
| z1/area-1 | Fresh, 1st win | 6    | 50%  | e1 10 (11%), e2 15 (7%), e3 27 (4%)      | e1 125, e2 94, e3 16  |
| z1/area-1 | At 90%         | 8    | 99%  | e1 7 (15%), e2 10 (10%), e3 17 (6%)      | e1 167, e2 125, e3 46 |
| z1/area-1 | Mid            | 15   | 100% | e1 4, e2 5, e3 8                         | ≥ 154                 |
| z1/area-1 | **Capped**     | 25   | 100% | **e1 2 (53%)**, e2 3 (39%), e3 5 (25%)   | ≥ 257                 |
| z1/area-3 | Fresh          | 6    | 0%   | e2 15, e3 27, e4 53, e5 141              | e3 16, e4 8, e5 5     |
| z1/area-3 | At 90% (mid)   | 15   | 99%  | e2 5, e3 8, e4 12 (9%), e5 17 (6%)       | e4 112, e5 50         |
| z1/area-3 | Capped         | 25   | 100% | e2 3, e3 5, e4 6, e5 9                   | ≥ 139                 |
| z1/area-5 | Mid            | 15   | 0%   | e4 12, e5 17, boss 38 (3%)               | e5 50, boss 22        |
| z1/area-5 | At 90%         | 19   | 100% | e4 9, e5 12 (8%), boss 27 (4%)           | e5 106, boss 62       |
| z1/area-5 | Capped         | 25   | 100% | e4 6 (17%), e5 9 (12%), boss 19 (5%)     | e5 139, boss 114      |
| z2/area-1 | Mid            | 15   | 0%   | e1 33, e2 45, e3 66                      | e1 13, e2 10, e3 7    |
| z2/area-1 | **Capped**     | 25   | 0%   | e1 15 (7%), e2 18 (6%), e3 23 (4%)       | e1 93, e2 39, e3 22   |
| z2/area-1 | At 90%         | 32\* | 99%  | e1 11, e2 13, e3 16                      | e1 119, e2 102, e3 68 |

A fresh entrant (L6) in area 3, area 5 or zone 2 dies in the first fight or
two; the readout says so.

Per fight, averaged over the run (sim core):

| Area      | L   | Win  | Player hits | Enemy hits | Rounds | Player HP lost |
| --------- | --- | ---- | ----------- | ---------- | ------ | -------------- |
| z1/area-1 | 5   | 0%   | 13.5        | 8.8        | 9.3    | 19.6%          |
| z1/area-1 | 6   | 50%  | 11.9        | 6.7        | 7.1    | 9.7%           |
| z1/area-1 | 8   | 99%  | 8.6         | 3.7        | 4.2    | 3.6%           |
| z1/area-1 | 15  | 100% | 4.6         | 1.5        | 2.1    | 0.6%           |
| z1/area-1 | 25  | 100% | 2.5         | 1.1        | 1.1    | 0.2%           |
| z1/area-3 | 15  | 99%  | 9.1         | 4.3        | 4.6    | 4.1%           |
| z1/area-3 | 25  | 100% | 5.1         | 1.9        | 1.9    | 0.9%           |
| z1/area-5 | 19  | 100% | 12.4        | 6.6        | 7.1    | 6.9%           |
| z1/area-5 | 25  | 100% | 9.0         | 3.7        | 4.0    | 2.7%           |
| z2/area-1 | 25  | 0%   | 14.7        | 10.0       | 10.5   | 19.1%          |
| z2/area-1 | 32  | 99%  | 12.0        | 6.2        | 7.0    | 6.0%           |

- **Early: a long exchange of small hits.** Yes: about 12 player hits and 7
  enemy hits over 7 rounds (about 18 s) at first wins, each hit 4–11% of the
  enemy's HP, about 10% of player HP lost a fight. Each new area restarts at
  about the same length (9–12 hits at its 90% threshold).
- **Very strong: two hits, yes; one hit, no.** One hit needs s ≥ 14.4, and
  the best idle v1 gets is 25 / 3.2 = 7.8. One-hit kills are the reward of
  the multiplicative layers.
- **At the cap in area 5**, 6–9 hits (boss 19): strong against area 1, not
  "very strong" against the frontier. Gear is what closes that gap.

## R5.2 Data change: none

`adventure.yaml` and `zones.yaml` stay; per-area thresholds, round 4's run
times (apart from R5.4) and the persona stretch don't change;
`secondsPerRound` stays 2.5. Levers if play feels different:

- **Longer early fights:** raise template HP (14λ → 14kλ) and
  `hpPerEndurance` (5 → 5k) together. Thresholds stay put, but every fight
  has k× the rounds, so `secondsPerRound` must drop to about 2.5 / k to
  keep §11's 3–5 min start (strong area-1 run: 2 → 3 hits at k = 1.5).
- **Visible one-hit kills at stats 25 in area 1:** compress HP by k ≥ 1.9
  (R4.3). It also shortens the start (e1 at first wins: 10 → 5 hits), losing
  the early exchange. Not recommended.

Only `defenseFactor` and the defense template change the curve's shape, and
they move the thresholds too (not checked).

## R5.3 Gear in v1: recommend a minimal slice

Inside zone 1 stat-only progression is sane: +3 to +4 stat levels an area
(90% at 8 / 11 / 15 / 17 / 19), ×3.4–5 stat EXP an area. Zone 2 isn't:
every zone-2 threshold is above the cap of 25 (zone-2/area-1: 10% at 29\*,
90% at 32\*; sim win rate 0% at 25, 1% at 27, 45% at 29, 65% at 30, 99% at
32). A capped player beats the zone-1 boss and then has nothing to do, and
learns "grind stats to move up" instead of the operator's "farm a gear set
to reach the next".

**Recommendation: a minimal gear slice in v1**: zone-1 drops that equip and
add flat combat stats, with no mastery, item levels, item EXP or jewelry. A
full zone-1 set should be worth about +5 to +7 levels on all four stats, so
zone-2/area-1 at the cap is a 50–90% run (round 2: "+4 levels of gear makes
it 50–65%"; this core gives 45% at +4). Rejected: lifting the stat cap
(inflates stat EXP ×1.5 a level, ×58 for +10, and keeps the stat-grind
lesson); lowering zone 2's λ (removes the punishing zone jump §11 wants).
Concentration (×1.5 reaches zone-2/area-1 90% at 23) is active-only and
shows nothing about the idle path. This became 0017 and round 6 R6.3.

## R5.4 No recover after a death (0006 §14)

```
run seconds (won)   = prepare + rounds × secondsPerRound + recover
run seconds (death) = prepare + rounds × secondsPerRound
mean run seconds    = prepare + meanRounds × secondsPerRound + winRate × recover   (exact: linear)
```

| Player (R4.2 rows)           | Area      | L   | Win  | Round 4 | Round 5 | ×    |
| ---------------------------- | --------- | --- | ---- | ------- | ------- | ---- |
| Fresh entrant, dying         | z1/area-1 | 5   | 0%   | 171 s   | 145 s   | 0.85 |
| Fresh entrant, first wins    | z1/area-1 | 6   | 51%  | 207 s   | 195 s   | 0.94 |
| At area-1's 90% threshold    | z1/area-1 | 8   | 99%  | 166 s   | 166 s   | 1.00 |
| Strong, capped               | z1/area-1 | 25  | 100% | 62 s    | 62 s    | 1.00 |
| Capped, farming area 5       | z1/area-5 | 25  | 100% | 158 s   | 158 s   | 1.00 |
| Capped, zone-2/area-1 (dies) | z2/area-1 | 25  | 0%   | 192 s   | 165 s   | 0.86 |

Seconds per won run for first wins: 405 → 382 s.

- Only dying runs get shorter, by (1 − win rate) × recover; rewards per hour
  rise by the same factor at the frontier (about +3% at a 70% area, nothing
  at 95%+).
- The persona stretch (R4.4) moves under 2%: active personas take runs they
  win at least 70% of the time, and a check-in death already idled the slot.
- **Code (buildy-boi):** `time.ts`'s `runSeconds` and `runTimeFromEstimate`
  still add recover to every run, and `adventure.yaml`'s `time:` comment
  says "a death still recovers". The readout and offline EV need the mean
  above.

## R5.5 Conflicts and open questions

1. **R5.3 against 0005 Rollout** (gear out of v1, yet v1 zones 1–2 "for
   balancing"). _Recommend the minimal gear slice_, or scope the v1 playtest
   to zone 1 only. (Resolved: 0006 §16 chose zone 1 only.)
2. **Enemy hits in the log are tiny** (floor hits of 0.24–0.9 against 40–125
   HP). A display call: _recommend one decimal; no data change._ Scaling all
   combat numbers ×10 would be exact under §2.1 but contradicts 0006 §1
   (attack = Strength level, HP = 5 × Endurance).
3. **Willpower is worth little in zone 1 past about 1.35λ** (enemy damage is
   at the floor). Subtractive shape working as designed; a note, not a
   change.
4. **Is two hits "very strong" in v1?** _Recommend accepting it_: one-hit
   kills reward the multiplicative layers.

# Round 4 (2026-12-15)

Checks 0006 §14 (playtest round 1): prepare and recover phases replace
travel, no gap between fights, and a strong player kills a zone-1 enemy in
2–3 hits.

**Sources.** Run times and win rates are from the real combat core in a
scratch script (seed 1, 2,000 runs a cell, zones rebuilt from `zones.yaml`).
It reproduces §3's 10%/90% thresholds and run-time column exactly; the
script isn't committed. Persona timings (R4.4) are **analytic**: R3.2
scaled by the run-time ratio.

**Result.** Prepare and recover each start at 30 s, and Agility cuts each
linearly to half (15 s) at 3× the area's mean enemy speed (travel's ratio).
The overhead a run loses (travel, 1 s a fight) is about what the phases
add, so runs get only 3–11% longer: a fresh zone-1 entrant 3.2 → 3.5 min, a
strong (all 25) zone-1/area-1 run 59 → 62 s. §11's "about a minute" still
holds, not §14's "at least about 75 s" (that holds only if Agility doesn't
cut the phases: 92 s). `secondsPerRound` stays 2.5. Today's numbers already
give 2–3 hits in area 1 at stats 25; area 5 gives 6–9 (boss 19). AP and
character EXP per hour fall about 5%, the persona stretch takes 5–7% longer.

## R4.1 The timeline and its numbers

```
run seconds   = prepare + rounds × secondsPerRound + recover      (death: recover still plays; changed in R5.4)
phase(base)   = base × (1 − (1 − minShare) × (clamp(r, 1, maxSpeedRatio) − 1) / (maxSpeedRatio − 1))
r             = player speed (from Agility, without Concentration) / area's spawn-weighted mean enemy speed
```

Proposed `adventure.yaml` `time:` block (replaces `travel` and
`secondsBetweenFights`):

```yaml
time:
  prepare:
    baseSeconds: 30 # (r4) 0006 §14 "about 30 s"
  recover:
    baseSeconds: 30 # (r4) same after a won run and after a death
  phaseSpeed:
    maxSpeedRatio: 3 # (r4) full Agility cut at 3× the area's mean enemy speed
    minShare: 0.5 # (r4) Agility cuts each phase to half at most
  secondsPerRound: 2.5 # (r2, unchanged)
  maxTickSeconds: 90 # unchanged
```

| Speed ratio r     | 1   | 1.5  | 2    | 2.5  | 3+  |
| ----------------- | --- | ---- | ---- | ---- | --- |
| Each phase (s)    | 30  | 26.3 | 22.5 | 18.8 | 15  |
| Both phases (s)   | 60  | 52.5 | 45   | 37.5 | 30  |
| Old travel (s)    | 45  | 30   | 22.5 | 18   | 15  |
| Old travel + 12 s | 57  | 42   | 34.5 | 30   | 27  |

- **Linear to a ratio of 3**, not round 2's base / clamp(r, 1, cap): that
  form needs a cap of 1.5–2 for a "somewhat" cut, and a player at an area's
  90% threshold is already at r ≈ 1.9–2.4 in zone 1 (about 1.4 for a capped
  player dipping into zone 2), so Agility would stop mattering at once.
  Linear to 3 keeps a 12–37% cut at the frontier (r ≈ 1.5–2.5).
- **The ratio is against the area**, as travel's was, keeping the formula
  scale-free (§2.1).
- **No Concentration in r:** the phases aren't combat, and the run is
  resolved when it starts (§14), so the shown time is fixed then.
- **No gap between fights:** a kill costs at least one full round (2.5 s),
  which is the operator's "pause after the death".
- Within a round the blow-by-blow view can space the hits evenly (up to 6
  hits, about 0.4 s each): a view choice, not balance.

## R4.2 Run time before and after (sim core, seed 1)

All four stats at L, no gear. Before: travel 45 / clamp(r, 1, 3) plus 1 s a
fight. After: R4.1.

| Player                           | Area      | L   | M     | Win  | r    | Rounds | Before | After | ×    |
| -------------------------------- | --------- | --- | ----- | ---- | ---- | ------ | ------ | ----- | ---- |
| Fresh entrant, dying             | z1/area-1 | 5   | 1     | 0%   | 1.48 | 47     | 154 s  | 171 s | 1.11 |
| **Fresh entrant, first wins**    | z1/area-1 | 6   | 1     | 51%  | 1.78 | 64     | 193 s  | 207 s | 1.07 |
| At area-1's 90% threshold        | z1/area-1 | 8   | 1     | 99%  | 2.37 | 51     | 158 s  | 166 s | 1.05 |
| Strong in area 1                 | z1/area-1 | 18  | 1     | 100% | 5.33 | 17     | 69 s   | 72 s  | 1.04 |
| **Strong, capped (sim profile)** | z1/area-1 | 25  | 1     | 100% | 7.41 | 12.6   | 59 s   | 62 s  | 1.05 |
| Capped, farming area 5 idle      | z1/area-5 | 25  | 1     | 100% | 2.50 | 48     | 150 s  | 158 s | 1.05 |
| Capped holder, area 5            | z1/area-5 | 25  | ×1.35 | 100% | 2.50 | 27     | 98 s   | 105 s | 1.08 |
| Capped 8/s tapper, zone 2        | z2/area-1 | 25  | ×1.94 | 100% | 1.43 | 39     | 140 s  | 150 s | 1.07 |

- The start of zone 1 stays inside §11's 3–5 min (3.5 min at first wins);
  dying runs get 11% longer, fitting §14's "a lot harder in the very
  beginning".
- The strong anchor is 62 s (92 s with a flat 30 + 30 and no Agility cut).
- §3's "run time at 90%" column rises 0.1–0.2 min an area (zone-1/area-5 at
  19: 4.1 → 4.3; zone-2/area-1 at 32: 4.1 → 4.3), the +10-levels column
  0–0.2, R3.3's sensitivity times about 8–11 s a cell. No ranking changes.

## R4.3 "2–3 hits per enemy"

Hits to kill = ceil(HP / max(0.1 A, A − 0.5 D)) = **ceil(14 / (s − 0.4))**
for the regular template: 3 hits at s ≥ 5.1, 2 hits at s ≥ 7.4.

| Player (A = L × M)  | e1 (λ 3.2) | e2 (4.3) | e3 (6.5) | e4 (9) | e5 (12) | Boss (13) |
| ------------------- | ---------- | -------- | -------- | ------ | ------- | --------- |
| L 8 (area-1 at 90%) | 7          | 10       | 17       | –      | –       | –         |
| L 18                | 3          | 4        | 6        | 9      | 13      | 29        |
| **L 25, idle**      | **2**      | **3**    | 5        | 6      | 9       | 19        |
| L 25, holder ×1.35  | 2          | 2        | 3        | 5      | 6       | 13        |
| L 25, tapper ×1.94  | **1**      | 2        | 2        | 3      | 4       | 9         |

- **No change for area 1.** The sim's strong profile (every stat 25) kills
  area-1's enemies in 2–3 hits: the same frame as §11's "about a minute".
- **One-hit kills** happen only with Concentration (the 8/s tapper at 25
  one-shots e1); gear (+4) adds none idle. Leave it: an over-levelled tapper
  in area 1 should feel overpowered.
- **If "2–3 hits" means the area the player farms** (area 5: 6–9 hits, boss
  19), the lever is **compressing HP on both sides** by k (template HP
  14 → 14/k, boss 28 → 28/k, `hpPerEndurance` 5 → 5/k). Thresholds stay
  within one level at k = 2.5 (zone-1 90% at 8/11/15/16/19, zone-2/area-1 32
  and area-2 37); capped idle area 5 becomes 3–4 hits (boss 8). **Cost:**
  runs shrink (entrant 1.9 min, below §11's 3–5); restoring the start needs
  about 5 s a round, and the strong area-1 run is then about 90 s. Cutting
  enemy HP alone lowers every threshold, and compensating with enemy attack
  is non-linear under subtractive defense. **Keep today's HP** unless the
  operator means the frontier area (R4.6 Q1).

## R4.4 Effects on the rest

- **AP and character EXP per hour:** rewards per won run are fixed, so the
  rate falls by R4.2's factor: about −5% for a capped player (zone-1/area-5
  idle: 24.0 → 22.8 runs/h, 1,800 → 1,710 base AP/h) and −7% for a
  zone-2 tapper (25.7 → 24.0 runs/h, 3,830 → 3,580 base AP/h).
- **Totals per milestone barely move:** kills needed for stats 25 don't
  change. Journey AP at retreat-ready stays about 2,300–3,000 (§9).
- **Persona stretch (R3.2), analytic:** an upper bound, ×1.05–1.07 for active
  players and ×1.05–1.08 for check-ins.

  | Persona            | R3.2      | Round 4 (est.) |
  | ------------------ | --------- | -------------- |
  | Tapper 10/s        | 56–60 min | 59–64 min      |
  | Tapper 8/s         | 62–65 min | 65–70 min      |
  | Holder             | 83–90 min | 87–96 min      |
  | Check-in, bold     | 102–130   | 107–140        |
  | Check-in, cautious | 131–132   | 138–142        |
  | 30-minute check-in | ≈ 180–210 | ≈ 190–225      |

  If Phase B confirms the 8/s tapper over about 65 min, the knob is
  `secondsPerRound` 2.5 → 2.3 (fights are 50–80% of a run; the entrant stays
  about 3.2 min). Not proposed yet.

- **0012's journey gate (§28, 0006 §13):** journey AP ≥ 1,000 and journey EXP
  ≥ 1e13 are totals and scale with kills, so every persona (about 2,300 AP
  or more) still clears them. R3.4's overflow O(t) is time at the cap and is
  unaffected.
- **Offline EV and the readout** (0006 §9a) read runs per hour, so
  `runTimeFromEstimate` needs both phases on every run.
- **Depth (R3.1) and the lead in zones** are unchanged.

## R4.5 The later travel upgrade

The AP tree is the natural home: an adventure-only speed-up, bought in
adventure's own currency. Round 2's §5 put "travel
speed" in run 1's AP side purchases; §14's "mid-game" moves it later. A KP
node (Pathfinder) could remove the phases outright once auto-advance exists.

## R4.6 Conflicts and open questions

1. **"2–3 hits" in which area?** It holds for area 1 at the cap (§11's
   anchor frame). For the farmed area, HP compression (R4.3) is the lever at
   the cost of the 3–5 min start. _Recommend area 1, no change._
2. **§14's "at least about 75 s" against R4.1's 62 s.** The 75 s assumes
   Agility doesn't cut the phases; "somewhat" less than half (`minShare`
   0.6–0.7) gives a strong run of 66–72 s.
3. **Recover after a death: the same 30 s?** _Recommend the same_ for v1; a
   longer recover would be a second penalty on top of the forfeit (0006 §8a).
   (R5.4 later dropped recover after a death, per 0006 §14.)
4. **The upgrade's AP placement against round 2's §5** (travel speed inside
   run 1's ≤ 300 AP). §14 says mid-game, so drop it from run 1's budget; the
   AP this frees is unknown.

# Round 3 (2026-12-14)

Resizes Concentration to the operator's momentum shape (0006 §12, 2026-12-14),
updates pacing, reconciles the §16.4 run-time gap, and makes 0012 §8's KP
resize concrete.

**Sources.** Thresholds per Concentration multiplier (R3.1) and the R3.3
check are **sim** (`thresholdTable`, seeded). The pacing (R3.2) is
**analytic, not sim**: it interpolates round 2's scratch-model personas by
Concentration multiplier, and Phase B (R3.6) has to confirm it.

**Result.** Concentration becomes a draining momentum bar whose steady state
is the player's smoothed click rate, mapped to a multiplier that is linear
up to the 5/s hold and logarithmic above it (concave, no cap on the curve).
At base, holding gives ×1.25 and tapping 8/s ×1.72; with run 1's two cheap
AP nodes, ×1.35 and ×1.94. Run 1 ends at about 83–90 min for a holder
(zone-2/area-1) and about 1 h for an 8/s tapper (zone-2/area-2). The
10-minute check-in's 1.7–2.2 h is unchanged and idle still beats the zone-1
boss. A 10/s tapper sits about one zone ahead of an idle player with every
upgrade, a 15/s tapper about 1.2.

## R3.1 Concentration: momentum (replaces §8)

### Fill and drain

```
each counted click:   c ← c + 1
continuously:         dc/dt = −c / τ           (exponential drain)
momentum:             m = c / τ                (clicks/s, smoothed)
steady state at a sustained r clicks/s:  m = r
x = m / r₀,  r₀ = 5 /s                        (the hold rate, 0003)

M(m) = 1 + β_h · min(x, 1) + β_f · ln(max(x, 1))     (×M on attack, defense, speed)
```

- **The bar is the player's click rate, averaged** (an exponentially
  weighted moving average, time constant τ), so a higher multiplier needs a
  higher sustained rate. The bar can show m against a mark at 5/s ("hold").
- **τ = 3 s.** From empty the bar reaches 95% of steady state in 9 s (about
  5% of a 3-minute run); when clicking stops m halves every 2.1 s, so only a
  present player keeps it.
- **Two terms.** β_h is the hold term, reached in full at 5/s; β_f is the
  fast-tap term, only above 5/s. The ln has slope 1 at x = 1 and falls as
  1/x, so each extra click/s above the hold is worth less: the operator's
  softening curve, with no cap.
- **Below 5/s the slope is gentler (β_h < β_f), by design:** holding is free,
  so rates below 5/s occur only while the bar ramps or drains. On
  [5/s, ∞) M is concave as asked.
- **Counting rules:**
  - A hold supplies 5 counted clicks/s (0003's 200 ms tick).
  - Taps made while a hold is active don't add (no hold-plus-tap stacking); a
    two-finger hold counts once.
  - **Counting ceiling: 15/s.** A click under 67 ms after the last counted
    one is ignored. Click-test sites (not peer-reviewed) put one-finger
    tapping at 5–7/s, "very fast" at 8–10 and jitter clicking at 10–14, all
    in 5–10 s tests that run higher than longer ones, so no human sustains
    over about 15/s for 2–4 minutes. It binds only on scripts but is a hard
    input cap, so it is listed as a conflict (R3.5).
  - A background tab gets nothing (holds stop on `visibilitychange`, 0003's
    input hardening).

### Sizing

| Setting                       | β_h  | β_f  | How it's reached                                         |
| ----------------------------- | ---- | ---- | -------------------------------------------------------- |
| Base                          | 0.25 | 1.0  | at the adventure unlock                                  |
| Run 1, typical active         | 0.35 | 1.25 | AP: Steady ×2 (84 AP), Fervour ×2 (116 AP)               |
| Full (later runs, every node) | 0.5  | 1.5  | AP Steady to 0.4, Fervour to 1.25; Vanguard KP adds rest |

Steady-state M by sustained rate:

| Clicks/s               | 1     | 3     | 5 (hold) | 8         | 10    | 15    | 20              |
| ---------------------- | ----- | ----- | -------- | --------- | ----- | ----- | --------------- |
| x                      | 0.2   | 0.6   | 1        | 1.6       | 2     | 3     | 4 (counts as 3) |
| M, base                | ×1.05 | ×1.15 | ×1.25    | ×1.72     | ×1.94 | ×2.35 | ×2.35 (ceiling) |
| M, run 1 (0.35 / 1.25) | ×1.07 | ×1.21 | ×1.35    | **×1.94** | ×2.22 | ×2.72 | ×2.72 (ceiling) |
| M, full (0.5 / 1.5)    | ×1.10 | ×1.30 | ×1.50    | ×2.21     | ×2.54 | ×3.15 | ×3.15 (ceiling) |

- At base each extra click/s is worth +0.05 below the hold, +0.16 from 5 to
  8/s, +0.11 from 8 to 10/s, +0.08 from 10 to 15/s, nothing past the ceiling.
- The hold fits the operator's guide: ×1.25 at base, ×1.35 in run 1, ×1.5
  with every node ("about ×1.2 at base and up to about ×1.5").
- The 8/s tapper gets about 3× the hold's bonus (+0.72 against +0.25): the
  "reward the fastest clickers further" ask, and what pays for the 1 h
  anchor. **8/s is the fast-tap persona**: top of the "fast" band, below
  jitter technique, sustainable for 2–4 minutes by alternating fingers or
  thumbs but tiring (10/s is an upper case). One-finger tappers at 6–7/s get
  ×1.43–1.59 at base.

### Upgrade levers

| Node (proposal)    | Currency     | Effect                           | Cost / levels                      | Who it helps             |
| ------------------ | ------------ | -------------------------------- | ---------------------------------- | ------------------------ |
| Steady             | AP           | β_h +0.05 a level                | 30 · 1.8ⁿ, 3 levels (30, 54, 97)   | holders and tappers      |
| Fervour            | AP           | β_f +0.125 a level               | 40 · 1.9ⁿ, 2 levels (40, 76)       | tappers only             |
| Vanguard: Momentum | KP           | β_h +0.1, β_f +0.25 (total, max) | on the Vanguard page               | both                     |
| Composure          | AP or KP     | τ 3 → 6 s (no change at steady)  | later                              | bursty tappers who pause |
| Steady Hands       | KP (Scholar) | hold rate 5 → 8/s, +1/s a level  | late, and only if R3.5 Q7 says yes | holders, mobile          |

- Steady and Vanguard's β_h raise what holding gives; Fervour and Vanguard's
  β_f raise only the curve above 5/s; Composure makes pauses cheaper;
  Steady Hands moves a holder up the fast curve (8/s at the full setting
  gives ×2.21), the accessibility lever for players who can't tap fast.
- **Normalization stays at r₀ = 5/s** even if Steady Hands raises the hold
  rate.
- **AP in run 1:** a tapper spends 200 AP on Steady ×2 and Fervour ×2, a
  holder 84 AP on Steady ×2, a check-in neither: inside §5's ≤ 300 AP of side
  purchases, replacing round 2's 181 AP Concentration node.

### Depth (sim thresholds, no gear)

First uniform stat level at which each area's run win rate reaches 90%
(`thresholdTable`):

| Persona, run 1          | M           | z1/a5 (boss) | z2/a1 | z2/a2 | z2/a3 | z2/a4 | Farthest at 90% by stat 25 |
| ----------------------- | ----------- | ------------ | ----- | ----- | ----- | ----- | -------------------------- |
| Idle / check-in         | ×1.0        | 19           | 32    | 37    | 42    | 45    | zone-1 boss                |
| Holder                  | ×1.25→×1.35 | 16→15        | 27→25 | 30→29 | 35→33 | 39→37 | **zone-2/area-1** (just)   |
| Tapper 8/s (anchor)     | ×1.72→×1.94 | 13→12        | 21→19 | 24→22 | 28→26 | 31→29 | **zone-2/area-2**          |
| Tapper 10/s             | ×1.94→×2.22 | 12→11        | 19→18 | 22→20 | 26→23 | 29→26 | zone-2/area-3              |
| Full nodes, hold / 10/s | ×1.5 / 2.54 | 14 / 10      | 23/16 | 26/18 | 31/21 | 35/24 | (later runs)               |

- Idle reaches the zone-1 boss on run 1 (19 ≤ 25), as the operator kept.
- Zone 2 opens to farming at about stat 25 for a holder, 19–21 for the 8/s
  tapper, 18–19 at 10/s. 87% of run 1's stat cost lies above stat 20 (§1), so
  a tapper spends the expensive stretch on zone 2's ×10 rewards: that gap,
  not run speed, is most of the pacing difference.
- §5's assumed zone-1 gear (≈ +4 levels, unverified) moves each persona
  about one area deeper; the 10-completion area chain then stops the tapper
  around zone-2/area-2 whatever its power.

### About one zone ahead, not more (§11)

Zone bosses step ×2.6 a zone in effective power (§11), so a constant
multiplier M is a lead of **ln M / ln 2.6 zones**:

| Player            | Base                                  | Run 1        | Full nodes   |
| ----------------- | ------------------------------------- | ------------ | ------------ |
| Hold              | ×1.25 → 0.23                          | ×1.35 → 0.31 | ×1.50 → 0.42 |
| 8/s               | ×1.72 → 0.57                          | ×1.94 → 0.69 | ×2.21 → 0.83 |
| 10/s              | ×1.94 → 0.69                          | ×2.22 → 0.83 | ×2.54 → 0.98 |
| 15/s (ceiling)    | ×2.35 → 0.89                          | ×2.72 → 1.05 | ×3.15 → 1.20 |
| Script at 1,000/s | counts as 15/s: same as the row above |              |              |

A realistic tapper stays within one zone. **Budget:** any later
Concentration source (Vanguard levels, gear affixes, Tome spells) must keep
M at 10/s ≤ ×2.6 (1.0 zone), or the counting ceiling comes down. Phase B
checks this per run, since a deeper run 1 also brings more KP and could
compound (R3.6).

### Mobile, autoclickers, readout

- **Mobile:** press-and-hold gives the full hold value; two-thumb tapping
  reaches the 8/s band. Counting is per input, not per pointer type.
- **No in-game autoclicker** (operator). External ones are bounded by the
  15/s ceiling.
- **0003's hold-rate rule** ("a fixed 5/s cap keeps clicking from outscaling
  idle income") still holds for Practice. The operator's 2026-12-14
  refinement lifts it for Concentration on purpose: it multiplies combat
  stats, not income, and the area chain throttles what depth buys.
- **Readout:** the run estimate shows the win chance idle, at hold, and at
  the current momentum.
- **Prior art:** NGU Idle's Infinity Cube counts excess past a softcap as
  its square root (`design/reference/ngu-idle.md`); clicks past the hold
  count logarithmically, the same idea made stronger. ITRTG's Might
  (`design/reference/itrtg.md`) is the precedent for timed combat
  multipliers. The draining momentum bar is the operator's shape.

## R3.2 Pacing (analytic, not sim; replaces §9's columns)

Minutes from the adventure unlock. Round 2's "active, half uptime" (M ×1.25
→ ×1.35) is exactly R3.1's holder. The tapper columns interpolate round 2's
"very active" (×1.75 → ×2.05, 61–62 min) and "half uptime" (86 min) on ln M:
T ≈ 102 − 66 · ln M̄ min (M̄ = the stretch's geometric-mean M); above ×2 the
area chain flattens the gain, so 10/s is a range. Check-in columns are
unchanged (no Concentration). The scratch model isn't committed, so **none
of this is verified**; the harness's greedy run stalls in zone-1/area-5 at
349 min, a harness artefact. Phase B decides.

| Milestone                        | Tapper 10/s | **Tapper 8/s** | Holder     | Check-in, bold | Check-in, cautious | 30-min check-in |
| -------------------------------- | ----------- | -------------- | ---------- | -------------- | ------------------ | --------------- |
| M over the stretch               | ×1.94→2.22  | ×1.72→1.94     | ×1.25→1.35 | ×1             | ×1                 | ×1              |
| First clear, zone-1/area-1       | 2           | 2              | 4–10       | 4–33           | 32                 | not modelled    |
| L5                               | 13–14       | 15–16          | 19–26      | 43–53          | 62–63              |                 |
| Second Wind bought               | 20–22       | 23–25          | 29–37      | 52–72          | 83                 |                 |
| First clear, zone-1/area-3       | 21–22       | 24–25          | 29–35      | 43–72          | 72–73              |                 |
| All four stats at 20             | 33          | 37–38          | 46–52      | 65–94          | 94–95              |                 |
| Zone-1 boss (zone 2 opens)       | 42–43       | 47–48          | 57–63      | 84–114         | 113–114            |                 |
| First zone-2/area-1 clear        | 44          | 49             | 61–67      | not reached    | not reached        |                 |
| First zone-2/area-2 clear        | 56–58       | 62–65          | 83–90      | not reached    | not reached        |                 |
| **All stats 25 = retreat-ready** | **56–60**   | **62–65**      | **83–90**  | **102–130**    | **131–132**        | **≈ 180–210**   |

- **Against 0006 §11:** the 8/s tapper is at about 1 h, 10/s a little under,
  the holder at about 1.5 h, the 10-minute check-in ("most players") at
  1.7–2.2 h (accepted).
- A mixed player (8/s half of each run, holding the rest) averages about
  ×1.5 at base and ×1.65 in run 1: **about 72–76 min**.
- **Idle-only** (visits hours apart) isn't modelled: each area unlock and
  boss attempt needs a visit until Pathfinder's auto-advance. The 30-minute
  check-in stays round 2's unmodelled guess of about 3–3.5 h.
- **The holder doesn't reach 1 h, deliberately:** that would need M ≈ ×1.9
  at the hold, above the ×1.2–1.5 guide, and the 8/s tapper would sit at
  ×2.6–2.8 in run 1, more than a zone ahead at full nodes (R3.5 Q1).

## R3.3 The §16.4 run-time discrepancy, reconciled

**Cause: round 2's stat-sensitivity table used 2.0 s a round, a stale
round-1 constant, not the 2.5 s of §2.2.** Re-running each cell through
`estimateAdventure` (2,000 runs) and re-pricing its mean rounds at 2.0 s
reproduces all ten of round 2's times within 2 s. **The sim's 2.5 s times
are right and replace §3's old sensitivity table:**

| Cell (area / all stats) | Win, seconds at 2.5 s/round | Round 2's old table (2.0 s) |
| ----------------------- | --------------------------- | --------------------------- |
| area-3 / 13, base       | 56%, 188 s                  | 59%, 158 s                  |
| +3 Str                  | 84%, 170 s                  | 85%, 142 s                  |
| +3 Agi                  | 79%, 168 s                  | 83%, 141 s                  |
| +3 Wil                  | 94%, 212 s                  | 96%, 175 s                  |
| +3 End                  | 81%, 202 s                  | 84%, 169 s                  |
| area-5 / 18, base       | 13%, 265 s                  | 17%, 220 s                  |
| +3 Str                  | 91%, 240 s                  | 92%, 200 s                  |
| +3 Agi                  | 88%, 241 s                  | 92%, 200 s                  |
| +3 Wil                  | 92%, 275 s                  | 92%, 228 s                  |
| +3 End                  | 84%, 275 s                  | 85%, 228 s                  |

- Win rates agree within 4 points at 2,000 runs (buildy-boi's 8-point gap
  was noise at 500 runs).
- **The conclusions stand** (they rank rounds, not seconds): Agility and
  Strength give the shortest runs, Willpower is best for survival. It isn't
  wins-only against all runs (area-3/13 won runs 194 s, lost 181 s), and no
  round-cap draws occur.
- §3's per-area times and §9's pacing aren't affected as far as can be told
  (inferred: the scratch model can't be re-run).
- **Phase B should report seconds per clear** (mean seconds ÷ win rate)
  next to the mean: area-5/18 is 2,103 s against a 265 s mean, and that
  drives a check-in player's pace.

## R3.4 KP per retreat: the concrete resize of 0012 §8

Replaces §8's "KP formula" block, payout expectations and multiplier; keeps
§22's overflow curve (approved in direction) and §29's boss KP.

```
KP(run n) = round( B(n) · O(t) )  +  first-defeat boss KP (§11's curve)
B(n)      = max(1, floor(1.6^(n − 2)))
O(t)      = 0012 §22's overflow curve: ×1 at retreat-ready, ×1.5 at 1 h idled,
            ×2 at 2.5 h, ×3 at 5.5 h, ×4 at 11 h, ×4.8 at 24 h
round     = half up
```

1. **Base term:** B(n) replaces §8's floor(levelCap / 2), which paid 2 at run
   1 regardless of effort.
2. **Overflow:** §22's time-based curve replaces §8's 2.5 · √(overflow /
   C(n)). It multiplies B only; boss KP is never multiplied. **Half-up
   rounding, not floor**, so a 1 h push in run 1 shows (B = 1 × 1.5 → 2); a
   floor would hide overflow until B ≥ 2 (run 4). That is §3's "a long run
   pays a couple of extra points": +1 for 1 h, +2 for 5.5 h, +4 for a day's
   idle in run 1.
3. **Tree prices:** §8's 600-KP, six-page template is retired (0012 §11:
   "thousands to tens of thousands"). Use §12's fixed price ladder: root 1 →
   15 (53 KP), about 33,000 KP a tree, a first-super-upgrade path of 1,181
   and a capstone path of about 26,900. Run 1's 2–4 KP buys the first level
   of two to four roots (1 KP each): the "run 2 feels significantly faster"
   purchase (§4).
4. **Lifetime-KP multiplier: +1% per lifetime KP, additive** (§12's Cookie
   Clicker rule), not §8's +10%. B grows ×1.6 a retreat, so past about 150
   lifetime KP (retreat 10–11) the multiplier itself grows ×1.4–1.6 a
   retreat.

| Retreat | B(n)  | Boss KP | KP, retreat at once | Cumulative (no overflow) | Cumulative (typical, O ≈ ×1.5) | Lifetime multiplier (typical) |
| ------- | ----- | ------- | ------------------- | ------------------------ | ------------------------------ | ----------------------------- |
| 1       | 1     | 1–2     | 2–3                 | 2–3                      | 3–4                            | ×1.04                         |
| 2       | 1     | 1       | 2                   | 5                        | 7                              | ×1.07                         |
| 3       | 1     | 2       | 3                   | 8                        | 11                             | ×1.11                         |
| 5       | 4     | 6       | 10                  | 25                       | 31                             | ×1.31                         |
| 10      | 42    | 11      | 53                  | 161                      | 217                            | ×3.2                          |
| 14      | 281   | 0       | 281                 | 820                      | 1,194                          | ×12.9                         |
| 15      | 450   | 30      | 480                 | 1,300                    | 1,899                          | ×20                           |
| 20      | 4,722 | 0       | 4,722               | 12,700                   | 19,000                         | ×191                          |
| 21      | 7,555 | 0       | 7,555               | 20,200                   | 30,300                         | ×304                          |

Boss KP follows §11's "target run that clears it".

- **Against the operator's targets:** "about 2 KP" at the first retreat (§3):
  2–3 ✓. "Sparse over the first few runs, rising later" (§29): 2–3 a run
  through retreat 3 ✓. "2–3 trees by retreat 15" (§9): 1,900 KP buys one
  tree's first-super-upgrade path (1,181), a second tree's root and T2
  (about 265) and a third root ✓. "First capstone about retreat 20" (§13):
  **retreat 21 typical, 22 without overflow**, one late.
- **If retreat 20 is firm:** grow B by ×1.65 (31,400 typical by retreat 20,
  2,660 by retreat 15, early runs unchanged). Cleaner than cutting §12's
  prices, which players see.
- **Conflict inside 0012:** §29 says KP "can be spent at once", §9 says
  "every tree purchase needs a retreat to take effect". R3.4 works either
  way (R3.5 Q6).
- **Needs:** no new save state beyond §28's journey counters, if overflow is
  measured in EXP past the cap; if measured in time idled at the cap (as
  §22's table is written) it is a new field (0009).

## R3.5 Open questions (replaces §15)

> **Answered by the operator, 2026-12-14** (0006 §13): the very active
> player taps about 10/s; Q2–Q4 and Q8–Q9 as recommended (a hold counts as a
> tap every 200 ms, so taps during it add nothing); Q5, the hold rate
> becomes upgradable, for Concentration, Practice or both as balancing
> decides; Q6 ×1.6 stands, open to balancing; Q7, KP from a boss's first
> defeat is spendable at once and takes effect in the same run; all other KP
> comes only from retreating.

Tapping above 5/s beating holding: answered yes (momentum, 0006 §12).

1. **Who is 0006 §11's "very active player": the 8/s tapper or the holder?**
   _Recommend the tapper_ (holder at about 83–90 min is inside ×1.2–1.5;
   holding alone at 1 h needs about ×1.9 and pushes a tapper past one zone
   ahead).
2. **Run 1's depth for active players:** holder ends at zone-2/area-1, the
   8/s tapper at zone-2/area-2, the area chain as the brake. "Just dipping
   into zone 2"? _Recommend yes_ (0006 §12). If too deep, the lever is zone
   2's entry λ, not Concentration.
3. **The 15/s counting ceiling against "no hard cap".** _Recommend keeping
   it_: it binds only on scripts and bounds an autoclicker at 1.2 zones
   ahead; without it a 100/s script gets ×6.0 at full nodes (1.9 zones) and
   1,000/s ×9.4 (2.3 zones).
4. **Renown from a fixed area 5** (§13). _Recommend yes._
5. **B(n) at ×1.6 or ×1.65** (first capstone at retreat 21 or 20).
   _Recommend ×1.6_ for now, decide after Phase B's KP readout.
6. **0012 §29 "spend KP at once" against §9 "applies next run".** _Recommend
   §29_ (the later decision): run 1's 2–4 KP is visible at once.
7. **Steady Hands (an upgradable hold rate).** If it also speeds Practice's
   hold it changes Act I's balance (0003 kept 5/s fixed). _Recommend: it
   raises only Concentration's hold input_, a late KP node capped at 8/s.
8. **The journey gate's numbers** (§14 item 5). _Recommend journey AP ≥
   1,000 and journey EXP ≥ 1e13 for retreat 1, then ×10 AP and ×1,000 EXP
   per retreat._ Every modelled persona clears them.
9. **No hold-plus-tap stacking.** _Recommend no stacking_ (listed so it
   isn't decided silently).

## R3.6 Phase B sim needs (the persona stretch harness)

1. **The momentum meter, event-level:** +1 a counted click, drain with τ, the
   15/s ceiling, no hold-plus-tap stacking, the ramp from empty at each run
   start. Not a fixed ×M per run.
2. **Click personas:** hold (5/s); 8/s and 10/s tappers; mixed (8/s half of
   each run, holding the rest); a 15/s stress persona standing in for a
   script; the 10- and 30-minute check-ins (no clicks); an idle-only persona
   with visits hours apart. Fatigue (a duty cycle under 1) is a parameter.
3. **Steady and Fervour AP nodes** bought greedily per persona at R3.1's
   prices; a check-in never buys them.
4. **Fix the greedy stall** (zone-1/area-5 at 349 min): character level
   gating entry costs, Research while dead or absent, the 10-completion area
   chain, Discipline and Second Wind from the payback. Report where each
   persona waits and why.
5. **Gear:** model §5's zone-1 set and item levels, or measure the
   stat-level equivalent (R3.1's depth claims assume an unverified +4).
6. **Report R3.2's milestones per persona**, with seconds per clear next to
   the mean run time (R3.3).
7. **Depth and lead, runs 1–5:** the farthest area per persona and the lead
   in zones (ln of the effective-power ratio over ln 2.6). Pass: a human
   persona ≤ 1.0 zone, the 15/s stress persona ≤ 1.2, no compounding across
   runs.
8. **KP per retreat, runs 1–5:** R3.4's formula with half-up overflow.
9. **Seed variance** for the check-ins (§16 item 10) and the tappers' depth.
10. Confirm adventure stat EXP takes Second Wind and not the studying %
    bonuses (§10).

---

# Round 2 (2026-12-14)

Adventure scaling pass, round 2 (ROADMAP §3). It works back from the
anchors in [0006 §11](../decisions/0006-combat-ap-equipment.md) and folds in
the operator's answers to round 1 (0006 §12, 0012 §29). Zones 1–2 in full,
plus a curve sketch for zones 3–10. Replaced by later rounds: §3's
sensitivity table (R3.3), §5's Concentration node (R3.1), §8 (R3.1), §9's
persona columns (R3.2), §11's Concentration bullet (R3.1), §12's resize
list (R3.4), §15 (R3.5), §16 items 5 and 7 (R3.6).

> **Concentration refinement, 2026-12-14 (after round 2).** The operator
> refined it in 0006 §12: press-and-hold (5 clicks/s) is the baseline active
> boost (about ×1.2, up to about ×1.5), and tapping faster than the hold
> rate gives more, with upgrades raising that ceiling. Idle stays the primary
> way to play; round 2's pacing (zone-1 boss on run 1) stands.

**Settled by the operator since round 1** (0006 §12, 0012 §29): Concentration
is the active lever; Discipline multiplies the character-EXP payback and the
entry cost scales with it (§4.1); the boss bonus multiplies adventure stat
EXP and AP (§6); boss KP follows the per-zone curve on top of a base of at
least 1 KP per retreat (§12); offline is AP for the share, KP for the
duration; the AP tree's shape is deferred; the check-in pace of 1.7–2.2 h
stands.

**Offline split (0006 §12, option A).** An AP node unlocks offline
adventure at 15% for 1 h (≈ 150 AP, affordable in run 1). AP levels give +5%
share up to 35% and +1 h up to 4 h. Hermit (KP) adds +15% share (to 50%) and
+2 h a level, up to 24 h.

**How the numbers were made.** No sim numbers yet: a scratch JavaScript
re-implementation of `src/lib/adventure/combat.ts` with §2's changes, run
as seeded Monte Carlo per area, plus an expected-value progression model
(area unlocks, deaths, AP purchases, Second Wind, Discipline, gear,
Concentration). Every pacing figure is **analytic, not sim**; §16 lists what
the harness must confirm.

## 1. Yardsticks

| Quantity                                     | Value                                | Source                                        |
| -------------------------------------------- | ------------------------------------ | --------------------------------------------- |
| Stat EXP for one stat, level n → n+1         | 100 · 1.5ⁿ                           | `balance.yaml` `stats.expBase/expGrowth`      |
| Stat EXP for one stat, 5 → 25                | ≈ 5.05M (≈ 20.2M for all four)       | Σ 100 · 1.5ⁿ, n = 5…24                        |
| Share of that in the last 5 levels (20 → 25) | 87%                                  | same                                          |
| Fully maxed studying                         | ≈ 8.6 stat EXP/s, one stat           | 25 × 2.5 (% upgrades) × 1.375 (crit) / 10 s   |
| 0012 §26's start rate, 2.5× maxed studying   | ≈ 21 stat EXP/s                      |                                               |
| Adventure unlock (stats 5)                   | fast 26 min, 10-min check-in 140 min | `npm run sim`, act-1, 2026-12-14              |
| Research at L4 (well upgraded)               | ≈ 570 × 10^(L−1) × M_char per s      | probe of the sim's fast clicker at the unlock |

M_char is the character-EXP multiplier stack (Discipline, Breakthrough, …).

Holding a steady 3 min per stat level (all four stats) needs about 2.2 ×
1.5^L stat EXP/s: 17/s at stat 5, 37,000/s at stat 24. **Adventure's stat
EXP rate has to grow about ×1,000–2,000 over the stretch**, from depth (×5
across zone 1), kill speed (×2–3 inside an area), Second Wind (×2), the AP
tree (×9), Discipline's share (×2.5) and the boss bonus (×1.5). Concentration
multiplies combat stats, not stat EXP: it buys depth and kill speed.

## 2. Combat formulas and every `adventure.yaml` constant

### 2.1 Changes to the combat core (code changes for buildy-boi)

1. **Speed becomes a ratio against the opponent.** Let x = max(0, own speed /
   opponent speed − 1). The 2nd-action chance is clamp(x / 1), the 3rd is
   clamp((x − 1) / 1). Expected actions per round are **clamp(speed ratio,
   1, 3)**. This keeps ITRTG's shape (a chance of a 2nd, then a 3rd action,
   capped at 3) with ratios instead of absolute thresholds.
   _Why:_ with ITRTG's absolute thresholds (2nd action certain at speed
   500), Agility 25 gives 1.05 expected actions and Agility 100 gives 1.2;
   the real core agrees (one fight at Str/Wil/End 12 against zone-1/e3 takes
   9.9, 9.6 and 9.2 rounds at Agility 5, 25 and 50).
2. **The damage floor is a share of the attacker's attack**, not a flat 1:
   `damage = max(φ · A, A − f · D)`, f = 0.5 (ITRTG), **φ = 0.1**.
3. **Drop the fixed mitigation term** (1 − D/(D + 200)), or make it
   optional. At run-1 numbers (D ≤ 30) it trims damage by up to 13%, but
   with late-game defense in the thousands it tends to 200/D and fights get
   longer as numbers grow.
4. **No faster-attacker bonus.** ITRTG's +(speed difference)/2 damage counts
   Agility twice (it already multiplies actions up to ×3) and isn't
   scale-free: a speed gap of 20 would add +10 damage, more than a z1e5's
   whole attack.

**Scale-freedom.** With these changes, scaling every combat number on both
sides by k leaves win chance, rounds and run time unchanged (damage is
homogeneous of degree 1, HP scales the same way, speed enters only as a
ratio). Tuning a zone comes down to choosing one level per enemy (λ, §3),
and later multiplicative layers (gear, the KP exponential curve, masteries,
bestiary) feed through without retuning. ITRTG's absolute 500/1500
thresholds and fixed 200 mitigation break this. Turn order is unchanged:
the faster side acts first, the player wins ties.

### 2.2 Proposed `adventure.yaml`

| Key                                | Today | Proposed                                             | Note                                                                                   |
| ---------------------------------- | ----- | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `combat.stats.attackPerStrength`   | 1     | 1                                                    | 0006 §1                                                                                |
| `combat.stats.speedPerAgility`     | 1     | 1                                                    | 0006 §1                                                                                |
| `combat.stats.defensePerWillpower` | 1     | 1                                                    | 0006 §1                                                                                |
| `combat.stats.hpPerEndurance`      | 5     | 5                                                    | 0006 §1                                                                                |
| `combat.damage.defenseFactor`      | 0.5   | 0.5                                                  | ITRTG                                                                                  |
| `combat.damage.mitigation`         | 200   | **remove** (interim: 1e12, which is effectively off) | §2.1 item 3                                                                            |
| `combat.damage.minDamage`          | 1     | **→ `minDamageShare: 0.1`**                          | §2.1 item 2                                                                            |
| `combat.speed.secondActionFullAt`  | 500   | **1** (excess speed ratio)                           | §2.1 item 1: 2× the opponent's speed                                                   |
| `combat.speed.thirdActionFullAt`   | 1500  | **2** (excess speed ratio)                           | 3× the opponent's speed                                                                |
| `combat.roundCap`                  | 100   | **50**                                               | a draw is still a lost run                                                             |
| `time.secondsPerRound`             | (new) | **2.5**                                              | the knob for the start-of-zone run length                                              |
| `time.secondsBetweenFights`        | (new) | **1**                                                | respawn and walk-up (replaced by R4.1's phases)                                        |
| `time.travel.baseSeconds`          | (new) | **45** (per zone in data later)                      | replaced by R4.1                                                                       |
| `time.travel.maxSpeedRatio`        | (new) | **3**                                                | travel = base / clamp(Agility speed / area's mean enemy speed, 1, 3); replaced by R4.1 |
| `run.fights`                       | 12    | 12                                                   | 0006 §11                                                                               |
| `estimate.runs`                    | 500   | 500                                                  | ±2–3 points of win rate; fine for a readout                                            |

- **Round cap 50 (125 s of fighting).** Under the floor, a fight needing more
  than 50 rounds is one the player can't win (stats 5 against z1e5 does 0.5
  damage a hit against 168 HP). Count the draw as a loss; the readout says
  "can't win", not "risky".
- **Travel** (since replaced by R4.1's phases) used the same ratio
  vocabulary: Agility twice the area's mean enemy speed halves the trip,
  three times cuts it to a third (15 s); the area's spawn-weighted mean speed
  keeps the displayed time deterministic. Run time was travel + Σ over
  fights (rounds × 2.5 s + 1 s).

## 3. Enemy stat blocks, zones 1–2

Each enemy is one number, **λ** (roughly the stat level it is "matched"
against), times a template:

| Template | HP   | Attack | Defense | Speed |
| -------- | ---- | ------ | ------- | ----- |
| Regular  | 14 λ | 0.75 λ | 0.8 λ   | 0.9 λ |
| Boss     | 28 λ | 0.85 λ | 0.8 λ   | 0.9 λ |

This is the basic stat block 0006 §11 asks for: back-and-forth fights at
entry (about 4 rounds), falling to 1 round once the player is strong. Bosses
have twice the HP and are the run's last wall.

| id             | λ    | HP    | Atk  | Def  | Spd  |
| -------------- | ---- | ----- | ---- | ---- | ---- |
| zone-1/e1      | 3.2  | 45    | 2.4  | 2.6  | 2.9  |
| zone-1/e2      | 4.3  | 60    | 3.2  | 3.4  | 3.9  |
| zone-1/e3      | 6.5  | 91    | 4.9  | 5.2  | 5.9  |
| zone-1/e4      | 9    | 126   | 6.8  | 7.2  | 8.1  |
| zone-1/e5      | 12   | 168   | 9.0  | 9.6  | 10.8 |
| zone-1/boss    | 13   | 364   | 11.0 | 10.4 | 11.7 |
| zone-1/roaming | 12   | 336   | 10.2 | 9.6  | 10.8 |
| zone-2/e1      | 18   | 252   | 13.5 | 14.4 | 16.2 |
| zone-2/e2      | 21   | 294   | 15.8 | 16.8 | 18.9 |
| zone-2/e3      | 24.5 | 343   | 18.4 | 19.6 | 22.1 |
| zone-2/e4      | 28.5 | 399   | 21.4 | 22.8 | 25.7 |
| zone-2/e5      | 33   | 462   | 24.8 | 26.4 | 29.7 |
| zone-2/boss    | 38   | 1,064 | 32.3 | 30.4 | 34.2 |
| zone-2/roaming | 34   | 952   | 28.9 | 27.2 | 30.6 |

Per area, every stat at L, no gear (Monte Carlo, 400 runs a point,
analytic). "10%" and "90%" are the first stat level at which the area's run
win rate reaches them; run times include travel (round 4 adds 0.1–0.2 min,
R4.2).

| Area                 | 10% win | 90% win | Run time at 90% | +5 levels | +10 levels |
| -------------------- | ------- | ------- | --------------- | --------- | ---------- |
| zone-1/area-1        | 6       | 8       | 2.6 min         | 1.5 min   | 1.2 min    |
| zone-1/area-2        | 8       | 11      | 2.7 min         | 1.7 min   | 1.4 min    |
| zone-1/area-3        | 12      | 15      | 2.8 min         | 1.8 min   | 1.4 min    |
| zone-1/area-4        | 15      | 17      | 3.6 min         | 2.2 min   | 1.7 min    |
| zone-1/area-5 (boss) | 18      | 19      | 4.1 min         | 2.7 min   | 2.0 min    |
| zone-2/area-1        | 29      | 32      | 4.1 min         | 3.1 min   | 2.5 min    |
| zone-2/area-2        | 32      | 36      | 4.1 min         | 3.2 min   | 2.6 min    |
| zone-2/area-3        | 38      | 42      | 4.0 min         | 3.3 min   | 2.7 min    |
| zone-2/area-4        | 43      | 45      | 4.5 min         | 3.8 min   | 3.2 min    |
| zone-2/area-5 (boss) | 52      | 54      | 4.2 min         | 3.7 min   | 3.1 min    |

**Against the anchors (0006 §11):**

- A fresh character (stats 5) wins **0%** of zone-1/area-1 runs and beats
  about 4 of 12 fights; at 6 it wins about half.
- Zone-1/area-1 run length: **3.3 min** at first wins (stats 6), 2.6 min at
  90%, 1.5 min at stats 12, **1.0 min** at 22: "3–5 min falling to about a
  minute". The start sits at the bottom of the band; `secondsPerRound: 3`
  moves it to about 4 min but lengthens the stretch about 10%.
- **Each area is significantly harder:** +3 to +4 stat levels an area, ×3.4–5
  in stat EXP cost.
- **The zone jump punishes:** the zone-1 boss clears at about 19, zone-2/area-1
  needs about 32: **+13 levels, ×190 stat EXP**. With run 1's cap of 25 plus
  zone-1 gear (≈ +4), zone-2/area-1 is a **50–65% run** (the player can dip in,
  not farm it). Inside zone 2 the steps are +3 to +9 levels an area.
- **Every stat matters.** Sensitivity of +3 in one stat (sim, 2.5 s a round)
  is in R3.3: Agility and Strength give the shortest runs, Willpower the best
  survival.

## 4. Rewards

### 4.1 Formulas

Each enemy has a reward weight ρ = 1.5^(i−1) × 10^(z−1) (i = its place in the
zone's pool 1–5, z = the zone). The zone boss is 5 × ρ(e5), the roaming boss
3 × ρ(e5).

| Reward        | Per kill                                                | Paid                              |
| ------------- | ------------------------------------------------------- | --------------------------------- |
| Stat EXP      | **400 × ρ** × M_stat, split by the area's favour (§4.3) | at once; kept on death (0006 §8a) |
| AP            | **1 × ρ** × boss bonus                                  | at run completion; lost on death  |
| Character EXP | **15,000 × ρ** × 10^(L−1) × M_char                      | at run completion; lost on death  |
| Entry cost    | **0.5 ×** the area's expected run reward (12 × mean ρ)  | at the start; forfeited on death  |

(Round 6 proposed doubling the entry and removing the character-EXP payout;
the operator answered 0006 §16: remove `charExp`.)

- **M_stat** = Second Wind × AP tree × Discipline^share × boss bonus × (later:
  some KP nodes). **Not** the studying % upgrades (0006 §10, §12).
- **AP starts in single digits** (1–5 a kill in zone 1, 25 for the boss) and
  grows ×10 a zone (0006 §10).
- **Entry as half the expected reward** stays meaningful at every level and
  multiplier and puts break-even at a 50% death rate (0006 §8b "edge of
  strength about breaks even"). Slow runs earn less per minute.
- **Character EXP sits about level with Research** at the start (zone-1/area-1
  nets about 1.3× Research at the first 90% clears) and pays about ×60
  Research by the end of run 1 (0006 §10).

### 4.2 Per area (base values, before multipliers)

| Area                 | Mean ρ per run | Stat EXP / run | AP / run | Char EXP / run (× 10^(L−1) × M_char) | Entry cost |
| -------------------- | -------------- | -------------- | -------- | ------------------------------------ | ---------- |
| zone-1/area-1        | 14.9           | 5,940          | 15       | 223k                                 | 111k       |
| zone-1/area-2        | 20.6           | 8,250          | 21       | 309k                                 | 155k       |
| zone-1/area-3        | 30.9           | 12,400         | 31       | 464k                                 | 232k       |
| zone-1/area-4        | 44.9           | 18,000         | 45       | 673k                                 | 337k       |
| zone-1/area-5 (boss) | 75.4           | 30,200         | 75       | 1.13M                                | 566k       |
| zone-2/area-1        | 149            | 59,400         | 149      | 2.23M                                | 1.11M      |
| zone-2/area-5 (boss) | 754            | 302,000        | 754      | 11.3M                                | 5.66M      |

The start rate in zone-1/area-1 is about 17 stat EXP/s while still dying
(stats 5–6) and about 40/s at the first clean clears: **2–5× maxed
studying**, around 0012 §26's 2.5×.

### 4.3 Stat favour per area (placeholder shape)

The favoured stats share 80% of each kill's stat EXP, the others 20%. Area 5
gives 25% to each (0006 §10). Placeholder mapping, every stat favoured in two
areas (the operator sets these per zone as he designs its enemies):

| Area   | Favours              |
| ------ | -------------------- |
| area-1 | Strength, Endurance  |
| area-2 | Agility, Willpower   |
| area-3 | Strength, Agility    |
| area-4 | Willpower, Endurance |
| area-5 | all four             |

### 4.4 Spawn weights (placeholder shape only)

| Area   | e1  | e2  | e3  | e4  | e5  | Last fight |
| ------ | --- | --- | --- | --- | --- | ---------- |
| area-1 | 60  | 35  | 5   |     |     |            |
| area-2 | 20  | 45  | 30  | 5   |     |            |
| area-3 |     | 20  | 45  | 30  | 5   |            |
| area-4 |     |     | 20  | 45  | 35  |            |
| area-5 |     |     |     | 30  | 70  | zone boss  |

- **Roaming boss:** a 2% chance per fight once the zone boss is beaten (one
  in about 22% of runs); it never replaces area 5's last fight.
- **Bosses on the focus page:** respawn cooldowns of 15 min (zone boss) and 30
  min (roaming boss), placeholders. Focus thresholds stay as 0006 §8a: 10 runs
  per area, then 25 per enemy.

## 5. Multipliers on adventure stat EXP in run 1

| Source                        | Proposal                                                                                           | Run 1 end                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------ |
| Second Wind                   | ×2, unchanged                                                                                      | ×2                             |
| AP node `ap-stat-exp`         | **+100% per level**, additive within the node; cost **15 × 1.6ⁿ AP**                               | 7–8 levels, ×8–9               |
| AP node `ap-discipline-share` | **+2.5 points of share per level**, 10 levels (25%); stat EXP × (2^D)^share; cost **40 × 1.9ⁿ AP** | 4–5 levels, ×2.3–2.6 at D10–11 |
| Boss bonus                    | decaying per kill, §6                                                                              | ×1.4–1.8                       |
| **Total**                     |                                                                                                    | **≈ ×50–85**                   |

- Run 1 earns **≈ 2,300 AP** (check-in) to **≈ 3,000 AP** (active: reaches
  zone 2), and these two nodes take about 2,000. Everything else bought with
  AP in run 1 should total ≤ 300 AP for the check-in player (round 3 replaced
  Concentration's 181 AP node with Steady and Fervour, 84–200 AP; the offline
  unlock and travel speed also sit here). The rest of the AP tree is
  deferred (0006 §12; now 0018).
- The AP tree survives retreat (0006 §8, since changed: AP resets), so run 2
  would start at about ×9 × 2.5 (0012 §4).
- **Gear (an assumption; superseded by round 6 R6.3 and 0017):** the zone-1
  set was assumed worth about +3.5 attack, +3.5 defense, +17.5 HP and +3.5
  speed at item level 0, +0.7 each per new enemy's items, +4% each item level
  (×5 at 100): about +4 stat levels in run 1. Zone-2 items about 2.5× zone 1.

## 6. The boss bonus (decaying, after ITRTG's Ultimate Beings)

For boss b with k kills:

```
m_b(k) = Π_{i=1}^{min(k,10)} (1 + (11 − i)/100)
       × 1.01^clamp(k − 10, 0, 90) × 1.001^max(0, k − 100),  capped at ×10
boss bonus = 1 + Σ_b (m_b − 1)
```

- Per boss: m(1) = ×1.10, m(5) = ×1.43, m(10) = ×1.70, m(100) = ×4.2, m(1,000)
  = ×10 (the cap).
- Bonuses **add across bosses** inside the source, and the source multiplies
  with the others (0006 Open questions' stacking rule, applied to ITRTG's
  per-kill compounding).
- **It multiplies** adventure stat EXP and AP from kills (0006 §12, option B),
  not character EXP or combat power.
- It **persists across retreats**, like the bestiary (a kill-count record).
- Across 20 bosses the cap is ×181 (1 + 20 × 9); a typical player reaches maybe
  ×20–40 by zone 10. The sim sizes this against the bestiary's ×6.2.

## 7. Per-zone step factors, and the character-EXP and AP curves

| Factor                                 | Within a zone                         | Zone to zone (same slot)           |
| -------------------------------------- | ------------------------------------- | ---------------------------------- |
| Rewards (stat EXP, AP, character EXP)  | ×1.5 per enemy slot                   | **×10** (0006 §8b ballpark kept)   |
| Character EXP and entry cost, by level |                                       | ×10 per character level (0006 §8b) |
| Enemy λ, zone 1                        | ×1.35–1.5 per slot (×3.75 e1→e5)      |                                    |
| Enemy λ, zone 2                        | ×1.15–1.17 per slot (×1.8 e1→e5)      | zone-1/e1 → zone-2/e1 ×5.6         |
| Enemy λ, zones 3+ (sketch, §11)        | ×1.8 e1→e5                            | ×2.6                               |
| Player stat levels needed to clear     | +3–4 per area (zone 1), +3–9 (zone 2) | +13 at the zone-1 → zone-2 jump    |

- **Why rewards ×10 a zone but enemies only ×2.6–5.6:** enemy λ is in combat
  units (linear in stats in run 1); rewards are in stat EXP (×1.5 a level).
  +13 stat levels at the zone jump is ×190 in stat EXP, so the "punishing
  jump" is real in the currency the player feels.
- **Character-EXP curve:** reward per run = 15,000 × Σρ × 10^(L−1) × M_char;
  cost half the expected reward. Run 1: zone-1/area-1 at L4 pays about 2.2e8 ×
  M_char a run, zone-1/area-5 at L5 about 1.1e10 × M_char.
- **AP curve:** 1 × Σρ a run: zone-1 runs pay 15–75 AP, zone 2 150–750, ×10 a
  zone.

## 8. Concentration (the active lever)

> **Superseded by R3.1** (momentum, no cap at the hold rate). Round 2's
> capped-meter version (c_max = 5τ = 15, M = 1 + β · min(r/5, 1), β 0.75 + 0.1
> a level) was dropped.

## 9. Pacing (analytic, not sim)

> **Persona columns superseded by R3.2**, which carries the check-in columns
> over unchanged.

Minutes from the adventure unlock (seeds 7 and 99; active personas start from
the fast clicker's state at the unlock, check-ins from the 10-minute
check-in's, `npm run sim` act-1). All include Discipline on the payback with
the entry cost scaled to match, and the boss bonus on stat EXP and AP.

- **10-minute check-in** decides only at check-ins; a death idles the slot
  until the next visit (0006 §8a). _Bold_ takes runs it wins at least 50%,
  _cautious_ at least 95%. No Concentration.
- **Zone-1 first clears (check-ins, bold / cautious):** area-2 23–53 / 53,
  area-4 63–92 / 92; roaming boss first kill 92–117 / 118 (one seed).
- **AP earned in the journey:** ≈ 2,300 for check-ins, ≈ 3,000 for active
  players (zone-2 kills).

What changed from round 1: round 1's "cheer" (×1.6 run speed) is gone;
Concentration multiplies combat stats, buying depth as well as speed (very
active 101–103 min → 61–62). The active player now reaches zone 2 (at ×2,
stats 25 fight like about 50; the 10-completion area chain, not power, stops
it going deeper; it skips the zone-1 roaming boss, which spawns only in zone
1's areas), at the edge of "just dipping into zone 2" (§14). Even ×1.35
reaches zone-2/area-2; holding the active player to zone 1 would need a harder
zone-2 entry or Concentration not counting at the zone jump, neither proposed.

## 10. Act I numbers

**No Act I number has to change.** The stretch is driven by adventure's own
numbers, the AP nodes, Concentration and the area chain. Second Wind stays ×2
for 1e13.

- **A code note, not a number.** 0012 §27 routes every stat EXP source through
  `calculateStatGainMultiplierPercent`, which also adds the studying %
  upgrades (up to +150%). 0006 §10 and §12 exclude those from adventure, so
  adventure needs a variant that applies only the `statGainMultiplier` effects
  (Second Wind), or the stretch shrinks by about ×2.5.
- If check-ins should sit nearer 2.5 h later, the lever is the area-unlock
  count (10 → 12), not Act I.

## 11. Zones 3–10: curve sketch

Not tuned, just the shape later passes should hit. E_z is the effective stat
level (stats × every multiplicative layer, Concentration included for active
players) that clears zone z's boss about 90% of the time. The template stays
the same (scale-freedom).

| Zone | Reward factor | Enemy λ, e1 → boss                | E_z (boss clear) | Target run that clears it | Zone boss KP    | Roaming KP |
| ---- | ------------- | --------------------------------- | ---------------- | ------------------------- | --------------- | ---------- |
| 1    | 1             | 3.2 → 13                          | 19               | 1                         | 1               | 1          |
| 2    | 10            | 18 → 38                           | 54               | 2–3                       | 2               | 1          |
| 3    | 100           | ≈ 47 → 100                        | ≈ 140            | 3–4                       | 3               | 2          |
| 4    | 1e3           | ≈ 120 → 260                       | ≈ 365            | 5                         | 4               | 2          |
| 5    | 1e4           | ≈ 320 → 880 (special: boss ×1.3)  | ≈ 1,200          | 6–7                       | 10 (special ×2) | 6          |
| 6    | 1e5           | ≈ 830 → 1.8k                      | ≈ 2.5k           | 8                         | 6               | 3          |
| 7    | 1e6           | ≈ 2.1k → 4.6k                     | ≈ 6.4k           | 9–10                      | 7               | 4          |
| 8    | 1e7           | ≈ 5.6k → 12k                      | ≈ 17k            | 11                        | 8               | 4          |
| 9    | 1e8           | ≈ 15k → 31k                       | ≈ 43k            | 12–13                     | 9               | 5          |
| 10   | 1e9           | ≈ 38k → 105k (special: boss ×1.3) | ≈ 150k           | 15 (L20)                  | 20 (special ×2) | 10         |

- E_z grows ×2.6 a zone. From zone 2 (run 2–3) to zone 10 (run 15) that is
  about ×2,800, or **about ×1.9 in effective power per run**: linear stats
  give ×3.3 (30 → 100), the KP exponential stat curve (r ≈ 6% per stat level
  above 25, ×80 at stat 100) and gear, bestiary, AP nodes and the boss bonus
  (about ×10 together) the rest: 3.3 × 80 × 10 ≈ 2,600.
- Concentration sits on top for active players, about one zone ahead of this
  table (R3.1's lead table caps M at 10/s at ≤ ×2.6); the sim checks it
  doesn't compound past one zone.
- **Reward ×10 per zone against stat cost ×7.6 per run:** the player advances
  about 0.7 zones per run. The AP stat node and the boss bonus must not
  outgrow the ×1.5-per-run gap they close; the sim watches this from run 2.

## 12. Knowledge points per retreat

```
KP(run n) = B(n) · overflow multiplier (0012 §22)  +  first-defeat boss KP (§11 table)
B(n)      = max(1, floor(1.6^(n − 2)))
```

- **B(n)** pays for meeting the retreat requirements (0012 §29): 1, 1, 1, 2,
  4, 6, 10, … It keeps 0012 §12's ×1.6 growth but starts two runs later, so
  runs 1–3 stay sparse.
- **Overflow multiplies B only**; boss KP is a one-off for a first kill, and
  **adds to B, never replaces it**.

| Run | B(n) | Boss KP (first defeats, typical)                                  | KP, no overflow | Cumulative |
| --- | ---- | ----------------------------------------------------------------- | --------------- | ---------- |
| 1   | 1    | zone-1 boss 1, plus zone-1 roaming 1 for check-ins (0 for active) | **2–3**         | 2–3        |
| 2   | 1    | zone-2 roaming 1 (+ zone-1 roaming 1 if run 1 skipped it)         | 2–3             | 4–6        |
| 3   | 1    | zone-2 boss 2                                                     | 3               | 7–9        |
| 4   | 2    | zone-3 boss 3 + roaming 2                                         | 7               | 14–16      |
| 5   | 4    | zone-4 boss 4 + roaming 2                                         | 10              | 24–26      |

- 0012 §3's "about 2" reads as 1 base + 1 zone-1 boss = 2 (3 when a check-in
  also catches the zone-1 roaming boss). An overflow push adds nothing visible
  in run 1 (×1.5 on a base of 1 floors to 1; R3.4 later rounds half up).
- Boss KP totals 108 over all of adventure; it matters most in runs 3–7 and
  fades behind B(n) (B(15) = 452).
- What 0012 §8 needed resized is done concretely in R3.4. 0012 §12's
  `floor(2 · 1.6^(n − 1))` is superseded by B(n) if accepted.

## 13. Renown, resized

0012 §22 sized Renown for run 1 reaching area 23 (+20% compounding per area
beyond it, capped at area 50: ×1.2^27 ≈ ×137). Run 1 now reaches area 5
(check-in, zone-1 boss) or area 7 (very active, zone-2/area-2), counting
areas as 5 · (z − 1) + a. **Proposal: Renown counts from a fixed area 5, the
zone-1 boss, at +11.5% compounding per area, capped at area 50: ×1.115^45 ≈
×134**, about the same ceiling. A fixed base doesn't penalise an active run
1 for pushing deeper. Run 2 reaching zone-2's boss (area 10) gets ×1.72, run
3 at area 13–15 ×2.4–3.0, run 5 at area 20 ×5.1; the ceiling arrives with
zone 10 at about run 15.

## 14. Conflicts

1. **Studying bonuses and adventure** (§10): 0012 §27's "every source through
   `calculateStatGainMultiplierPercent`" against 0006 §10 and §12.
   Recommendation: 0006 wins, and the function gets split.
2. **0012 §8 and §12's KP income** (both not approved) against §12 here.
3. **Renown's base** changes from "run 1's farthest" (0012 §22, approved in
   direction) to a fixed area 5 (§13).
4. **The active player reaches zone-2/area-2 in run 1** (§9), against 0006
   §11's "short of clearing zone 1, or just dipping into zone 2". Reads as a
   dip; the operator's call (R3.5 Q2).
5. **Journey gate** (0012 §28; numbers open). Proposal for retreat 1: journey
   AP ≥ 1,000 and journey EXP ≥ 1e13. Every modelled persona clears both; a
   player who skips adventure can't. Then ×10 AP and ×1,000 EXP per retreat.

## 15. Still open (operator)

> **Superseded by R3.5.**

## 16. Needs sim verification (buildy-boi, next session)

1. §2.1 behind config: ratio speed, `minDamageShare`, mitigation off, round
   cap 50, and the `time:` block with ratio travel against the area's
   weighted mean enemy speed.
2. A scenario YAML with §3's zone-1 and zone-2 blocks, §4.4's weights and
   §4.1's rewards. **Check §3's per-area 10% and 90% levels and run times**
   against the real core.
3. **Scale-freedom test:** every stat on both sides ×10 leaves win rate and
   rounds unchanged on the same seed.
4. §3's stat-sensitivity table: +3 per stat at area-3/13 and area-5/18
   (done; R3.3).
5. (_Superseded by R3.6 items 1–3._) Concentration in the harness.
6. The stretch sim needs the 10-completion area chain, death → Research for
   absent players, the two AP stat nodes and Concentration's node bought
   greedily, Second Wind and Discipline from the payback, the Discipline
   share, the boss bonus and §5's gear budget.
7. (_Superseded by R3.6 item 7._) Depth check.
8. KP per run for runs 1–5 (§12) once retreats are in the harness.
9. Adventure stat EXP takes Second Wind only, not the studying % bonuses
   (§10).
10. Seed variance on the check-in persona: one early death costs 10–30 min,
    the biggest spread in §9.
