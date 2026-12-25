# Area difficulty ramp for New York (draft)

**Approved by the operator and built, 2026-12-25.** The ruling, and what was
built, are in [0006 §8c](../decisions/0006-combat-ap-equipment.md), which wins
over this draft. Numbers are still tuned in `zones.yaml`.

Gamey-boi, 2026-12-25. Builds on
[0006](../decisions/0006-combat-ap-equipment.md) §8a and the
[slot bonus draft](auto-farm-and-slot-mastery.md) §2.

**(S)** simulated, **(D)** derived, **(J)** judgment. Hours count from the adventure unlock. Pairs are
active / passive.

## 1. Decisions

| #   | Question                         | Recommendation                                                                                                        |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Your 1.2–1.25 per area, stacked? | **No, it's a wall.** Even at 1.15, nobody beats the boss in 14 h. Win chance falls too steeply for it                 |
| 2   | What then?                       | **Enemy levels: level = area number, +5% to all four combat stats a level**, on stronger late enemies                 |
| 3   | How much harder is it in total?  | The enemies that decide a run end up **12–44% stronger** than today, mostly near your 1.2–1.25                        |
| 4   | Do harder areas pay more?        | **Stat EXP ×1.3 a level.** AP, character EXP and entry costs stay. Without it the boss takes 8.0 / 10.1 h             |
| 5   | The boss?                        | Level 5, like its area. Penn Station becomes the one long climb                                                       |
| 6   | The roaming boss?                | The level of the area it turns up in                                                                                  |
| 7   | Ship first                       | The scaling, and "level N" beside the enemy's name in the fight. The bestiary part can wait                           |
| 8   | **Yours to rule**                | The passive boss lands at **5.7 h, past your 3–5 h**. Accept it, or take the softer version in §3 (5.5 h, still over) |
| 9   | **Yours to rule**                | Areas 2–4 get real but **short** climbs (5–12 min), not the 35 / 66 min of area 1. Full-length ones don't fit in 5 h  |

```yaml
# zones.yaml, zone-1 (the prototype's shape)
ramp: { perArea: 1.05, statExpPerArea: 1.3, stats: [maxHp, attack, defense, speed] }
```

| Level 1 strength (λ) | Enemies 1–3 | Overzealous Jogger | Angry Commuter | Zone boss    | Roaming boss |
| -------------------- | ----------- | ------------------ | -------------- | ------------ | ------------ |
| Today → proposed     | unchanged   | 10.35 → 12.3       | 13.8 → 14      | 14.95 → 14.2 | 13.8 → 13.2  |

Enemies 4 and 5 and the zone boss never appear in area 1, so **area 1 doesn't change**. The only
difference there is a slightly weaker roaming boss, once it roams.

## 2. Why it feels easy now

**Your 97% reproduces.** I read "zone 2" as area 2: 10 wins open the next _area_, while zone 2 needs a
boss kill and is closed. After 10 idled wins in area 1 the sim's player has stats around 11.5, a few
worn pieces, and **99–100%** at 7th Avenue. Fewer stats or one piece less would explain your 97% (J).

The same player, idling the unlock wins and then moving on, today (S):

| Opens  | Hour        | Win chance | Same stats, no gear | Strongest enemy (λ) |
| ------ | ----------- | ---------- | ------------------- | ------------------- |
| Area 1 | 0           | 0%         | 0%                  | 7.5                 |
| Area 2 | 1.29 / 1.77 | 100%       | 67%                 | 10.35               |
| Area 3 | 1.87 / 2.43 | 100%       | 68% / 57%           | 13.8                |
| Area 4 | 2.60 / 3.10 | 100%       | 21% / 9%            | 13.8                |
| Area 5 | 3.52 / 3.88 | 100%       | 0%                  | 13.8, boss 14.95    |

The climb to 75% takes 35 / 66 min in area 1 (passive includes research to level 5 first) and **0 min in every other area**.

- **Enemies do rise already**: the average one is 33%, 42%, 35% and 16% stronger per area (D).
- **The strongest enemy decides a run, and it stops rising after area 3.** One you can't beat ends the
  run, even at 5% of fights: 46% of runs meet it (D).
- **Stat levels are the main thing outrunning them.** Given the new stats but the gear from the last
  opening, area 2 is already 64% and areas 3–5 are 99–100%. With new gear but old stats it is 0% at
  area 2, about 25% at area 3, 39–96% at area 4 and 2–17% at area 5 (S, swapped by hand).
