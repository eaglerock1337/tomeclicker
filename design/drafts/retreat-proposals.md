# Retreat and knowledge proposal rounds

Historical calculations for [0012](../decisions/0012-retreat-and-knowledge.md).
Only values adopted in the operator responses there are decisions.

### 7. Numbers: gamey-boi's proposal (2026-12-12, not yet approved)

Every number here is an estimate; no simulator existed yet
([0014](../decisions/0014-balance-simulator.md)).

#### The blocker: the level cost curve

- Level cost grows **1000× per level** (`LEVEL_COST_MULTIPLIER`,
  `constants/game.ts`; 0002 kept it "for now"). Income grows about **10× per
  level** (0002 round 2). So each new level takes about **100× longer**. Time
  to reach level L scales as 100^(L−1) / M, where M is permanent power.
- Keeping the frontier, the new part of each run, at constant length needs
  **M ×100 per retreat**, about 10³⁰ over 15 retreats.

Permanent power proposed so far falls far short:

| Source                              | Rough cap                      |
| ----------------------------------- | ------------------------------ |
| Bestiary (0007)                     | 5.7×                           |
| AD-style achievements (5 rows, ~50) | ~13×                           |
| 15 KP of tree                       | ~10²–10³                       |
| Gear mastery                        | unknown                        |
| **Total**                           | ~10⁴–10⁵, about 2× per retreat |

Proposed fix: above level 5, cut level cost growth to about **20× per
level**, or price higher levels in something other than EXP.

**Operator's direction (2026-12-12)**: training slows to a crawl, and
adventure drives leveling past that point. That is "price higher levels in
something other than EXP", applied as "training EXP alone stalls". The curve
still needs sizing with the simulator.

#### The tree: about 22 KP, ~15 affordable by level 20

| Row      | Nodes                       | Cost   | Examples (illustrative)                      |
| -------- | --------------------------- | ------ | -------------------------------------------- |
| 1        | 4                           | 1 each | ×2 Act I EXP, ×2 AP, ×2 stat EXP, ×1.5 drops |
| 2        | 2 forks, pick one from each | 2 each | active vs idle; combat vs mastery            |
| 3        | 3, needs 2 of row 1         | 3 each | stronger versions                            |
| Capstone | 1                           | 5      | waits for depth-scaled KP                    |

- Row 1 completes by retreat 4, the forks by retreat 8, and 2 of the 3
  row-3 nodes by retreat 14.
- **Spent KP still counts toward all-time KP.** Respec is free and applies
  at the next retreat (AD behaviour unverified). The level and stat caps rise
  automatically, not as tree nodes.

#### Retreat-count milestone ladder

Rule: a milestone only skips content that already takes **under ~2
minutes** at the player's current power.

