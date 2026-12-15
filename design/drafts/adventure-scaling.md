# Adventure scaling: gamey-boi rounds 2–4 (proposal, not approved)

# Round 5 (2026-12-15): proposal, not approved

Round 5 checks the hits-to-kill curve against the operator's
clarification in 0006 §14: at first a fight is a long exchange of small
hits, and the player isn't killed at once either; a very strong player
kills in one or two hits (one hit takes about half the enemy's HP). Gear
is the main thing that moves the player between areas and zones. It
also notes what §14's "no recover after a death" does to round 4.
**Every number here is a proposal.** Rounds 1–4 stand except where this
section says otherwise.

**Sources of the numbers.** Hits to kill and hits to die are exact
(damage has no randomness). Per-fight averages, win rates and run times
come from the real combat core (`combat.ts`, `spawns.ts`) run from a
scratch script outside the harness, the same reconstruction as round 4
(seed 1, 1,000–2,000 runs a cell). The per-area thresholds are quoted
from `npm run sim` (2026-12-15), which marks levels above the run-1 stat
cap of 25 with a `*`. All four stats at L, no gear, no Concentration
(the v1 scope, 0005 Rollout).

**Round 5 in one paragraph.** Today's numbers already have the shape the
operator describes, so **no combat or HP change is proposed**. A fresh
zone-1 entrant needs 10–15 hits for area 1's common enemies (27 for the
rare e3) and loses about 10% of its HP a fight, so a death is a slow
wear-down across the run, not a one-shot. At an area's 90% threshold, its
enemies take 5–17 hits (27 for the zone-1 boss). Stats 25 in area 1
kill in 2–3 hits, and e1 loses 53% of its HP to each hit, which is
exactly "one hit takes about half its HP". One-hit kills need 14× the
enemy's λ in attack and don't happen idle in v1. They come from the
multiplicative layers (gear, Concentration, later the KP curve). Recover
skipping a death only shortens dying runs (the fresh entrant's 171 s
falls to 145 s); runs above a 99% win rate don't change. **The real
finding is about scope:** without gear or Concentration, every zone-2
area sits above v1's stat cap (zone-2/area-1 wins 0% at stats 25), so a
"zones 1–2" playtest can't play zone 2 at all. I recommend bringing a
minimal gear slice into v1 (R5.3).

## R5.1 The hits curve today

```
player damage  = max(0.1 A, A − 0.5 D_enemy)          A = L (Strength), D_enemy = 0.8 λ
hits to kill   = ceil(14 λ / damage) = ceil(14 / (s − 0.4))       s = L / λ, regular template
                 (boss: ceil(28 / (s − 0.4)))
enemy damage   = max(0.075 λ, 0.75 λ − 0.5 L)
hits to die    = ceil(5 L / enemy damage)            (from full HP, one enemy type)
               = ceil(5t / (0.75 − 0.5t)) for t = L/λ < 1.35, then ceil(66.7 t) (the floor)
```

The subtractive shape (0006 §9a, ITRTG's attack − defense/2) makes hits
to kill fall hyperbolically in s: steep near an area's entry and flat at
the top. Going from s = 2 to 4 cuts hits from 9 to 4, while 4 to 8 only
cuts them from 4 to 2. Two hits need s ≥ 7.4 and one hit needs s ≥ 14.4. On
the enemy side, once the player's level is 1.35× an enemy's λ, that
enemy only does floor damage (10% of its attack), so a run is lost by
attrition across 12 fights, mostly to the area's top enemy, never in one
blow. The round cap (50) never binds in any cell below: an outmatched
player dies well before round 50.

**Hits to kill (share of the enemy's HP per hit), and hits to die (share
of the player's HP per hit):**

| Area      | Player         | L    | Win  | Hits to kill                           | Hits to die           |
| --------- | -------------- | ---- | ---- | -------------------------------------- | --------------------- |
| z1/area-1 | Fresh, dying   | 5    | 0%   | e1 13 (8%), e2 19 (5%), e3 38 (3%)     | e1 105, e2 35, e3 11  |
| z1/area-1 | Fresh, 1st win | 6    | 50%  | e1 10 (11%), e2 15 (7%), e3 27 (4%)    | e1 125, e2 94, e3 16  |
| z1/area-1 | At 90%         | 8    | 99%  | e1 7 (15%), e2 10 (10%), e3 17 (6%)    | e1 167, e2 125, e3 46 |
| z1/area-1 | Mid            | 15   | 100% | e1 4, e2 5, e3 8                       | ≥ 154                 |
| z1/area-1 | **Capped**     | 25   | 100% | **e1 2 (53%)**, e2 3 (39%), e3 5 (25%) | ≥ 257                 |
| z1/area-3 | Fresh          | 6    | 0%   | e2 15, e3 27, e4 53, e5 141            | e3 16, e4 8, e5 5     |
| z1/area-3 | At 90% (mid)   | 15   | 99%  | e2 5, e3 8, e4 12 (9%), e5 17 (6%)     | e4 112, e5 50         |
| z1/area-3 | Capped         | 25   | 100% | e2 3, e3 5, e4 6, e5 9                 | ≥ 139                 |
| z1/area-5 | Mid            | 15   | 0%   | e4 12, e5 17, boss 38 (3%)             | e5 50, boss 22        |
| z1/area-5 | At 90%         | 19   | 100% | e4 9, e5 12 (8%), boss 27 (4%)         | e5 106, boss 62       |
| z1/area-5 | Capped         | 25   | 100% | e4 6 (17%), e5 9 (12%), boss 19 (5%)   | e5 139, boss 114      |
| z2/area-1 | Mid            | 15   | 0%   | e1 33, e2 45, e3 66                    | e1 13, e2 10, e3 7    |
| z2/area-1 | **Capped**     | 25   | 0%   | e1 15 (7%), e2 18 (6%), e3 23 (4%)     | e1 93, e2 39, e3 22   |
| z2/area-1 | At 90%         | 32\* | 99%  | e1 11, e2 13, e3 16                    | e1 119, e2 102, e3 68 |

\* above the v1 stat cap. A fresh entrant (L6) in area 3, area 5 or zone
2 dies in the first fight or two (zone 2: 420+ hits to kill, dead in 3),
which no one should try, and the readout says so.

**Per fight, averaged over the run (sim core):**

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

**Against the operator's shape:**

- **Early: a long exchange of small hits.** Yes. At first wins a fight
  is about 12 player hits and 7 enemy hits over 7 rounds (about 18 s),
  with each hit taking 4–11% of the enemy's HP. The player loses about
  10% of its HP a fight, so it wears down over the run instead of being
  killed at once. Each new area starts over at about the same length
  (9–12 hits a fight at its 90% threshold).
- **Very strong: one or two hits.** Two hits, yes: stats 25 in area 1
  kill e1 in 2 (53% a hit) and e2 in 3, about one round a fight. One
  hit, no: it needs s ≥ 14.4, and the best idle v1 gets is 25 / 3.2 =
  7.8. I wouldn't chase it in v1. In the full game, gear, Concentration
  and the KP stat curve multiply A, and a one-hit kill is their reward
  for being far ahead of an area.
- **Where the player actually farms at the cap**, area 5, it's 6–9 hits
  (boss 19). That's correct for the operator's model: the player is
  strong against area 1, not "very strong" against the frontier, and
  gear is what's supposed to close that gap.

## R5.2 Data change: none proposed

The shape holds, so `adventure.yaml` and `zones.yaml` stay as they are.
The per-area threshold table (`npm run sim`) and round 4's run times
(apart from R5.4) don't change. Neither does the persona stretch.
`secondsPerRound` stays at 2.5. For reference, the two levers if the
operator wants a different feel after playing:

- **Longer early fights** (more than about 12 hits at first wins): raise
  template HP (14λ → 14k λ) and `hpPerEndurance` (5 → 5k) together, the
  inverse of round 4's compression. The thresholds stay put, since both
  sides' HP-to-damage ratios scale alike, but every fight gets k times as many rounds, so
  `secondsPerRound` has to drop to about 2.5 / k to keep §11's 3–5 min
  start. The strong area-1 run then also has k times as many hits (2 → 3
  at k = 1.5).
- **Visible one-hit kills at stats 25 in area 1**: compress HP by
  k ≥ 1.9 (round 4's R4.3 lever). It shortens the start too (first
  wins: e1 10 → 5 hits), so this trades away the early exchange the
  operator wants. Not recommended.

Neither one changes the curve's shape (the ratio of entry hits to strong
hits). Only `defenseFactor` and the defense template do that, and they
also move the thresholds, so they'd need a full re-derivation (not
checked).

## R5.3 Gear in v1: recommend a minimal slice

Inside zone 1, stat-only progression gives a sane gradient: +3 to +4
stat levels per area (90% at 8 / 11 / 15 / 17 / 19), ×3.4–5 in stat EXP
an area, and each area's fights start long again at its threshold. That
part of the playtest is valid without gear. Zone 2 isn't. Every zone-2
threshold is above v1's stat cap of 25 (`npm run sim`: zone-2/area-1 10%
at 29\*, 90% at 32\*), and the sim core gives zone-2/area-1 a win rate of
0% at 25, 1% at 27, 45% at 29, 65% at 30 and 99% at 32. With no gear and
no Concentration, a capped player beats the zone-1 boss and then has
nothing to do, so half of a "zones 1–2" playtest can't be played. It
also teaches the wrong loop: "grind stats to move up", where the
operator's loop is "farm a gear set to reach the next". **Recommendation:
bring a minimal gear slice into v1**: zone-1 drops that equip and add
flat combat stats, with no mastery, item levels, item EXP or jewelry.
Its one sizing requirement is that a full zone-1 set is worth about +5
to +7 levels on all four stats, so that zone-2/area-1 at the cap is a
50–90% run. That is close to round 2's "+4 levels of zone-1 gear makes
zone-2/area-1 a 50–65% run" (this core gives 45% at +4). The
alternatives are worse: lifting the stat cap for the playtest inflates
stat EXP (×1.5 a level, about ×58 for +10) and keeps the stat-grind
lesson, and lowering zone 2's λ removes the punishing zone jump §11
wants. Concentration would also open zone 2 (×1.5 reaches zone-2/area-1
90% at 23), but it is an active lever, so it shows nothing about the
idle path.

## R5.4 No recover after a death (0006 §14)

```
run seconds (won)   = prepare + rounds × secondsPerRound + recover
run seconds (death) = prepare + rounds × secondsPerRound
mean run seconds    = prepare + meanRounds × secondsPerRound + winRate × recover   (exact: linear)
```

