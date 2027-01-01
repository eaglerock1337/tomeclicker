# 0012: Retreat and knowledge

- **Status**: Draft. The first retreat, its pages and the first KP upgrades (§30–§32) shipped in 0.56.0, and the KP tree's
  tier 1 with growing KP income (§33) in 0.63.0. In playtest. Milestones are built ([0034](0034-milestones.md)). Tier 2, overflow and Renown are not.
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
fixed the cap ladder: run 1 caps at level 5, and 15 retreats reach level 20.
The operator set the shape of the system on 2026-12-12.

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
  whatever you spend. Model for "all-time KP earned → QoL, KP spent → tree".
- **AD**: Time Studies are a branching tree bought with a prestige
  currency, with respec. Eternity milestones are counted resets that
  automate earlier layers. Model for the retreat-count ladder.
- **Grimoire** ([reference](../reference/grimoire.md), batch 2): the retire
  screen has a live before/after preview, and Legacies reward mastery with
  QoL and automation.

## Decision

Sections are numbered in the order they were made. gamey-boi's proposal
rounds (§7, §8, §10, §12, §14, §16) are in the
[proposal notes](../drafts/retreat-proposals.md), keeping their numbers. The
operator's response sections (§9, §11, §13, §15, §17) say which parts of
each round were taken; a round's numbers count only where a response or a
later section adopts them.

### 1. When retreat becomes available (operator, 2026-12-12)

- **Training only gets you so far.** Leveling and stat training from
  clicking and studying slow to a crawl, so the player has to adventure to
  reach the run's caps.
- **Retreat unlocks when the player reaches max adventure stats**: every
  stat at the run's stat cap (5 × level cap). The first retreat's gate is
  set in §26 (operator, 2026-12-13): L5 and the four physical stats maxed.
- **Retreating is optional, and the run continues.** The player can keep
  farming gear, mastering items and zones, and building KP (§3). They choose
  when to retreat.
- Because retreat needs max stats, an accidental early retreat (zone 1,
  1 KP) can't happen. A confirmation is the only guard.
- **Zone gating was superseded by §29**: zones are gated by the previous
  zone boss's first kill and by difficulty. Area gates (10 completions) and
  zone gates (first boss kill) both exist.

### 2. What a retreat resets and keeps (operator)

| Reset (back to plain clicking)           | Kept                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| EXP, character level, stats and stat EXP | **Item mastery** (items are re-found at their mastery, 0006) |
| Upgrades, idle actions                   | **Bestiary and zone mastery** (0007)                         |
| Equipped and found gear                  | **Knowledge**: KP earned, KP spent, and tree nodes bought    |
| Zone progress within the run             | **Retreat count**, and the milestones it has unlocked        |
| AP balance, purchases and journey totals | Name, settings, journal/story, play time, all-time stats     |

- Each retreat raises the level cap by +1 and the stat cap by +5 (0006).
  These are not tree nodes.
- The kept/reset split is new saved state (`retreatCount`, KP, tree
  nodes), all additive fields (0009). The reset itself is a game action,
  not a save migration.

_Superseded in part by [0024](0024-arsenal-and-item-mastery.md) §2 (operator, 2026-12-22):_ the table's "Item mastery" row no longer keeps all of an item's mastery. Refine and held duplicates are kept, and mastery is kept by the Progress Knight rule (half the levels, then ×3 faster back to the best ever). The "Equipped and found gear" row no longer resets the arsenal: every item ever found is kept, but each is locked until it drops once in the new run. The text above is kept as the operator wrote it.

### 3. Knowledge points (operator, 2026-12-12)

- **A base award per retreat**, plus **overflow**: stat EXP earned beyond
  the stat cap doesn't raise a stat. It stretches the KP the retreat
  will pay instead. So KP scales from the start: a long run pays a couple of
  extra points, a quick run still pays the base. This also fixes a flat 1
  KP making retreat-at-cap always optimal (§7).
- The exact formula waits on the tree's design. Overflow only has to
  **scale KP to fit what the tree costs**. Cookie Clicker is the shape
  model (wiki, Ascension page): each ascension grants the cube root of
  all-time cookies baked (in trillions) minus prestige already held; each
  prestige level gives +1% CpS, additively; chips are earned 1:1 with
  prestige levels.
- **The first retreat pays about 2 KP** (operator). Under §29's boss KP
  (operator, 2026-12-14): run 1 gets through zone 1 and into zone 2, so
  1–2 KP.

KP has two uses at once:

1. **All-time KP earned** gives a **global multiplier**. Spending KP never
   lowers it.
2. **Spent KP** buys nodes in the **knowledge tree** (§4).

### 4. The knowledge tree (operator, 2026-12-12)

- A tree of bonuses bought with KP, in the spirit of Cookie Clicker's
  heavenly upgrades and AD's Time Studies.
- **The first node is big enough that run 2 feels significantly faster**,
  for example ×10 to all EXP or ×10 clicking. Later nodes cost more, and
  some cost more than 1 KP.
- **Upgrades don't carry over.** The tree is one of two ways to automate
  them away (the other is retreat-count milestones, §5). For example, a
  node could start each run with some upgrades owned or unlock an
  autobuyer early.
- **The Tomes don't cost KP.** Reading a Tome is a Library action done over
  time. All-time KP may still feed it through an upgrade category. This
  replaces OUTLINE's "KP gates reading the Tomes".

**Structure:**