- **Gear is second**: it adds 20–23% attack, and area 5 would be 0% without it.
- **The 10 unlock wins** are where those stats come from: stats go 5 → 11.5 before area 2 opens.
- **Not the cause:** the slot bonus (0.1 h or less) and entry costs (0.1–0.2 h of research in run 1).
  AP helps through its stat EXP upgrades; I didn't separate that out.

## 3. The multipliers compared

Run 1, slot bonus included, the "idle the wins, then move on" player (S, 8 seeds, stopped at 14 h).
If a new area shows under 10% they go back and train.

**Win chance on arrival:**

| Per area               | Area 2 | Area 3    | Area 4    | Area 5 | Boss        | Retreat 1       |
| ---------------------- | ------ | --------- | --------- | ------ | ----------- | --------------- |
| 1.0 (today)            | 100%   | 100%      | 100%      | 100%   | 3.6 / 4.0 h | 4.9 / 5.8 h     |
| 1.15, all stats        | 69%    | 41% / 14% | 0%        | 0%     | never       | never           |
| 1.2, all stats         | 57%    | 5% / 3%   | 0%        | –      | never       | never           |
| 1.25, all stats        | 52%    | 2%        | 0%        | –      | never       | never           |
| 1.3, all stats         | 40%    | 1%        | 0%        | –      | never       | never           |
| 1.15, HP + attack      | 85%    | 55% / 42% | 1%        | 0%     | never       | 10.3 / 13.8 h   |
| 1.2, HP + attack       | 73%    | 27% / 11% | 0%        | 0%     | never       | never           |
| 1.25, HP + attack      | 60%    | 7% / 5%   | 0%        | –      | never       | never           |
| 1.3, HP + attack       | 55%    | 4% / 3%   | 0%        | –      | never       | never           |
| **Recommended levels** | 61%    | 69% / 31% | 35% / 27% | 0%     | 4.9 / 5.7 h | **5.8 / 6.9 h** |

"Never" is within 14 h; "–" means the area didn't open. Area 5's chance is the whole run. The boss
**alone** at full HP is 100% on arrival today and at the recommended levels, and 0% at 1.15: eleven
fights first are what make Penn Station hard.

- **Why it's a wall:** four steps of 1.25 is ×2.4, while stats stop at 25 in run 1. The boss would be
  stronger than everything in zone 2 except its boss.
- **HP + attack** only delays the wall. All four stats is better: the damage formula keeps a fight the
  same when both sides grow together (0006 §9a), so a level means the same thing everywhere.
- **Making 1.2 work** means cutting enemies 4 and 5 to about enemy 3's strength. Then areas 2–4 are
  back to 99–100% and all the difficulty lands on area 5 (S). The small step avoids that.
- **A flat ×1.2 on areas 2–5** gives 57%, 62% / 56%, 17% / 7% and 0%, but the boss takes 7.0 / 8.6 h.

**Time to 75% after an area opens, and the runs it takes:**

| Player             | Area 1      | Area 2    | Area 3    | Area 4  | Area 5  |
| ------------------ | ----------- | --------- | --------- | ------- | ------- |
| Today              | 35 / 66 min | 0         | 0         | 0       | 0       |
| Recommended        | 35 / 66 min | 7 / 8 min | 5 / 11    | 12 / 12 | 58 / 54 |
| Runs fought (lost) | 7 (6)       | 2 (1)     | 1–2 (0–1) | 2 (1)   | 2 (1–2) |

The rise isn't perfectly even: active players take 7 minutes in area 2 and 5 in area 3.

**Boss and retreats** (S; run 1 from the unlock, runs 2 and 3 from theirs, KP set C):

|             | Boss, run 1 | Retreat 1 | Retreat 2 | Retreat 3 |
| ----------- | ----------- | --------- | --------- | --------- |
| Today       | 3.6 / 4.0   | 4.9 / 5.8 | 3.1 / 3.9 | 4.4 / 5.0 |
| Recommended | 4.9 / 5.7   | 5.8 / 6.9 | 3.1 / 3.7 | 3.3 / 3.8 |

- From the very start of the game, retreat 1 is 6.4 / 8.8 h, against 5.5 / 7.7 h today.
- A **cautious** player, who waits for 80% before entering, beats the boss at 5.2 / 6.0 h.
- The gear sim, where EXP is never short, agrees: boss 3.2 / 3.3 → 4.7 / 4.8 h.
- **Softer version:** Commuter 13.7 and boss 14 give 4.8 / 5.5 h, but areas 3 and 4 shrink to 0–11
  min. Getting passive under 5 h needs easier late areas or more stat EXP, and both flatten the climbs.