| Retreats | Effect                                                                        |
| -------- | ----------------------------------------------------------------------------- |
| 1        | Upgrades and Study open from the start; Knowledge (and Achievements) unlock   |
| 2        | Act I upgrade autobuyer; Meditation unlocks                                   |
| 3        | Passive clicking (~2 clicks/s), which starts retiring Practice                |
| 4        | Start with all stats at 1, adventure unlocked                                 |
| 5        | **Start at L2** (operator's example)                                          |
| 6        | Auto-repeat in cleared zones                                                  |
| 7        | Stats start at 5                                                              |
| 8        | Start at L3; level-up autobuyer                                               |
| 10       | Start at L4; Practice retired; auto-train stats to (cap − 10)                 |
| 12       | Items mastered to 100 are auto-found in cleared zones (eases re-finding gear) |
| 15       | Start at L5; all of run 1 is skipped                                          |

#### Run lengths (active play; the frontier part is assumed)

| Run | Level cap | Replay  | Frontier | Total  |
| --- | --------- | ------- | -------- | ------ |
| 1   | 5         | 0       | ~3 h     | ~3 h   |
| 5   | 9         | ~25 min | ~1.5 h   | ~2 h   |
| 10  | 14        | ~10 min | ~1.5 h   | ~1.7 h |
| 15  | 19        | ~5 min  | ~1.5 h   | ~1.6 h |

About **25 h of active play to level 20**, or 2–3 weeks of mixed play.

#### When to retreat

- **The preview** shows, before → after: KP and all-time KP; the level and
  stat caps; the next milestone and the next QoL threshold, with its reward
  named; what's kept and lost, including "items are re-found at their saved
  mastery".
- **Soft signal**: "Retreat recommended" lights when the player is at the
  level cap and has gained no new mastery tier for longer than the estimated
  replay time.
- **A flat 1 KP makes retreating at the cap always optimal.** One fix is
  **+1 KP, once, for each zone's first boss kill**, which rewards pushing
  deep and raises the budget to about 25 KP (adopted in §29).

#### Keeping the passive systems apart (superseded by §5's table)

Retreat count drives start state and automation; all-time KP drives QoL and
UI; achievements become Grimoire Legacies–style feats (restricted runs), so
they don't duplicate either track. At 1 KP per retreat the two tracks are
the same number, but they diverge once KP scales with depth.

### 8. Tree pages and KP formula: gamey-boi round 2 (2026-12-12, not yet approved)

Supersedes §7's ~22-KP tree if accepted. Unsimulated.

**Layout: six play-style pages**, with the four physical stats placed inside
the two combat pages (Intelligence and Wisdom wait for magic). Rejected: one
page per stat, because retreat needs every stat at the cap (a stat isn't a
specialization), Int and Wis are locked until Act III, and a loadout changes
only at retreat so a page should describe a kind of run.

| Page       | Theme                    | Root (level 1)  | Capstone                          |
| ---------- | ------------------------ | --------------- | --------------------------------- |
| Scholar    | EXP and active training  | ×10 all EXP     | Practice clicks train lowest stat |
| Hermit     | Idle and offline         | ×5 idle EXP     | Two idle actions at once          |
| Vanguard   | Offence (Str, Agi)       | ×3 damage       | Every attack hits two enemies     |
| Bulwark    | Defence (Wil, End), idle | ×3 HP / defence | Losing no longer sends you back   |
| Collector  | Drops, items, bestiary   | ×2 drop rate    | Last run's items start owned      |
| Pathfinder | AP and retreat economy   | ×2 AP           | Auto-advance to hardest winnable  |

The template is the same on every page:

| Tier     | Nodes | Levels | KP per level |
| -------- | ----- | ------ | ------------ |
| Root     | 1     | 10     | 1            |
| T2       | 3     | 10     | 1            |
| T3       | 2     | 5      | 3            |
| T4       | 1     | 3      | 5            |
| Capstone | 1     | 1      | 15           |

A page costs 100 KP to fill, its cheapest path to the capstone 25 KP; six
pages total 600 KP.

- Pathfinder holds the **AP keep** node: Supply Cache, 2% of AP kept per
  level, up to 20%.
- Act III adds a second row of pages, Arcanist and Mystic, plus the element
  and alignment schools (could mirror tier 6's one-element, one-alignment
  restriction).
- **Tome gates should use all-time KP thresholds, not KP spends**, so free
  respec stays clean.

**The KP formula:**

```
KP(run n) = floor(levelCap / 2) + floor(2.5 · sqrt(overflow / C(n)))
C(n)      = stat EXP needed to cap every unlocked stat this run
```

- Normalizing by C(n) makes overflow reward time pushed, not run depth. A
  square root suits overflow better than Cookie Clicker's cube root, because
  overflow grows roughly linearly with time.
- Expected payouts: about 2 KP at the unlock, +2 for a 1.5 h push, +3 for an
  overnight idle.
- A typical player has **about 116 KP by retreat 15, about 20% of the tree**:
  all six roots by retreat 2–3, the first capstone around retreat 6, about
  four capstones by retreat 15 (about three at 30 KP each).
- **Global multiplier: +10% per all-time KP, additive** (about ×12.6 at
  retreat 15), on EXP, stat EXP and AP, not combat stats. Cookie Clicker's
  +1% works only because prestige levels run into the millions; here it
  would give about ×2.2.
- Neither the tree nor the multiplier fixes the level-cost curve (§7).

**Needs new save state.** `StatsManager.addStatExp` rejects stat EXP once a
stat is capped, so overflow needs a new per-run field (0009,
SAVE-MIGRATIONS.md).

**Conflicts raised:** the base award scales with the level cap, against the
"flat early KP" non-goal (a flat 2 gives about 60 KP by retreat 15); the
Hermit capstone breaks OUTLINE's "one idle action at a time"; Bulwark nodes
soften 0006 §8a's death penalty; OUTLINE's "KP from AP" and "respec may
cost" are stale; how the KP, achievement and bestiary multipliers stack
(gamey-boi suggested three separate multiplied terms).

### 10. Gamey-boi round 3: scaling tree and the level curve (2026-12-12, not yet approved)

Unsimulated; the frontier table was worked partly by hand and the scratch
script doesn't reproduce it exactly.

**Node costs scale geometrically**: `cost(tier, level) = round(b · g^(level − 1))`.

| Tier       | Nodes per page       | Levels | b   | g    | Per node |
| ---------- | -------------------- | ------ | --- | ---- | -------- |
| Root       | 1                    | 10     | 1   | 1.35 | 53       |
| T2         | 2 (active / passive) | 5      | 3   | 1.5  | 39       |
| T3         | 2 (active / passive) | 3      | 12  | 1.8  | 73       |
| Final node | 1                    | 1      | 40  | n/a  | 40       |

- A page costs about **317 KP to fill**, its cheapest path to the final node
  **56 KP**; all six about 1,900. Each page forks into an **active and a
  passive branch**; the pairs are Scholar/Hermit, Vanguard/Bulwark,
  Collector/Pathfinder.

**KP income grows ×1.25 per retreat** (r = overflow stat EXP ÷ stat EXP
needed to cap this run):

```
with overflow:     KP(n) = floor(2 · 1.25^(levelCap − 5) · (1 + 0.5 · sqrt(r)))
without overflow:  KP(n) = floor(2 · 1.25^(levelCap − 5))
```

A typical player, with overflow and a 1.5 h push:

| Retreat | Cumulative KP | What they own                                         |
| ------- | ------------- | ----------------------------------------------------- |
| 1       | 2             | Main root L2                                          |
| 5       | 21            | Main root L6, second root L3                          |
| 10      | 92            | **First final node**                                  |
| 12      | 153           | **Second final node**                                 |
| 15      | 315           | Two pages to their final node, a third started (~16%) |

Without overflow: 212 KP by retreat 15, final nodes at about retreats 11 and 14. A 25-KP final node moves the first one to about retreat 8.

**The level curve.** Each level costs ×1000 more against about ×10 more
income, so steady run lengths need permanent power ×100^(retreats): about
1e28 by retreat 15. Every flat source together gives about 1e7 (the passive
×(1 + 0.1·K), a maxed Scholar root, gear, achievements, bestiary). **No flat
multiplier closes the gap; the fix has to change the cost growth itself.**

**Proposal, Hindsight:** a passive effect of all-time KP (K). Above level 5,
cost growth per level becomes ×1000 ÷ min(30, 1 + 2K), reaching its ÷30 floor
at about K = 15, around retreat 5. Levels 1–5 are untouched.

| Retreat                                     | 3    | 5    | 10    | 15    |
| ------------------------------------------- | ---- | ---- | ----- | ----- |
| Frontier length vs run 1, without Hindsight | ×170 | ×3e5 | ×1e13 | ×1e21 |
| Frontier length vs run 1, with Hindsight    | ×1.4 | ×0.4 | ×0.6  | ×2.9  |

- **Prodigy** (Scholar, active T2) adds up to a further ÷1.2.
- Alternative: change `LEVEL_COST_MULTIPLIER` above level 5 in data and keep
  the KP passive flat. Either way the 1000× and 10× constants can't both stay.

**Operator responses (2026-12-12):**

- **Keep the capstone**: a god-tier upgrade at the very end of a tree.
- **The end of each tree is expensive**: **4–5 super-powerful upgrades** to
  choose from, and **buying all of them unlocks the capstone**.
- **A KP upgrade page** (or category) holds item upgrades such as the
  higher-level drop chance (0006 §5).

**Conflicts:** KP growth contradicts the "flat early KP" non-goal (§9 asks
for growth, so the non-goal went); Muscle Memory (Collector, re-found items
at up to 50% of ceiling) softens 0006 §5's level reset (dropped in §11).

### 12. Gamey-boi round 4: AD-scale tree and the slice budget (2026-12-12, not yet approved)

Unsimulated; staffy re-checked the KP sums, the ÷5 floor at K ≈ 624 and a
slice product of ≈ ×100.

**Fixed prices in YAML, as in AD Time Studies.** The prices were generated
from `round(b · g^(level − 1))`, but the game reads fixed numbers.

| Tier           | Nodes                | Levels | Prices                                | Node total |
| -------------- | -------------------- | ------ | ------------------------------------- | ---------- |
| Root           | 1                    | 10     | 1 → 15                                | 53         |
| T2             | 2 (active / passive) | 10     | 5 → 53                                | 212 each   |
| T3             | 2 (active / passive) | 10     | 25 → 265                              | 1,065 each |
| T4             | 2 (active / passive) | 5      | 150 → 759                             | 1,978 each |
| Super-upgrades | 5                    | 1      | 1,000 / 1,500 / 2,000 / 3,000 / 4,000 | 11,500     |
| Capstone       | 1                    | 1      | 15,000                                | 15,000     |

- **A tree costs about 33,000 KP**, all six about 200,000. The cheapest path
  to the first super-upgrade is 1,181 KP, to the capstone about 26,900.
- Two super-upgrades hang off each T4, and the fifth needs both T4s, so the
  capstone needs both play styles.
- **The Items page** (a seventh page, no capstone, about 7,000 KP; folded
  into Collector by §13): Drop Level (5 levels at 10 / 40 / 150 / 600 /
  2,500 KP, max drop level 2 to 6), Jewelry Drop Chance, Appraisal (item
  EXP), Focus share (75% to 90%).
- **Item EXP modes:** Focus (one item takes 75%, the rest split 25%) or
  Even. An item at its ceiling passes its share on.

**KP income:** `KP(n) = floor(2 · 1.6^(n − 1))`, multiplied with overflow by
(1 + 0.5 · √r), about ×1.47 for a typical player. Early retreats pay 2, 3, 5,
8, 13 KP.

- **All-time KP gives +1% per KP, additive** (Cookie Clicker's rule): ×4.6 at
  retreat 10, ×39 at retreat 15.
- **Hindsight:** above level 5, cost growth is ×1000 ÷ min(5, (1 + K)^0.25),
  reaching its **÷5 floor (×200)** at about retreat 12.

| Retreat | Cumulative KP (no overflow / typical) | Specialist owns                          |
| ------- | ------------------------------------- | ---------------------------------------- |
| 5       | 31 / 44                               | Main root L7, main T2 L1, second root L4 |
| 10      | 359 / 529                             | Main T3 L5, second T2 maxed              |
| 14      | 2,391 / 3,520                         | **First super-upgrade**                  |
| 15      | 3,832 / 5,638                         | About 12% of the six trees               |

Beyond retreat 15, without overflow: all five super-upgrades in one tree at
about retreat 18, **first capstone at about retreat 20** (Act III), every
tree complete at about retreat 24 unless KP growth slows for Act III.

**Slice budget per retreat, steady state:**

| System                                               | Share of the ×100 per retreat |
| ---------------------------------------------------- | ----------------------------- |
| Hindsight (÷5)                                       | ×5                            |
| All-time KP multiplier                               | ×1.6                          |
| Tree nodes                                           | ×1.5                          |
| Gear (needs base stats to rise by zone)              | ×2                            |
| Jewelry                                              | ×1.25                         |
| Bestiary (0007)                                      | ×1.12                         |
| Achievements                                         | ×1.2                          |
| **Stats and zones** (new: deeper zones pay more EXP) | ×2.5                          |
| **Product**                                          | **≈ ×100**                    |

Early on, Hindsight and the KP multiplier are small, so the cheap roots and
first achievements carry them; run 2's frontier is about ×2 run 1's. Without
the stats-and-zones slice the product is about ×40: Hindsight would need a
÷12 floor, or runs would grow about ×2.5 per retreat.

### 14. Gamey-boi round 5: overflow, no-Hindsight budget, capstone limit (2026-12-12, not yet approved)

**Overflow options** (r = overflow stat EXP ÷ stat EXP needed to cap this run):

| Option                         | How it works                                | Save field |
| ------------------------------ | ------------------------------------------- | ---------- |
| A. None                        | KP depends on retreat number only           | No         |
| **B. Capped KP multiplier**    | ×min(2, 1 + 0.5·√r)                         | Yes (0009) |
| C. Head start for the next run | Banked stat EXP to start the next run       | Yes        |
| D. Spill into item EXP         | Stat EXP past the cap levels equipped items | No         |

Recommendation: B, optionally with D. B mostly pays for **offline time**: an
active player still gains more by retreating (the next run pays ×1.6), but an
overnight idle gives about ×1.76.

**The budget without Hindsight.** At round-4 sizes the other systems give
only about **×20 per retreat** (staffy re-checked). Two ways to close it:

- **Make four systems steeper**: KP multiplier ×2.17, tree nodes ×1.95, gear
  ×3.1, zones ×4.5 per retreat. Fragile, because overshoots compound.
- **Change the data**: set `LEVEL_COST_MULTIPLIER` to **200 above level 5**
  (100 for slack), keeping 1000 for levels 1–5 so run 1 is unchanged. Same
  end state as Hindsight's floor, in data (hard rule 3). Hindsight stays in
  reserve for fine-tuning.

**What "stats and zones" means:** each retreat raises the level cap by 1 and
the stat cap by 5, so the run ends about one area deeper. If deeper areas
pay much more EXP and AP, part of the ×100 comes from the reward table, not
from a permanent bonus.

**Capstone limit: one per active/passive pair**, at most three (Scholar or
Hermit; Vanguard or Bulwark; Collector or Pathfinder), modelled on AD's
121/122/123. A late or Act III unlock lets one pair hold both (the
TomeClicker version of Space Theorems).

**Collector takes the item upgrades** (§13): Appraisal and Focus share in its
active T2; Drop Level in its active T3 (10 / 40 / 150 / 600 / 2,500 KP, max
drop level 2 to 6); Jewelry Drop Chance in its passive T2.

### 16. Gamey-boi round 6: overflow stories, earning Hindsight, capstone slots (2026-12-12, not yet approved)

**Overflow in plain terms.** Overflow is stat EXP that training keeps earning
after every stat is at its cap. **B**: it raises the next retreat's KP, up to
double. **D**: it levels equipped gear during this run.

- Retreats the moment it unlocks: nothing extra under either.
- One more active hour at the cap: B about +40% KP (active players still
  retreat, since the next run pays more); D gear catches up, can push deeper.
- Idles 8 h overnight: B about +75% KP; D gear fills in the first hour, the
  rest does nothing.
- Away all weekend: B maxes at ×2 after about 14 h (the screen can say "KP
  bonus maxed"); D nothing past full gear.
- **B** is the idle player's KP lever; one saved number per run and a 0009
  migration. **D** needs no new field, but the gear it levels resets at
  retreat, and it devalues fight-earned item EXP and Collector's item nodes.
- **Recommendation: B.** Add D only if item leveling feels slow.

**Earning Hindsight.** Rejected: (a) all-time KP (saturates erratically,
double-dips with the KP bonus); (b) one level per retreat (no agency,
duplicates milestones); (c) an idle "Reflect" action (takes the single idle
slot, a chore). **Recommendation (d), one Hindsight level per area ever
completed** (permanent, can't outrun progress), replaced by meditation in §17.

| Areas ever completed | 0     | 10   | 20   | 23 (end of run 1) | 30 (about retreat 5) |
| -------------------- | ----- | ---- | ---- | ----------------- | -------------------- |
| Cost growth above L5 | ×1000 | ×585 | ×342 | ×292              | **×200 (floor)**     |

- Formula `×1000 ÷ 5^(min(H, 30) / 30)`. It maxes at 30 areas because the
  other systems are still weak mid game; spreading it over all 50 areas
  would leave those runs about ×12 longer.
- At the floor, Hindsight's ×5 times the other systems' ×20 gives about ×100
  per retreat.

**Capstone slots: one to start.** Extra slots come from major story beats,
not KP:

| Slot | Unlocks on                                      | Rough timing |
| ---- | ----------------------------------------------- | ------------ |
| 2    | First level-20 quest cleared (first Tome pages) | Act III      |
| 3    | A mid-Tome milestone (for example tier 6)       | Mid Act III  |
| 4–6  | Late Tome tiers                                 | Endgame      |

Fallback: retreat-count milestones at 25, 35 and 50. This supersedes §14's
pair exclusion.
