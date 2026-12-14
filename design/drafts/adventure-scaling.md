# gamey-boi round 1 — proposal, not approved

Adventure scaling pass, round 1 (ROADMAP §3). It works back from the
anchors in [0006 §11](../decisions/0006-combat-ap-equipment.md) and covers
zones 1–2 in full, plus a curve sketch for zones 3–10. Every number here is
a proposal. Nothing in it is accepted.

**How the numbers were made.** There are no sim numbers yet:
buildy-boi's adventure harness is being built in parallel. The figures come
from a scratch model (not committed) with two parts:

- a JavaScript re-implementation of `src/lib/adventure/combat.ts` with
  the formula changes proposed in §2, run as seeded Monte Carlo per area
- an expected-value progression model of the stretch from the adventure
  unlock to retreat-ready. It covers area unlocks, deaths, AP purchases,
  Second Wind, Discipline and gear.

Every pacing figure is labelled **analytic, not sim**. §11 lists what the
harness has to confirm.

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
lever has to be extreme.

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
- **Every stat matters.** Starting from all stats equal, +3 in one stat:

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
  × boss bonus × (later: KP). **Not** the studying % upgrades (0006 §10).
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

- Run 1 earns **≈ 2,000–2,300 AP**, and these two nodes take about
  2,000. Everything else bought with AP in run 1 should total ≤ 300 AP:
  the active and passive branches (0006 §10), the offline unlock and
  travel speed. If those cost more, the stat path needs to get cheaper to
  match.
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
- **What it multiplies (recommendation):** adventure stat EXP and AP from
  kills. Not character EXP, not combat power. Queued as Q3.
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
| Enemy λ, zones 3+ (sketch, §9)         | ×1.8 e1→e5                            | ×2.6                               |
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

## 8. Pacing (analytic, not sim)

Minutes **from the adventure unlock**. Ranges are 2–3 seeds. The model
assumes the fast clicker's state at the unlock for the active player, and
the 10-minute check-in's for the casual player (`npm run sim`, act-1).

- **Active, v1** chooses at every run end, restarts at once after a
  death, and takes a run only if it wins at least 70%. Its Practice
  clicking only adds character EXP.
- **Active + cheer** is the same, plus the active lever proposed in Q1
  (×1.6 run speed while clicking or holding).
- **10-minute check-in** decides only at check-ins. A death sends the
  idle slot back to Research until the next visit (0006 §8a).
  - _bold_ takes runs it wins at least 50%.
  - _cautious_ takes runs it wins at least 95%.

| Milestone                        | Active, v1                          | Active + cheer (Q1) | Check-in, bold | Check-in, cautious |
| -------------------------------- | ----------------------------------- | ------------------- | -------------- | ------------------ |
| First clear, zone-1/area-1       | 11–18                               | 7–11                | 4–33           | 32                 |
| L5                               | 22–30                               | 16–20               | 43–53          | 62                 |
| First clear, zone-1/area-2       | 29–34                               | 18–21               | 23–53          | 53                 |
| Second Wind bought               | 34–41                               | 23–27               | 52–72          | 83                 |
| First clear, zone-1/area-3       | 44–50                               | 27–31               | 43–72          | 72                 |
| First clear, zone-1/area-4       | 60–65                               | 38–41               | 63–92          | 92                 |
| All four stats at 20             | 62–68                               | 39–42               | 65–94          | 94                 |
| Zone-1 boss (= zone 2 opens)     | 79–85                               | 49–53               | 84–114         | 113                |
| Roaming boss, first kill         | 84–103                              | 60–64               | 92–117         | 118                |
| First zone-2/area-1 clear        | not reached; 50–65% runs at the cap | same                | same           | same               |
| **All stats 25 = retreat-ready** | **101–103**                         | **60–64**           | **102–130**    | **131–132**        |
| AP earned in the journey         | ≈ 2,000                             | ≈ 2,000             | ≈ 2,300        | ≈ 2,300            |

Against 0006 §11:

- **Most players (check-in): 1.7–2.2 h.** That is inside "2–3 h",
  at the lower end. The 10-completion area chain sets it: each area takes
  about 20 min at 10-minute check-ins, roughly two visits per area.
- **Very active: 1.7 h in v1, about 1 h with the cheer lever.** **This
  is the main finding.** v1 combat is fully idle, so the active player's
  only edge is decision latency and the character EXP from clicking. That
  makes active barely faster than a 10-minute check-in, about ×1.2, while
  the anchors want ×2–3. The gap needs an active lever (Q1).