| Player (R4.2 rows)           | Area      | L   | Win  | Round 4 | Round 5 | ×    | Seconds per won run |
| ---------------------------- | --------- | --- | ---- | ------- | ------- | ---- | ------------------- |
| Fresh entrant, dying         | z1/area-1 | 5   | 0%   | 171 s   | 145 s   | 0.85 | –                   |
| Fresh entrant, first wins    | z1/area-1 | 6   | 51%  | 207 s   | 195 s   | 0.94 | 405 → 382 s         |
| At area-1's 90% threshold    | z1/area-1 | 8   | 99%  | 166 s   | 166 s   | 1.00 | 168 s               |
| Strong, capped               | z1/area-1 | 25  | 100% | 62 s    | 62 s    | 1.00 | 62 s                |
| Capped, farming area 5       | z1/area-5 | 25  | 100% | 158 s   | 158 s   | 1.00 | 158 s               |
| Capped, zone-2/area-1 (dies) | z2/area-1 | 25  | 0%   | 192 s   | 165 s   | 0.86 | –                   |

- **Only dying runs get shorter**, by (1 − win rate) × recover. Rewards
  per hour rise by the same factor at the frontier: about +3% at a 70%
  area, and nothing at 95% or above.
- **The persona stretch (R4.4) moves by under 2%.** Active personas take
  runs they win at least 70% of the time. For check-ins, a death already
  sent the idle slot back to Research until the next visit, so they
  don't change. I'd leave the R4.4 table as it is.
- **Code, for buildy-boi:** `time.ts`'s `runSeconds` and
  `runTimeFromEstimate` still add recover to every run, and
  `adventure.yaml`'s `time:` comment says "a death still recovers". The
  readout and offline EV need the mean above (winRate × recover).

## R5.5 Conflicts and open questions

1. **R5.3 against 0005 Rollout.** 0005 leaves gear and drops out of v1,
   and also makes v1 zones 1–2 "for balancing". Without gear or
   Concentration, the second goal can't be met. _Recommend the minimal
   gear slice_ (or else scope the v1 playtest to zone 1 only and say
   so).
2. **Enemy hits in the log are tiny.** At an area's threshold, its
   common enemies hit for the floor, 0.24–0.9 damage against 40–125
   player HP, so the blow-by-blow shows decimals. That's a display call
   (one decimal, or round up to a minimum of 1 shown). Scaling every
   combat number ×10 would be exact under §2.1's scale-freedom, but it
   contradicts 0006 §1's table (attack = Strength level, HP = 5 ×
   Endurance). _Recommend one decimal; no data change._
3. **Willpower is worth little in zone 1 past about 1.35λ**, because
   enemy damage is already at the floor. That's the subtractive shape
   working as designed (round 2's sensitivity table has Willpower
   strongest for survival near the threshold), but the playtest may
   show it. Not a change, just a note.
4. **Is two hits enough for "very strong" in v1?** One-hit kills don't
   happen idle until a multiplicative layer arrives. _Recommend
   accepting that_: one-hit kills are a reward for those layers.

# Round 4 (2026-12-15): proposal, not approved

