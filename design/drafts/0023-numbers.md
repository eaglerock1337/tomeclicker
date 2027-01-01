> Approved as starting values 2026-12-20 (see [0023 Numbers](../decisions/0023-damage-and-offhands.md#numbers)); retire after the balance pass.

# 0023 starting numbers (gamey-boi draft)

- **Status**: Approved as starting values (operator, 2026-12-20); see the note above.
- **Date**: 2026-12-20
- **For**: [0023](../decisions/0023-damage-and-offhands.md), first PR of the stack
  (numbers plus damage range), and the balance pass that follows.

Everything below assumes the 0023 decisions (operator answers, ideate rounds
1–3). Adventure is fully idle, so the one player model is **idle at fixed
stats**: uniform stat level L (Str = Agi = Wil = End = L), zone 1 hand items at
level 1, and for Hoboken six level-5 pieces (two hand items plus the enemy-1 to
enemy-4 armor, no set bonus). This matches 0017's fixed-stat trial and Codex's
trial. These are scenarios, not a timeline: the Commuter and Jogger items drop
late in zone 1 but are tested at Flatbush too.

## 1. Recommendation

Make kinds small multipliers: **heavy** speed ×0.95, damage ×1.08, ±28%;
**normal** ×1, ×1, ±14%; **light** speed ×1.05, damage ×0.96, ±7%. The
damage multiplier follows one rule, `1 + 0.08 × (width − 14%) / 14%`. That is
+8% for heavy, which is more than the operator's +5% example. At +5% heavy plus
shield only ties light plus shield on survival, so the heavy kind would have no
job. **Follow-up** chance = min(0.60, item base + 0.25 × (r − 1)), where r is
player speed over enemy speed. The item base is 0.25 for an offhand-only weapon
and 0.20 for an either-hand weapon in the off hand. Keep the decided **parry**
(20% for 35%), **shield** (10% deflect, 50% block for 25%, +1 defense) and
**gear ratios** (0.5 offhand, 0.8/0.4 either-hand). Under these numbers the
two-role rule holds in the sim:

- **Heavy plus shield** reaches each zone boundary 0.5 to 1.25 stat levels
  before light plus offhand. It also leads light plus shield, but only by
  0.25 levels, which is one sweep step and at the noise floor.
- **Light plus offhand** clears farmable areas 13–19% faster than heavy plus
  shield.

The shield never wins time per clear. The one cost to watch is that enemy
shield traits cut the gearless first kill at L5 from 85% to 59% (§4.3).

## 2. Formulas

All multipliers, so scaling both sides' stats by k leaves fights unchanged
(gear's flat stats aside, as today).

```
base     = max(0.1 × A, A − 0.5 × D)                        # unchanged combat.ts damage()
hit      = base × (1 + damageBonus) × U(1 − range, 1 + range) # kind of the attacker's main hand
taken    = hit × (1 − absorbed)                              # one defense roll per incoming hit
speed    = (Agi + gear speed) × (1 + gear %) × (1 + speedBonus)  # ordinary speed: actions, follow-ups, phases (0006 §14)
r        = own speed / opponent speed
windows  = max(0, own actions − opponent actions)           # surplus actions this round, 0..2
followUpChance = min(cap, itemBase + slope × max(0, r − 1)), rolled once per window
followUpAttack = (0.5 × Str × attackPerStrength + offhand item attack) × (1 + gear attack %)
followUp = same hit formula with followUpAttack and the main kind, then the target's defense roll
```

With the speed rules (2nd and 3rd action at full chance at r = 2 and r = 3),
the expected windows per round are W(r) = clamp(r − 1, 0, 2). Expected
follow-ups per round are W × chance.

### 2.1 Weapon kinds

| Kind (`TODO(operator):` name)  | speedBonus | range | damageBonus | speed × damage | Zone 1 item       |
| ------------------------------ | ---------: | ----: | ----------: | -------------: | ----------------- |
| heavy                          |      −0.05 |  0.28 |       +0.08 |          1.026 | Sewer Rat main    |
| normal (also unarmed, enemies) |          0 |  0.14 |           0 |          1.000 | Bodega Cat either |
| light                          |      +0.05 |  0.07 |       −0.04 |          1.008 | Commuter main     |

Why these:

- **Speed × damage near 1.** For 1 ≤ r ≤ 3 a fighter's expected actions are
  r, so damage per round scales with speed × damage. Both kinds stay
  within 3% of normal on their own. Heavy sits slightly above, which is what
  lets heavy plus shield win survival. Light makes its time back elsewhere,
  through follow-up windows and shorter prepare/recover phases and rounds
  (`time.ts`: phases fall with r, rounds with raw speed).
- **±5% speed.** With ±10% speed, light plus shield beat heavy plus shield on
  survival at every boundary, and heavy never won its role. With
  no speed modifier, light plus offhand's farming lead fell from 13–19% to
  about 5%.
- **A +8% premium.** I swept the premium at ±5% speed, measuring the 50%/90%
  thresholds for heavy plus shield against light plus shield:

  | Premium (heavy / light) | Flatbush    | Penn boss   | Hoboken  |
  | ----------------------- | ----------- | ----------- | -------- |
  | +5% / −2.5%             | tie (±0.25) | tie (±0.25) | tie      |
  | **+8% / −4%**           | **0.25**    | **0.25**    | **0.25** |
  | +10% / −5%              | 0.25        | 0.25        | 0.5      |

  Cells are the stat levels by which heavy plus shield leads. +8% is the
  smallest premium where heavy plus shield leads.

- **Range** uses the operator's widths. A 14-damage hit gives 10.1–17.9,
  12.0–16.0 and 13.0–15.0. The doc's 6/7–8/7 trial width (±14.3%) also
  works if the operator prefers exact sevenths.

### 2.2 Follow-up chance (itemBase 0.25, slope 0.25, cap 0.60)

| r = player/enemy speed |    1 | 1.25 |  1.5 |    2 |  2.5 |    3 |
| ---------------------- | ---: | ---: | ---: | ---: | ---: | ---: |
| windows per round W    |    0 | 0.25 |  0.5 |    1 |  1.5 |    2 |
| chance per window      | 0.25 | 0.31 | 0.38 | 0.50 | 0.60 | 0.60 |
| follow-ups per round   |    0 | 0.08 | 0.19 | 0.50 | 0.90 | 1.20 |

- **Base 0.25.** Kept low so upgrades that add to the base (the operator's
  plan) have room before the cap. The either-hand base of 0.20 is the same
  80% ratio as its 0.4/0.5 attack.
- **Slope 0.25 per unit of r − 1.** The chance reaches the cap at r = 2.4,
  between the 2nd- and 3rd-action points.
- **Cap 0.60.** It keeps a follow-up a roll, never automatic (round 1).
- **Defense keeps follow-ups situational.** Subtractive defense eats a
  half-Strength hit. At the Penn boss, L20, a follow-up does about 4.5 against
  a main hit's 14.7 (31%). Farming rats at L10 it does 4.0 against 9.0 (45%),
  with r ≈ 3, so nearly every round has two windows. So follow-ups shorten
  farming and do little at the boundary. That is the role split, and it
  needs no extra rule.
- **Enemy follow-ups** (enemies that drop an offhand weapon) use 0.5 × enemy
  attack, the same base, slope and cap, and no item term.

### 2.3 Defenses and gear ratios (point 3)

Confirmed as decided. Removing each effect in turn and re-measuring the 50%
thresholds gives:

| Effect                                  | Avg mitigation | Worth at boundaries |
| --------------------------------------- | -------------: | ------------------: |
| Parry 20% × 35%                         |           7.0% |        0–0.5 levels |
| Parry 20% × 50% (the doc's upper bound) |          10.0% |      +0.25 over 35% |
| Shield bands 10% + 50% × 25%            |          22.5% |      0.5–1.0 levels |
| Shield bands with a 5% deflect          |          17.5% |    0.25 levels less |

Keep 35%: at 50% light plus offhand gains 0.25 levels and the boundary gap
narrows. The shield bands are read as absolute (10% deflect, 50% block,
40% full hit). That is the reading the doc's own 22.5% arithmetic uses. The
other reading (50% of the non-deflected 90%) gives 21.25%. The gear ratios
match round 2: Jogger offhand 0.7 → 0.5, Cat in the off hand 0.8 → 0.4.

## 3. Pacing at fixed stats (simulated)

Seven loadouts were checked: no hand items, and heavy, light and normal mains
each with the shield or the offhand. Heavy plus offhand fell between the two
roles at the boundaries and was second fastest on farms. Normal behaves like a midpoint. Below, H is the Sewer Rat
main, L the Commuter main, S the Influencer shield and O the Jogger offhand.

**Boundaries: first stat level reaching a 50% / 90% clear rate** (0.25-level
steps):

| Loadout                  | Flatbush end |   Penn (boss) | Hoboken entry |
| ------------------------ | -----------: | ------------: | ------------: |
| no hand items, new rules |  7.25 / 9.00 | 21.25 / 21.50 |   28.75 / >30 |
| H + S, legacy rules      |  6.25 / 8.25 | 20.50 / 20.75 | 27.00 / 28.50 |
| **H + S, new rules**     |  6.25 / 7.75 | 19.25 / 19.75 | 25.75 / 27.50 |
| L + S, new rules         |  6.50 / 8.00 | 19.50 / 20.00 | 26.00 / 27.75 |
| **L + O, new rules**     |  6.75 / 8.50 | 20.25 / 20.50 | 27.00 / 28.50 |

The Hoboken row without hand items still wears the four level-5 armor pieces.

**Farmable areas: seconds per successful clear, with every row at 100% wins.**
Time per clear is mean run seconds divided by the win rate, including prepare
and recover (`time.ts`).

| Area, stat level | H + S | L + S | **L + O** | L + O, follow-ups off | L + O vs H + S |
| ---------------- | ----: | ----: | --------: | --------------------: | -------------: |
| Flatbush, 10     |   219 |   232 |   **185** |                   200 |           −16% |
| 7th Ave, 14      |   199 |   193 |   **173** |                   190 |           −13% |
| Midtown, 19      |   182 |   171 |   **148** |                   169 |           −19% |
| Madison Sq, 21   |   226 |   205 |   **187** |                   200 |           −17% |
| Penn, 24         |   225 |   207 |   **190** |                   206 |           −16% |

As a pacing check, the 10 clears that open the next area at Midtown, L19, take
24.7 min with light plus offhand and 30.3 min with heavy plus shield. Follow-ups
account for 7–12% of a clear. Most of the rest of the lead is speed.

**Method.** The sim imports the real `damage`, `actionsThisRound`,
`combatantFromStats`, `runSeconds`, the seeded RNG and the live YAML, and
re-implements only the 0023 additions. Those use their own streams (damage
and defense per side, and follow-ups), so the legacy `combat` and `spawns`
streams stay aligned. With every knob at 0 it matched `resolveFight` on
3,000 of 3,000 seeded fights. Each cell uses 2,000 paired seeds (seed 1 up);
the first-kill rows use 4,000. The threshold steps of 0.25 levels are about
the noise floor. The bandwidth reasoning in §2.1 and §2.2 is analytic; every
table is simulated. The scripts are in
`/tmp/claude-0/s/493531679315/scratchpad/` (`sim0023.ts`, `run*.ts`), outside
Git, so the balance pass should commit a real `npm run sim` version.

### 3.1 Side effects on the gearless opening (Flatbush, 4,000 seeds)

| Rules                                     | L5 first kill | L5 kills | L7 clear |
| ----------------------------------------- | ------------: | -------: | -------: |
| legacy                                    |         84.8% |     1.78 |    53.7% |
| range only (every enemy ±14%)             |         82.5% |     1.74 |    53.6% |
| + enemy kinds (heavy Rat, light Commuter) |         82.5% |     1.73 |    53.6% |
| + enemy traits (Influencer shield)        |         59.3% |     1.44 |    47.6% |
| same with half enemy bands (5/25/25)      |         63.6% |     1.49 |    52.5% |

The range alone is close to neutral, as Codex found. The Rat's heavy premium
barely matters. The Influencer's shield turns a knife-edge L5 fight into a
near-certain loss, so only a Rat opener gives a first kill. Halving its bands
hardly helps, so the fix is the Influencer's stat block (the enemy-curve knob),
not the bands.

## 4. YAML shape

Neutral is 0 everywhere, so a missing block equals legacy. The rules field on
the saved run picks legacy or 0023 at entry, so old runs replay bit-identically
whatever the YAML says.

```yaml
# adventure.yaml, combat:
weaponKinds: # global rules; names are the operator's
  heavy:
    {
      name: 'TODO(operator): heavy kind',
      speedBonus: -0.05,
      range: 0.28,
      damageBonus: 0.08,
      reach: melee
    }
  normal:
    {
      name: 'TODO(operator): normal kind',
      speedBonus: 0,
      range: 0.14,
      damageBonus: 0,
      reach: melee
    }
  light:
    {
      name: 'TODO(operator): light kind',
      speedBonus: 0.05,
      range: 0.07,
      damageBonus: -0.04,
      reach: melee
    }
defaultKind: normal # unarmed players and enemies without a weapon drop
followUp: { strengthShare: 0.5, speedSlope: 0.25, cap: 0.6 } # strengthShare 0 = off
parry: { chance: 0.2, absorb: 0.35 } # chance 0 = off
shield: { deflect: 0.1, block: 0.5, absorb: 0.25 } # both 0 = off; bands absolute

# gear.yaml, per hand piece:
enemy-1: { hand: { slot: main-hand, kind: heavy, base: { attack: 1 }, ... } }
enemy-3:
  {
    hand:
      {
        slot: either-hand,
        kind: normal,
        followUp: 0.20,
        base: { attack: 0.8 },
        offhandShare: 0.5,
        ...
      }
  }
enemy-4: { hand: { slot: off-hand, followUp: 0.25, base: { attack: 0.5 }, ... } }
enemy-5: { hand: { slot: main-hand, kind: light, base: { speed: 1 }, ... } }

# zones.yaml, per enemy, optional overrides only:
traits:
  {
    kind: heavy,
    shield: { deflect: 0.1, block: 0.5, absorb: 0.25 },
    parry: { ... },
    followUp: 0.25
  }
```

- **Rules vs items.** `adventure.yaml` holds rules shared by every item and
  every upgrade target (parry, shield bands, follow-up slope and cap).
  `gear.yaml` holds what an item is: its `kind`, its follow-up base, and an
  `offhandShare` that halves an either-hand item's stats in the off hand.
  `zones.yaml` only overrides. Shield bands can move to the item later if
  shields get distinct bands.
- **Enemies derive from their drop** in `gear.yaml` when no override is set.
  - A main or either-hand weapon gives the enemy the kind's range and
    damageBonus, but not its speedBonus: enemy speed is already authored in
    the stat block.
  - A shield gives the enemy the global shield bands.
  - An off-hand weapon gives parry plus follow-ups at the item's base.
  - A boss (jewelry drop) or an enemy with no `gear.yaml` entry gets
    `defaultKind` and no traits. Today that covers zone 2, apart from what its
    `kind: shield` labels in `zones.yaml` imply.
- **Reach** is recorded on each kind for the later distance design and has
  no effect yet (round 3).

## 5. Conflicts and open questions for the operator

1. **Premium above the +5% example.** At +5% the heavy kind ties light on
   survival. I propose +8% for heavy and −4% for light, so light's narrow
   range averages a little below normal. Is a light penalty acceptable? The
   alternative is a bigger speed bonus, which made light plus shield
   dominant.
2. **First kill without gear** drops from 85% to 59% at L5 because of the
   Influencer's shield trait. 0017 wants "a realistic path to the first kill".
   Accept it, or lower the Influencer's λ or HP in the enemy-curve commit?
3. **Zone 2 gate gets easier.** With six level-5 pieces at the stat-25 cap,
   heavy plus shield clears Hoboken 16.7% of the time (legacy 5.3%), about
   1.25 levels of help. 0017 asks for a "low but real chance". Retune it in the
   enemy-curve pass.
4. **Enemy-4 data disagrees.** `zones.yaml` lists the Jogger's hand drop as a
   shield, but `gear.yaml` makes it an off-hand weapon. I derived from
   `gear.yaml`. The `zones.yaml` label should follow.
5. **Bodega Cat traits.** It drops an either-hand weapon. I gave it the normal
   kind only (no parry or follow-ups). Should it count as an offhand dropper?
6. **Does a deflected main hit open a follow-up window?** The pre-round-1
   wording said "after a landed main hit". The sim let any surplus main
   action roll. I propose deflected (0 damage) means not landed. The effect is
   small.
7. **"Strength attack"** is read as Str × attackPerStrength scaled by gear
   attack percent, without gear flat attack. Say if the percent should be
   excluded too.
8. **Shield band reading:** absolute (22.5%, as the doc computes) rather
   than conditional (21.25%).
9. Still open from 0023: kind names, and the upgrade sources, prices and caps
   for every chance. Should the follow-up cap be raisable too, or only the base?

## 6. Balance pass (2026-12-21)

Operator targets (2026-12-21): the Influencer stays a gear check; the Hoboken
gate is about 10% for a partly levelled zone 1 set and about 1% for a fresh
one; each enemy is harder than the one before; both pairings stay valid.
Sims run on the real code at a249155 plus this pass's data edits. The
scratch harness is not committed.

> The offhand sim behind these numbers was deleted after 0.58.0 (2026-12-28). Git history has it.

### 6.1 Changes

| File                               | Value                                | Before | After |
| ---------------------------------- | ------------------------------------ | -----: | ----: |
| `src/lib/config/zones.yaml`        | zone 2 enemy-1 (Aggressive Pigeon) λ |     18 |  19.6 |
| `tests/sim/offhand-scenarios.yaml` | Hoboken sweep upper bound            |     30 |    32 |

Zone 1 is unchanged, as are every other zone 2 enemy, gear and the 0023
rules. The sweep bound is a sim setting only. Light plus offhand's Hoboken 90%
point moved to 29.5, too close to the old bound of 30.

### 6.2 Zone 2 gate

_Superseded by [0024](../decisions/0024-arsenal-and-item-mastery.md) §4 (operator, 2026-12-22):_ the gate is now a full 7-piece set (5 armor and 2 hands) at +20 refine and mastery 20, under the new item-level model, not "six level-5 pieces". The Pigeon λ of 19.6 stands. The table below is the old-curve evidence and is kept as it was.

The model is `npm run sim -- gear`, zone 2 area 1, all four stats at 25 (the
run-1 cap). The loadout is the heavy main, the shield and four armor pieces
(enemy 1–4), all at level 1 (fresh) or level 5 (partly levelled). The
Pigeon is 60% of Hoboken's spawns, so its λ sets the gate:

| Pigeon λ | Fresh clear | Partly levelled clear | Runs       |
| -------: | ----------: | --------------------: | ---------- |
| 18 (was) |       8.05% |                33.70% | 2,000      |
|     19.0 |       2.75% |                19.75% | 2,000      |
|     19.3 |       1.73% |                 15.8% | 2 × 10,000 |
|     19.5 |       1.14% |                 12.4% | 2 × 10,000 |
| **19.6** |   **0.86%** |             **10.5%** | 3 × 10,000 |
|     20.0 |       0.25% |                 4.90% | 2,000      |

The committed gear sim (2,000 runs, seed 1) reads 0.80% and 9.55%. Before
0023 the gate was 0.6% and 5.4%.

The gate needs a larger multiple between partly levelled and fresh than a
uniform shift can give. Scaling every zone 2 λ by 1.025 reaches 9.8%
partly levelled, but fresh stays at 2.4%, a ratio near 4. Giving zone 2 more
HP (×1.18) reaches about 6. The 0023 rolls (ranges, block and deflect) add
variance per run, and the spawn mix adds more when its enemies differ a lot.
Raising only the most common, weakest enemy narrows that spread, which
restores the ratio near 12 that the legacy rules had.

### 6.3 Enemy curve

Single fight at full HP, uniform stat level L, live 0023 traits, 1,000 seeds.
Each cell gives the first L reaching 50% / 90% wins, in 0.25-level steps.

| Enemy                     |     λ | No gear       | Zone 1 set, L1 | Zone 1 set, L5 |
| ------------------------- | ----: | ------------- | -------------- | -------------- |
| z1 Sewer Rat              |  3.68 | 4 / 4         | 2.25 / 2.5     | 1.75 / 2       |
| z1 TikTok Influencer      | 4.945 | 5.25 / 5.5    | 3.5 / 3.75     | 3 / 3.25       |
| z1 Bodega Cat             | 7.475 | 7.75 / 7.75   | 5.75 / 6       | 5.25 / 5.25    |
| z1 Overzealous Jogger     | 10.35 | 10.75 / 10.75 | 8.5 / 8.75     | 8 / 8.25       |
| z1 Angry Commuter         |  13.8 | 13.75 / 13.75 | 11.5 / 11.75   | 10.75 / 11     |
| z1 Penn boss              | 14.95 | 18.25 / 18.5  | 15.75 / 16     | 15 / 15.25     |
| z2 Aggressive Pigeon, was |    18 | 18.25 / 18.5  | 15.5 / 16      | 15 / 15.25     |
| **z2 Aggressive Pigeon**  |  19.6 | 19.75 / 20    | 17 / 17.5      | 16.5 / 16.75   |
| z2 Fintech Dudebro        |    21 | 22.25 / 22.75 | 19.25 / 19.75  | 18.75 / 19.25  |
| z2 Impatient Conductor    |  24.5 | 24.75 / 25    | 21.75 / 22.25  | 21 / 21.5      |
| z2 Drunken Passenger      |  28.5 | 30 / 30.75    | 26.5 / 27.25   | 26 / 26.5      |
| z2 DoorDash Cyclist       |    33 | 33.25 / 33.75 | 29.75 / 30.25  | 29 / 29.5      |
| z2 Transit Cop (boss)     |    38 | 46.25 / 47    | 41.75 / 42.75  | 41 / 41.75     |

Every enemy now needs more levels than the one before, in every column. At 18
the Pigeon tied the Penn boss (18.25 without gear), so zone 2 opened with no
step. It now opens 1.5 levels above the boss. The sets are the heavy main,
the shield and the enemy 1–4 armor.

### 6.4 The Influencer as a gear check

Single fight at full HP, 4,000 seeds, win %:

| Stats (S/A/W/E) | No gear | Rat weapon L1 | Rat helm L1 | Rat weapon + helm L1 |
| --------------- | ------: | ------------: | ----------: | -------------------: |
| 5/5/5/5         |     0.8 |          89.1 |        41.2 |                100.0 |
| Str 6           |    72.5 |          99.9 |        99.6 |                100.0 |
| Agi 6           |    31.0 |          99.3 |        93.9 |                100.0 |
| Wil 6           |   100.0 |         100.0 |       100.0 |                100.0 |
| End 6           |    32.0 |          99.9 |        92.8 |                100.0 |

Without gear, uniform L crosses 50% at L ≈ 5.2 (5.0: 0.8%, 5.1: 12.8%,
5.2: 52.5%, 5.25: 73%). The fight lasts 20–30 hits a side, so the ranges
average out and the outcome is close to a step. The Rat's weapon alone takes
the L5 fight from 1% to 89%, and with its helm to 100%. One Willpower level
does the same. So the gear check is one Rat drop, or one stat level, which is
a sane level. In a Flatbush run (gear sim) the L5 gearless first kill stays
59%, almost all on Rats: Influencer kills are 26 of about 3,500 Influencer
openings at 10,000 runs, 0.7%.

### 6.5 Heavy plus shield against light plus shield

Eight independent seed bases (1, 10001 … 70001), 1,000 paired runs per
level, 0.25-level sweep. First level reaching 50% / 90%:

| Boundary | Heavy plus shield  | Light plus shield | Heavy leads in |
| -------- | ------------------ | ----------------- | -------------- |
| Flatbush | 6.0–6.25 / 7.75    | 6.25–6.5 / 8.0    | 8 of 8 bases   |
| Penn     | 19.25 / 19.5–19.75 | 19.5 / 20.0       | 8 of 8         |
| Hoboken  | 26.25–26.5 / 27.75 | 27.0 / 28.25      | 8 of 8         |

Paired clear rates at 20,000 runs (SE of the difference ≤ 0.5 points):
Flatbush L6 49.7% against 39.9%, L6.25 53.2% against 49.7%; Penn L19.25 68.9%
against 30.3%, L19.5 90.2% against 56.4%; Hoboken L26.25 51.6% against
32.4%. Heavy plus shield wins survival at every boundary, with high
confidence. The lead in levels is small: 0.25 at Flatbush and Penn and about
0.75 at Hoboken. Flatbush clears plateau between L6 and L7 (50% to 58%)
because a single Bodega Cat (5% of spawns) still ends the run there. 0.95^11
≈ 57% of runs draw no Cat.

### 6.6 Per-tier widening (proposal, not in data)

_Superseded for zones 1 and 2: the operator doubled the split in both (2027-01-01, [0023](../decisions/0023-damage-and-offhands.md))._

Only the zone 1 tier exists, so this is a shape and a starting curve. It
needs a small code change, specified for buildy-boi below.

**Rule.** At tier t, the zone an item or enemy belongs to, a kind's speed
and damage deviations from 1 scale by `kindSplit(t)`. Range stays fixed at
the operator's ±7/14/28%, since wider rolls stop being readable.

```
speed(t)  = 1 + (kind.speed  − 1) × kindSplit(t)
damage(t) = 1 + (kind.damage − 1) × kindSplit(t)
```

Hypothetical zone 1 with the split widened. 50% survival lead in levels,
then farm time saved by light plus offhand against heavy plus shield (the
sim's five farm cells):

| kindSplit | Heavy speed/damage | H+S over L+O (Flatbush/Penn/Hoboken) | H+S over L+S       | L+O farm lead | Penn L24 s/clear: H+S vs no hand items |
| --------: | ------------------ | ------------------------------------ | ------------------ | ------------- | -------------------------------------- |
|       1.0 | 0.95 / 1.08        | 0.5 / 1.0 / 2.0                      | 0.25 / 0.25 / 0.75 | 7–16%         | 222 vs 232                             |
|       1.5 | 0.925 / 1.12       | 0.75 / 1.25 / 2.0                    | 0.5 / 0.5 / 0.75   | 7–18%         | 225 vs 232                             |
|       2.0 | 0.90 / 1.16        | 0.75 / 1.25 / 2.5                    | 0.5 / 0.5 / 1.25   | 7–20%         | 228 vs 232                             |
|       3.0 | 0.85 / 1.24        | 0.75 / 1.5 / 2.75                    | 0.5 / 0.75 / 1.5   | 9–24%         | **235 vs 232**                         |

Widening keeps both roles and sharpens them. The draft's earlier worry
(±10% speed making light plus shield dominant) does not appear, because the
damage premium widens with it. Above 2 heavy plus shield farms slower than
empty hands. That is a trap, so **cap kindSplit at 2.0**.

Proposed curve over the 10 zones, with a step at the zone 5 turning point:

| Zone            |    1 |    2 |    3 |    4 |    5 |    6 |    7 |    8 |    9 |   10 |
| --------------- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| kindSplit       |  1.0 |  1.1 |  1.2 |  1.3 |  1.5 |  1.6 |  1.7 |  1.8 |  1.9 |  2.0 |
| followUpSoftCap | 0.60 | 0.60 | 0.65 | 0.65 | 0.70 | 0.70 | 0.75 | 0.75 | 0.80 | 0.80 |

**Soft cap.** In zone 1 the cap does almost nothing. Moving it from 0.5 to
0.8 changes the farm leads by at most 0.4 points and no boundary at all,
because follow-ups are 7–12% of a clear. It starts to matter once offhand
bases rise, by tier and through upgrades. The curve keeps about 0.35 of
headroom over the base before diminishing returns. A simpler alternative
needs no table: cap = the item's own followUpBase + 0.35, with upgrades
excluded. Its catch is that the either-hand cap drops to 0.55. Re-verify both
curves with the offhand sim once each tier has gear data.

**Data shape** (`adventure.yaml`, `combat`), with today's numbers as tier 1:

```yaml
weaponKinds: { ... } # unchanged: the tier-1 values, the basis the split scales
tiers: # 0023 per-tier widening; entry t-1 is zone t's gear and enemies
  - { kindSplit: 1.0, followUpSoftCap: 0.6 } # zone 1, identical to today
  - { kindSplit: 1.1, followUpSoftCap: 0.6 }
  # ...
```

**Code change (buildy-boi).**

1. Add an optional `combat.tiers` array to the loader: `kindSplit` ≥ 0 and
   `followUpSoftCap` in (0, 1). A missing array or entry means `kindSplit` 1
   and `followUp.softCap`.
2. Add a pure `kindAt(kind, tier)` that applies the rule above.
3. The player's tier is the main-hand item's zone, by index in zones.yaml
   (`GearItem.zone`). Unarmed uses tier 1.
4. An enemy's tier is its zone.
5. Put `softCap` on `WeaponOffhand`, from the off-hand item's tier (or the
   enemy's zone). `followUpChance` reads it there and falls back to
   `followUp.softCap`.
6. Add the soft cap to the win-estimate cache key.
7. Zone 1 values equal today's, so replays stay bit-identical and no rules
   bump is needed.
8. Tests: tier 1 equals absent tiers, the tier 2 multipliers, and an enemy at
   tier 2.
