# 0012: Retreat and knowledge

- **Status**: Draft. §26–28 shipped (retreat page and level 5 additions in 0.11.0–0.12.0, journey EXP in 0.13.0); the retreat itself and KP are not built
- **Date**: 2026-12-12
- **Scope**: the retreat (prestige) reset, knowledge points (KP), the
  knowledge tree, retreat-count milestones, a Retreat view and a Knowledge
  view, save fields (retreat count, KP earned/spent, tree nodes). Builds on
  [0006](0006-combat-ap-equipment.md) (level caps),
  [0007](0007-bestiary-and-mastery.md) (mastery) and
  [0009](0009-save-migrations.md) (saves).

## Context

OUTLINE sketches a retreat page (KP from progress, quality-of-life unlocks
by retreat count, +1 level cap and +5 stat cap per retreat) and a
knowledge page (a Cookie Clicker–style tech tree, refundable KP). 0006
fixed the cap ladder: run 1 caps at level 5, and 15 retreats reach level 20. The operator set the shape of the system on 2026-12-12.

## Goals / Non-goals

- Goal: retreating feels like progress, never a loss. Mastery carries
  over, and each run is faster than the last.
- Goal: the early game shrinks with each retreat (mechanical
  obsolescence). Repeated runs automate it instead of making the player
  replay it.
- Goal: KP is a meaningful choice early (a few strong picks) and stays
  interesting as costs rise.
- Goal (operator, 2026-12-12, replaces "early KP is flat"): **KP starts
  as a precious few per retreat and scales up over time.**
- Non-goal: achievements (their own doc). The Tomes cost no KP (§4).

## Prior art

- **Cookie Clicker**: heavenly chips are spent on heavenly upgrades, while
  the **prestige level** (all chips ever earned) gives a passive bonus
  whatever you spend. That is the model for "all-time KP earned → QoL,
  KP spent → tree".
- **AD**: Time Studies are a branching tree bought with a prestige
  currency, with respec. Eternity milestones are counted resets that
  automate earlier layers. That is the model for the retreat-count
  ladder.
- **Grimoire** ([reference](../reference/grimoire.md), batch 2): the retire
  screen has a live before/after preview, and Legacies reward mastery with
  QoL and automation.

## Decision