- **About six pages**, each its own tree with **its own root**. Each page
  is a style of play, so the player picks a specialization. (Operator's
  first idea was one page per stat; see §8 for why it lost.) Magic adds
  more pages once it unlocks (Act III).
- **Nodes have levels.** Early nodes cost **1 KP per level** for about
  **10 levels**.
- **Buying the first level of a node unlocks the nodes after it.** After
  that the player chooses where to put further points: deepen or branch out.
- **Every node on the path needs at least one level** to open what comes
  after it. A multi-level node needs only its first level to count. Deeper
  nodes cost more KP. Going deep means investing down the path, which
  encourages specialization.
- The trees are also how the player gets **special, powerful upgrades**.
- **Respec is always free**, but the player **chooses it before
  retreating**. The new allocation applies from the next run.
- **Late game: saved tree loadouts**, applied at the next retreat.

### 5. Retreat-count milestones: QoL and automation (operator, 2026-12-12)

**Quality of life and automation are keyed to retreat count.** This
gradually automates away the early game, in the style of AD's eternity
milestones. The operator's example is "after 5 retreats, you start at level
2". Later milestones start the player with some stats or skills in place,
and automate upgrades.

**The three passive tracks:**

| Track         | Drives                                                         |
| ------------- | -------------------------------------------------------------- |
| Retreat count | QoL, automation, the starting state (the milestone ladder, §7) |
| All-time KP   | A global speed multiplier                                      |
| Spent KP      | Tree nodes, including optional automation                      |

**Permanent AP upgrades** (operator, 2026-12-28): from about the third retreat, quality of life
upgrades start to appear, and some let certain AP upgrades stay through retreats. Buying those
again each time is the point at first. Once permanent, the player stops thinking about them, so
parts of the game automate away before their pages become obsolete, as Practice will eventually.
Which upgrades, and at which retreat, is open. Auto-farm was already planned this way
([0018](0018-ap-upgrades.md)).

**The ladder is in [0034](0034-milestones.md)** (operator, 2026-12-31): which retreat gives what, the page, and how a
convenience goes from bought to permanent.

### 6. The retreat screen