- **Run 1 ends short of clearing zone 1, or just dipping into zone 2:**
  yes. The zone-1 boss falls 10–20 min before retreat-ready. Zone 2 opens,
  but zone-2/area-1 is a coin flip at the cap, so the player dips in
  without farming it. Boss KP in run 1 is 0–2 (§10, Q4).
- The stat EXP rate (active, v1) grows from 17/s (minute 3) to 196/s
  (21), 1,380/s (41), 4,000/s (60) and 16,000/s (91): **×950**, as §1
  required.

## 9. Act I numbers

**No Act I number has to change.** The stretch is driven by adventure's
own numbers, the AP nodes and the area chain. Second Wind stays ×2 for
1e13.

Two related notes:

- **A code note, not a number.** 0012 §27 says every stat EXP source goes
  through `calculateStatGainMultiplierPercent`. That function also adds
  the studying % upgrades (reading comprehension, study mastery: up to
  +150%), which 0006 §10 excludes from adventure. Adventure needs a
  variant that applies only the `statGainMultiplier` effects (Second
  Wind), or the stretch shrinks by about ×2.5.
- **If the operator wants check-ins nearer 2.5 h,** the lever is the
  area-unlock count (10 → 12), not Act I. It lengthens both personas by
  about 15%.

## 10. Zones 3–10: curve sketch

Not tuned, just the shape the later passes should hit. E_z is the
effective stat level (stats × every multiplicative layer) that clears zone
z's boss about 90% of the time. The template stays the same, which §2's
scale-freedom allows.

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