The sections below are the decisions, numbered in the order they were made.
gamey-boi's proposal rounds (§7, §8, §10, §12, §14, §16) moved to the
[Appendix](#appendix-gamey-bois-proposal-rounds) on 2026-12-14, keeping their
numbers. The operator's response sections (§9, §11, §13, §15, §17) say
which parts of each round were taken; a round's numbers count only where a
response or a later section adopts them.

### 1. When retreat becomes available (operator, 2026-12-12)

- **Zones are gated only by difficulty.** No zone has an unlock flag.
- **Training only gets you so far.** Leveling and stat training from
  clicking and studying slow to a crawl, so the player has to adventure to
  reach the run's caps. Training alone can't realistically reach a
  retreat.
- **Retreat unlocks when the player reaches max adventure stats**, meaning
  every stat at the run's stat cap (5 × level cap).
- **Retreating is optional, and the run continues.** After the unlock the
  player can keep going: farming gear, mastering items and zones, and
  building KP (§3). They choose when to retreat.
- Because retreat needs max stats, an accidental early retreat (at zone 1,
  for 1 KP) can't happen. No separate guard is needed beyond a
  confirmation.
- **The first retreat's gate is set in §26** (operator, 2026-12-13): L5 and
  the four physical stats maxed. This narrows "every stat" above.

### 2. What a retreat resets and keeps (operator)

| Reset (back to plain clicking)           | Kept                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| EXP, character level, stats and stat EXP | **Item mastery** (items are re-found at their mastery, 0006) |
| Upgrades, idle actions                   | **Bestiary and zone mastery** (0007)                         |
| Equipped and found gear                  | **Knowledge**: KP earned, KP spent, and tree nodes bought    |
| Zone progress within the run             | **Retreat count**, and the milestones it has unlocked        |
|                                          | Name, settings, journal/story, play time, all-time stats     |

- Each retreat raises the level cap by +1 and the stat cap by +5 (0006),
  unless §7 decides to make that a tree node.
- The kept/reset split is new saved state (`retreatCount`, KP, tree
  nodes), all additive fields (0009). The reset itself is a game action,
  not a save migration.

### 3. Knowledge points (operator, 2026-12-12)

- **A base award per retreat**, plus **overflow**: stat EXP earned beyond
  the stat cap doesn't raise a stat. It stretches the KP the retreat
  will pay instead.
- So KP scales from the start. **A long run pays a couple of extra
  points** and can unlock things sooner. A quick run still pays the base.
- This also fixes the problem gamey-boi found with a flat 1 KP (§7):
  pushing on after the unlock now earns something.
- The exact formula waits on the tree's design (operator, 2026-12-12).
  Overflow only has to **scale KP to fit what the tree costs**. Cookie
  Clicker's heavenly chips are the model for the shape: a couple at first,
  then far more as runs grow. Verified on the Cookie Clicker wiki
  (Ascension page): each ascension grants the cube root of all-time
  cookies baked, in trillions, minus the prestige already held. Each
  prestige level gives +1% CpS, additively. Heavenly chips are earned 1:1
  with prestige levels and spent on permanent upgrades.
- **The first retreat pays about 2 KP** (operator). Still true under §29's
  boss KP (operator, 2026-12-14): run 1 gets through zone 1 and into zone
  2, so 1–2 KP.

KP has two uses at once:

1. **All-time KP earned** gives a **global multiplier**: the more KP ever
   earned, the faster everything runs. Spending KP never lowers it.
2. **Spent KP** buys nodes in the **knowledge tree** (§4).

### 4. The knowledge tree (operator, 2026-12-12)

- A tree of bonuses bought with KP, in the spirit of Cookie Clicker's
  heavenly upgrades and AD's Time Studies.
- **The first node is big enough that run 2 feels significantly faster**,
  for example ×10 to all EXP or ×10 clicking. Later nodes cost more, and
  some cost more than 1 KP.
- **Upgrades don't carry over.** The tree is one of two ways to automate
  them away. The other is retreat-count milestones (§5). For example, a
  node could start each run with some upgrades owned, or unlock an
  autobuyer early.
- **The Tomes don't cost KP** (operator, 2026-12-12). Reading a Tome is a
  Library action done over time. All-time KP may still feed it through an
  upgrade category. This replaces OUTLINE's "KP gates reading the Tomes".

**Structure (operator, 2026-12-12):**

- **About six pages**, each its own tree with **its own root**. Each page
  is a style of play, so the player picks a specialization and the tree is
  a real decision tree. The operator's first idea is **one page per stat**,
  but there may need to be other categories, such as EXP boosts. Gamey-boi
  is drafting options.
- **Magic adds more pages** once it unlocks (Act III).
- **Nodes have levels.** Early nodes cost **1 KP per level** for about
  **10 levels**.
- **Buying the first level of a node unlocks the nodes after it.** After
  that the player chooses where to put further points: deepen this node or
  branch out.
- **Every node on the path needs at least one level** to open what comes
  after it, and deeper nodes cost more KP. Going deep means investing down
  the path, which encourages specialization. A multi-level node needs only
  its first level to count.
- The trees are also how the player gets **special, powerful upgrades**.
- **Respec is always free**, but the player **chooses it before
  retreating**. The new allocation applies from the next run.
- **Late game: saved tree loadouts.** The player saves and loads
  allocations for different kinds of play, applied at the next retreat.

### 5. Retreat-count milestones: QoL and automation (operator, 2026-12-12)

**Quality of life and automation are keyed to retreat count.** This is
what gradually automates away the early game, in the style of AD's
eternity milestones. The operator's example is "after 5 retreats, you
start at level 2". Later milestones start the player with some stats or
skills already in place, and automate upgrades.

**The three passive tracks:**

| Track         | Drives                                                         |
| ------------- | -------------------------------------------------------------- |
| Retreat count | QoL, automation, the starting state (the milestone ladder, §7) |
| All-time KP   | A global speed multiplier                                      |
| Spent KP      | Tree nodes, including optional automation                      |

### 6. The retreat screen

A before/after preview, as in Grimoire and AD (the Cookie Clicker wiki
describes none; [reference](../reference/cookie-clicker.md)):

- what the player keeps and loses
- the KP they'll gain
- the new level and stat caps
- any retreat milestone this retreat reaches

Flavor text frames it in the fiction. The operator writes it; STORY.md
has the first-retreat blurbs.

### 9. Operator responses to §8 (2026-12-12)

- **Play-style pages: yes.** They span different kinds of play, including
  a choice between **active and passive** styles.
- **Node costs scale.** Each further level of a node costs more, and
  deeper nodes cost much more, as in AD's Time Studies. A gentle tree is
  out: the KP economy scales up over time.
- **By retreat 15 the player specializes in about 2–3 trees.** Later
  areas of a tree are gated by cost.
- **KP per retreat should grow over time.** The operator is open on how.
  Gamey-boi's level-cap base is one option.
- **All-time KP gives a steady passive multiplier.** It sits alongside
  the first, cheap nodes that give massive boosts. Together these, plus
  specific nodes, are how the player overcomes the level-cost curve (§7).
- **When KP is spent:** retreating pays KP, the player allocates it, and
  the purchases apply to the next run. Every tree purchase needs a
  retreat to take effect.
  **Reconciled with §29 (operator, 2026-12-14):** KP from a boss's first
  defeat is the one exception: it can be spent at once and takes effect
  in the same run, once per boss. All other KP comes only from
  retreating (0006 §13).
- **The Tomes don't cost KP** (§4).
- **Overflow: undecided.** If it's kept, it needs a save field and a
  migration (0009).

### 11. Operator responses to §10 (2026-12-12)

- **Hindsight: yes in spirit, but milder.** A passive effect of KP lowers
  the level-cost multiplier, but **not as far as ×33**. Closing the ×100
  gap is meant to take **all the systems together**: Hindsight, the KP
  multiplier, tree nodes, gear, jewelry, the bestiary and achievements.
  Each one contributes part of it.
- **KP starts as a precious few and scales up** (the Goals line above).
- **Item EXP: the player either focuses one item, which gets most of the
  EXP, or spreads it evenly.**
- **Muscle Memory is dropped.** Item ceilings never go down, and item
  mastery (drops past 100, 0006 §5) raises the starting level instead.
- **The tree's scale is far bigger than §10:** each tree should reach
  **thousands to tens of thousands of KP**, with costs ballooning the
  way AD's Time Studies do.

**AD Time Studies, read from the source** (`IvarK/AntimatterDimensionsSourceCode`,
2026-12-12; details in [reference](../reference/antimatter-dimensions.md)):

- Each study has a **fixed cost in Time Theorems (TT)**. The 58 priced
  studies run from 1 TT (the first) through 2–15 TT in the early tree,
  then 120–900 TT for the late ones. They total **12,517 TT**, but no one
  owns them all at once: some are mutually exclusive.
- **The ballooning is in the currency, not the study list.** TT are
  bought with antimatter, where each costs ×1e20000 more; with Infinity
  Points, ×1e100 more each; or with Eternity Points, ×2 more each.
- **Exclusive choices**:
  - a "dimension path" split (antimatter, infinity or time)
  - 121/122/123 (active, passive or idle), mutually exclusive unless the
    player has the later Space Theorems
- What this suggests for TomeClicker: keep node prices as modest fixed
  numbers, and let **KP income scale exponentially** with progress. The
  late nodes then cost hundreds to thousands, and a full tree costs tens
  of thousands.

### 13. Operator responses to §12 (2026-12-12)

- **Every tree has a capstone.** The item upgrades (drop level, jewelry
  chance, item EXP) belong to **one of the specialties**, for example
  Collector, not a separate seventh page.
- **The max drop level is a KP purchase.** That lets a player specialize
  in higher-level drops and jewelry.
- **Hindsight is on hold.** The operator prefers that the other systems
  do the scaling. Hindsight stays in reserve as a balancing lever.
- **Capstones are limited**: either only so many at once, or some are
  mutually exclusive (for example active vs passive), as with AD's
  121/122/123.
- **The first capstone is several retreats past the early game**, a
  late-game bonus. About retreat 20 fits.
- **Overflow:** gamey-boi to propose options.

### 15. Operator responses to §14 (2026-12-12)

- **Overflow: leaning B (the capped KP multiplier), D is acceptable.** The
  operator wants a plain-language explanation of what each option means
  in play before deciding.
- **Hindsight is back**, as **a passive that levels up over time**. Open:
  how the player earns Hindsight levels (gamey-boi to propose).
- **Capstones: one at first.** A capstone is very expensive, and holding
  a second needs its own unlock. (This is staffy's reading of "you can
  only buy one capstone ... you need to unlock the ability of having more
  than one"; to confirm.)

### 17. Operator responses to §16 (2026-12-12)

- **Overflow: short and long runs should both pay**, as in NGU Idle, with
  **each run length feeding a different system**. Overflow (B) is one way
  for long runs to pay. What short runs feed is open. NGU's rebirth page
  couldn't be read to verify how NGU does this: the wiki returned
  HTTP 402.
- **Hindsight is a meditation**, the first one, on OUTLINE's focus page.
  It replaces "one level per area completed" (§16).
- **Meditations level like Progress Knight's jobs**
  ([reference](../reference/progress-knight.md)):
  - time fills a bar, and each level needs more EXP
  - **the max level reached before a retreat becomes a multiplier on how
    fast it levels next run** (Progress Knight: 1 + best level ÷ 10)
  - the same model applies later to the other meditations and to spells
- **Hindsight's effect** (lowering level-cost growth toward its floor)
  therefore scales with its meditation level. It needs a design doc of
  its own for meditation, which also takes over the ROADMAP sketch.
- **Extra capstone slots: probably achievements**, or something later.
- **Area pacing (50 areas): to discuss later.**

### 18. Meditation and run length (operator, 2026-12-12)

**Meditation:**

- **It uses an idle-action slot.** **More idle slots come with
  retreat-count QoL milestones** (§5).
- **It fills with time and drains EXP while it runs.** It works like
  training and adventure zones (OUTLINE: adventure zones "spend EXP to
  do"), so the player keeps an EXP reserve charged. Character EXP becomes
  **the fuel for every system**, not just for leveling.
- **The carried-over multiplier uses the best level ever reached**, as in
  Progress Knight. A short run never lowers it.

**What short and long runs are for:**

- **Short runs**: character level, EXP and KP.
- **Long runs**: item training and gear (item EXP, drops, ceilings),
  possibly a separate currency.
- This is the direction behind §17's "each run length feeds a different
  system". Overflow (B) fits it if its payout goes to the long-run side
  (items) rather than KP. Gamey-boi to reconcile.

### 19. Short runs push, long runs farm (operator, 2026-12-12)

This replaces §18's "what short and long runs are for".

- **Short runs push the frontier.** The player advances zone by zone to
  their highest area, then retreats right away. **A bonus or stat keyed to
  the farthest area ever completed** rewards this style.
- **Long runs farm.** The player idles on one zone for gear (drops, item
  EXP, ceilings) and for **KP**. **Overflow (B), the capped KP multiplier,
  is how long runs earn KP.**
- **The long-run currency is KP.** No separate currency.
- **Open**: what the farthest-area reward is. It could be a stat, a
  multiplier or an adventure currency. It's adventure-themed.
- Meditation has its own doc: [0013](0013-meditation.md).

### 20. Two KP strategies, AD-style (operator, 2026-12-12)

- **Fast and slow strategies both earn KP**, like the operator's picture
  of AD's Time Theorems: go fast and earn a lot, or play long. Each
  strategy has **its own KP trees**. Switching strategy means a respec, and
  so a retreat (free respec, §9).
- **Short runs: KP for each area or zone defeated in the run.** For
  example, clearing all 10 zones in one run pays 10 KP straight away. The
  operator's example gives 1 KP per zone. Whether it counts per zone or
  per area, and how it scales, is for gamey-boi.
- **Long runs: overflow KP with diminishing returns.** A long run can
  **double, triple or even quadruple** the run's KP, with each further
  multiple taking much longer. This replaces §14's hard ×2 cap with a soft
  curve.
- The source of "how AD's Time Theorems reward fast vs long play" is the
  operator's recollection. The reference only verifies TT purchase prices
  (×1e20000 per TT for antimatter, ×1e100 for IP, ×2 for EP).

### 21. KP sources and tree themes (operator, 2026-12-12)

- **Trees map to parts of the gameplay**, including an active vs passive
  split. Gamey-boi is to propose themes, for example by game system or by
  play style.
- **Short-run KP is paid at retreat for each zone cleared in the run.**
  Harder content pays more: for example a boss area or zone 10 pays 2 KP,
  and **quests pay even more**. (Superseded by §29: bosses pay on first
  defeat, on a per-zone curve.)
- **Long-run overflow is a soft limit of about ×5**, reached at about
  **one day of idling**. **Once a day is the idle target.** Past that,
  returns are tiny but never zero, so leaving the game running for days
  still pays something.

### 22. Gamey-boi round 7: tree themes, zone KP, Renown, overflow curve (2026-12-12, approved in direction)

**Operator approved the direction (2026-12-12):**

- **Trees: three push trees and three farm trees.** The pairs are Scholar
  / Hermit, Vanguard / Bulwark and Pathfinder / Collector.
- **Renown**, including the name.
- **KP per zone, paid for beating the zone boss.** Zones 1–9 pay 1 KP and
  zone 10 pays ×2. (Superseded by §29's per-zone curve, 2026-12-14.)
- **The overflow curve** as proposed: about ×4.8 at 24 h, plus a small
  tail.
- The numbers themselves stay proposals until the sim checks them.

**Gamey-boi's proposal:**

**Tree themes (option C, recommended).** There are three gameplay pairs,
each with a push tree for short runs and a farm tree for long runs.

| Part of the game   | Push tree (short runs)                                | Farm tree (long runs)                                                   |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| EXP and levels     | Scholar: cheaper levels, active EXP, faster Hindsight | Hermit: idle EXP, bigger EXP reserve, meditation speed, faster overflow |
| Combat             | Vanguard: damage, bosses, faster runs                 | Bulwark: survival, safe overnight farming, softer death                 |
| Adventure and gear | Pathfinder: faster area unlocks, Renown, AP           | Collector: drops, drop level, jewelry, item EXP                         |

The rejected options were themes by system (nobody specializes) and
themes by abstract strategy (nothing visible in the game).

**Short-run KP** is superseded by §29: each boss pays on its first
defeat, on a per-zone curve.

**Renown** multiplies short-run rewards by +20%, compounding, for each
area beyond run 1's farthest, capped at area 50. Its figures were sized
for an old layout where run 1 reached area 23, so the scaling pass
resizes them.

**Long-run overflow curve** (time idled at the cap, before any Hermit
speedups):

| Idled         | 1 h  | 2.5 h  | 5.5 h  | 11 h   | 24 h     | 72 h | 1 week |
| ------------- | ---- | ------ | ------ | ------ | -------- | ---- | ------ |
| KP multiplier | ×1.5 | **×2** | **×3** | **×4** | **×4.8** | ×5.2 | ×5.6   |

Each further multiple takes about twice as long as the last. After a
day it adds about +0.1 per day.

**The goal**: neither short runs nor once-a-day idling dominates. Short
runs give progress, and idling gives gear. (The week-long comparison
that showed this rested on the old area-23 layout and was removed on
2026-12-14; the scaling pass redoes it.)

### 23. Idle actions stall when EXP runs out (operator, 2026-12-12)

- **Any EXP-consuming action stalls when the reserve is empty**: studying,
  stat training, meditation and adventure.
- **Retreat-count QoL milestones** add, first, a fallback to Practice and,
  later, a smart switcher that chooses an action based on the current EXP
  (0013 §7). These go on the §5 milestone ladder.

### 24. OUTLINE reconciliation: active vs passive moves to AP (operator, 2026-12-12)

- **Active vs passive belongs to the AP system, not KP.** AP gets **its
  own upgrade tree**, AD-style, with an **active vs passive** split. It
  buys multipliers and other upgrades (0006 §8).
- **KP trees are organized around aspects of gameplay**, for example EXP
  and levels, combat, adventure and gear. Whether §22's push/farm split
  inside each pair survives this, or the pairs collapse into plain
  aspect trees, is open.
- **OUTLINE lines this supersedes:**
  - "KP based on earned AP": KP comes from zones cleared, Renown and
    overflow (§21–22)
  - "respec may cost something": respec is free (§9)
  - "KP gates the Tomes": reading is a Library action (§4)
- **OUTLINE lines this confirms:**
  - one idle action at first, with more slots from QoL milestones (§23,
    0013 §3)
  - the stats page and the per-stat rules (see 0006 §1)

### 25. KP trees by type of gameplay (operator, 2026-12-12)

- **KP categories are types of gameplay**, not a strict active vs passive
  or push vs farm split. This revises §22's push/farm pairing. The six
  trees (Scholar, Hermit, Vanguard, Bulwark, Pathfinder, Collector) can
  stay as themes, with gamey-boi regrouping them by gameplay type. Some
  will still suit short runs and others long runs.
- **The active vs passive choice lives in the AP tree** (§24, 0006 §8),
  which carries over across retreats and can be respecced.
- **OUTLINE stays as a snapshot** of the original ideas and isn't edited.
  The design docs supersede it, and the ROADMAP says so.

### 26. The first retreat's requirement (operator, 2026-12-13)

- **The first retreat requires level 5 (the first run's cap, shown as
  "Max level", [0002](0002-act-1-progression.md)) and the four physical
  stats maxed**: Strength, Agility, Willpower and Endurance.
- **Magic stats are not required.** Intelligence and Wisdom come later,
  with the tomes or meditation, so they can't gate a retreat that happens
  before either exists.
- **The stat target is the run's stat cap** (operator, 2026-12-13, resolving
  the open question): 25 on the first run (5 × level 5). This is §1's
  original "every stat at the run's stat cap" rule, so it carries to later
  runs with no table: run 2 caps at level 6 with stats at 30, run 3 at 7
  and 35, and so on up to 100 stats at level 20 in the endgame. The stat
  cap stays 5 × level; the run's top level adds headroom like any other.
- **Adventure carries the player there.** Adventure points (AP) unlock
  upgrades that speed up stat growth, so 25 is reachable in reasonable
  time. Studying alone can't: from L5 with every Act I study upgrade
  maxed, the four stats need about 20M stat EXP, roughly 650 h at the Act
  I rate (gamey-boi, 2026-12-13).
- **Conflict to resolve in [0006](0006-combat-ap-equipment.md):** its "AP
  earns stat EXP at 20–50× the Act I rate" was sized for a lower target.
  A retreat about 3 h after L5 needs roughly 200× once AP upgrades are
  counted. **Operator, 2026-12-13:** adventure starts at about **2.5×**
  the stat EXP rate of fully maxed studying, and AP upgrades grow it far
  beyond that over the stretch. 0006's numbers get resized to match.
- **The stretch to retreat: a few hours, timed from the adventure unlock**
  (operator, 2026-12-13; start point 2026-12-14, not L5) for a
  player checking in about every 10 minutes. The retreat should feel like a
  big lead-up. Adventure's AP rate, the AP upgrades and Second Wind are
  sized together to hit it.
  **Refined (operator, 2026-12-14):** about 1 h for a very active
  player and 2–3 h for most players (0006 §11).
- No save changes: L5 saves with stats at 21–25 are already valid.
- **Stat EXP past the cap: yes, as an option** (operator, 2026-12-13).
  §3's overflow-to-KP counts stat EXP earned beyond the cap. Whether it
  ships, and how much it pays, is settled during adventure balancing.

### 27. Level 5 additions (operator, 2026-12-13)

L5 adds no new training system (studying is meant to fade, per
mechanical obsolescence). It adds two small things, neither needing a save
change:

- **A Retreat page unlocks at L5** (operator, 2026-12-13, replacing
  "Ready to Retreat" as a goal widget). It opens with the character's own
  thought (text below), and lists what a retreat needs: Max level ✓,
  Strength x/25, Agility x/25, Willpower x/25, Endurance x/25. It teaches
  what a retreat is before it's available. Prior art: Grimoire's retire
  screen. Its appearance is the single next-goal cue
  [0003](0003-ui-cue-vocabulary.md) allows. A KP preview can join it once
  retreat and KP exist.
  - **Shape** (operator, 2026-12-13): an information page like Grimoire's,
    showing what a retreat needs and, once those systems exist, what it
    gives. Until retreating exists, the Retreat button is greyed out with
    "Coming soon".
  - **Rewards** (operator, 2026-12-13), between the requirements and the
    button: the next run's max level (5 → 6, from `levels.retreatCapGain`)
    and stat cap (25 → 30), then knowledge points and lifetime KP as
    dashed, dimmed placeholders until KP exists. They use the same
    before → after arrow, with the example "0 → 2"; the greyed style marks
    them as not real yet. Lifetime KP is there so
    players know to look at its passive multiplier (§ Goals: all-time KP
    gives a steady passive multiplier).
    A two-paragraph note under the rewards (operator, 2026-12-13): "Knowledge
    points (KP) can be spent to unlock powerful new upgrades that persist
    after a retreat. Your lifetime
    KP also gives a passive bonus to EXP gain."
  - **Nav**: a navbar button after Adventure and before Journal.
  - **Checklist look** (operator, 2026-12-13): the same colours as the
    adventure unlock's requirements. Met items turn green, with a ✓. Items
    stack one per row on phones and become two columns once the list is
    30rem wide (a container query, so it follows the content width). The
    adventure unlock and the retreat rewards (2×2: real rewards on top,
    KP below) use the same layout.
- **Second Wind** (name approved): the special unlock at L5, bought with
  character EXP. It multiplies stat EXP from every source, adventure
  included, by about **×2–2.5** (operator, 2026-12-13), enough to feel
  helpful on the final stretch to 25. It also gives character EXP a use
  once levels stop. Like other special upgrades it stays hidden until it
  unlocks. **Built (2026-12-13):** ×2, multiplying on top of the additive
  stat EXP bonuses, for 10T (1e13) character EXP. The operator suggested
  about 500M and asked gamey-boi to recommend; numbers below are gamey-boi's,
  approved by the operator (2026-12-13).
  - 500M is effectively free: L5 income is about 1e10 EXP/s, and every
    persona but Holder has more banked on reaching L5.
  - 1e13 equals Discipline level 10, so the two compete for the same EXP.
    Time to afford after L5 (sim run past L5, greedy policy): fast and
    casual-watching about 7 min, 10-minute check-ins 12–15 min, 30-minute
    check-ins at the next visit. That matches Breakthrough's 4–28 min at L3.
    1e14 would take 40–75 min, a third of the ~3 h stretch.
  - ×2, not ×2.5: adventure starts at 2.5× maxed studying (§26), and a
    one-off upgrade shouldn't outshine it. Bought about 10 min in, it halves
    the remaining ~170 min. Its journal entry is
    `ch2-second-wind`. Any future stat EXP source (adventure) must go through
    `calculateStatGainMultiplierPercent` to get it.
- **Text** (operator, 2026-12-13):
  - Retreat page name: "Retreat".
  - Retreat page intro: "My progress is slowing to a crawl. Maybe this is a
    sign I should head home and rest. I can head back stronger when I am
    ready."
  - Second Wind description: "The going gets tough, but I get tougher."
  - Second Wind journal entry, when first bought (like `ch1-discipline`):
    "The going keeps getting harder. I feel a second wind coming on right in
    the nick of time. I'm not giving up that easily."
- **Discipline stays on character EXP only** (operator, 2026-12-13,
  declining gamey-boi's damped ×1.2 on stat EXP). Its card says "EXP" and
  its details say "character EXP"; the same for Breakthrough and Level Up.
- **Sizing the stretch** (gamey-boi, derived, not measured): stats 20→25 is
  about 17.5M stat EXP. A few hours (about 3 h at 10-minute check-ins)
  needs about 200× the maxed Act I study rate. With Second Wind at ×2.5,
  adventure's AP rate and AP upgrades carry the remaining ~80×. The sim
  must model the stretch after L5 before AP is tuned.
- **No stopgap before adventure** (operator, 2026-12-13). Until adventure
  ships, studying alone makes the 20→25 stretch very slow. That's accepted:
  adventure is meant to carry it, and the player adventures before the
  first retreat anyway. Nothing is scaled in the meantime.

### 28. Effort gate: journey EXP and journey AP (operator, 2026-12-13)

- **Every retreat also requires EXP earned this journey and AP earned
  this journey**, on top of §26's level and stats. Both thresholds scale up with
  each retreat.
- **Why both:** EXP alone rarely binds, since reaching the level cap
  already takes that much. Together they stop a player from farming one
  system to retreat fast. Even a quick journey has to touch every mechanic,
  adventure included.
- **Count earnings, not balances:** EXP is spent on upgrades, so the
  gate counts what was earned this journey. Spending never sets a player back.
- **Save change approved** (operator, 2026-12-13): two journey counters
  that reset on retreat. Additive, so a 2.x id addition (see
  SAVE-MIGRATIONS.md). The journey-EXP counter also serves §3's overflow (EXP
  earned past the cap).
- **Naming: three scopes** (operator, 2026-12-13). Tracked totals (EXP,
  AP, KP, kills, …) use these scopes:

  | Scope    | Counts since       | Resets on     |
  | -------- | ------------------ | ------------- |
  | Journey  | the last retreat   | every retreat |
  | Lifetime | the last big reset | the big reset |
  | All-time | the first click    | never         |

  "Lifetime" persists across retreats: it is the same life. The big reset
  is expected to be dream-like, where even the story restarts (Act III's
  end); all-time survives it. So the passive multiplier runs on
  **lifetime KP**, and the retreat gate uses **journey EXP** and **journey AP**.
  Unspent KP is just "KP": inside a journey only the amount you hold matters.
  A journey runs from setting out to retreating home (name: operator,
  2026-12-13). Add a counter
  only when something uses it: journey EXP now, the others when a mechanic or
  the stats page needs them.

- The game's `lifetimeExp` (shown as "Lifetime EXP") already fits:
  it doesn't reset on retreat, and the early UI unlocks read it.

- The numbers are open (see Open questions). They are a pacing call
  (operator, 2026-12-14): meeting them should feel like an accomplishment,
  without holding the player up for no reason.

### 29. Two bosses per zone (operator, 2026-12-13)

Adventure's structure changed in 0005 §3 and 0006 §8a. What this doc
needs to know:

- **Each zone has two bosses**: the **zone boss** at the end of area 5,
  and a **roaming boss** that can replace any fight in the zone's areas
  once the zone boss has been beaten.
- **The first zone-boss kill opens the next zone**, and the player must
  always beat the previous zone once. This settles the conflict noted in
  §16: zones are gated by that kill **and** by difficulty, since a newly
  opened zone can still be too hard at first. §1's "only by difficulty"
  no longer holds.
- **Each zone gives more AP and EXP, and costs more**, than the one
  before (0006 §8b).
- **Zones 5 and 10 are special zones** (the turning point and the final
  zone). Their KP follows the per-zone curve below, which replaced §22's
  flat rule (zone 5 like zones 1–9, zone 10 ×2) on 2026-12-14.
- **KP from bosses: 1 KP for each boss's first defeat, paid right away**
  (operator, 2026-12-14, replacing 2026-12-13's "1 KP per creature" and
  "the roaming boss pays no KP"). Both of a zone's bosses pay, and **the
  amount scales up by zone**: 1 KP in zone 1, rising to the most in zone 10. The exact numbers come from playtesting. Like other first defeats,
  it is banked when the run completes (0007 §1).
  - KP isn't meant to flow heavily until several retreats in. **Run 1
    ends short of clearing zone 1, or just dipping into zone 2**, so boss
    KP mostly starts after the first retreat (operator, 2026-12-14,
    replacing "run 1 gets 1–2 KP from the zone 1 and 2 bosses"; 0006 §11).
  - **Every retreat pays at least 1 KP** for meeting the retreat
    requirements, scaling higher later, **plus** the first-defeat boss KP
    above (operator, 2026-12-14). Boss KP adds to the base award; it
    doesn't replace it. The per-zone curve in gamey-boi's round-1 draft
    (zone boss z KP, roaming ⌈z/2⌉, zones 5 and 10 ×2) is fine for now,
    but **KP stays sparse over the first few runs and rises later**.
  - This replaces §22's flat "zone 10 pays ×2" with a curve that peaks
    in zone 10.
  - **Open, for gamey-boi:** the per-zone curve, and re-sizing the KP
    budget and tree costs with the sim around it.
- **KP can be spent at once** (operator, 2026-12-13): KP earned before
  the first retreat goes straight into the KP trees for an immediate
  boost, and those purchases persist through retreats, with respecs
  allowed.
  **Narrowed (operator, 2026-12-14):** this covers the KP from a boss's
  first defeat only, which takes effect in the same run; all other KP
  comes from retreating (§9, 0006 §13).

## Alternatives considered

| Option                                            | Pros                    | Cons                                                       | Why not                                                   |
| ------------------------------------------------- | ----------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| Zones unlocked by flags (clear zone N → zone N+1) | Clear progression       | Mastery can't buy early access; a second gate beside level | The operator wants difficulty alone to gate zones         |
| Keep stats or upgrades through retreat            | Softer reset            | Runs don't restart, so automation milestones mean little   | The operator wants a real restart, softened by milestones |
| KP only spendable (no all-time track)             | One mechanic            | Spending feels like losing progress                        | Cookie Clicker's split rewards both                       |
| Scale KP by depth from the start                  | Rewards deep runs early | Harder to balance before adventure exists                  | Deferred by the operator                                  |

## Rollout & verification

After 0009's machinery and the first adventure zones (0006). It needs the
simulator ([0014](0014-balance-simulator.md)) to check run lengths across retreats. Tests:

- the reset keeps exactly §2's "kept" column
- the cap raise
- KP accounting (earned vs spent)
- milestone application on a fresh run

## Open questions

- **The trees**: regrouped by type of gameplay (§25, gamey-boi to
  propose), and whether they have to be unlocked first (for example by
  retreat count).
- **How KP is earned**: the shape is decided (§22 and §29: each boss
  pays on its first defeat, on a curve that rises to zone 10; Renown; the
  overflow curve). Still open: the per-zone numbers and the KP budget,
  sized with the simulator (§29).
- **The global multiplier from all-time KP**: how big it is. How it
  stacks is settled (operator, 2026-12-14): it multiplies with the other
  sources, bonuses inside each source add, and certain upgrades may
  stack on top on purpose (0006 Open questions).
- Resolved: the first retreat's stat target is the run's stat cap, 25
  (§26).
- **The level curve**: how hard training stalls, and where adventure
  takes over. To be sized with the simulator ([0014](0014-balance-simulator.md)).
- Resolved: OUTLINE vs now. OUTLINE is a snapshot (operator,
  2026-12-12); §24 moves active vs passive to the AP tree.
- Resolved (operator, 2026-12-14): quest progress across retreats
  follows adventure's rules in §2 (0008).
- Resolved: big numbers. Plain doubles reach ≈1.8e308, and L20 costs
  about 1e57 (operator, 2026-12-12). The number notation setting shipped in 0.16.0.

## Appendix: gamey-boi's proposal rounds

Proposals from 2026-12-12, kept for their derivations. None is approved
as written; see the response section after each.

### 7. Numbers: gamey-boi's proposal (2026-12-12, not yet approved)

Every number here is an estimate. No simulator exists yet ([0014](0014-balance-simulator.md)).

#### The blocker: the level cost curve

- Level cost grows **1000× per level** (`LEVEL_COST_MULTIPLIER`,
  `constants/game.ts`). 0002 kept that "for now".
- Income grows about **10× per level** (0002 round 2).
- So each new level takes about **100× longer** than the last. The time to
  reach level L scales as 100^(L−1) / M, where M is permanent power.
- Keeping the frontier, the new part of each run, at a constant length
  needs **M ×100 per retreat**, about 10³⁰ over 15 retreats.

The permanent power proposed so far falls far short:

| Source                              | Rough cap                      |
| ----------------------------------- | ------------------------------ |
| Bestiary (0007)                     | 5.7×                           |
| AD-style achievements (5 rows, ~50) | ~13×                           |
| 15 KP of tree                       | ~10²–10³                       |
| Gear mastery                        | unknown                        |
| **Total**                           | ~10⁴–10⁵, about 2× per retreat |

Proposed fix:

- above level 5, cut level cost growth to about **20× per level**, or
  price higher levels in something other than EXP
- either way, the replay part of each run then shrinks geometrically on
  its own

**Operator's direction (2026-12-12)**: training slows to a crawl, and
adventure drives leveling past that point. That is gamey-boi's "price
higher levels in something other than EXP" option, applied as "training
EXP alone stalls". The curve still needs sizing with the simulator.

#### The tree: about 22 KP, ~15 affordable by level 20

| Row      | Nodes                       | Cost   | Examples (illustrative)                      |
| -------- | --------------------------- | ------ | -------------------------------------------- |
| 1        | 4                           | 1 each | ×2 Act I EXP, ×2 AP, ×2 stat EXP, ×1.5 drops |
| 2        | 2 forks, pick one from each | 2 each | active vs idle; combat vs mastery            |
| 3        | 3, needs 2 of row 1         | 3 each | stronger versions                            |
| Capstone | 1                           | 5      | waits for depth-scaled KP                    |

- Row 1 completes by retreat 4, the forks by retreat 8, and 2 of the 3
  row-3 nodes by retreat 14. So the player makes real choices.
- **Spent KP still counts toward all-time KP.**
- **Respec is free, and applies at the next retreat.** A retreat already
  resets the run, so it is the natural boundary (as I understand AD's Time
  Studies to work; unverified).
- **The level and stat caps rise automatically** with each retreat, as
  OUTLINE and 0006 say. They aren't tree nodes.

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

That is about **25 h of active play to level 20**, or about 2–3 weeks of
mixed play. The replay part shrinks while the frontier stays flat.

#### When to retreat

- **The preview** shows, before → after:
  - KP and all-time KP
  - the level and stat caps
  - the next milestone and the next QoL threshold, with its reward named
  - what's kept and what's lost, including "items are re-found at their
    saved mastery"
- **Soft signal**: "Retreat recommended" lights when the player is at the
  level cap and has gained no new mastery tier for longer than the
  estimated replay time.
- **A flat 1 KP makes retreating at the cap always optimal.** Mastery is
  permanent, and it farms faster in the next, stronger run. One fix is
  **+1 KP, once, for each zone's first boss kill**, which rewards pushing
  deep and raises the budget to about 25 KP.

#### Keeping the passive systems apart (superseded by §5's table)

- **Retreat count** drives the start state and automation (the ladder).
- **All-time KP** drives QoL and UI. At 1 KP per retreat the two tracks
  are the same number, but they diverge once KP scales with depth.
- **Achievements** become Grimoire Legacies–style feats (restricted runs),
  so they don't duplicate either track.

### 8. Tree pages and KP formula: gamey-boi round 2 (2026-12-12, not yet approved)

Supersedes §7's ~22-KP tree if accepted. Every number is unsimulated.

**Layout: six play-style pages**, with the four physical stats placed
inside the two combat pages. Intelligence and Wisdom wait for magic.
Gamey-boi rejected one page per stat for three reasons:

- retreat needs every stat at the cap, so a stat isn't a specialization
- Intelligence and Wisdom are locked until Act III
- a loadout changes only at retreat, so a page should describe a kind of
  run

| Page       | Theme                    | Root (level 1)  | Capstone                          |
| ---------- | ------------------------ | --------------- | --------------------------------- |
| Scholar    | EXP and active training  | ×10 all EXP     | Practice clicks train lowest stat |
| Hermit     | Idle and offline         | ×5 idle EXP     | Two idle actions at once          |
| Vanguard   | Offence (Str, Agi)       | ×3 damage       | Every attack hits two enemies     |
| Bulwark    | Defence (Wil, End), idle | ×3 HP / defence | Losing no longer sends you back   |
| Collector  | Drops, items, bestiary   | ×2 drop rate    | Last run's items start owned      |
| Pathfinder | AP and retreat economy   | ×2 AP           | Auto-advance to hardest winnable  |

- **The template is the same on every page.**

  | Tier     | Nodes | Levels | KP per level |
  | -------- | ----- | ------ | ------------ |
  | Root     | 1     | 10     | 1            |
  | T2       | 3     | 10     | 1            |
  | T3       | 2     | 5      | 3            |
  | T4       | 1     | 3      | 5            |
  | Capstone | 1     | 1      | 15           |

  A page costs 100 KP to fill, and its cheapest path to the capstone
  costs 25 KP. The six pages total 600 KP.

- Pathfinder holds the **AP keep** node: Supply Cache, 2% of AP kept per
  level, up to 20%.
- Act III adds a second row of pages, Arcanist and Mystic, plus the
  element and alignment schools. Those could mirror tier 6's
  one-element, one-alignment restriction.
- **Tome gates should use all-time KP thresholds, not KP spends**, so that
  free respec stays clean.

**The KP formula:**

```
KP(run n) = floor(levelCap / 2) + floor(2.5 · sqrt(overflow / C(n)))
C(n)      = stat EXP needed to cap every unlocked stat this run
```

- Normalizing by C(n) makes overflow reward time pushed, not run depth.
- A square root suits overflow better than Cookie Clicker's cube root,
  because overflow grows roughly linearly with time.
- Expected payouts: about 2 KP for retreating at the unlock, +2 for a
  1.5 h push, and +3 for an overnight idle.
- A typical player has **about 116 KP by retreat 15, about 20% of the
  tree**:
  - all six roots by retreat 2–3
  - the first capstone around retreat 6
  - about four capstones by retreat 15
  - capstones at 30 KP would cut that to about three
- **Global multiplier: +10% per all-time KP, additive** (about ×12.6 at
  retreat 15). It applies to EXP, stat EXP and AP, not to combat stats.
- Cookie Clicker's +1% works only because prestige levels run into the
  millions. Here +1% would come to about ×2.2.
- Neither the tree nor the multiplier fixes the level-cost curve (§7).
  That still needs the sim.

**Needs new save state.** `StatsManager.addStatExp` rejects stat EXP
once a stat is capped, so overflow has to be tracked in a new per-run
field (0009, SAVE-MIGRATIONS.md).

**Conflicts for the operator:**

- The base award scales with the level cap, against the "flat early KP"
  non-goal. A flat 2 gives about 60 KP by retreat 15.
- The Hermit capstone breaks OUTLINE's "one idle action at a time".
- The Bulwark nodes soften 0006 §8a's death penalty.
- The OUTLINE lines "KP from AP" and "respec may cost" are now stale.
- How the KP, achievement and bestiary multipliers stack. Gamey-boi
  suggests three separate multiplied terms.

### 10. Gamey-boi round 3: scaling tree and the level curve (2026-12-12, not yet approved)

All numbers are unsimulated. The frontier table was worked out partly by
hand, and the scratch script doesn't reproduce it exactly.

**Node costs scale geometrically**: `cost(tier, level) = round(b · g^(level − 1))`.

| Tier       | Nodes per page       | Levels | b   | g    | Per node |
| ---------- | -------------------- | ------ | --- | ---- | -------- |
| Root       | 1                    | 10     | 1   | 1.35 | 53       |
| T2         | 2 (active / passive) | 5      | 3   | 1.5  | 39       |
| T3         | 2 (active / passive) | 3      | 12  | 1.8  | 73       |
| Final node | 1                    | 1      | 40  | n/a  | 40       |

- A page costs about **317 KP to fill**, and its cheapest path to the
  final node costs **56 KP**. All six pages cost about 1,900.
- Each page forks into an **active and a passive branch**.
- The six pages form three active/passive pairs:
  - Scholar and Hermit
  - Vanguard and Bulwark
  - Collector and Pathfinder

**KP income grows ×1.25 per retreat:**

```
with overflow:     KP(n) = floor(2 · 1.25^(levelCap − 5) · (1 + 0.5 · sqrt(r)))
without overflow:  KP(n) = floor(2 · 1.25^(levelCap − 5))
```

Here r is overflow stat EXP divided by the stat EXP needed to cap this
run.

What a typical player has, with overflow and a 1.5 h push:

| Retreat | Cumulative KP | What they own                                         |
| ------- | ------------- | ----------------------------------------------------- |
| 1       | 2             | Main root L2                                          |
| 5       | 21            | Main root L6, second root L3                          |
| 10      | 92            | **First final node**                                  |
| 12      | 153           | **Second final node**                                 |
| 15      | 315           | Two pages to their final node, a third started (~16%) |

- Without overflow: 212 KP by retreat 15, with final nodes at about
  retreats 11 and 14.
- A 25-KP final node moves the first one to about retreat 8.

**The level curve.** Each level costs ×1000 more, against about ×10 more
income per level. Keeping run lengths steady therefore needs permanent
power of ×100^(retreats): about 1e28 by retreat 15. Every flat source
together gives about 1e7: the passive ×(1 + 0.1·K), a maxed Scholar root,
gear, achievements and the bestiary. **No flat multiplier closes the
gap; the fix has to change the cost growth itself.**

**Proposal, Hindsight:** a passive effect of all-time KP (K). Above level
5, cost growth per level becomes ×1000 ÷ min(30, 1 + 2K). It reaches its
÷30 floor at about K = 15, around retreat 5. Levels 1–5 are untouched.

| Retreat                                     | 3    | 5    | 10    | 15    |
| ------------------------------------------- | ---- | ---- | ----- | ----- |
| Frontier length vs run 1, without Hindsight | ×170 | ×3e5 | ×1e13 | ×1e21 |
| Frontier length vs run 1, with Hindsight    | ×1.4 | ×0.4 | ×0.6  | ×2.9  |

- **Prodigy** (Scholar, active T2) adds up to a further ÷1.2 as a
  specialist's edge.
- The alternative is to change `LEVEL_COST_MULTIPLIER` above level 5 in
  data and keep the KP passive flat. Either way, the 1000× and 10×
  constants can't both stay.

**Operator responses (2026-12-12):**

- **Keep the capstone**: a god-tier upgrade at the very end of a tree.
- **The end of each tree is expensive**: **4–5 super-powerful upgrades**
  to choose from, and **buying all of them unlocks the capstone**.
- **A KP upgrade page** (or category) holds item upgrades such as the
  higher-level drop chance (0006 §5).

**Conflicts:**

- KP growth contradicts the "flat early KP" non-goal. §9 asks for growth,
  so that non-goal should go.
- The Muscle Memory node (Collector) starts re-found items at up to 50% of
  their ceiling. That softens 0006 §5's level reset.

### 12. Gamey-boi round 4: AD-scale tree and the slice budget (2026-12-12, not yet approved)

All numbers are unsimulated. Staffy re-checked the arithmetic: the KP
sums, the ÷5 floor at K ≈ 624, and a slice product of ≈ ×100.

**Fixed prices in YAML, as in AD Time Studies.** The prices below were
generated from `round(b · g^(level − 1))`, but the game reads fixed
numbers; nothing inflates at runtime.

| Tier           | Nodes                | Levels | Prices                                | Node total |
| -------------- | -------------------- | ------ | ------------------------------------- | ---------- |
| Root           | 1                    | 10     | 1 → 15                                | 53         |
| T2             | 2 (active / passive) | 10     | 5 → 53                                | 212 each   |
| T3             | 2 (active / passive) | 10     | 25 → 265                              | 1,065 each |
| T4             | 2 (active / passive) | 5      | 150 → 759                             | 1,978 each |
| Super-upgrades | 5                    | 1      | 1,000 / 1,500 / 2,000 / 3,000 / 4,000 | 11,500     |
| Capstone       | 1                    | 1      | 15,000                                | 15,000     |

- **A tree costs about 33,000 KP**, and all six about 200,000.
- The cheapest path to the first super-upgrade costs 1,181 KP, and to
  the capstone about 26,900.
- Two super-upgrades hang off each T4, and the fifth needs both T4s. So
  the capstone needs both play styles.
- **The Items page** is a seventh page with no capstone, about 7,000 KP:
  - Drop Level: 5 levels at 10 / 40 / 150 / 600 / 2,500 KP, raising the
    max drop level from 2 to 6
  - Jewelry Drop Chance
  - Appraisal (item EXP)
  - Focus share, from 75% to 90%
- **Item EXP modes:** Focus (one item takes 75%, the rest split 25%) or
  Even. An item at its ceiling passes its share on.

**KP income:** `KP(n) = floor(2 · 1.6^(n − 1))`. With overflow, it is
multiplied by (1 + 0.5 · √r), about ×1.47 for a typical player.

- Early retreats pay 2, 3, 5, 8, 13 KP.
- **All-time KP gives +1% per KP, additive** (Cookie Clicker's rule):
  ×4.6 at retreat 10, ×39 at retreat 15.
- **Hindsight:** above level 5, cost growth is ×1000 ÷ min(5, (1 + K)^0.25).
  It reaches its **÷5 floor (×200)** at about retreat 12.

| Retreat | Cumulative KP (no overflow / typical) | Specialist owns                          |
| ------- | ------------------------------------- | ---------------------------------------- |
| 5       | 31 / 44                               | Main root L7, main T2 L1, second root L4 |
| 10      | 359 / 529                             | Main T3 L5, second T2 maxed              |
| 14      | 2,391 / 3,520                         | **First super-upgrade**                  |
| 15      | 3,832 / 5,638                         | About 12% of the six trees               |

Beyond retreat 15, without overflow:

- all five super-upgrades in one tree at about retreat 18
- **first capstone at about retreat 20** (Act III)
- every tree complete at about retreat 24, unless KP growth slows for
  Act III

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

- In early retreats Hindsight and the KP multiplier are still small, so
  the cheap roots and the first achievements have to carry them. Run 2's
  frontier is estimated at about ×2 run 1's.
- Without the stats-and-zones slice, the product is about ×40. Hindsight
  would then need a ÷12 floor, or runs would grow about ×2.5 per retreat.

### 14. Gamey-boi round 5: overflow, no-Hindsight budget, capstone limit (2026-12-12, not yet approved)

**Overflow options.** r is overflow stat EXP divided by the stat EXP
needed to cap this run.

| Option                         | How it works                                | Save field |
| ------------------------------ | ------------------------------------------- | ---------- |
| A. None                        | KP depends on retreat number only           | No         |
| **B. Capped KP multiplier**    | ×min(2, 1 + 0.5·√r)                         | Yes (0009) |
| C. Head start for the next run | Banked stat EXP to start the next run       | Yes        |
| D. Spill into item EXP         | Stat EXP past the cap levels equipped items | No         |

- **Recommendation: B, optionally with D.**
- B mostly pays for **offline time**. An active player still gains more
  by retreating, since the next run pays ×1.6. An overnight idle, though,
  gives about ×1.76.

**The budget without Hindsight.** At round-4 sizes, the other systems give
only about **×20 per retreat** (staffy re-checked this). There are two ways
to close it:

- **Make four systems steeper**: the KP multiplier ×2.17, tree nodes
  ×1.95, gear ×3.1 and zones ×4.5 per retreat. Gamey-boi calls this
  fragile, because overshoots compound.
- **Change the data**: set `LEVEL_COST_MULTIPLIER` to **200 above level 5**
  (100 for slack) and keep 1000 for levels 1–5, so run 1 is unchanged.
  This reaches the same end state as Hindsight's floor, in data (hard
  rule 3). Hindsight stays in reserve for fine-tuning.

**What "stats and zones" means:** each retreat raises the level cap by 1
and the stat cap by 5, so the run ends about one area deeper. If deeper
areas pay much more EXP and AP, part of the ×100 comes from the reward
table rather than from any permanent bonus.

**Capstone limit: one per active/passive pair**, so at most three:

- Scholar or Hermit
- Vanguard or Bulwark
- Collector or Pathfinder

This is modelled on AD's 121/122/123. A late or Act III unlock lets one
pair hold both (the TomeClicker version of Space Theorems).

**Collector takes the item upgrades** (§13):

- Appraisal and Focus share in its active T2
- Drop Level in its active T3: 10 / 40 / 150 / 600 / 2,500 KP, taking the
  max drop level from 2 to 6
- Jewelry Drop Chance in its passive T2

### 16. Gamey-boi round 6: overflow stories, earning Hindsight, capstone slots (2026-12-12, not yet approved)

**Overflow in plain terms.** Overflow is stat EXP that training keeps
earning after every stat is at its cap.

- **B**: overflow raises the next retreat's KP, up to double.
- **D**: overflow levels the equipped gear during this run.

| Story                                 | B                                                                          | D                                                   |
| ------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------- |
| Retreats the moment it unlocks        | Nothing extra; nothing lost                                                | Same                                                |
| Plays one more active hour at the cap | About +40% KP, but the next run pays more, so active players still retreat | Gear catches up; can push deeper for drops          |
| Idles 8 h overnight at the cap        | About +75% KP: B pays for time that couldn't be spent retreating           | Gear fills in the first hour; the rest does nothing |
| Away all weekend                      | Bonus maxes at ×2 after about 14 h; the screen can say "KP bonus maxed"    | Nothing past full gear                              |

- **B** is the idle player's KP lever. It needs one saved number per run
  and a 0009 migration.
- **D** needs no new field, but the gear it levels resets at retreat
  anyway. It also devalues fight-earned item EXP and Collector's item
  nodes.
- **Recommendation: B.** Add D only if item leveling feels slow in play.

**Earning Hindsight.** The options considered:

| Option                      | Why not                                                  |
| --------------------------- | -------------------------------------------------------- |
| a. All-time KP              | Saturates erratically, and double-dips with the KP bonus |
| b. One level per retreat    | No agency; duplicates the retreat-count milestones       |
| c. An idle "Reflect" action | Takes the single idle slot, so it becomes a chore        |

**Recommendation: d, one Hindsight level per area ever completed.** It
is permanent and can't run ahead of real progress.

| Areas ever completed | 0     | 10   | 20   | 23 (end of run 1) | 30 (about retreat 5) |
| -------------------- | ----- | ---- | ---- | ----------------- | -------------------- |
| Cost growth above L5 | ×1000 | ×585 | ×342 | ×292              | **×200 (floor)**     |

- The formula is `×1000 ÷ 5^(min(H, 30) / 30)`.
- It maxes at 30 areas because the other systems are still weak in the
  mid game. Spreading it over all 50 areas would leave those runs about
  ×12 longer.
- At the floor, Hindsight's ×5 times the other systems' ×20 gives about
  ×100 per retreat.

**Capstone slots: one to start.** Extra slots come from major story
beats, not KP:

| Slot | Unlocks on                                      | Rough timing |
| ---- | ----------------------------------------------- | ------------ |
| 2    | First level-20 quest cleared (first Tome pages) | Act III      |
| 3    | A mid-Tome milestone (for example tier 6)       | Mid Act III  |
| 4–6  | Late Tome tiers                                 | Endgame      |

- Fallback: retreat-count milestones at 25, 35 and 50.
- This supersedes §14's pair exclusion.

**Conflict:** §1 says zones are gated only by difficulty, with no unlock
flag. Area gates (10 completions) and zone gates (the first boss kill) now
exist, so §1 needs restating.