The proposed retreat screen previews KP gained, the level and stat caps,
the global multiplier and any milestone reached. The operator's later
[direction](0006-combat-ap-equipment.md#open-questions) omits a kept/lost
inventory list. See §27 for the current disabled preview.

### 9. Operator responses to §8 (2026-12-12)

- **Play-style pages: yes**, including a choice between **active and
  passive** styles (which later moved to the AP tree, §24–25).
- **Node costs scale.** Each further level of a node costs more, and
  deeper nodes cost much more, as in AD's Time Studies. A gentle tree is
  out: the KP economy scales up over time.
- **By retreat 15 the player specializes in about 2–3 trees.** Later
  areas of a tree are gated by cost.
- **KP per retreat should grow over time.** The operator is open on how.
  Gamey-boi's level-cap base is one option.
- **All-time KP gives a steady passive multiplier**, alongside the first,
  cheap nodes that give massive boosts. Together these, plus specific nodes,
  are how the player overcomes the level-cost curve (§7).
- **When KP is spent:** retreating pays KP, the player allocates it, and
  purchases apply to the next run. Every tree purchase needs a retreat to
  take effect. **Exception (operator, 2026-12-14, §29):** KP from a boss's
  first defeat can be spent at once and takes effect in the same run, once
  per boss. All other KP comes only from retreating ([0006 §13](../drafts/adventure-playtests.md#13-answers-to-gamey-bois-round-3-operator-2026-12-14)).
- **Overflow: undecided** at the time (settled by §15–22). If kept, it
  needs a save field and a migration (0009).

### 11. Operator responses to §10 (2026-12-12)

- **Hindsight: yes in spirit, but milder.** A passive effect of KP lowers
  the level-cost multiplier, but **not as far as ×33**. Closing the ×100
  gap is meant to take **all the systems together**: Hindsight, the KP
  multiplier, tree nodes, gear, jewelry, the bestiary and achievements.
- **KP starts as a precious few and scales up** (Goals).
- **Item EXP: the player either focuses one item, which gets most of the
  EXP, or spreads it evenly.** _Superseded by [0024](0024-arsenal-and-item-mastery.md) §1 (operator, 2026-12-21): every equipped item gets the enemy's full EXP, as mastery EXP for its specials. There is no focus choice._
- **Muscle Memory is dropped.** Item ceilings never go down, and item
  mastery (drops past 100, 0006 §5) raises the starting level instead. _Superseded by [0024](0024-arsenal-and-item-mastery.md) §1 and §2 (operator, 2026-12-21/22): "mastery" here meant the drop count, and that is now the item level (refine). Refine is kept whole through a retreat, so no separate starting-level rule is needed. Drops past +100 feed mastery EXP, not the starting level, and mastery EXP is kept by the rule in 0024 §2._
- **The tree's scale is far bigger than §10:** each tree should reach
  **thousands to tens of thousands of KP**, with costs ballooning the
  way AD's Time Studies do.

**AD Time Studies, read from the source** (`IvarK/AntimatterDimensionsSourceCode`,
2026-12-12; details in [reference](../reference/antimatter-dimensions.md)):

- Each study has a **fixed cost in Time Theorems (TT)**. The 58 priced
  studies run from 1 TT through 2–15 TT early, then 120–900 TT late. They
  total **12,517 TT**, but some are mutually exclusive, so no one owns all.
- **The ballooning is in the currency, not the study list.** TT cost
  antimatter ×1e20000 more each, Infinity Points ×1e100 more each, or
  Eternity Points ×2 more each.
- **Exclusive choices**: a "dimension path" split (antimatter, infinity or
  time); 121/122/123 (active, passive or idle), exclusive unless the
  player has the later Space Theorems.
- For TomeClicker: keep node prices as modest fixed numbers and let **KP
  income scale exponentially** with progress. Late nodes cost hundreds to
  thousands, a full tree tens of thousands.

### 13. Operator responses to §12 (2026-12-12)

- **Every tree has a capstone.** The item upgrades (drop level, jewelry
  chance, item EXP) belong to **one of the specialties**, for example
  Collector, not a separate seventh page.
- **The max drop level is a KP purchase.**
- **Hindsight is on hold** (the operator prefers other systems do the
  scaling); it stays in reserve as a balancing lever. (Back in §15.)
- **Capstones are limited**: only so many at once, or some mutually
  exclusive (for example active vs passive), as with AD's 121/122/123.
- **The first capstone is several retreats past the early game**, a
  late-game bonus. About retreat 20 fits.
- **Overflow:** gamey-boi to propose options.

### 15. Operator responses to §14 (2026-12-12)

- **Overflow: leaning B (the capped KP multiplier), D is acceptable.** The
  operator wanted a plain-language explanation of each option first.
- **Hindsight is back**, as **a passive that levels up over time**
  (earning it: §17).
- **Capstones: one at first.** A capstone is very expensive, and holding a
  second needs its own unlock (staffy's reading of "you can only buy one
  capstone ... you need to unlock the ability of having more than one"; to
  confirm).

### 17. Operator responses to §16 (2026-12-12)

- **Overflow: short and long runs should both pay**, as in NGU Idle, with
  **each run length feeding a different system**. Overflow (B) is one way
  for long runs to pay. (NGU's rebirth page couldn't be read to verify: the
  wiki returned HTTP 402.)
- **Hindsight is a meditation**, the first one, on OUTLINE's focus page.
  It replaces "one level per area completed" (§16).
- **Meditations level like Progress Knight's jobs**
  ([reference](../reference/progress-knight.md)):
  - time fills a bar, and each level needs more EXP
  - **the max level reached before a retreat becomes a multiplier on how
    fast it levels next run** (Progress Knight: 1 + best level ÷ 10)
  - the same model applies later to the other meditations and to spells
- **Hindsight's effect** (lowering level-cost growth toward its floor)
  scales with its meditation level; meditation has its own doc,
  [0013](0013-meditation.md).
- **Extra capstone slots: probably achievements**, or something later.
- **Area pacing (50 areas): to discuss later.**

### 18. Meditation and run length (operator, 2026-12-12)

- **Meditation uses an idle-action slot.** **More idle slots come with
  retreat-count QoL milestones** (§5).
- **It fills with time and drains EXP while it runs**, like training and
  adventure zones, so the player keeps an EXP reserve charged. Character EXP
  becomes **the fuel for every system**.
- **The carried-over multiplier uses the best level ever reached**, as in
  Progress Knight. A short run never lowers it.
- What short and long runs are for: replaced by §19.

### 19. Short runs push, long runs farm (operator, 2026-12-12)

- **Short runs push the frontier.** The player advances zone by zone to
  their highest area, then retreats right away. **A bonus or stat keyed to
  the farthest area ever completed** rewards this style.
- **Long runs farm.** The player idles on one zone for gear (drops, item
  EXP, ceilings) and for **KP**. **Overflow (B), the capped KP multiplier,
  is how long runs earn KP.** The long-run currency is KP, no separate
  currency.
- **Open**: what the farthest-area reward is (a stat, a multiplier or an
  adventure currency; it's adventure-themed). §22 proposes Renown.

### 20. Two KP strategies, AD-style (operator, 2026-12-12)

- **Fast and slow strategies both earn KP**, like the operator's picture
  of AD's Time Theorems. Each strategy has **its own KP trees**. Switching
  strategy means a respec, and so a retreat (free respec, §9). The
  push/farm pairing was later revised by §25.
- **Short runs: KP for each area or zone defeated in the run.** For
  example, clearing all 10 zones pays 10 KP at once (1 KP per zone). Whether
  per zone or per area, and how it scales, is for gamey-boi (settled by §29).
- **Long runs: overflow KP with diminishing returns.** A long run can
  **double, triple or even quadruple** the run's KP, each further multiple
  taking much longer. This replaces §14's hard ×2 cap with a soft curve.
- The AD claim is the operator's recollection; the reference only verifies
  TT prices.

### 21. KP sources and tree themes (operator, 2026-12-12)

- **Trees map to parts of the gameplay**, including an active vs passive
  split (since moved to AP, §24).
- **Short-run KP is paid at retreat per zone cleared.** Harder content
  pays more, and **quests pay even more**. (Superseded by §29: bosses pay on
  first defeat, on a per-zone curve.)
- **Long-run overflow is a soft limit of about ×5**, reached at about
  **one day of idling**. **Once a day is the idle target.** Past that,
  returns are tiny but never zero.

### 22. Gamey-boi round 7: tree themes, zone KP, Renown, overflow curve (2026-12-12, approved in direction)

**Operator approved the direction (2026-12-12):**

- **Trees: three push trees and three farm trees.** The pairs are Scholar
  / Hermit, Vanguard / Bulwark and Pathfinder / Collector. (§25 revises
  the push/farm framing to types of gameplay.)
- **Renown**, including the name.
- **KP per zone**, paid for beating the zone boss: zones 1–9 pay 1 KP and
  zone 10 pays ×2. (Superseded by §29's per-zone curve, 2026-12-14.)
- **The overflow curve** as proposed: about ×4.8 at 24 h, plus a small
  tail.
- The numbers stay proposals until the sim checks them.

**Tree themes (option C).** Three gameplay pairs, each with a push tree for
short runs and a farm tree for long runs. Rejected: themes by system
(nobody specializes) and by abstract strategy (nothing visible in game).

| Part of the game   | Push tree (short runs)                                | Farm tree (long runs)                                                   |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| EXP and levels     | Scholar: cheaper levels, active EXP, faster Hindsight | Hermit: idle EXP, bigger EXP reserve, meditation speed, faster overflow |
| Combat             | Vanguard: damage, bosses, faster runs                 | Bulwark: survival, safe overnight farming, softer death                 |
| Adventure and gear | Pathfinder: faster area unlocks, Renown, AP           | Collector: drops, drop level, jewelry, item EXP                         |

**Renown** multiplies short-run rewards by +20%, compounding, for each
area beyond run 1's farthest, capped at area 50. Its figures were sized for
an old layout where run 1 reached area 23, so the scaling pass resizes them.

**Long-run overflow curve** (time idled at the cap, before any Hermit
speedups):

| Idled         | 1 h  | 2.5 h  | 5.5 h  | 11 h   | 24 h     | 72 h | 1 week |
| ------------- | ---- | ------ | ------ | ------ | -------- | ---- | ------ |
| KP multiplier | ×1.5 | **×2** | **×3** | **×4** | **×4.8** | ×5.2 | ×5.6   |

Each further multiple takes about twice as long as the last. After a day it
adds about +0.1 per day. **The goal**: neither short runs nor once-a-day
idling dominates. Short runs give progress, idling gives gear. (The week-long
comparison rested on the old area-23 layout and was removed 2026-12-14; the
scaling pass redoes it.)

### 23. Idle actions stall when EXP runs out (operator, 2026-12-12)

- **Any EXP-consuming action stalls when the reserve is empty**: studying,
  stat training, meditation and adventure.
- **Retreat-count QoL milestones** add, first, a fallback to Practice and,
  later, a smart switcher that chooses an action based on current EXP
  (0013 §7). These go on the §5 milestone ladder.

### 24. OUTLINE reconciliation: active vs passive moves to AP (operator, 2026-12-12)

- **Active vs passive belongs to the AP system, not KP.** AP gets **its
  own upgrade tree**, AD-style, with an **active vs passive** split
  (0006 §8).
- **KP trees are organized around aspects of gameplay** (EXP and levels,
  combat, adventure and gear); how §22's push/farm split fits is settled
  in §25.
- **OUTLINE lines this supersedes:** "KP based on earned AP" (KP comes from
  zones cleared, Renown and overflow, §21–22); "respec may cost something"
  (respec is free, §9); "KP gates the Tomes" (reading is a Library action,
  §4).
- **OUTLINE lines this confirms:** one idle action at first, with more
  slots from QoL milestones (§23, 0013 §3); the stats page and per-stat
  rules (0006 §1).

### 25. KP trees by type of gameplay (operator, 2026-12-12)

- **KP categories are types of gameplay**, not a strict active vs passive
  or push vs farm split. The six trees (Scholar, Hermit, Vanguard, Bulwark,
  Pathfinder, Collector) can stay as themes, with gamey-boi regrouping them
  by gameplay type. Some will still suit short runs, others long runs.
- [AP purchases](0018-ap-upgrades.md), including the exclusive choice,
  reset on retreat. KP purchases persist and may be respecced (§4).

### 26. The first retreat's requirement (operator, 2026-12-13)

- **The first retreat requires level 5 (the first run's cap, shown as
  "max level", [0002](0002-act-1-progression.md)) and the four physical
  stats maxed**: Strength, Agility, Willpower and Endurance. Magic stats
  (Intelligence, Wisdom) are not required: they come later, with tomes or
  meditation.
- **The stat target is the run's stat cap**: 25 on the first run (5 × level
  5). It carries to later runs with no table: run 2 caps at level 6 with
  stats at 30, run 3 at 7 and 35, up to 100 stats at level 20.
- **Adventure carries the player there.** AP unlocks upgrades that speed up
  stat growth. Studying alone can't: from L5 with every Act I study upgrade
  maxed, the four stats need about 20M stat EXP, roughly 650 h at the Act I
  rate (gamey-boi, 2026-12-13).
- **Adventure's stat EXP rate** (operator, 2026-12-13): starts at about
  **2.5×** fully maxed studying, and AP upgrades grow it far beyond that.
  0006's "20–50×" was sized for a lower target and was resized (a retreat
  about 3 h after L5 needs roughly 200× once AP upgrades count).
- **Time from Adventure unlock to retreat** needs a new measurement.
  The [early estimates](../drafts/adventure-playtests.md) predate the
  zone 1 target. [0022](0022-ui-and-fight-speed.md) measures the boss
  kill, a different milestone.

- **Stat EXP past the cap: yes, as an option** (operator, 2026-12-13).
  §3's overflow-to-KP counts it. Whether it ships, and how much it pays, is
  settled during adventure balancing.

### 27. Level 5 additions (operator, 2026-12-13)

L5 adds no new training system (studying is meant to fade). It adds two
small things, neither needing a save change:

- **The level 5 tab** starts as `???`. Five wins this journey and 75
  lifetime kills reveal Retreat, the four physical stat requirements and
  the corresponding Notes topic. The button stays disabled. These are
  reveal conditions, separate from the effort gate in §28.
  See [0021](0021-adventure-playtest.md) for the current teaser.
- When retreat exists, preview the next level and stat caps (5 → 6 and
  25 → 30), KP earned and the effect of accumulated KP. Prior art includes
  [Grimoire's retire screen](../reference/grimoire.md).

- **Second Wind** (name approved): the special unlock at L5, bought with
  character EXP. It multiplies stat EXP from every source, adventure
  included, giving character EXP a use once levels stop. Hidden until it
  unlocks. **Built (2026-12-13): ×2, on top of the additive stat EXP
  bonuses, for 10T (1e13) character EXP** (gamey-boi's numbers, approved;
  the operator had suggested about 500M and ×2–2.5).
  - 500M is effectively free: L5 income is about 1e10 EXP/s.
  - 1e13 equals Discipline level 10, so the two compete for the same EXP.
    Time to afford after L5 (sim, greedy policy): fast and casual-watching
    about 7 min, 10-minute check-ins 12–15 min, 30-minute check-ins at the
    next visit. That matches Breakthrough's 4–28 min at L3. 1e14 would take
    40–75 min, a third of the ~3 h stretch.
  - ×2, not ×2.5: adventure starts at 2.5× maxed studying (§26), and a
    one-off upgrade shouldn't outshine it. Bought about 10 min in, it halves
    the remaining ~170 min. Journal entry: `ch2-second-wind`. Any stat EXP
    source must go through `calculateStatGainMultiplierPercent` to get it.
    The Journal entries and upgrade description live in
    [story data](../../src/lib/data/story-content.yaml) and
    [upgrade data](../../src/lib/config/upgrades.yaml).

- **Discipline stays on character EXP only** (operator, 2026-12-13,
  declining gamey-boi's damped ×1.2 on stat EXP). Its card says "EXP" and
  its details say "character EXP"; the same for Breakthrough and Level Up.
  The original 20→25 estimate assumed a larger Second Wind multiplier.
  Use the shipped ×2 when testing the full journey.

### 28. Effort gate: journey EXP and journey AP (operator, 2026-12-13)

- **Every retreat also requires EXP earned this journey and AP earned this
  journey**, on top of §26's level and stats. Both thresholds scale up with
  each retreat.
- **Why both:** EXP alone rarely binds, since reaching the level cap already
  takes that much. Together they stop a player farming one system to retreat
  fast. Even a quick journey has to touch every mechanic, adventure included.
- **Count earnings, not balances:** EXP is spent on upgrades, so spending
  never sets a player back.
- [Save formats](../SAVE-MIGRATIONS.md) 2.1 and 2.5 added `journeyExp`
  and `adventure.journeyAp` respectively. Reset both on retreat. Journey
  EXP also serves §3's overflow.

- **Naming: three scopes** (operator, 2026-12-13). Tracked totals (EXP, AP,
  KP, kills, …) use:

  | Scope    | Counts since       | Resets on     |
  | -------- | ------------------ | ------------- |
  | Journey  | the last retreat   | every retreat |
  | Lifetime | the last big reset | the big reset |
  | All-time | the first click    | never         |

  "Lifetime" persists across retreats: it is the same life. The big reset
  is expected to be dream-like, where even the story restarts (Act III's
  end); all-time survives it. So the passive multiplier runs on **lifetime
  KP**, and the retreat gate uses **journey EXP** and **journey AP**. Unspent
  KP is just "KP". A journey runs from setting out to retreating home. Since 2026-12-29 a
  retreat replays the story too, after a scene where he falls asleep ([0026](0026-story-repeats.md)); the journal is kept. Add a
  counter only when something uses it. The game's `lifetimeExp` already fits:
  it doesn't reset on retreat.

- The numbers: journey AP ≥ 1,000 and journey EXP ≥ 1e13 for the first
  retreat, as starting values (§30). Meeting them should feel like an accomplishment without
  holding the player up for no reason.

### 29. Two bosses per zone (operator, 2026-12-13)

Adventure's structure is in 0005 §3 and 0006 §8a. What this doc needs:

- **Each zone has two bosses**: the **zone boss** at the end of area 5, and
  a **roaming boss** that can replace any fight in the zone's areas once the
  zone boss has been beaten.
- **The first zone-boss kill opens the next zone**, and the player must
  always beat the previous zone once. Zones are gated by that kill **and**
  by difficulty (a newly opened zone can still be too hard); §1's "only by
  difficulty" no longer holds.
- **Each zone gives more AP and EXP, and costs more**, than the one before
  (0006 §8b).
- **Zones 5 and 10 are special zones** (the turning point and the final
  zone). Their KP follows the per-zone curve below, which replaced §22's
  flat rule (zone 5 like zones 1–9, zone 10 ×2) on 2026-12-14.
- **KP from bosses: 1 KP for each boss's first defeat, paid right away**
  (operator, 2026-12-14, replacing 2026-12-13's "1 KP per creature" and "the
  roaming boss pays no KP"). Both of a zone's bosses pay, and **the amount
  scales up by zone**: 1 KP in zone 1, rising to the most in zone 10, a curve
  that peaks in zone 10. Exact numbers come from playtesting. Like other
  first defeats, it is banked when the run completes (0007 §1).
  - KP isn't meant to flow heavily until several retreats in. **Run 1 ends
    short of clearing zone 1, or just dipping into zone 2**, so boss KP
    mostly starts after the first retreat (operator, 2026-12-14; [0006 §11](../drafts/adventure-playtests.md#11-scaling-pass-anchors-operator-2026-12-14)).
  - **Every retreat pays at least 1 KP** for meeting the retreat
    requirements, scaling higher later, **plus** the first-defeat boss KP
    (operator, 2026-12-14). Boss KP adds to the base award. gamey-boi's
    round-1 curve (zone boss z KP, roaming ⌈z/2⌉, zones 5 and 10 ×2) is fine
    for now, but **KP stays sparse over the first few runs and rises later**.
  - **Open, for gamey-boi:** the per-zone curve, and re-sizing the KP budget
    and tree costs with the sim around it.
- **KP can be spent at once** (operator, 2026-12-13): KP earned before the
  first retreat goes straight into the KP trees for an immediate boost;
  those purchases persist through retreats, with respecs allowed.
  **Narrowed (operator, 2026-12-14):** this covers the KP from a boss's
  first defeat only, which takes effect in the same run; all other KP comes
  from retreating (§9, [0006 §13](../drafts/adventure-playtests.md#13-answers-to-gamey-bois-round-3-operator-2026-12-14)).

### 30. Scope of the first retreat build (operator, 2026-12-24 and 25)

- **About 7 hours from the adventure unlock to the first retreat is fine**
  (the gear sim's median: 6.9 h active, 7.5 h passive, with Second Wind). This
  replaces the earlier 2–3 h target.
- **Beating the zone 1 boss is not required.** The gate stays level 5, the four
  stats at 25 and the journey totals. The player may retreat without the boss
  and miss its first-defeat KP. In the sim the boss falls at about 3.3 h, so
  most players will have beaten it anyway.
- **Run 2 reaches level 6 naturally over time, perhaps helped by KP upgrades.**
  The level cost curve stays as it is for now. In the retreat sim (2026-12-25), level 6
  does arrive on its own, but without KP run 2 is longer than run 1 and run 3
  stalls ([first retreat numbers](../drafts/0012-first-retreat-numbers.md)).
- **First KP nodes: set C** (operator, 2026-12-25), at 1 KP a level: "student"
  (character EXP ×5, stat EXP ×1.5), "combat" (the four stats ×1.15 in fights) and
  "walker" (AP ×2, 3 fewer wins to unlock an area), plus the lifetime KP bonus.
  Sizes are starting values. The names are placeholders and his to choose.
- **Resized to set D** (operator, 2026-12-26: "whatever bonuses [gamey-boi] thinks is best
  for pacing"), because enemy levels made set C too strong. Level 1 is now stat EXP ×1.1,
  combat ×1.05 and AP ×1.5; character EXP and the wins stay. Run 2 takes 67% / 61% of
  run 1, inside the 60–75% target ([numbers](../drafts/0012-first-retreat-numbers.md) §9).
- **3 KP from the first retreat is fine, "even more for a stretch"** (operator,
  2026-12-25), replacing §3's "about 2". Read as: a player who pushes further may
  earn more than 3. The first build pays the base and boss KP only; how a stretch
  pays (§3's overflow) is designed later.
- **Boss KP may be spent at once and shorten run 1** (operator, 2026-12-25). In the
  sim the first retreat then comes 4.9 / 5.8 h after the adventure unlock.
- **Zone 2 opens before players reach their third retreat** (operator, 2026-12-25).
- **Old saves are paid KP for the bosses they have already beaten.**
- **Journey gate:** AP ≥ 1,000 and EXP ≥ 1e13 are "reasonable to start". They are
  starting values, not final numbers. Later gates **scale with a sensible ceiling for
  that level** (operator, 2026-12-25). Read as: size each gate from what a normal
  player has when the run's level and stats are maxed.
  - **EXP: ×1,000 per retreat** (1e13, 1e16, 1e19), the same step as the level cost.
    _Replaced 2027-01-01_: in his playtest the EXP requirement was met at 401 of 1,000 AP and 15 of 25 in his stats. "I don't want it to be
    hard, but I also don't want it to be like pointless." Now **3e14, 1e18 and 3e20**, and 1e22 and ×1,000 after that, as before. In the sim
    (set D, 8 seeds) EXP is then met at about the same time as AP, and never holds up a retreat. Hours, active / passive:

    | Retreat | EXP before | EXP now   | AP        | Retreat   |
    | ------- | ---------- | --------- | --------- | --------- |
    | 1       | 1.6 / 3.2  | 3.2 / 6.3 | 3.5 / 5.5 | 6.7 / 9.0 |
    | 2       | 0.7 / 1.6  | 1.8 / 3.0 | 3.0 / 3.7 | 4.1 / 5.1 |
    | 3       | 1.6 / 2.7  | 2.8 / 4.1 | 3.9 / 4.7 | 5.3 / 6.1 |

  - **AP: about a fifth of what a set C player has by then**, from the sim: 1,000 of
    5,300, 5,000 of 25,000, 15,000 of 77,000. Later gates get the same share once the
    sim covers them. This replaces the ×10 AP rule.
  - **The three gates stay after enemy levels** (operator, 2026-12-25: "probably
    reasonable"). [Enemy levels](0006-combat-ap-equipment.md) (§8c) slow AP, so a set C
    player now has about 3,700, 14,700 and 34,500 AP by then, and the gates ask for
    27–43% of that instead of a fifth.

- **A fourth node pays for time away** (2026-12-29): [0025](0025-offline-progress.md).
- **The knowledge page appears with the first KP** (operator, 2026-12-25), which a boss
  can pay before the first retreat, with a green cue: there is something to do.
- **Knowledge is its own upgrade page, right after AP upgrades in the nav** (operator,
  2026-12-26), apart from the retreat page. Its name is his to choose; the mockup says
  "KP upgrades" as a placeholder.
- **No extra KP for a stretch in the first version** (operator, 2026-12-25). Add it after
  playing a real retreat, once run lengths are known.

### 31. Build plan for the first retreat (save change approved, operator, 2026-12-25)

Four stacked PRs. Slices 2 to 4 are released together.

1. **One "fresh run" setup** (built). `Game.hardReset` repeats the constructor, and a retreat
   would be a third copy. Give them one shared path. Hard reset also stops keeping past
   runs. No other change for the player.
2. **Knowledge and save 2.13** (built). The nodes, KP awards and gates live in YAML. Bosses pay
   KP on their first defeat, the nodes and the lifetime bonus take effect, and the level
   cap becomes 5 + retreats instead of a constant. Built, with three details: every load
   checks that a save holds at least the KP its retreats and beaten bosses pay, rather than
   paying old saves once; the fights node also strengthens an offhand weapon's follow-ups;
   and entry costs rise with KP's character EXP, as they do with Discipline.
3. **The retreat** (built). Resets and keeps what §2 and 0024 §2 say. Items lock until they
   drop again, half the mastery levels stay, then ×3 catch-up. A run in progress ends
   first. The roaming boss waits for a zone boss win in the current run, so it can't
   turn up in a fresh run's first fights. Charms stay unlocked and worn
   (0024 §6). Enemy levels rise by 2 with each retreat (0006 §8c; accepted to try, §32).
4. **The pages** (built). The retreat page shows now → after for level cap, stat cap and KP,
   then asks for confirmation. A knowledge page spends KP. Both get a mockup first.

**Save 2.13, all additive:**

| Field                              | Meaning                                           | A save without it                                        |
| ---------------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| `retreatCount`                     | Retreats so far; sets the level cap and the gate  | 0                                                        |
| `knowledge.earned`                 | KP ever earned; never goes down                   | 1 for each zone 1 boss (zone and roaming) already beaten |
| `knowledge.nodes`                  | Node id → level. Unspent KP is worked out from it | none                                                     |
| `knowledge.planned`                | A respec waiting for the next retreat (§4)        | none                                                     |
| `adventure.items[].locked`         | Owned, but not found again this run               | not locked                                               |
| `adventure.items[].bestMasteryExp` | Best-ever mastery EXP, for the ×3 catch-up        | the item's mastery EXP now                               |

Tests load a 2.9 save with both bosses beaten, one with neither, and check that a
retreat keeps exactly the "kept" column. An older
2.x build keeps the new fields and writes them back, but it doesn't act on them: a 2.9
build lets locked items be worn and stops at level 5.

Left out of the first build: overflow, Renown, milestones, capstones, meditation,
Homecoming, Keepsake and tree loadouts.

### 32. The retreat and knowledge pages (operator, 2026-12-27)

- **The mockup's retreat page is approved**, and so is the knowledge page's layout. The
  nodes are named "cover your basics" (student), "hold your ground" (combat) and "learn your
  way" (walker).
- **The retreat page stays up for good after the first retreat**, from level 1, and never goes
  back to `???`, so progress to the next retreat is always in view. The first run keeps the
  level 5 teaser (§27).
- **Knowledge spending is a separate page**, like the AP page.
- **The KP page is called "KP upgrades"** and matches the AP upgrades page: the KP to spend shows
  beside the page name in the nav. Upgrade pages should share one standard look.
- **Two boxes at the top**: the big number of KP to spend on the left, and "lifetime KP" with its
  passive bonuses on the right. The header makes clear those are all-time.
- **The confirmation mentions items**: you keep them and their levels, but have to find them again.
  He agrees with finding each at least once (0024 §2) and may revisit how it works.
- **Node sizes: try set D first.** He suspects the nodes are too strong and pictured more, smaller
  levels (one fewer win each). His alternative: 1 KP starter upgrades with a special boost, then a
  repeatable one with weaker steps. Set D is already shaped that way (3 fewer wins, then 1 each),
  but stops at 4 levels. Not decided. Sizes tried in the sim are in the
  [numbers draft](../drafts/0012-first-retreat-numbers.md) §11.
- **Enemy levels +2 per retreat** is accepted to try, and can be tweaked later. Now +1 (operator,
  2026-12-29, 0006 §8c).
- **A saved respec replaces everything bought**, including nodes bought after saving it; the
  page says so. "cancel" only leaves planning, and a separate button drops a saved plan. This
  differs from the mockup, where cancel also dropped it (staffy-boi, for his review).
- **The retreat may ship before zone 2**, with zone 2 next.

### 33. KP tiers and growing income (operator, 2026-12-29)

**Decided in direction:**

- **There will be a lot of KP upgrades.** They are the game's loadout, as Time Studies are bought with Time
  Theorems.
- **They come in tiers, with a clear jump in cost between them.** A player pretty much finishes one tier before
  starting the next. His example: 50 KP for all of tier 1, then about 250 for tier 2.
- **What can be bought may be gated by level**, and locked upgrades still show, as on the other upgrade pages.
  The player can see what to look forward to: "next time I retreat, I get this". The quality of life bonuses
  (§5) show the same way.
- **KP upgrades bridge the gaps where progress stalls.** For example, one upgrade at 100 KP with a
  ridiculous boost to EXP, a shot in the arm for the next run or two.
- **KP income grows and the bonus per KP stays small.** He is fine with the proposed amounts and with runs 5 to 7
  taking 10 to 16 hours "for now" ([numbers](../drafts/0012-run-6-level-wait.md)).

**How his sizes fit that income** (staffy-boi): KP ever earned is about 8 to 11 when run 5 starts, 21 for run 6,
53 for run 7, 153 for run 8 and 469 for run 9. So a 50 KP tier 1 fills as run 7 starts, and a
250 KP tier 2 during runs 7 to 9. With tier 1 full, a 100 KP upgrade is in reach as run 8 starts.
Today's nodes cost 16 KP in all, so tier 1 has room for about 34 KP more.

**The tree** (operator, 2026-12-29, answering what makes it a loadout). It is a hierarchy, readable and
scrollable. Much of tier 1 is optional, with perhaps one major upgrade required for tier 2. The player can
fill in cheap upgrades, or forego them and stretch for a bigger one further along, taking optional branches out
and adding them back when there is KP to spare, as in AD's tech tree. Drafted in
[the KP tree](../drafts/0012-kp-tree.md), which gates tiers by the level cap (staffy-boi's pick, for his review).

**The page** (operator, 2026-12-29): simpler than the first mockup, in the style of Antimatter Dimensions, with
lines and clear tiers of what comes after what. It has to be nailed, because the Tomes of Magic will need the same.

**Major upgrades change how the game plays** (operator, 2026-12-29), as AD's study 181 does: "exactly what I'm
looking for".

**Live since 2026-12-29** (operator: go ahead now, his playtest is only at level 3): the smaller lifetime
bonus, the stronger starting upgrades and the growing KP per retreat, in `knowledge.yaml`. A save's KP floor
follows the new awards, so a save with 4 or more retreats is paid the difference.

**Tier 1 is built** (operator, 2026-12-29, on the second mockup: good enough to start, tweak it later). Its
major upgrade, "a wider world", owns auto-farm from the start of every run, without buying it with AP
(staffy-boi's pick, for his review). An upgrade needs one level of the one before it. Those owned before the
tree stay owned without it. A respec starts from what is owned, and upgrades are taken out or added. Tier 2 isn't
named until "a wider world" is owned, and then a notice says that it isn't built yet (operator, 2026-12-30). The page uses the player's own theme, not the mockup's Gruvbox:
yellow for owned and green for buyable, as on the AP page. On wide screens the
details, the bonuses from all KP ever earned and the respec sit on the right, in that order. Phones have the
same order under the tree, and there the details stay at the bottom of the screen while the tree is on it
(operator, 2026-12-29).

## Alternatives considered

| Option                                            | Pros                    | Cons                                                       | Why not                                                   |
| ------------------------------------------------- | ----------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| Zones unlocked by flags (clear zone N → zone N+1) | Clear progression       | Mastery can't buy early access; a second gate beside level | The operator wanted difficulty alone (later changed, §29) |
| Keep stats or upgrades through retreat            | Softer reset            | Runs don't restart, so automation milestones mean little   | The operator wants a real restart, softened by milestones |
| KP only spendable (no all-time track)             | One mechanic            | Spending feels like losing progress                        | Cookie Clicker's split rewards both                       |
| Scale KP by depth from the start                  | Rewards deep runs early | Harder to balance before adventure exists                  | Deferred by the operator                                  |

## Rollout & verification

After 0009's machinery and the first adventure zones (0006). It needs the
simulator ([0014](0014-balance-simulator.md)) to check run lengths across
retreats. Tests: the reset keeps exactly §2's "kept" column; the cap raise;
KP accounting (earned vs spent); milestone application on a fresh run.

## Open questions

- **The trees**: regrouped by type of gameplay (§25, gamey-boi to
  propose), and whether they have to be unlocked first (for example by
  retreat count).
- **How KP is earned**: the shape is decided (§22 and §29: each boss pays on
  its first defeat, on a curve that rises to zone 10; Renown; the overflow
  curve). Still open: the per-zone numbers and the KP budget, sized with the
  simulator (§29).
- **The global multiplier from all-time KP**: how big it is. How it stacks
  is settled (operator, 2026-12-14): it multiplies with the other sources,
  bonuses inside each source add, and certain upgrades may stack on top on
  purpose (0006 Open questions).
- **The level curve**: how hard training stalls, and where adventure takes
  over. To be sized with the simulator ([0014](0014-balance-simulator.md)).
- Resolved: the first retreat's stat target is the run's stat cap, 25
  (§26). OUTLINE is a snapshot (operator, 2026-12-12); §24 moves active vs
  passive to the AP tree. Quest progress across retreats follows adventure's
  rules in §2 (0008; operator, 2026-12-14). Big numbers: plain doubles reach
  ≈1.8e308 and L20 costs about 1e57 (operator, 2026-12-12); the number
  notation setting shipped in 0.16.0.