- E_z grows ×2.6 a zone (a non-special zone's base; the ×1.3 for special
  bosses doesn't carry forward). From zone 2 (run 2–3) to zone 10 (run 15)
  that is about ×2,800, or **about ×1.9 in effective power per run**.
  Linear stats give only ×3.3 of it (30 → 100). The rest comes from the
  compounding sources, which is the intent in 0006 Open questions:
  - the KP exponential stat curve: roughly r ≈ 6% per stat level above 25
    gives ×80 at stat 100
  - gear (about ×2.5 base per zone, times item level up to ×5), the
    bestiary (×6.2, adventure only), AP nodes and the boss bonus: together
    about ×10 more
  - 3.3 × 80 × 10 ≈ 2,600, close to the ×2,800 needed
- **Reward ×10 per zone against stat cost ×7.6 per run:** the player
  advances about 0.7 zones per run, about ×5 in rewards per run. The
  ×1.5-per-run gap is what the compounding multipliers close. Reward
  depth alone doesn't overshoot, which answers 0006 §10's caution, but
  the AP stat node and the boss bonus must not outgrow that gap. The sim
  watches this from run 2.
- **Boss KP** (Q4): zone boss z KP, roaming ⌈z/2⌉, special zones ×2.
  That is 108 KP across adventure, and 0–2 in run 1.

## 11. Conflicts

1. **KP at the first retreat.** 0012 §3 says about 2 KP. 0012 §8's
   formula (round 2, not approved) adds floor(levelCap/2) = 2 as a base
   award, and §29's boss KP adds 0–2 more, about 4 in all. Recommendation:
   boss KP replaces the base award (base 0, overflow stays), so run 1 pays
   0–2 plus overflow.
2. **Studying bonuses and adventure** (§9): 0012 §27's "every source
   through `calculateStatGainMultiplierPercent`" against 0006 §10's "the
   'from studying' upgrades are not on that list". Recommendation: 0006
   §10 wins, and the function gets split.
3. **Entry cost scaling.** 0006 §8b scales cost and reward by 10^(L−1)
   only. This draft also multiplies both by the character-EXP multipliers
   (Discipline and the rest), through cost = 0.5 × expected reward.
   Otherwise Discipline (×768 at L5) makes the cost trivial, and death
   stops mattering. Q2.
4. **The 1 h active anchor can't be met by a fully idle v1** (§8). Q1.
5. **Renown** (0012 §22) was sized for run 1 reaching area 23. Run 1 now
   reaches area 5, or 6 with the dip. Renown's +20% per area beyond the
   previous farthest still works, but its cap and size are for round 2.
6. **Journey gate** (0012 §28; numbers open). Proposal for retreat 1:
   journey AP ≥ 1,000 and journey EXP ≥ 1e13. Every modelled persona
   clears both, but a player who skips adventure can't. Then ×10 AP and
   ×1000 EXP per retreat.

## 12. Queued questions for the operator

**Q1. An active lever for v1 adventure?** The model puts a very active
player at about 1.7 h and a 10-minute check-in at about 2 h, because v1
combat is fully idle.

- (A) Accept about 1.5–1.7 h for active players in v1, and close the gap
  when the Unleash buffs land.
- (B) **"Cheer": while the player is clicking or holding Practice during
  a run, the run clock runs faster, up to ×1.6 at the hold rate (5/s).**
  The cap sits at the hold rate so tapping can't out-scale holding (0003).
  This builds on OUTLINE's "adventure runs at the same time as practicing
  (this encourages active gameplay)".
- (C) Pull a minimal Unleash forward into v1: one buff, one cooldown.

**Recommendation: B.** It is small, has no new UI, and puts active at
about 1 h.

**Q2. Does Discipline (and the other character-EXP multipliers) apply to
adventure's character EXP payback, and does the entry cost follow it?**

- (A) Both scale: cost = 0.5 × expected reward.
- (B) The reward scales and the cost doesn't, so the cost is trivial
  after L4.
- (C) Neither scales, so the payback falls behind clicking.

**Recommendation: A.**

**Q3. What the boss bonus multiplies** (0006 §9a leaves it to
gamey-boi; confirming the call):

- (A) Global.
- (B) **Adventure kill rewards: stat EXP and AP.**
- (C) Combat power.

**Recommendation: B.** A global bonus would stack with the KP global and
flatten Act I. Combat power would make the difficulty curve circular.

**Q4. Boss KP per zone:** zone boss z KP and roaming ⌈z/2⌉, special zones
×2, 108 in all (§10).

- (A) As proposed.
- (B) Flat 1 per boss, with zone 10 ×2: about 22 in all.
- (C) Doubling per zone (1, 2, 4, …): a 1,000+ total, which is too much
  for a ~600-KP tree.

**Recommendation: A**, with the tree costs re-sized in round 2.

**Q5. Offline adventure split** (0006 §9a: both AP and KP add):

- (A) **AP buys the share, KP buys the duration.** An AP node unlocks
  offline at 15% for 1 h (≈ 150 AP, affordable in run 1). AP levels give
  +5% share up to 35% and +1 h up to 4 h. Hermit (KP) adds +15% share,
  to 50%, and +2 h a level, up to 24 h.
- (B) All from KP: nothing offline until after the first retreat.
- (C) All from AP: 24 h within a few runs.

**Recommendation: A.** Run 1 can idle overnight a little, and the long
durations stay a prestige reward.

**Q6. Shape of the AP tree.** This round only needs the stat path: two
nodes taking about 2,000 of run 1's 2,000–2,300 AP.

- (A) Stat path first: the two nodes plus a few cheap active and passive
  nodes (≤ 300 AP in run 1).
- (B) An AD-style split where active and passive are exclusive at a fork,
  which halves the stat path's budget.
- (C) A flat list.

**Recommendation: A for run 1**, with the active/passive fork deeper in
the tree, after the stat path. Under (B), the stat nodes' costs have to
halve.

**Q7. Check-in pacing target:** 1.7–2.2 h now.

- (A) Accept it.
- (B) Raise the area-unlock count from 10 to 12, giving about 2.0–2.5 h
  but slowing active players too.

**Recommendation: A.**

## 13. For buildy-boi's harness to verify next

1. Implement §2.1 behind config:
   - ratio speed
   - `minDamageShare`
   - mitigation off
   - round cap 50
   - the `time:` block, including ratio travel against the area's
     weighted mean enemy speed
2. A scenario YAML with §3's zone-1 and zone-2 blocks, §4.4's weights and
   §4.1's rewards. **Check the per-area 10% and 90% levels and run times
   in §3's table** against the real core. My numbers come from a JS
   re-implementation, so this catches drift.
3. **Scale-freedom test:** multiply every stat on both sides by 10 and
   assert that the win rate and rounds are unchanged with the same seed.
4. The stat-sensitivity table in §3: +3 per stat at area-3/13 and
   area-5/18.
5. **The stretch sim** from the adventure-unlock checkpoint for the fast
   clicker, the holder, the 10-minute check-in and the 30-minute
   check-in. It needs:
   - the 10-completion area chain, and death → Research for absent
     players
   - the two AP nodes, bought greedily
   - Second Wind and Discipline bought from the payback
   - the Discipline share
   - the boss bonus
   - the §5 gear budget

   Report §8's milestones. The 30-minute check-in is unmodelled here, and
   I expect it at about 3–3.5 h.

6. Adventure stat EXP takes Second Wind only, not the studying % bonuses
   (§9).
7. Seed variance on the check-in persona: one early death costs 10–30
   min, which is the biggest spread in §8.