- **No dead end, but gear now matters.** Without any gear, stats 25 win 7% at Penn Station (100%
  today). Area 4 is still 100%, so stats can always reach the retreat's 25.

## 4. Enemy levels

- **Strength = level 1 strength × 1.05^(level − 1).** Level = area number, 1 to 5. Prior art: NGU Idle's
  tower, where [each floor is 1.05× stronger](../reference/ngu-idle.md).
- **It replaces rather than stacks where it can.** The enemy mix per area stays, because it says who you
  meet. The zone boss's level 1
  strength goes _down_, so its level supplies the rest. The Jogger's goes up, or area 2 would stay easy.
- **Zone 2** carries on: its first area is level 6. Its level 1 strengths must then be set lower.
- **Retreats:** areas 2–5 still open at 100% in runs 2 and 3 (S), so the ramp only shapes run 1. Adding
  a level per retreat would fix that, but it slows the later runs you want shorter. Leave it out for now (J).
- **Bestiary:** show the stats at the lowest level it appears at, plus "+5% a level". The Jogger is
  never met at level 1. A picker over the levels in open areas can come later. The full sheet's stat EXP
  changes with level too, so it needs the same note.
- **Saved: nothing.** The level comes from the area, and a run already saves its area.

## 5. Side effects

| Area                | What happens                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Win-chance estimate | Uses the same area data, so it follows. Its cache lives in memory only, so nothing goes stale after an update                 |
| Mastery EXP         | Uses the kill's base stat EXP, so it also rises ×1.3 a level (×2.9 in area 5). Item level still caps it. Included in the sims |
| Bestiary stats      | **Would be wrong if ignored**: records read the level 1 numbers, not the area's                                               |
| AP gates (0012 §30) | Still met, but with less to spare: 3,400 / 14,700 / 34,500 AP against 1,000 / 5,000 / 15,000. Were 5,300 / 25,000 / 77,000    |
| Stat and EXP gates  | Met in every seed, runs 1–3                                                                                                   |
| Zone 2 gate         | About the same: 5.96 → 5.95 h and 6.45 → 6.13 h in the gear sim                                                               |

- **"About a fifth" for the AP gates no longer holds**: they'd be 29–43%. Rule on that with the retreat.
- **Runs in progress must keep the old numbers.** A saved run is replayed from its seed, so new enemies
  could turn a paid win into a loss. Four tests that pin old saves fail with the new numbers. Build it as
  a new combat rules version (`SavedRun.rules`, an existing field) that keeps the old strengths for older runs.

**Players in the middle of zone 1** (S, today's player scaled down to each win chance). Unlocks, wins and boss kills all stay.

| Today shows | Area 2 | Area 3 | Area 4 | Area 5 |
| ----------- | ------ | ------ | ------ | ------ |
| 80% there   | 54%    | 5%     | 0%     | 0%     |
| 97% there   | 54%    | 13%    | 0%     | 0%     |

That is a harsh drop: someone at 80% in area 4 goes to 0%. The area before stays at 99–100% for anyone
who has just opened a new one, and pays more stat EXP than it did. I think it's acceptable (J), with a
line in the release notes. The alternative is to apply levels only from the next retreat, which needs a save field.

## 6. Zone 2

The levels put Penn Station's strongest at λ 17.0, with the boss at 17.3. Hoboken's first enemy is 19.6, so
the step into zone 2 shrinks from 31% to 14%. Zone 2 should therefore start higher, measured from a player
who has beaten level 5 and kept farming, not from today's numbers. The lesson from zone 1 carries over: size
each area by its **strongest likely enemy**, and expect 10–20% to be the difference between easy and
impossible. Big jumps belong between zones, where new gear and a higher stat cap can answer them.

## 7. How it was measured, and what wasn't

- The retreat sim (KP set C, 8 seeds) and the gear sim (12 seeds), in a copy of the branch with the slot
  bonus build added. Extra tracking records the win chance when each area opens and when it reaches 75%.
  Those chances come from 150 runs each, so read them as ±8 points. Differences under 0.2 h are noise.
- Without the slot bonus the recommended boss is 5.2 / 5.8 h.
- About 35 shapes were tried by hand. This is a good one, not a proven best.
- **Not tested:** auto-farm with the ramp, runs 2 and 3 for the rejected multipliers, players who are away,
  zone 2 with retreats, and anything on screen.
- Seven unit tests fail with the new numbers: the four old-save ones above, two that pin today's
  strengths and stat EXP, and one that expects a gearless stats-25 player to beat the boss.