Round 4 is a short check of 0006 §14 (the operator's playtest round 1):
the prepare and recover phases replace travel, there is no gap between
fights, and a strong player kills a zone-1 enemy in 2–3 hits. **Every
number here is a proposal.** Rounds 1–3 stand except where this section
says otherwise.

**Sources of the numbers.** The run times and win rates come from the
real combat core (`combat.ts`, `spawns.ts`) run from a scratch script
outside the harness: seed 1, 2,000 runs a cell, with the zone-1 and
zone-2 enemies rebuilt from `zones.yaml`'s λ and templates. That
reconstruction reproduces §3's 10%/90% thresholds and its run-time
column exactly, so it is the same model. The script isn't committed.
Hits per kill are exact: damage has no randomness. The persona timings
(R4.4) are **analytic, not sim**: they scale R3.2 by the run-time ratio.

**Round 4 in one paragraph.** Prepare and recover each start at 30 s,
and Agility cuts each one linearly down to half (15 s) at three times
the area's mean enemy speed, the same speed ratio travel used. The
overhead a run loses (travel, and 1 s a fight) is about what the two
phases add, so runs get only 3–11% longer: a fresh zone-1 entrant goes
from 3.2 to 3.5 min, and a strong (all stats 25) zone-1/area-1 run from
59 to 62 s. §11's "about a minute" therefore still holds, not the
"at least about 75 s" §14 expected. That figure is right only if Agility
doesn't cut the phases, which gives 92 s. `secondsPerRound` stays at 2.5.
**Today's numbers already give 2–3 hits** against zone-1/area-1's enemies
at stats 25, and no one-hit kills without Concentration. In area 5,
where a capped player actually farms, it is 6–9 hits and 19 for the
boss. If the operator means that case, the lever is to compress HP on
both sides, which leaves the thresholds alone but halves the
start-of-zone run (R4.3). AP and character EXP per hour fall about 5%,
and the persona stretch takes about 5–7% longer.

## R4.1 The timeline and its numbers

```
run seconds   = prepare + rounds × secondsPerRound + recover      (death: recover still plays)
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

- **Why linear to a ratio of 3, not round 2's base / clamp(r, 1, cap).**
  For a "somewhat" cut, that form needs a cap of about 1.5–2. A player
  at an area's 90% threshold is already at r ≈ 1.9–2.4 in zone 1 (and a
  capped player dipping into zone 2 is at about 1.4), so Agility would stop mattering almost
  at once. Linear to 3 keeps Agility worth something at the frontier
  (r ≈ 1.5–2.5): a 12–37% cut. Being far over-levelled earns the full
  half.
- **The ratio is against the area**, as travel's was. A harder area
  takes longer to prepare for, and the formula stays scale-free (§2.1).
- **No Concentration in r.** The phases aren't combat, and the run is
  resolved when it starts (§14), so the time shown has to be fixed when
  the run starts.
- **No gap between fights.** A kill always costs at least one full round
  (2.5 s), so even a one-hit kill leaves a beat before the next enemy.
  That beat is the "pause after the death" the operator mentioned, and it
  costs nothing extra.
- **Within a round**, the blow-by-blow view can space the round's hits
  evenly (up to 6 hits, about 0.4 s each). That's a view choice, not a
  balance number.

## R4.2 Run time before and after (sim core, seed 1)

All four stats at L, no gear. Before: travel 45 / clamp(r, 1, 3) plus 1 s
a fight. After: R4.1.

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

- **The start of zone 1** stays inside §11's 3–5 min (3.5 min at the
  first wins). The dying runs before that get 11% longer, which fits
  §14's "a lot harder in the very beginning".
- **The strong anchor:** 62 s. With no Agility cut (a flat 30 + 30), it
  would be 92 s.
- **§3's "run time at 90%" column** rises 0.1–0.2 min per area (for
  example zone-1/area-5 at 19: 4.1 → 4.3 min; zone-2/area-1 at 32: 4.1 →
  4.3). The +10-levels column rises 0–0.2 min. R3.3's sensitivity times
  rise by about 8–11 s a cell. None of the rankings change.

## R4.3 "2–3 hits per enemy"

Hits to kill = ceil(HP / max(0.1 A, A − 0.5 D)). With the regular
template (HP 14λ, D 0.8λ) and s = A / λ, that is **ceil(14 / (s −
0.4))**: 3 hits at s ≥ 5.1, 2 hits at s ≥ 7.4. Hits per kill measure how
far a player outclasses an enemy, not anything about a zone.

| Player (A = L × M)  | e1 (λ 3.2) | e2 (4.3) | e3 (6.5) | e4 (9) | e5 (12) | Boss (13) |
| ------------------- | ---------- | -------- | -------- | ------ | ------- | --------- |
| L 8 (area-1 at 90%) | 7          | 10       | 17       | –      | –       | –         |
| L 18                | 3          | 4        | 6        | 9      | 13      | 29        |
| **L 25, idle**      | **2**      | **3**    | 5        | 6      | 9       | 19        |
| L 25, holder ×1.35  | 2          | 2        | 3        | 5      | 6       | 13        |
| L 25, tapper ×1.94  | **1**      | 2        | 2        | 3      | 4       | 9         |

- **No change needed for area 1.** The sim's strong profile (`capped`,
  every stat 25) kills area-1's enemies (e1 60%, e2 35%) in 2–3 hits and
  one-shots nothing idle. That is the same frame as §11's "about a
  minute" anchor, which was always an area-1 run.
- **One-hit kills** happen only with Concentration: the 8/s tapper at
  25 one-shots e1. Gear (+4 levels) doesn't add any idle one-shots (e1
  still takes 2). I'd leave this alone: an over-levelled tapper in the
  first area should feel overpowered.
- **In area 5, the frontier at the cap**, an idle player takes 6–9 hits
  and the boss takes 19. The template made this choice (about 10 hits at
  the clear threshold, falling with over-levelling). If the operator means
  2–3 hits _in the area the player farms_, that is a different target:
- **The lever, if so: compress HP on both sides** by k, with template
  HP 14 → 14/k (boss 28 → 28/k) and `hpPerEndurance` 5 → 5/k. The
  ratio of each side's HP to the other's damage, which decides who wins,
  is unchanged. At k = 2.5 the per-area thresholds stay within one level
  (sim core: zone-1 90% at 8/11/15/16/19, zone-2/area-1 at 32 and area-2
  at 37, against 8/11/15/17/19, 32 and 37 today). Capped idle in area 5
  becomes 3–4 hits (boss 8). **The cost is the run length:** with
  fights about 2.5× shorter, the zone-1 entrant's run falls to 1.9 min
  (below §11's 3–5) and every non-strong run shrinks too. Getting the
  start back means about 5 s a round, and then the strong area-1 run is
  about 90 s. Cutting enemy HP alone would lower every threshold, and
  making it up with enemy attack is non-linear under subtractive
  defense, so every threshold would need re-deriving (not checked).
  **Recommendation: keep today's HP** unless the operator confirms he
  means the frontier area (R4.6 Q1).

## R4.4 Effects on the rest

- **AP and character EXP per hour.** Rewards per won run are fixed, so
  the rate per hour is win rate / run seconds, and it falls by R4.2's
  factor: about −5% for a capped player (zone-1/area-5 idle: 24.0 → 22.8
  runs/h, 1,800 → 1,710 base AP/h) and −7% for a tapper in zone 2 (25.7
  → 24.0 runs/h, 3,830 → 3,580 base AP/h). A fixed overhead takes a
  bigger share of a fast run, but the old overhead (travel plus 1 s a
  fight) was already about that size, so the change is small.
- **Totals per milestone barely move.** Stat EXP, AP and character EXP
  all come from kills, and the kills needed to reach stats 25 don't
  change. Journey AP at retreat-ready stays about 2,300–3,000 (§9).
- **Persona stretch (R3.2), analytic:** scale each persona by its
  time-weighted R4.2 factor: ×1.05–1.07 for active players and
  ×1.05–1.08 for check-ins (more dying runs). This is an upper bound,
  since time spent in Research while dead or absent isn't affected.

  | Persona            | R3.2      | Round 4 (est.) |
  | ------------------ | --------- | -------------- |
  | Tapper 10/s        | 56–60 min | 59–64 min      |
  | Tapper 8/s         | 62–65 min | 65–70 min      |
  | Holder             | 83–90 min | 87–96 min      |
  | Check-in, bold     | 102–130   | 107–140        |
  | Check-in, cautious | 131–132   | 138–142        |
  | 30-minute check-in | ≈ 180–210 | ≈ 190–225      |

  The 8/s tapper drifts to the top of "about 1 h". If Phase B confirms
  more than about 65 min, the knob is `secondsPerRound` 2.5 → 2.3 (fights
  are 50–80% of a run's time), which leaves the entrant at about 3.2
  min. That isn't proposed yet.

- **0012's journey gate (§28, 0006 §13):** journey AP ≥ 1,000 and journey
  EXP ≥ 1e13 are totals, and both scale with kills, not with run rate.
  Every persona still clears them (about 2,300 AP or more). Nothing in
  0012 leans on runs per hour. R3.4's overflow O(t) is time at the cap,
  and isn't affected.
- **Offline EV and the readout** (0006 §9a) read runs per hour, so
  `runTimeFromEstimate` needs both phases on every run, deaths included
  (a death run is prepare + its rounds + recover).
- **Depth (R3.1) and the lead in zones** are unchanged: the phases don't
  touch combat.

## R4.5 The later travel upgrade

**The AP tree** is its natural home: it's an adventure-only speed-up,
AP is adventure's own currency, and the tree survives retreat. Round
2's §5 already put "travel speed" among run 1's AP side purchases, which
§14's "mid-game" moves later. A KP node (Pathfinder) could remove the
phases outright once auto-advance exists.

## R4.6 Conflicts and open questions

1. **"2–3 hits" in which area?** Today it holds for area 1 at the cap,
   which is §11's anchor frame. If it's meant for the area the player
   farms, HP compression (R4.3) is the lever, at the cost of the 3–5 min
   start. _Recommend area 1, no change._
2. **§14's "at least about 75 s" against R4.1's 62 s.** The 75 s assumes
   Agility doesn't cut the phases; with the proposed half cut, the
   1-minute anchor survives. If "somewhat" means less than half (a
   `minShare` of 0.6–0.7), the strong run is 66–72 s.
3. **Recover after a death: the same 30 s, or longer?** _Recommend the
   same_ for v1. A longer recover would be a second death penalty on top
   of the forfeit (0006 §8a), and the early game already dies a lot.
4. **The upgrade's AP placement against round 2's §5,** which budgeted
   travel speed inside run 1's ≤ 300 AP. §14 says mid-game, so drop it
   from run 1's budget. Round 2 never priced it, so the AP this frees
   is unknown.

# Round 3 (2026-12-14): proposal, not approved

Round 3 resizes Concentration to the operator's momentum shape (0006 §12,
2026-12-14), updates the §9 pacing for it, reconciles the §16.4 run-time
gap buildy-boi found, makes 0012 §8's KP resize concrete, and updates the
open questions. **Everything here is a proposal.** Round 2 follows below,
and each superseded part there is marked.

**Sources of the numbers.** The per-area thresholds at each Concentration
multiplier (R3.1) are **sim**: the real combat core, run through the
harness's `thresholdTable` at the multipliers below (seeded, as `npm run
sim`). The §3 time check (R3.3) is **sim**. The pacing (R3.2) is still
**analytic, not sim**: it interpolates round 2's scratch-model personas
by their Concentration multiplier. Phase B's persona harness (R3.6) has
to confirm it.

**Round 3 in one paragraph.** Concentration becomes a draining momentum
bar whose steady state is the player's smoothed click rate, mapped to a
multiplier that is linear up to the 5/s hold and logarithmic above it
(concave, no cap on the curve). At base, holding gives ×1.25 and tapping
8/s gives ×1.72. With run 1's two cheap AP nodes, those become ×1.35 and
×1.94. Run 1 then ends at about 83–90 min for a holder (zone-2/area-1)
and about 1 h for an 8/s tapper (zone-2/area-2). The 10-minute
check-in's 1.7–2.2 h is unchanged, and idle still beats the zone-1 boss.
Even with every later upgrade, a 10/s tapper sits about one zone ahead
of an idle player, and a 15/s tapper about 1.2 zones.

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

- **The bar is the player's click rate, averaged.** With exponential
  drain, m is an exponentially weighted moving average of clicks/s with
  time constant τ. So "a higher multiplier needs a higher sustained click
  rate" holds exactly: the steady state is the rate itself, and the
  multiplier is a fixed curve of it. The bar can show m against a mark
  at 5/s ("hold").
- **τ = 3 s.** From empty, the bar reaches 95% of its steady state in 3τ
  = 9 s, which is about 5% of a 3-minute run. When the clicking stops, m
  halves every τ · ln 2 ≈ 2.1 s, so only a present player keeps it.
- **Two terms, two levers.** β_h is the hold term, reached in full at 5/s.
  β_f is the fast-tap term, and it only starts above 5/s. Its ln has slope
  1 at x = 1 and falls off as 1/x, so **each extra click/s above the hold
  is worth less than the one before**, and the curve has no cap: it is the
  operator's softening curve.
- **Below 5/s the slope is gentler (β_h < β_f), by design.** Holding is
  free, so any present player is at x ≥ 1. Rates below 5/s only occur
  briefly, as the bar ramps up or drains. On [5/s, ∞), which is the range
  players actually choose from, M is concave as asked.
- **Counting rules:**
  - A hold supplies 5 counted clicks/s (0003's 200 ms tick).
  - Taps made while a hold is active don't add to it (no hold-plus-tap
    stacking). A two-finger hold counts once.
  - **Counting ceiling: 15/s.** A click less than 67 ms after the last
    counted one is ignored. Click-test sites put one-finger tapping at
    about 5–7/s, "very fast" at 8–10, and jitter clicking at 10–14, all in
    5–10 s tests that run higher than longer ones. These are click-test
    sites, not peer-reviewed measurements. On those figures, no human
    sustains more than about 15/s across a 2–4 minute run. The ceiling
    therefore binds only on scripts. It is a hard cap on input, though,
    so it is listed as a conflict (R3.5).
  - A background tab gets nothing: holds stop on `visibilitychange`
    (0003's input hardening), and the adventure view has to be open.

### Sizing

| Setting                       | β_h  | β_f  | How it's reached                                         |
| ----------------------------- | ---- | ---- | -------------------------------------------------------- |
| Base                          | 0.25 | 1.0  | at the adventure unlock                                  |
| Run 1, typical active         | 0.35 | 1.25 | AP: Steady ×2 (84 AP), Fervour ×2 (116 AP)               |
| Full (later runs, every node) | 0.5  | 1.5  | AP Steady to 0.4, Fervour to 1.25; Vanguard KP adds rest |

Steady state M by sustained rate:

| Clicks/s               | 1     | 3     | 5 (hold) | 8         | 10    | 15    | 20              |
| ---------------------- | ----- | ----- | -------- | --------- | ----- | ----- | --------------- |
| x                      | 0.2   | 0.6   | 1        | 1.6       | 2     | 3     | 4 (counts as 3) |
| M, base                | ×1.05 | ×1.15 | ×1.25    | ×1.72     | ×1.94 | ×2.35 | ×2.35 (ceiling) |
| M, run 1 (0.35 / 1.25) | ×1.07 | ×1.21 | ×1.35    | **×1.94** | ×2.22 | ×2.72 | ×2.72 (ceiling) |
| M, full (0.5 / 1.5)    | ×1.10 | ×1.30 | ×1.50    | ×2.21     | ×2.54 | ×3.15 | ×3.15 (ceiling) |

- **Diminishing returns, at base:** each extra click/s is worth +0.05
  below the hold, +0.16 from 5 to 8/s, +0.11 from 8 to 10/s, +0.08 from
  10 to 15/s, and nothing past the counting ceiling.
- **The hold sits in the operator's guide**: ×1.25 at base, ×1.35 in run
  1, and ×1.5 with every node ("about ×1.2 at base and up to about ×1.5").
- **The fast tapper is worth about 3× the hold's bonus** at 8/s (+0.72
  against +0.25 at base). That is the "reward the fastest clickers
  further" ask, and it is what pays for the 1 h anchor (R3.2).
- **The fast-tap persona is 8/s.** It is the top of the click-test sites'
  "fast" band and sits below jitter technique. A dedicated player can
  plausibly keep it through a 2–4 minute run by alternating fingers or
  thumbs, but it's tiring, which is why 10/s is shown as an upper case
  and not as the anchor. One-finger tappers at 6–7/s get ×1.43–1.59 at
  base.

### Upgrade levers

| Node (proposal)    | Currency     | Effect                           | Cost / levels                      | Who it helps             |
| ------------------ | ------------ | -------------------------------- | ---------------------------------- | ------------------------ |
| Steady             | AP           | β_h +0.05 a level                | 30 · 1.8ⁿ, 3 levels (30, 54, 97)   | holders and tappers      |
| Fervour            | AP           | β_f +0.125 a level               | 40 · 1.9ⁿ, 2 levels (40, 76)       | tappers only             |
| Vanguard: Momentum | KP           | β_h +0.1, β_f +0.25 (total, max) | on the Vanguard page               | both                     |
| Composure          | AP or KP     | τ 3 → 6 s (no change at steady)  | later                              | bursty tappers who pause |
| Steady Hands       | KP (Scholar) | hold rate 5 → 8/s, +1/s a level  | late, and only if R3.5 Q7 says yes | holders, mobile          |

- **Hold baseline against the fast-tap curve.** Steady and Vanguard's β_h
  raise what holding gives. Fervour and Vanguard's β_f raise only the
  curve above 5/s. Composure changes neither steady state; it makes
  pauses cheaper. Steady Hands moves a holder up the fast curve without
  any tapping: at 8/s and the full setting, holding would give ×2.21.
  That is the accessibility lever for players who can't tap fast.
- **Normalization stays at r₀ = 5/s** even if Steady Hands raises the
  hold rate, so the hold doesn't drag the curve with it.
- **AP in run 1:** a tapper spends 200 AP on Steady ×2 and Fervour ×2,
  and a holder 84 AP on Steady ×2. A check-in player buys neither. All of
  this sits inside §5's ≤ 300 AP of side purchases, and replaces round
  2's 181 AP Concentration node.

### Depth (sim thresholds, no gear)

The first uniform stat level at which each area's run win rate reaches
90%, from `thresholdTable` at the multipliers in the table above:

| Persona, run 1          | M           | z1/a5 (boss) | z2/a1 | z2/a2 | z2/a3 | z2/a4 | Farthest at 90% by stat 25 |
| ----------------------- | ----------- | ------------ | ----- | ----- | ----- | ----- | -------------------------- |
| Idle / check-in         | ×1.0        | 19           | 32    | 37    | 42    | 45    | zone-1 boss                |
| Holder                  | ×1.25→×1.35 | 16→15        | 27→25 | 30→29 | 35→33 | 39→37 | **zone-2/area-1** (just)   |
| Tapper 8/s (anchor)     | ×1.72→×1.94 | 13→12        | 21→19 | 24→22 | 28→26 | 31→29 | **zone-2/area-2**          |
| Tapper 10/s             | ×1.94→×2.22 | 12→11        | 19→18 | 22→20 | 26→23 | 29→26 | zone-2/area-3              |
| Full nodes, hold / 10/s | ×1.5 / 2.54 | 14 / 10      | 23/16 | 26/18 | 31/21 | 35/24 | (later runs)               |

- **Idle reaches the zone-1 boss on run 1** (19 ≤ 25), as the operator
  kept.
- **Zone 2 opens to farming** (zone-2/area-1 at 90%) at about stat 25 for
  a holder, 19–21 for the 8/s tapper and 18–19 at 10/s. 87% of run 1's
  stat cost lies above stat 20 (§1), so a tapper spends most of the
  expensive stretch on zone 2's ×10 rewards, and a holder very little of
  it. That gap, not the run speed, is most of the difference in pacing.
- §5's assumed zone-1 gear (≈ +4 stat levels, unverified) moves each
  persona about one area deeper. The 10-completion area chain then stops
  the tapper around zone-2/area-2 (round 2's §9 finding), whatever its
  power allows.

### About one zone ahead, not more (§11)

Zone bosses step ×2.6 a zone in effective power (§11), so a constant
multiplier M over an idle player is a lead of **ln M / ln 2.6 zones**:

| Player            | Base                                  | Run 1        | Full nodes   |
| ----------------- | ------------------------------------- | ------------ | ------------ |
| Hold              | ×1.25 → 0.23                          | ×1.35 → 0.31 | ×1.50 → 0.42 |
| 8/s               | ×1.72 → 0.57                          | ×1.94 → 0.69 | ×2.21 → 0.83 |
| 10/s              | ×1.94 → 0.69                          | ×2.22 → 0.83 | ×2.54 → 0.98 |
| 15/s (ceiling)    | ×2.35 → 0.89                          | ×2.72 → 1.05 | ×3.15 → 1.20 |
| Script at 1,000/s | counts as 15/s: same as the row above |              |              |

A realistic tapper stays within one zone, and only the ceiling rate
reaches 1.2. The check is also a budget: **any later Concentration
source (Vanguard levels, gear affixes, Tome spells) has to keep M at 10/s
≤ ×2.6** (1.0 zone), or the counting ceiling has to come down. Phase B
checks this per run, since a deeper run 1 also brings more KP and could
compound (R3.6).

### Mobile, autoclickers, readout

- **Mobile:** press-and-hold gives the full hold value, so touch players
  get the baseline without effort. Two-thumb tapping reaches the 8/s band
  on a phone, and the counting rules are per input, not per pointer type.
- **No in-game autoclicker** (operator). External autoclickers are
  bounded by the 15/s counting ceiling: they get what a 15/s human gets.
- **0003's hold-rate rule** ("a fixed 5/s cap keeps clicking from
  outscaling idle income") was written for Practice and still holds
  there. The operator's 2026-12-14 refinement lifts it for Concentration
  on purpose. Concentration multiplies combat stats, not income
  directly, and the area chain throttles what depth buys.
- **Readout:** the run estimate shows the win chance idle, at hold, and
  at the current momentum.
- **Prior art:** NGU Idle's Infinity Cube counts an excess past its
  softcap as only its square root (`design/reference/ngu-idle.md`). Here,
  clicks past the hold count logarithmically, which is the same "excess
  counts less" idea, made a little stronger. ITRTG's Might
  (`design/reference/itrtg.md`) is the precedent for an active layer of
  timed combat multipliers. The draining momentum bar itself is the
  operator's shape. None of `design/reference/` has a click-rate meter.

## R3.2 Pacing (analytic, not sim; replaces §9's columns)

Minutes from the adventure unlock. **Method:** round 2's scratch-model
personas, re-mapped by their Concentration multiplier:

- Round 2's "active, half uptime" was modelled as M ×1.25 → ×1.35 for the
  whole stretch, which is exactly R3.1's holder, so the holder column
  re-uses it.
- The tapper columns interpolate round 2's "very active" (×1.75 →
  ×2.05, 61–62 min) and "half uptime" (86 min) on ln M. Across that range
  the total fits T ≈ 102 − 66 · ln M̄ min, where M̄ is the stretch's
  geometric-mean M. Above ×2 the area chain flattens the gain, so the 10/s
  column is a range.
- The check-in columns are unchanged: no Concentration.

The scratch model isn't committed, so **none of this is verified**. The
harness's greedy run stalls in zone-1/area-5 at 349 min, which is a
harness artefact. Phase B decides.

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

- **Against 0006 §11:** the 8/s tapper is at about 1 h (62–65 min), and
  10/s is a little under. "Most players" (the 10-minute check-in) sit at
  1.7–2.2 h, which the operator already accepted. The holder sits between
  them, at about 1.5 h.
- **A mixed player** who taps 8/s for half of each run and holds for the
  rest averages about ×1.5 at base and ×1.65 in run 1: **about 72–76 min**.
- **Idle-only** (visits hours apart) isn't modelled. Each area unlock
  and boss attempt needs a visit until Pathfinder's auto-advance, so its
  time is set by the visit interval more than by the numbers. The
  30-minute check-in stays round 2's unmodelled guess of about 3–3.5 h.
- **The holder doesn't reach 1 h, and that is deliberate.** Holding alone
  at 1 h would need M ≈ ×1.9 at the hold (round 2's sizing). That is
  above the operator's ×1.2–1.5 guide, and the 8/s tapper on top would
  then be at ×2.6–2.8 in run 1, more than a zone ahead at full nodes.
  This is R3.5 Q1.

## R3.3 The §16.4 run-time discrepancy, reconciled

**Cause: round 2's stat-sensitivity table was computed at 2.0 s a round,
a stale round-1 time constant, not the 2.5 s of §2.2.** The per-area
table (§3) used 2.5 s, which is why it matched the sim.

The check, against the real core: re-running each sensitivity cell
through `estimateAdventure` (2,000 runs, the scenario's seed) and
re-pricing its mean rounds at 2.0 s a round reproduces every one of
round 2's ten run times within 2 s:

| Cell (area / all stats) | Sim at 2.5 s/round | Same rounds at 2.0 s | Round 2's table |
| ----------------------- | ------------------ | -------------------- | --------------- |
| area-3 / 13, base       | 56%, 188 s         | 157 s                | 59%, 158 s      |
| +3 Str                  | 84%, 170 s         | 143 s                | 85%, 142 s      |
| +3 Agi                  | 79%, 168 s         | 140 s                | 83%, 141 s      |
| +3 Wil                  | 94%, 212 s         | 176 s                | 96%, 175 s      |
| +3 End                  | 81%, 202 s         | 168 s                | 84%, 169 s      |
| area-5 / 18, base       | 13%, 265 s         | 219 s                | 17%, 220 s      |
| +3 Str                  | 91%, 240 s         | 199 s                | 92%, 200 s      |
| +3 Agi                  | 88%, 241 s         | 200 s                | 92%, 200 s      |
| +3 Wil                  | 92%, 275 s         | 228 s                | 92%, 228 s      |
| +3 End                  | 84%, 275 s         | 227 s                | 85%, 228 s      |

- **The sim's times (2.5 s) are the right ones**, and they replace §3's
  sensitivity table. The win rates agree within 4 points at 2,000 runs
  (buildy-boi's 8 points was at 500 runs, ±2–3 points of noise each).
- **The conclusions stand**, since they rank rounds, not seconds: Agility
  and Strength give the shortest runs, and Willpower is best for
  survival.
- **Other ways it could have differed, ruled out:** it isn't wins-only
  against all runs. At area-3/13, won runs average 194 s and lost runs
  181 s, because the fatal fight is long. It isn't round-cap draws
  either: none at either cell.
- **§3's per-area times and §9's pacing aren't affected,** as far as can
  be told. The per-area table matched the sim at 2.5 s, and §9 drew on
  the same per-area model. That is an inference: the scratch model isn't
  committed, so it can't be re-run.
- **A measure for Phase B to report next to the mean:** seconds per
  clear (mean seconds ÷ win rate). At area-5/18 it is 2,103 s against a
  265 s mean, and that is the number that drives a check-in player's pace.

## R3.4 KP per retreat: the concrete resize of 0012 §8

Replaces §8's "KP formula" block, its payout expectations and its
multiplier. It keeps §22's overflow curve (approved in direction) and
§29's boss KP.

```
KP(run n) = round( B(n) · O(t) )  +  first-defeat boss KP (§11's curve)
B(n)      = max(1, floor(1.6^(n − 2)))
O(t)      = 0012 §22's overflow curve: ×1 at retreat-ready, ×1.5 at 1 h idled,
            ×2 at 2.5 h, ×3 at 5.5 h, ×4 at 11 h, ×4.8 at 24 h
round     = half up
```

1. **Base term:** B(n) replaces §8's floor(levelCap / 2), which paid 2 at
   run 1 regardless of effort.
2. **Overflow: §22's time-based curve replaces §8's 2.5 · √(overflow /
   C(n)).** It multiplies B only, and boss KP is never multiplied.
   **Rounding half up, not floor,** so a 1 h push in run 1 shows: B = 1
   × 1.5 rounds to 2. A floor would hide overflow until B ≥ 2 (run 4).
   That is §3's "a long run pays a couple of extra points": +1 for 1 h,
   +2 for 5.5 h and +4 for a day's idle in run 1.
3. **Tree prices: §8's 600-KP, six-page template is retired** (0012 §11:
   trees of "thousands to tens of thousands"). Use §12's fixed price
   ladder as is: root 1 → 15 (53 KP), about 33,000 KP a tree, a
   first-super-upgrade path of 1,181 and a capstone path of about 26,900.
   Run 1's 2–4 KP buys the first level of two to four roots, at 1 KP
   each. That is the "run 2 feels significantly faster" purchase (§4).
4. **Lifetime-KP multiplier: +1% per lifetime KP, additive** (§12's
   Cookie Clicker rule), not §8's +10%. Since B grows ×1.6 a retreat,
   once lifetime KP passes about 150 (retreat 10–11), the multiplier
   itself grows about ×1.4–1.6 a retreat. That is the share of §12's slice
   budget it was meant to carry.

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

The boss schedule follows §11's "target run that clears it": zone z's
boss and roaming boss land in the run that table names.

- **Against the operator's targets:**
  - "About 2 KP" at the first retreat (§3): 2–3. ✓
  - "Sparse over the first few runs, rising later" (§29): 2–3 KP a run
    through retreat 3. ✓
  - "2–3 trees by retreat 15" (§9): 1,900 KP buys one tree's
    first-super-upgrade path (1,181), a second tree's root and T2 (about 265) and a third root. ✓
  - "First capstone about retreat 20" (§13): **retreat 21 typical, 22
    without overflow.** One retreat late.
- **If retreat 20 is firm:** grow B by ×1.65 instead of ×1.6. That gives
  31,400 typical by retreat 20 and 2,660 by retreat 15, with the early
  runs unchanged. Raising B's growth is cleaner than cutting §12's
  prices, because a growth rate can be tuned later and prices are
  something players see.
- **Conflict inside 0012:** §29 says KP "can be spent at once" for an
  immediate boost, and §9 says "every tree purchase needs a retreat to
  take effect". R3.4 works either way, but the two need reconciling
  (R3.5).
- **Needs:** no new save state beyond §28's journey counters. Overflow
  time at the cap is derivable from journey EXP past the cap, but only if
  overflow is measured in EXP. If it is measured in time idled at the
  cap, as §22's table is written, that is a new field (0009).

## R3.5 Open questions (replaces §15)

> **Answered by the operator, 2026-12-14** (0006 §13): the very active
> player taps about 10/s; Q2–Q4 and Q8–Q9 as recommended (a hold counts
> as a tap every 200 ms, so taps during it add nothing); Q5, the hold
> rate becomes upgradable, for Concentration, Practice or both as
> balancing decides; Q6 ×1.6 stands, open to balancing; Q7, KP from a
> boss's first defeat is spendable at once and takes effect in the same
> run; all other KP comes only from retreating.

**Answered by the operator and dropped:** whether tapping above 5/s should
beat holding (yes, momentum; 0006 §12).

1. **Who is 0006 §11's "very active player": the 8/s tapper, or the
   holder?** _Recommend the tapper._ Then the holder runs at about 83–90
   min, inside ×1.2–1.5. Making holding alone hit 1 h needs about ×1.9 at
   the hold, above the guide, and pushes a tapper past one zone ahead
   (R3.2).
2. **Run 1's depth for active players:** the holder ends at zone-2/area-1
   and the 8/s tapper at zone-2/area-2, with the area chain as the brake.
   Is that still "just dipping into zone 2"? _Recommend yes._ It matches
   "being active stretches which areas and bosses the player can beat"
   (0006 §12). If it's too deep, the lever is zone 2's entry λ, not
   Concentration.
3. **The 15/s counting ceiling against "no hard cap".** The curve has no
   cap; the ceiling is on input. _Recommend keeping it_: it binds only on
   scripts and bounds an autoclicker at 1.2 zones ahead. Without it, a
   100/s script gets ×6.0 at full nodes (1.9 zones ahead), and a 1,000/s
   one ×9.4 (2.3 zones).
4. **Renown from a fixed area 5** (§13). _Recommend yes_, unchanged from
   round 2.
5. **B(n) at ×1.6 or ×1.65** (R3.4): the first capstone at retreat 21 or 20. _Recommend ×1.6_ for now and decide after Phase B's KP readout.
   The early runs are the same either way.
6. **0012 §29 "spend KP at once" against §9 "applies next run".**
   _Recommend §29_ (the later decision). It makes run 1's 2–4 KP visible
   at once, which is a better first impression.
7. **Steady Hands (an upgradable hold rate).** If it also speeds up
   Practice's hold, it changes Act I's balance (0003 kept 5/s fixed for
   that reason). _Recommend: it raises only Concentration's hold input_,
   it's a late KP node, and it's capped at 8/s.
8. **The journey gate's numbers** (§14 item 5). Still open: _recommend
   journey AP ≥ 1,000 and journey EXP ≥ 1e13 for retreat 1, then ×10 AP
   and ×1,000 EXP per retreat_. Every modelled persona clears them.
9. **No hold-plus-tap stacking** (R3.1). _Recommend no stacking_; this is
   a small call, and it is listed only so that it isn't decided silently.

## R3.6 Phase B sim needs (the persona stretch harness)

1. **The momentum meter, event-level:** fill +1 a counted click, drain
   with τ, the 15/s counting ceiling, no hold-plus-tap stacking, and the
   ramp from empty at each run start. Not a fixed ×M per run.
2. **Click personas:**
   - hold (5/s)
   - 8/s and 10/s tappers
   - mixed (8/s for half of each run, holding the rest)
   - a 15/s stress persona standing in for a script
   - the 10- and 30-minute check-ins (no clicks)
   - an idle-only persona with visits hours apart

   Fatigue (a duty cycle under 1) is a parameter, not a constant.

3. **Steady and Fervour AP nodes** bought greedily per persona at R3.1's
   prices; a check-in never buys them.
4. **Fix the greedy stall** (zone-1/area-5 at 349 min): character level
   gating entry costs, Research while dead or absent, the 10-completion
   area chain, Discipline and Second Wind from the payback. Report where
   each persona waits and why.
5. **Gear:** either model §5's zone-1 set and item levels, or measure the
   stat-level equivalent. R3.1's depth claims assume +4 levels, and that
   is unverified.
6. **Report R3.2's milestones per persona**, with seconds per clear next
   to the mean run time (R3.3).
7. **Depth and lead, runs 1–5:** the farthest area per persona, and the
   lead in zones (ln of the effective-power ratio over ln 2.6). Pass: a
   human persona ≤ 1.0 zone, the 15/s stress persona ≤ 1.2, with no
   compounding across runs.
8. **KP per retreat, runs 1–5:** R3.4's formula with round-half-up
   overflow.
9. **Seed variance** for the check-ins (§16 item 10) and for the
   tappers' depth.
10. Confirm adventure stat EXP takes Second Wind and not the studying %
    bonuses (§10).

---

# Round 2 (2026-12-14): proposal, not approved

Superseded by round 3 where marked: §3's sensitivity table (R3.3), §5's
Concentration node (R3.1), §8 (R3.1), §9's persona columns (R3.2), §11's
Concentration bullet (R3.1), §12's resize list (R3.4), §15 (R3.5), and
§16 items 5 and 7 (R3.6).

Adventure scaling pass, round 2 (ROADMAP §3). It works back from the
anchors in [0006 §11](../decisions/0006-combat-ap-equipment.md) and folds
in the operator's answers to round 1 (0006 §12, 0012 §29). It covers
zones 1–2 in full, plus a curve sketch for zones 3–10. Every number here
is a proposal. Nothing in it is accepted.

> **Superseded in part, 2026-12-14 (after round 2).** The operator
> refined Concentration in 0006 §12: press-and-hold (5 clicks/s) is the
> baseline active boost (about ×1.2, up to about ×1.5), and **tapping
> faster than the hold rate gives more**, with upgrades raising that
> ceiling. §8's cap at the hold rate no longer holds. Idle stays the
> primary way to play, and this round's pacing (the zone 1 boss on run 1)
> stands for now. **Next:** buildy-boi's sim check (§16), then a round 3
> that resizes Concentration so holding alone gets a very active player
> to about 1 h.

**Settled by the operator since round 1** (0006 §12, 0012 §29), and used
throughout: Concentration is the active lever (§8); Discipline multiplies
the character-EXP payback and the entry cost scales with it (§4.1); the
boss bonus multiplies adventure stat EXP and AP (§6); boss KP follows the
per-zone curve, on top of a base award of at least 1 KP per retreat
(§12); offline is AP for the share, KP for the duration; the AP tree's
shape is deferred; the check-in pace of 1.7–2.2 h stands.

**Offline split (0006 §12, option A).** An AP node unlocks offline
adventure at 15% for 1 h (≈ 150 AP, affordable in run 1). AP levels give
+5% share up to 35% and +1 h up to 4 h. Hermit (KP) adds +15% share, to
50%, and +2 h a level, up to 24 h.

**How the numbers were made.** There are no sim numbers yet. The figures
come from a scratch model (not committed): a JavaScript re-implementation
of `src/lib/adventure/combat.ts` with §2's formula changes, run as seeded
Monte Carlo per area, plus an expected-value progression model from the
adventure unlock to retreat-ready (area unlocks, deaths, AP purchases,
Second Wind, Discipline, gear, Concentration). Every pacing figure is
labelled **analytic, not sim**. §16 lists what the harness has to
confirm.

## 1. Yardsticks

| Quantity                                     | Value                                | Source                                        |
| -------------------------------------------- | ------------------------------------ | --------------------------------------------- |
| Stat EXP for one stat, level n → n+1         | 100 · 1.5ⁿ                           | `balance.yaml` `stats.expBase/expGrowth`      |
| Stat EXP for one stat, 5 → 25                | ≈ 5.05M (≈ 20.2M for all four)       | Σ 100 · 1.5ⁿ, n = 5…24                        |
| Share of that in the last 5 levels (20 → 25) | 87%                                  | same                                          |
| Fully maxed studying                         | ≈ 8.6 stat EXP/s, one stat           | 25 × 2.5 (% upgrades) × 1.375 (crit) / 10 s   |
| 0006 §26's start rate, 2.5× maxed studying   | ≈ 21 stat EXP/s                      |                                               |
| Adventure unlock (stats 5)                   | fast 26 min, 10-min check-in 140 min | `npm run sim`, act-1, 2026-12-14              |
| Research at L4 (well upgraded)               | ≈ 570 × 10^(L−1) × M_char per s      | probe of the sim's fast clicker at the unlock |

M_char is the character-EXP multiplier stack (Discipline, Breakthrough, …).

What this means: holding a steady 3 min per stat level (all four stats)
needs a stat EXP rate of about 2.2 × 1.5^L per second. That is 17/s at
stat 5 and 37,000/s at stat 24. **Adventure's stat EXP rate has to grow
about ×1,000–2,000 over the stretch.** The sources are depth (×5 across
zone 1), kill speed (×2–3 inside an area), Second Wind (×2), the AP tree
(×9), Discipline's share (×2.5) and the boss bonus (×1.5). No single
lever has to be extreme. Concentration (§8) multiplies combat stats, not
stat EXP: it buys depth and kill speed, which raise the rate indirectly.

## 2. Combat formulas and every `adventure.yaml` constant

### 2.1 Changes to the combat core (code changes for buildy-boi)

1. **Speed becomes a ratio against the opponent.** Let x = max(0,
   own speed / opponent speed − 1). The 2nd-action chance is clamp(x / 1),
   and the 3rd-action chance is clamp((x − 1) / 1). Expected actions per
   round are then **clamp(speed ratio, 1, 3)**: twice the enemy's speed
   means two actions a round, three times means three. This keeps
   ITRTG's shape (a chance of a 2nd, then a 3rd action, capped at 3) and
   only swaps the absolute thresholds for ratios.
   - _Why:_ with ITRTG's absolute thresholds (2nd action certain at speed
     500), Agility 25 gives 1.05 expected actions, and Agility 100 gives
     1.2. Agility is close to irrelevant for the whole of adventure. The
     real core with today's constants agrees: one fight at Str/Wil/End
     12 against zone-1/e3 takes 9.9, 9.6 and 9.2 rounds at Agility 5, 25
     and 50.
2. **The damage floor is a share of the attacker's attack**, not a flat
   1: `damage = max(φ · A, A − f · D)`, with f = 0.5 (ITRTG) and
   **φ = 0.1**.
3. **Drop the fixed mitigation term** (1 − D/(D + 200)), or make it
   optional. At run-1 numbers (D ≤ 30) it only trims damage by up to 13%.
   With late-game defense in the thousands, though, it tends to 200/D,
   and fights get longer the bigger the numbers get.
4. **No faster-attacker bonus.** ITRTG's +(speed difference)/2 damage is
   left out for good. Agility already multiplies actions (up to ×3), so
   the bonus would count Agility twice. It's also an absolute difference,
   so it isn't scale-free. At our small numbers it would dominate: a speed
   gap of 20 would add +10 damage, more than a z1e5's whole attack.

**Why these changes matter: scale-freedom.** With them, scaling every
combat number on both sides by k leaves the outcome unchanged: win chance,
rounds and travel time all stay the same. Damage is homogeneous of degree
1, HP scales the same way, and speed only enters as a ratio. So tuning a
zone comes down to choosing one level per enemy (λ, §3). Later
multiplicative layers (gear, the KP exponential stat curve, masteries,
bestiary) feed straight through without retuning the formula. ITRTG's
absolute 500/1500 thresholds and fixed 200 mitigation both break this.

Turn order is unchanged: the faster side acts first, and the player wins
ties.

### 2.2 Proposed `adventure.yaml`

| Key                                | Today | Proposed                                             | Note                                                                 |
| ---------------------------------- | ----- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `combat.stats.attackPerStrength`   | 1     | 1                                                    | 0006 §1                                                              |
| `combat.stats.speedPerAgility`     | 1     | 1                                                    | 0006 §1                                                              |
| `combat.stats.defensePerWillpower` | 1     | 1                                                    | 0006 §1                                                              |
| `combat.stats.hpPerEndurance`      | 5     | 5                                                    | 0006 §1                                                              |
| `combat.damage.defenseFactor`      | 0.5   | 0.5                                                  | ITRTG                                                                |
| `combat.damage.mitigation`         | 200   | **remove** (interim: 1e12, which is effectively off) | §2.1 item 3                                                          |
| `combat.damage.minDamage`          | 1     | **→ `minDamageShare: 0.1`**                          | §2.1 item 2                                                          |
| `combat.speed.secondActionFullAt`  | 500   | **1** (excess speed ratio)                           | §2.1 item 1: 2× the opponent's speed                                 |
| `combat.speed.thirdActionFullAt`   | 1500  | **2** (excess speed ratio)                           | 3× the opponent's speed                                              |
| `combat.roundCap`                  | 100   | **50**                                               | a draw is still a lost run; see below                                |
| `time.secondsPerRound`             | (new) | **2.5**                                              | the knob for the start-of-zone run length                            |
| `time.secondsBetweenFights`        | (new) | **1**                                                | respawn and walk-up                                                  |
| `time.travel.baseSeconds`          | (new) | **45** (per zone in data later)                      |                                                                      |
| `time.travel.maxSpeedRatio`        | (new) | **3**                                                | travel = base / clamp(Agility speed / area's mean enemy speed, 1, 3) |
| `run.fights`                       | 12    | 12                                                   | 0006 §11                                                             |
| `estimate.runs`                    | 500   | 500                                                  | ±2–3 points of win rate; fine for a readout                          |

- **Round cap 50 (125 s of fighting).** Under the floor, a fight that
  needs more than 50 rounds is one the player can't win: for example
  stats 5 against z1e5 does 0.5 damage a hit against 168 HP. Counting the
  draw as a loss is right, and the readout should label it "can't win"
  rather than "risky".
- **Travel** uses the same ratio vocabulary as combat: Agility twice the
  area's average enemy speed halves the trip, and three times cuts it to a
  third (15 s). This is 0006 §11's "Agility also shortens the travel
  cooldown". The ratio uses the area's spawn-weighted mean speed, so the
  displayed time is deterministic.
- **Run time** = travel + Σ over fights (rounds × 2.5 s + 1 s).

## 3. Enemy stat blocks, zones 1–2

Each enemy is one number, **λ** (roughly the stat level it is "matched"
against), times a template:

| Template | HP   | Attack | Defense | Speed |
| -------- | ---- | ------ | ------- | ----- |
| Regular  | 14 λ | 0.75 λ | 0.8 λ   | 0.9 λ |
| Boss     | 28 λ | 0.85 λ | 0.8 λ   | 0.9 λ |

The template is the basic stat block 0006 §11 asks for. It gives
back-and-forth fights at entry, about 4 rounds, falling to 1 round once
the player is strong. Bosses have twice the HP, so they are the run's last
wall.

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

Per area, with every stat at L and no gear (Monte Carlo, 400 runs a
point, analytic, not sim). "10%" and "90%" are the first stat level at
which the area's run win rate reaches them. Run times include travel.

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

- **Against the anchors (0006 §11):**
  - A fresh character (stats 5) wins **0%** of zone-1/area-1 runs and
    beats about 4 of 12 fights: "can beat one or two enemies but not
    finish a run". At 6 it wins about half.
  - Run length in zone-1/area-1: **3.3 min** at the first wins (stats 6),
    2.6 min at 90%, 1.5 min at stats 12 and **1.0 min** at 22. That is
    "3–5 min falling to about a minute". The start sits at the bottom of
    the band; `secondsPerRound: 3` moves it to about 4 min, but lengthens
    the whole stretch by about 10%.
  - **Each area is significantly harder:** +3 to +4 stat levels per area,
    which is ×3.4–5 in stat EXP cost.
  - **The zone jump punishes:** the zone-1 boss clears at about 19, and
    zone-2/area-1 needs about 32, **+13 levels or ×190 in stat EXP**. With
    run 1's cap of 25 plus zone-1 gear (≈ +4), zone-2/area-1 is a **50–65%
    run**: the player can dip in, but can't farm it. Inside zone 2 the
    steps are +3 to +9 levels per area.
- **Every stat matters.** Starting from all stats equal, +3 in one stat
  (_superseded: these run times used 2.0 s a round; R3.3 has the sim's
  2.5 s figures_):

  | Start point    | Base       | +3 Str     | +3 Agi         | +3 Wil         | +3 End     |
  | -------------- | ---------- | ---------- | -------------- | -------------- | ---------- |
  | area-3, all 13 | 59%, 158 s | 85%, 142 s | 83%, **141 s** | **96%**, 175 s | 84%, 169 s |
  | area-5, all 18 | 17%, 220 s | 92%, 200 s | 92%, **200 s** | 92%, 228 s     | 85%, 228 s |

  Agility is now worth about as much as Strength for winning, and it
  gives the shortest runs. Willpower is the strongest for survival, as
  expected from subtractive defense.

## 4. Rewards

### 4.1 Formulas

Each enemy has a reward weight ρ = 1.5^(i−1) × 10^(z−1), where i is its
place in the zone's pool (1–5) and z is the zone. The zone boss is 5 ×
ρ(e5), and the roaming boss 3 × ρ(e5).

| Reward        | Per kill                                                | Paid                              |
| ------------- | ------------------------------------------------------- | --------------------------------- |
| Stat EXP      | **400 × ρ** × M_stat, split by the area's favour (§4.3) | at once; kept on death (0006 §8a) |
| AP            | **1 × ρ** × boss bonus                                  | at run completion; lost on death  |
| Character EXP | **15,000 × ρ** × 10^(L−1) × M_char                      | at run completion; lost on death  |
| Entry cost    | **0.5 ×** the area's expected run reward (12 × mean ρ)  | at the start; forfeited on death  |

- **M_stat** (adventure stat EXP) = Second Wind × AP tree × Discipline^share
  × boss bonus × (later: some KP nodes). **Not** the studying % upgrades
  (0006 §10, §12).
- **AP starts in single digits** (1–5 a kill in zone 1, 25 for the
  boss) and grows ×10 a zone (0006 §10).
- **Entry cost as half the expected reward.** It stays meaningful at
  every level and multiplier, and it puts break-even at a 50% death rate,
  which is 0006 §8b's "edge of strength about breaks even". A clean run
  nets half the reward. Since the reward is fixed per run, slow runs earn
  less per minute (0006 §8b).
- **Character EXP sits about level with Research** at the start:
  zone-1/area-1 nets about 1.3× Research at the first 90% clears. It pays
  about ×60 Research by the end of run 1, from L5, depth and speed. That
  is 0006 §10's "starts about level with Research, then pays far more".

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

The start rate in zone-1/area-1: about 17 stat EXP/s while still dying
(stats 5–6), and about 40/s at the first clean clears. That is **2–5×
maxed studying**, around 0006 §26's 2.5×.

### 4.3 Stat favour per area (placeholder shape)

The favoured stats share 80% of each kill's stat EXP, and the others share
20%. Area 5 gives 25% to each (0006 §10). As a placeholder mapping, every
stat is favoured in two areas:

| Area   | Favours              |
| ------ | -------------------- |
| area-1 | Strength, Endurance  |
| area-2 | Agility, Willpower   |
| area-3 | Strength, Agility    |
| area-4 | Willpower, Endurance |
| area-5 | all four             |

The operator sets these per zone as he designs its enemies.

### 4.4 Spawn weights (placeholder shape only)

| Area   | e1  | e2  | e3  | e4  | e5  | Last fight |
| ------ | --- | --- | --- | --- | --- | ---------- |
| area-1 | 60  | 35  | 5   |     |     |            |
| area-2 | 20  | 45  | 30  | 5   |     |            |
| area-3 |     | 20  | 45  | 30  | 5   |            |
| area-4 |     |     | 20  | 45  | 35  |            |
| area-5 |     |     |     | 30  | 70  | zone boss  |

- **Roaming boss:** a 2% chance per fight once the zone boss is beaten,
  which puts one in about 22% of runs. It never replaces area 5's last
  fight.
- **Bosses on the focus page:** respawn cooldowns of 15 min (zone boss)
  and 30 min (roaming boss), as placeholders.
- Focus thresholds stay as 0006 §8a has them: 10 runs per area, then 25
  per enemy.

## 5. Multipliers on adventure stat EXP in run 1

| Source                        | Proposal                                                                                           | Run 1 end                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------ |
| Second Wind                   | ×2, unchanged                                                                                      | ×2                             |
| AP node `ap-stat-exp`         | **+100% per level**, additive within the node; cost **15 × 1.6ⁿ AP**                               | 7–8 levels, ×8–9               |
| AP node `ap-discipline-share` | **+2.5 points of share per level**, 10 levels (25%); stat EXP × (2^D)^share; cost **40 × 1.9ⁿ AP** | 4–5 levels, ×2.3–2.6 at D10–11 |
| Boss bonus                    | decaying per kill, §6                                                                              | ×1.4–1.8                       |
| **Total**                     |                                                                                                    | **≈ ×50–85**                   |

- Run 1 earns **≈ 2,300 AP** (check-in) to **≈ 3,000 AP** (active: it
  reaches zone 2, §9), and these two nodes take about 2,000. Everything
  else bought with AP in run 1 should total ≤ 300 AP for the check-in
  player: Concentration's node (181 AP for 3 levels, §8; _superseded by
  R3.1's Steady and Fervour, 84–200 AP_), the offline
  unlock and travel speed. The rest of the AP tree is deferred (0006 §12).
- The AP tree survives retreat (0006 §8), so run 2 starts at about ×9 ×
  2.5. That is part of why run 2 is faster (0012 §4).
- **Gear (an assumption; item numbers are round 2):** the zone-1 set,
  equipped (best weapon, best shield, five armour pieces), is worth about
  +3.5 attack, +3.5 defense, +17.5 HP and +3.5 speed at item level 0.
  Each new enemy's items add about +0.7 to each, and item levels add 4%
  each (×5 at 100). Run 1 reaches item levels 0–10, so gear is worth
  about +4 stat levels. Zone-2 items are about 2.5× zone 1's.

## 6. The boss bonus (decaying, after ITRTG's Ultimate Beings)

For boss b with k kills:

```
m_b(k) = Π_{i=1}^{min(k,10)} (1 + (11 − i)/100)
       × 1.01^clamp(k − 10, 0, 90) × 1.001^max(0, k − 100),  capped at ×10
boss bonus = 1 + Σ_b (m_b − 1)
```

- Per boss: m(1) = ×1.10, m(5) = ×1.43, m(10) = ×1.70, m(100) = ×4.2,
  m(1,000) = ×10 (the cap).
- Bonuses **add across bosses** inside the source, and the source
  multiplies with the others. That is the stacking rule in 0006 Open
  questions, applied to ITRTG's per-kill compounding.
- **What it multiplies:** adventure stat EXP and AP from kills (0006 §12,
  option B). Not character EXP, not combat power.
- It **persists across retreats**, like the bestiary, since it is a
  kill-count record.
- Across 20 bosses the cap is ×181 (1 + 20 × 9). A typical player maybe reaches ×20–40
  by zone 10. The sim sizes this against the bestiary's ×6.2.

## 7. Per-zone step factors, and the character-EXP and AP curves

| Factor                                 | Within a zone                         | Zone to zone (same slot)           |
| -------------------------------------- | ------------------------------------- | ---------------------------------- |
| Rewards (stat EXP, AP, character EXP)  | ×1.5 per enemy slot                   | **×10** (0006 §8b ballpark kept)   |
| Character EXP and entry cost, by level |                                       | ×10 per character level (0006 §8b) |
| Enemy λ, zone 1                        | ×1.35–1.5 per slot (×3.75 e1→e5)      |                                    |
| Enemy λ, zone 2                        | ×1.15–1.17 per slot (×1.8 e1→e5)      | zone-1/e1 → zone-2/e1 ×5.6         |
| Enemy λ, zones 3+ (sketch, §11)        | ×1.8 e1→e5                            | ×2.6                               |
| Player stat levels needed to clear     | +3–4 per area (zone 1), +3–9 (zone 2) | +13 at the zone-1 → zone-2 jump    |

- **Why rewards ×10 a zone but enemies only ×2.6–5.6:** enemy λ is in
  combat units, which are linear in stats in run 1. Rewards are in stat
  EXP, which is exponential (×1.5 per level). +13 stat levels at the zone
  jump is ×190 in stat EXP, so the "much bigger, punishing jump" is real
  in the currency the player feels.
- **Character-EXP curve:** reward per run = 15,000 × Σρ × 10^(L−1) ×
  M_char, and the cost is half the expected reward. In run 1, zone-1/area-1
  at L4 pays about 2.2e8 × M_char per run, and zone-1/area-5 at L5 about
  1.1e10 × M_char.
- **AP curve:** 1 × Σρ per run. Zone-1 runs pay 15–75 AP, zone 2
  150–750, so each zone is ×10.

## 8. Concentration (the active lever)

> **Superseded by R3.1** (momentum, no cap at the hold rate).

Clicking or holding in the adventure view while a run is going fills a
meter, and the meter multiplies the player's combat stats (0006 §12).

```
on each click or hold tick:   c ← min(c + 1, c_max)
between clicks:               c decays as c · e^(−Δt / τ)
combat multiplier:            M = 1 + β · c / c_max     (attack, defense, speed)

τ     = 3 s
c_max = 5 · τ = 15          the steady state of a 5/s hold (0003)
β     = 0.75 base; AP node "Concentration" +0.1 per level
```

- **Steady state at r clicks/s:** c = min(r · τ, c_max), so
  **M = 1 + β · min(r / 5, 1)**. Faster clicking gives a bigger
  multiplier up to the hold rate, and holding reaches the cap.

  | Clicks/s         | 1     | 2     | 3     | 5 (hold) | 10+ (autoclicker) |
  | ---------------- | ----- | ----- | ----- | -------- | ----------------- |
  | M, base β 0.75   | ×1.15 | ×1.30 | ×1.45 | ×1.75    | ×1.75             |
  | M, β 1.05 (3 lv) | ×1.21 | ×1.42 | ×1.63 | ×2.05    | ×2.05             |

- **Decay when clicking stops** (from the cap, half-life τ·ln 2 ≈ 2.1 s):
  after 2 s M keeps 51% of its bonus, after 5 s 19%, and after 10 s 4%.
  It is gone well inside one fight, so only a present player gets it. A
  10-minute check-in gets nothing, which keeps that persona's pace
  unchanged.
- **Attack, defense and speed, not HP.** Max HP stays as Endurance sets it,
  so a fading meter never changes current HP mid-fight. By §2's
  scale-freedom, ×M on three of the four stats is roughly "M× stronger".
- **Upgrades:** the AP node "Concentration", +0.1 β per level at **30 ·
  1.8ⁿ AP** (30, 54, 97: 181 AP for 3 levels in run 1, inside §5's ≤ 300
  AP budget). Later, a Vanguard (KP) node can raise β further, and an AP
  or KP node can raise τ and c_max together. That keeps the cap the same
  but slows the decay, which helps tappers who pause.
- **The cost is attention:** clicking in the adventure view means not
  clicking Practice. The model charges that (no Practice character EXP
  during runs), and the payback from runs still covers Discipline and
  Second Wind on time.
- **Autoclickers and mobile.** The cap sits at the hold rate, so an
  autoclicker at any speed equals holding, which keeps 0003's rule that
  clicking can't out-scale the hold rate. On mobile, press-and-hold on the
  adventure view gets the full cap, so touch players aren't behind. A
  background tab gets nothing: browsers throttle timers there, and the
  view has to be open anyway.
- **Readout:** the run estimate shows the win chance both idle and at
  full Concentration, so the player can see what holding buys.
- **Prior art:** ITRTG's active-play bonuses and Cookie Clicker's
  click-driven buffs. What's borrowed is "presence pays, capped"; the
  hold-rate cap is ours (0003).

## 9. Pacing (analytic, not sim)

> **Persona columns superseded by R3.2.** The check-in columns carry over
> unchanged.

Minutes **from the adventure unlock**, seeds 7 and 99. The active
personas start from the fast clicker's state at the unlock, the
check-ins from the 10-minute check-in's (`npm run sim`, act-1).

- **Very active** holds in the adventure view for the whole of every run
  (Concentration at the cap, β 0.75 → 1.05 as it buys 3 node levels),
  decides at every run end, and takes runs it wins at least 70%.
- **Active, half uptime** is a proxy for a player holding about half the
  time: β 0.25 → 0.35 (one level).
- **10-minute check-in** decides only at check-ins. A death sends the
  idle slot back to Research until the next visit (0006 §8a). _Bold_
  takes runs it wins at least 50%, _cautious_ at least 95%. No
  Concentration.

All four include Discipline on the payback with the entry cost scaled
to match, and the boss bonus on stat EXP and AP.

| Milestone                        | Very active | Active, half uptime | Check-in, bold | Check-in, cautious |
| -------------------------------- | ----------- | ------------------- | -------------- | ------------------ |
| First clear, zone-1/area-1       | 2           | 4–10                | 4–33           | 32                 |
| L5                               | 14–15       | 19–26               | 43–53          | 62–63              |
| First clear, zone-1/area-2       | 13–14       | 18–23               | 23–53          | 53                 |
| Second Wind bought               | 22–24       | 29–37               | 52–72          | 83                 |
| First clear, zone-1/area-3       | 23–24       | 29–35               | 43–72          | 72–73              |
| First clear, zone-1/area-4       | 34          | 44–49               | 63–92          | 92                 |
| All four stats at 20             | 36          | 46–52               | 65–94          | 94–95              |
| Zone-1 boss (= zone 2 opens)     | 45–46       | 57–63               | 84–114         | 113–114            |
| Roaming boss, first kill         | not in run  | not in run          | 92–117         | 118 (one seed)     |
| First zone-2/area-1 clear        | 47          | 61–67               | not reached    | not reached        |
| First zone-2/area-2 clear        | 61–62       | 83–90               | not reached    | not reached        |
| **All stats 25 = retreat-ready** | **61–62**   | **83–90**           | **102–130**    | **131–132**        |
| AP earned in the journey         | ≈ 3,000     | ≈ 3,050             | ≈ 2,300        | ≈ 2,300            |

**Against 0006 §11:** very active ≈ 1 h, check-in 1.7–2.2 h. Both hit
the anchors.

**What changed from round 1:**

- Round 1's "cheer" (×1.6 run speed) is gone. Concentration multiplies
  combat stats instead, which buys depth as well as speed. Very active
  drops from 101–103 min (no lever) to 61–62.
- **The active player now reaches zone 2.** At ×2 Concentration, stats
  25 fight like about 50, so zone-2/area-1 (needs about 32) is farmable,
  and its ×10 rewards finish the stats. What stops it going deeper is
  the 10-completion area chain, not power. It skips the zone-1 roaming
  boss (the roaming boss only spawns in zone 1's areas). This sits at the
  edge of "just dipping into zone 2": see §15.
- AP for active players rises from ≈ 2,000 to ≈ 3,000 (zone-2 kills).
- The check-in columns are unchanged: Concentration needs presence, and
  Discipline payback and the boss bonus were already modelled in round 1
  as its recommended options, which the operator chose.
- Even a small Concentration (×1.35) reaches zone-2/area-2. Holding the
  active player to zone 1 would need zone 2 to be harder at the entry,
  or Concentration not to count at the zone jump; neither is proposed.

## 10. Act I numbers

**No Act I number has to change.** The stretch is driven by adventure's
own numbers, the AP nodes, Concentration and the area chain. Second Wind
stays ×2 for 1e13.

- **A code note, not a number.** 0012 §27 routes every stat EXP source
  through `calculateStatGainMultiplierPercent`, which also adds the
  studying % upgrades (up to +150%). 0006 §10 and §12 exclude those from
  adventure, so adventure needs a variant that applies only the
  `statGainMultiplier` effects (Second Wind), or the stretch shrinks by
  about ×2.5.
- If check-ins should sit nearer 2.5 h later, the lever is the
  area-unlock count (10 → 12), not Act I.

## 11. Zones 3–10: curve sketch

Not tuned, just the shape the later passes should hit. E_z is the
effective stat level (stats × every multiplicative layer, Concentration
included for active players) that clears zone z's boss about 90% of the
time. The template stays the same, which §2's scale-freedom allows.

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

- E_z grows ×2.6 a zone. From zone 2 (run 2–3) to zone 10 (run 15) that
  is about ×2,800, or **about ×1.9 in effective power per run**. Linear
  stats give ×3.3 of it (30 → 100); the KP exponential stat curve (r ≈
  6% per stat level above 25, ×80 at stat 100) and gear, bestiary, AP
  nodes and the boss bonus (about ×10 together) give the rest: 3.3 × 80
  × 10 ≈ 2,600.
- (_Superseded by R3.1's lead table: M at 10/s stays ≤ ×2.6, one zone._)
  Concentration's ×2 (more with Vanguard) sits on top for active
  players, so they run about one zone ahead of this table. That is the
  intended active edge; the sim checks that it doesn't compound past one
  zone.
- **Reward ×10 per zone against stat cost ×7.6 per run:** the player
  advances about 0.7 zones per run. The AP stat node and the boss bonus
  must not outgrow the ×1.5-per-run gap they close. The sim watches this
  from run 2.

## 12. Knowledge points per retreat

```
KP(run n) = B(n) · overflow multiplier (0012 §22)  +  first-defeat boss KP (§11 table)
B(n)      = max(1, floor(1.6^(n − 2)))
```

- **B(n)** pays for meeting the retreat requirements (0012 §29): 1, 1, 1,
  2, 4, 6, 10, … It keeps 0012 §12's ×1.6 growth, but starts two runs
  later, so runs 1–3 stay sparse.
- **Overflow multiplies B only.** Boss KP is a one-off for a first kill,
  so idling longer shouldn't raise it.
- **Boss KP adds to B, it never replaces it.** That replaces round 1's
  recommendation.

| Run | B(n) | Boss KP (first defeats, typical)                                  | KP, no overflow | Cumulative |
| --- | ---- | ----------------------------------------------------------------- | --------------- | ---------- |
| 1   | 1    | zone-1 boss 1, plus zone-1 roaming 1 for check-ins (0 for active) | **2–3**         | 2–3        |
| 2   | 1    | zone-2 roaming 1 (+ zone-1 roaming 1 if run 1 skipped it)         | 2–3             | 4–6        |
| 3   | 1    | zone-2 boss 2                                                     | 3               | 7–9        |
| 4   | 2    | zone-3 boss 3 + roaming 2                                         | 7               | 14–16      |
| 5   | 4    | zone-4 boss 4 + roaming 2                                         | 10              | 24–26      |

- **0012 §3's "about 2" now reads as 1 base + 1 zone-1 boss = 2**, or 3
  when a check-in player also catches the zone-1 roaming boss. Both are
  "about 2". An overflow push adds nothing visible in run 1 (×1.5 on a
  base of 1 floors to 1).
- Boss KP totals 108 over the whole of adventure. It matters most in
  runs 3–7 and fades behind B(n) after that (B(15) = 452).
- **What 0012 §8 (round 2, not approved) needs resized** (_superseded by
  R3.4's concrete proposal_):
  - its base term floor(levelCap / 2) pays 2 at run 1; B(n) replaces it
  - its "about 2 KP at the unlock, +2 for a 1.5 h push" and "about 116 KP
    by retreat 15" no longer hold. B(n) gives about 1,200 by retreat 15
    without overflow, plus 108 from bosses
  - its 600-KP tree (1 KP per root level) and +10% per all-time KP were
    sized for 2 KP from run 1. At 2–3 KP in run 1 the roots are fine,
    but the tree's total has to be set against B(n) and §12's curve,
    which sits between §8's 116 and round 4's (0012 §12) 3,832
  - 0012 §12's `floor(2 · 1.6^(n − 1))` is superseded by B(n) if this is
    accepted.

## 13. Renown, resized

0012 §22 sized Renown for run 1 reaching area 23 (+20% compounding per
area beyond it, capped at area 50: ×1.2^27 ≈ ×137). Run 1 now reaches
area 5 (check-in, zone-1 boss) or area 7 (very active, zone-2/area-2),
counting areas as 5 · (z − 1) + a. **Proposal: Renown counts from a fixed
area 5, the zone-1 boss, not from run 1's farthest, at +11.5%
compounding per area, capped at area 50: ×1.115^45 ≈ ×134**, about the
same ceiling as before. A fixed base doesn't penalise an active run 1
for pushing deeper. Run 2 reaching zone-2's boss (area 10) gets ×1.72,
run 3 at area 13–15 ×2.4–3.0, and run 5 at area 20 ×5.1. The ceiling
arrives with zone 10 at about run 15, so Renown grows with the whole
journey rather than maxing early.

## 14. Conflicts

1. **Studying bonuses and adventure** (§10): 0012 §27's "every source
   through `calculateStatGainMultiplierPercent`" against 0006 §10 and §12.
   Recommendation: 0006 wins, and the function gets split.
2. **0012 §8 and §12's KP income** (both not approved) against §12 here:
   see the resize list there.
3. **Renown's base** changes from "run 1's farthest" (0012 §22, approved
   in direction) to a fixed area 5 (§13).
4. **The active player reaches zone-2/area-2 in run 1** (§9), against
   0006 §11's "short of clearing zone 1, or just dipping into zone 2". It
   reads as a dip to me, but it is the operator's call (§15).
5. **Journey gate** (0012 §28; numbers open). Proposal for retreat 1:
   journey AP ≥ 1,000 and journey EXP ≥ 1e13. Every modelled persona
   clears both; a player who skips adventure can't. Then ×10 AP and
   ×1,000 EXP per retreat.

## 15. Still open (operator)

> **Superseded by R3.5.**

1. **Is zone-2/area-2 for a very active run 1 still "just dipping into
   zone 2"?** If not, the fix is zone 2's entry, not Concentration (§9).
2. **Should tapping above 5/s beat holding?** As proposed it can't (0003's
   cap), so holding saturates Concentration. "Faster clicking, bigger
   multiplier" holds only up to 5/s.
3. **Renown from a fixed area 5** rather than run 1's farthest (§13).
4. **B(n)'s growth** (×1.6 from run 3) sets the whole KP budget, and with
   it the tree's size (§12).

## 16. Needs sim verification (buildy-boi, next session)

1. §2.1 behind config: ratio speed, `minDamageShare`, mitigation off,
   round cap 50, and the `time:` block with ratio travel against the
   area's weighted mean enemy speed.
2. A scenario YAML with §3's zone-1 and zone-2 blocks, §4.4's weights and
   §4.1's rewards. **Check §3's per-area 10% and 90% levels and run
   times** against the real core.
3. **Scale-freedom test:** every stat on both sides ×10 leaves win rate
   and rounds unchanged on the same seed.
4. §3's stat-sensitivity table: +3 per stat at area-3/13 and area-5/18.
5. (_Superseded by R3.6 items 1–3._) **Concentration in the harness:** a per-persona hold-uptime parameter
   (1.0 for very active, 0.5 for half, 0 for check-ins), applied as ×M
   to attack, defense and speed, and no Practice clicks during held runs.
   Report §9's milestones for the fast clicker, the holder, the 10-minute
   and the 30-minute check-ins. I expect the 30-minute check-in at about
   3–3.5 h (unmodelled).
6. The stretch sim needs the 10-completion area chain, death → Research
   for absent players, the two AP stat nodes and Concentration's node
   bought greedily, Second Wind and Discipline from the payback, the
   Discipline share, the boss bonus and §5's gear budget.
7. (_Superseded by R3.6 item 7._) **Depth check:** confirm the very active run 1 stops at zone-2/area-2,
   held by the area chain, and that Concentration keeps active players
   about one zone ahead in later runs, not more (§11).
8. KP per run for runs 1–5 (§12) once retreats are in the harness.
9. Adventure stat EXP takes Second Wind only, not the studying %
   bonuses (§10).
10. Seed variance on the check-in persona: one early death costs 10–30
    min, the biggest spread in §9.
