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
[Appendix](#appendix-gamey-bois-proposal-rounds), keeping their numbers. The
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
|                                          | Name, settings, journal/story, play time, all-time stats     |

- Each retreat raises the level cap by +1 and the stat cap by +5 (0006).
  These are not tree nodes.
- The kept/reset split is new saved state (`retreatCount`, KP, tree
  nodes), all additive fields (0009). The reset itself is a game action,
  not a save migration.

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

### 6. The retreat screen

A before/after preview, as in Grimoire and AD (the Cookie Clicker wiki
describes none; [reference](../reference/cookie-clicker.md)): what the
player keeps and loses, the KP they'll gain, the new level and stat caps,
and any retreat milestone this retreat reaches. Flavor text frames it in the
fiction. The operator writes it; STORY.md has the first-retreat blurbs.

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
  per boss. All other KP comes only from retreating (0006 §13).
- **Overflow: undecided** at the time (settled by §15–22). If kept, it
  needs a save field and a migration (0009).

### 11. Operator responses to §10 (2026-12-12)

- **Hindsight: yes in spirit, but milder.** A passive effect of KP lowers
  the level-cost multiplier, but **not as far as ×33**. Closing the ×100
  gap is meant to take **all the systems together**: Hindsight, the KP
  multiplier, tree nodes, gear, jewelry, the bestiary and achievements.
- **KP starts as a precious few and scales up** (Goals).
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
- **The active vs passive choice lives in the AP tree** (§24, 0006 §8),
  which carries over across retreats and can be respecced.
- **OUTLINE stays as a snapshot** of the original ideas and isn't edited.
  The design docs supersede it, and the ROADMAP says so.

### 26. The first retreat's requirement (operator, 2026-12-13)

- **The first retreat requires level 5 (the first run's cap, shown as
  "Max level", [0002](0002-act-1-progression.md)) and the four physical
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
- **The stretch to retreat: a few hours, timed from the adventure unlock**
  (operator, 2026-12-13; start point 2026-12-14, not L5) for a player
  checking in about every 10 minutes. It should feel like a big lead-up.
  Adventure's AP rate, the AP upgrades and Second Wind are sized together.
  **Refined (operator, 2026-12-14):** about 1 h for a very active player and
  2–3 h for most (0006 §11).
- No save changes: L5 saves with stats at 21–25 are already valid.
- **Stat EXP past the cap: yes, as an option** (operator, 2026-12-13).
  §3's overflow-to-KP counts it. Whether it ships, and how much it pays, is
  settled during adventure balancing.

### 27. Level 5 additions (operator, 2026-12-13)

L5 adds no new training system (studying is meant to fade). It adds two
small things, neither needing a save change:

- **A Retreat page unlocks at L5** (replacing "Ready to Retreat" as a goal
  widget). It opens with the character's own thought (text below) and lists
  what a retreat needs: Max level ✓, Strength x/25, Agility x/25, Willpower
  x/25, Endurance x/25. It teaches what a retreat is before it's available.
  Its appearance is the single next-goal cue
  [0003](0003-ui-cue-vocabulary.md) allows.
  - **Shape**: an information page like Grimoire's, showing what a retreat
    needs and what it gives. Until retreating exists, the Retreat button is
    greyed out with "Coming soon".
  - **Rewards**, between the requirements and the button: the next run's max
    level (5 → 6, from `levels.retreatCapGain`) and stat cap (25 → 30), then
    knowledge points and lifetime KP as dashed, dimmed placeholders until KP
    exists, using the same before → after arrow with the example "0 → 2".
    Lifetime KP is there so players know to look at its passive multiplier.
    A two-paragraph note under the rewards: "Knowledge points (KP) can be
    spent to unlock powerful new upgrades that persist after a retreat. Your
    lifetime KP also gives a passive bonus to EXP gain."
  - **Nav**: a navbar button after Adventure and before Journal.
  - **Checklist look**: the same colours as the adventure unlock's
    requirements. Met items turn green with a ✓. Items stack one per row on
    phones and become two columns once the list is 30rem wide (a container
    query). The adventure unlock and the retreat rewards (2×2: real rewards
    on top, KP below) use the same layout. A KP preview can join it once
    retreat and KP exist.
  - Prior art: [Grimoire's retire screen](../reference/grimoire.md) (batch 2).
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
  about 17.5M stat EXP. About 3 h at 10-minute check-ins needs about 200×
  the maxed Act I study rate. With Second Wind at ×2.5, adventure's AP rate
  and AP upgrades carry the remaining ~80×. The sim must model the stretch
  after L5 before AP is tuned.
- **No stopgap before adventure** (operator, 2026-12-13). Until adventure
  ships, studying alone makes the 20→25 stretch very slow. Accepted;
  nothing is scaled in the meantime.

### 28. Effort gate: journey EXP and journey AP (operator, 2026-12-13)

- **Every retreat also requires EXP earned this journey and AP earned this
  journey**, on top of §26's level and stats. Both thresholds scale up with
  each retreat.
- **Why both:** EXP alone rarely binds, since reaching the level cap already
  takes that much. Together they stop a player farming one system to retreat
  fast. Even a quick journey has to touch every mechanic, adventure included.
- **Count earnings, not balances:** EXP is spent on upgrades, so spending
  never sets a player back.
- **Save change approved** (operator, 2026-12-13): two journey counters
  that reset on retreat. Additive, so a 2.x id addition (see
  SAVE-MIGRATIONS.md). The journey-EXP counter also serves §3's overflow.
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
  KP is just "KP". A journey runs from setting out to retreating home. Add a
  counter only when something uses it. The game's `lifetimeExp` already fits:
  it doesn't reset on retreat.

- The numbers are open (see Open questions): a pacing call (operator,
  2026-12-14); meeting them should feel like an accomplishment without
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
    mostly starts after the first retreat (operator, 2026-12-14; 0006 §11).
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
  from retreating (§9, 0006 §13).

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

## Appendix: gamey-boi's proposal rounds

Proposals from 2026-12-12, kept for their derivations. None is approved as
written; see the response section after each.

### 7. Numbers: gamey-boi's proposal (2026-12-12, not yet approved)

Every number here is an estimate; no simulator existed yet
([0014](0014-balance-simulator.md)).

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
