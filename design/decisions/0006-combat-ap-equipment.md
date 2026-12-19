# 0006: Combat, AP and equipment

- **Status**: Accepted (operator, 2026-12-14) for the design settled
  2026-12-13/14, including the combat model, offline rule and scaling
  directions (§8b, §9a). The numbers stay provisional: they come from
  gamey-boi's scaling pass (`design/drafts/adventure-scaling.md`) and
  are tuned later
- **Date**: 2026-12-12
- **Scope**: adventure manager, combat resolution, AP, equipment and drop
  tables (YAML), the stats manager (AP → stat EXP), save format (equipped
  items, item counts)

## Context

[0005](0005-adventure-mode.md) fixes the world. This doc fixes how a
player fights through it: what an adventure costs and pays, how fights
resolve, and how gear drops and scales. OUTLINE's adventure page section is
the starting sketch:

- zones gain AP and cost EXP
- AP buys stat EXP
- a run of fights succeeds or fails
- failure costs HP and gives a little EXP
- zones have standard gear tiers with small odds of higher ones, plus set
  bonuses

## Goals / Non-goals

- Goal: run 1 gets through zone 1 and partway into zone 2 (operator,
  2026-12-14, replacing "about zone 5"). Max character level, which takes
  several prestiges, plus deep gear mastery, is needed to beat zone 10
  (0005 §4).
- Goal: gear tells the story. Junk in adventure (a Yankees cap, a baseball
  bat), proper adventuring armor in quests.
- Goal: collecting gear is a progression path (see §3), alongside the
  bestiary (0007).
- Non-goal: the bestiary and its bonus (0007). Magic and spell loadouts
  (Act III).

## Prior art

- OUTLINE's armor tiers and set bonuses.
- [NGU Idle](../reference/ngu-idle.md): per-enemy drops, boss-only
  items, items merged to level 100, and set completion bonuses.

## Decision

### 1. Level and stat caps

Operator, 2026-12-12:

- **Run 1 reaches character level 5.** Each retreat adds +1 to the level
  cap, so **15 retreats reach max level 20**.
- The stat cap is 5 × character level, so level 20 lets the four physical
  stats reach 100 each. Once magic unlocks, Intelligence and Wisdom make it
  six stats.
- Base power should keep scaling steeply. Stat 70 should be far stronger
  than stat 60, not 17% stronger.
- **Late game (idea):** raise the level cap, and with it the stat cap,
  again, perhaps doubling it (level 40, stat 200) during the later Tome
  stages.

Facts from code (gamey-boi, 2026-12-12):

- The code has no character level cap today. The run-1 cap appears only in
  docs: 0002 lists it as open, with 4 vs. 5. The operator's answer above is
  5, so the run-1 stat cap is 25. Gamey-boi's earlier estimates assumed 4.
- Stat EXP to reach level n is 200·(1.5ⁿ − 1) (`STAT_BASE_COST` 100,
  `STAT_COST_MULTIPLIER` 1.5). Going 0→20 costs about 504× going 0→5.
- **AP must earn stat EXP at roughly 20–50× the Act I training rate**, or
  run 1 stalls. This is the most important number in this doc.
  **Revisit (2026-12-13):** the first retreat now needs stats at 25
  ([0012](0012-retreat-and-knowledge.md) §26), which needs roughly 200×
  (AP rate and AP upgrades together) for a retreat about 3 h after L5, or a
  longer L5-to-retreat stretch. The operator set it to a few hours for a
  player checking in about every 10 minutes (0012 §26).
  **Operator, 2026-12-13:** adventure starts at about **2.5×** the stat
  EXP rate of fully maxed studying (not the base Act I rate), and AP
  upgrades take it far beyond that. Resize this section's numbers to match.

**Stat rules from OUTLINE stand** (operator, 2026-12-12):

| Stat         | Gives        | Actual value                 |
| ------------ | ------------ | ---------------------------- |
| Strength     | attack       | its level                    |
| Agility      | attack speed | its level                    |
| Willpower    | defense      | its level                    |
| Endurance    | HP           | 5 × level (500 at level 100) |
| Intelligence | mana         | 5 × level                    |
| Wisdom       | mana regen   | level ÷ 4 per second         |

OUTLINE's "first stat max 20 at character level 4" predates the run-1 cap
of 5: the cap is now 5 × level, so 25 at level 5 (§1).

### 2. Gear registers

| Layer     | Example items             | Feel                    |
| --------- | ------------------------- | ----------------------- |
| Adventure | Yankees cap, baseball bat | Junk that works, barely |
| Quest 1+  | Proper adventuring armor  | Serious; the game turns |

Item lists are the operator's (story-boi can draft options).

### 3. Gear mastery (operator, 2026-12-12)

Collecting copies of an item, about 100 for the maximum, masters it.
Mastery does two things:

1. It raises **that item's** stats.
2. It raises **the slot's** stats overall, so the bonus stays when the
   player equips something better in that slot.

The player never stops getting stronger, so completionism pays. Reaching
zone 10's boss should need most gear well into its mastery, not all of it.

**Across retreats** (operator, 2026-12-12): item mastery is kept, but the
items themselves are not. After a retreat the player has to find an item
again before using it. Once found, it comes back at the mastery level it
had before, so the player picks up where they left off. Prestige should
never feel like a loss.

_Updated by §5:_ the thing that persists is now concretely the **item
level** (0–100; jewelry up to ~1,000). After a retreat the item has to
be re-found and comes back at its base stats (§5).

Numbers for gamey-boi:

- superseded by §5 (100 item levels)
- the size of the item bonus and the slot bonus
- how it stacks with the bestiary bonus (0007)

### 4. Drops: run-share draw, bosses farmable (operator, 2026-12-12)

From NGU Idle's model ([reference](../reference/ngu-idle.md)):

- **Each zone has its own set of enemies**, and each regular enemy has
  two items, one hand item and one armor piece (2026-12-13, §8a,
  replacing per-enemy drop-rate tables).
- **Some items drop only from bosses**: each zone's two jewelry pieces,
  plus a rare third (§8a). Once the player is strong enough, they can **farm the bosses**
  for them.
- Drop tables live in YAML with the zone and enemy data (hard rule 3).
- **Every creature has its items** (two per regular enemy, §8a).
- **The end-of-run treasure chest** (operator, 2026-12-13, replacing the
  same day's "one item per run, extra drops, deaths keep loot"):
  - **Every completed run ends in a chest with one guaranteed item**
    from a creature fought that run, **weighted by fights**: if 6 of the
    run's 12 were one creature, its item has a 50% chance. Area spawn
    weights therefore shape the loot, and item ceilings (§5) set the
    pace, not luck.
  - **During the run, each kill has a small chance to drop** that
    creature's item on the spot.
  - **Both can be trained up**: a higher per-kill drop chance, and extra
    items in the chest (for example a chance at a second, later a
    third). What raises them (AP, KP or milestone upgrades) and the
    numbers are open, for gamey-boi and the sim.
  - **Dying loses the run's loot** (operator, 2026-12-13): the player loses
    everything from the run, meaning the chest and the items that dropped
    during the run, along with the run's EXP and entry cost (§8a, §8b). This is what discourages
    fighting above the character's level.
  - **First encounters are special** (operator, 2026-12-13): the first
    time a creature is defeated, it **drops one of its two items,
    guaranteed**, at random, and its bestiary entry gets its first blurb
    (0007 §1; the entry itself appears on first sight). Both are
    banked only when the run completes. If the player dies, they are lost
    with the run, and the guarantee carries over to the next run's first
    fight with that creature until a run is completed with it. This is
    the big jump on entering a new area.
  - **A later upgrade biases the split** between an enemy's two items,
    raising or setting the chance of the one the player wants. What
    unlocks it, and how far it goes, is open.
  - **Bosses: the first kill always drops the boss's item.** After that,
    boss jewelry is random like everything else: a per-kill drop chance
    during the run, and a share of the chest.
- **Focus runs are how a player targets a specific item, or farms a
  jewelry piece,** they care about (operator, 2026-12-13), and they need
  the whole zone unlocked first (the focus page in §8a).

### 5. Item levels: drops set the ceiling, item EXP fills it (operator, 2026-12-12)

- Items have **100 levels**.
- **Drops set the item's level ceiling** (its mastery), up to 100. This
  persists through retreats.
- **Each drop normally adds 1** to the ceiling.
- **Higher-level drops come from a KP page upgrade** (operator,
  2026-12-12). It has about 5 levels, and each gives a chance at a
  higher-level drop. One level makes level-2 drops possible, and five make
  up to level 6 possible. A level-n drop adds n to the ceiling.
- **Drops past a ceiling of 100 feed the item's own mastery.** It builds
  up EXP, and its level sets the item's **starting level after a
  retreat**. For example, mastery 5 means the re-found item starts at
  level 5.
- **Item EXP raises the item's level** up to that ceiling, and with it the
  item's stats. **Equipped items earn item EXP** from fighting (operator).
- **Item EXP split: the player chooses the mode** (operator, 2026-12-13):
  **Lead + share** or **even split**.
  - **Lead + share** (gamey-boi's proposal): one pinned Lead item takes
    50% of item EXP, and the rest split the other 50%.
  - **Even split**: every equipped item gets the same share.
  - An item at its ceiling passes its share on, so the choice only
    changes the order items level in, never the total. No choice is a
    trap.
  - Rejected options:
    - sliders: too fiddly on mobile
    - routing by style (weapon from kills, armour from hits taken):
      armour stalls in easy zones
    - random: no player choice
  - Collector nodes can raise the Lead share to 75%.
- **Items in the inventory earn nothing.** An NGU Daycare-style mechanic is
  "later, if at all".
- **Stats are fixed per item**: no random rolls. An item is a name, a
  level and a ceiling.
- **A maxed item is about ×2 to ×10 as strong as at level 0.** NGU uses ×2
  ([reference](../reference/ngu-idle.md): "Level 100 doubles the item's
  level-0 stats"). The operator leans higher; the sim decides.
- **After a retreat the item has to drop again** before it can be equipped.
  **Its ceiling survives, but its level resets** (operator, 2026-12-12).
  The re-found item has its base stats and has to be leveled again up to
  its ceiling.
- This **replaces the "~100 copies" mastery in §3** with a concrete
  mechanic.
- **The slot bonus from §3 stays, and it is cumulative** (operator,
  2026-12-13): every mastered item adds to its slot's bonus, so mastering
  every weapon keeps paying, not just the best one. Gamey-boi flagged
  additive-per-item as the biggest runaway risk of the options; the sim
  sizes the per-item amount so it can't flatten zone 10 on its own.

### 6. Inventory and slots (operator, 2026-12-12)

- **No slot limit and no inventory management.** Unlike NGU, the inventory
  is a **list of every item found**, each with its level and ceiling. The
  player picks what to equip from it. A duplicate drop raises the ceiling.
- No loot filters, no "inventory full", no trash.
- **Equipment slots** (operator, 2026-12-13, adding gauntlets): **5
  armor slots** (helm, gauntlets, breastplate, legs, boots), **weapon**
  and **offhand**, plus **1 amulet and 1 ring** to start.
- **More jewelry slots unlock over time**, up to about **10–12 rings** and
  **3–4 amulets**. **Achievements unlock the extra slots** (operator),
  which gates when each one arrives. **Deferred**: extra slots aren't
  needed until well into questing.

_Updated by §19:_ two hand slots (main hand, off hand); 1 amulet, 2 rings
and 2 charms to start; extra slots come from AP, KP, milestones and
achievements.

### 7. Jewelry: the long-term mastery (operator, 2026-12-12)

- **Rare, special items**, much more powerful than regular gear.
- **Jewelry's level is its mastery: the drop total.** There's no ceiling
  to fill and **no item EXP**. Max level is about 1,000.
- **A re-found piece comes back at its full level at once** after a
  retreat. This is the game's passive "gets better over time" track.
- **Later jewelry drops count for more** (for example +3), so 1,000 is
  reachable without 1,000 literal drops.
- **A maxed piece is about ×10** its level-1 power.
- Upgrades, for example tree nodes or milestones, can **raise the jewelry
  drop chance** later on.

### 8. Adventure points (operator, 2026-12-12)

- **No NGU-style boosts.** Kills award **adventure points (AP)** instead.
- **AP purchases don't reset at retreat** (operator, 2026-12-12, revising
  the earlier "AP resets"). The AP tree carries over, and **the player
  can choose to respec it**.
- **Unspent AP resets at retreat** (operator, 2026-12-13). Later upgrades
  let the player carry some of it over (the earlier "keep a growing
  percentage of AP" idea). Which tree they sit in, and how much, is open.
- **An AP upgrade page**, or a section of Upgrades, where AP buys run
  improvements and **unlocks abilities**. What exactly it buys is open.
- **The AP upgrades form their own tree with an active vs passive split**,
  AD-style (operator, 2026-12-12). It buys multipliers and other
  upgrades. This takes the active/passive role off the KP trees (0012
  §24).
  OUTLINE's "spend AP on stat EXP" is one candidate.
- **AP upgrade: Discipline toward stat EXP** (operator, 2026-12-13). AP buys
  a growing share of Discipline's multiplier applied to stat EXP, capped at
  about **25%**. Discipline itself stays character-EXP only (0012 §27);
  this is how adventure opens the link, scalably, under AP control.
  - **Lead recommendation: the share is an exponent**, stat EXP ×
    Discipline^share. At Discipline level 9 (×512): 10% gives ×1.9, 25%
    gives ×4.8. A 25% exponent is about ×1.19 per Discipline level, close
    to gamey-boi's damped ×1.2 proposal. A linear share (1 + share × (D −
    1)) would give ×129 at 25%, which flattens the stat wall on its own.
  - AP purchases survive retreat (above), so the share carries into later
    runs, where Discipline climbs higher.
  - Size it with the sim, together with Second Wind and the AP rate.
- **Shaped like Antimatter Dimensions' upgrades** (operator, 2026-12-16):
  many upgrades with few levels each, for variety, plus a few that scale
  permanently with no cap, the way Discipline does. Next after this doc:
  the AP tree's own design doc. Details (operator, 2026-12-16):
  - **Its own upgrade page, after the main Upgrades page**, laid out as
    an AD-style grid. Whether it splits into active and passive is open.
  - **Permanent scalers** are long-term upgrades with diminishing
    returns and rising cost, like AD's forever-scaling upgrades, which
    get their own autobuyers. Which ones exist comes from scaling tests
    and need.
  - **AP resets at retreat** (operator, 2026-12-16, correcting "AP
    persists"): purchases and unspent AP both go; KP is what persists.
    Ways to unlock AP upgrades permanently come over time. This replaces
    the "purchases don't reset" and respec bullets above.
  - **Autobuyers are KP territory**, later: from milestones (total
    retreats) or KP unlocks, not from AP.
  - **The AP page unlocks when the first AP is earned**, with a journal
    entry. It arrives with the Bestiary tab (0007), so one entry may
    cover both.
  - **Free features can move behind AP unlocks** (auto-retry and the
    like).

### 8a. Death and bosses (operator, 2026-12-12)

- **Zones are played in short runs** (operator, 2026-12-12).
  - **The first run is a mixed run**: about 12 random enemies from the
    area's weighted pool. Only area 5's mixed run ends with the zone
    boss.
  - **Focus runs** fight one enemy: about 12 of it, then a chance at an
    item. They unlock through the focus page below (2026-12-13): a
    zone-wide gate first, then a 25-run chain per enemy.
  - The unlock counts are their own completion counts, **not bestiary
    kills**. All thresholds are data, tuned with the sim.
- **Focus unlocks reset at retreat.** A retreat-count QoL milestone later
  unlocks the first focus run in each zone, then eventually all of them.
- **Area unlocks reset at retreat too** (operator, 2026-12-14): each area
  again needs 10 completions to open the next. An upgrade, perhaps bought
  with KP, lowers that over time, eventually to 1, so replaying a known
  zone gets much faster.
- **Dying loses the EXP of the current 12-enemy run**, not just the
  current fight. The player also loses the run's loot (§4) and its AP,
  but keeps the stat EXP from each creature already beaten that run. A
  death **just stops the run** and nothing takes the idle slot: the
  player is idle and must pick an area or a Library action again
  (operator, 2026-12-14, replacing "back to Research" and, before it,
  "random training in the previous zone"). An unaffordable entry still
  hands the slot back to Research. **There will likely be more than one
  idle slot later**, so adventure must not assume it owns the only one.
- **Zones are split into areas** with their own enemies (0005 §3), for
  example Secaucus Junction inside NJ Transit. The runs and focus unlocks
  above apply per area.
- **Each area unlocks after 10 completions** of the one before it
  (operator, 2026-12-12). That day's focus rule is replaced by the
  2026-12-13 focus page below.
- **Enemies are a zone pool, weighted per area** (operator, 2026-12-13,
  replacing gamey-boi's earlier fixed 3 enemies per area). Each zone has a
  graded pool of enemies, weakest to strongest, and each area draws from
  it with its own spawn weights. Area 1 is mostly the weakest and
  second-weakest, with a low chance of the third. Area 2 shifts toward
  the second and third, with less of the first, and so on up the pool.
  - **Purpose:** a fresh character at the adventure unlock (every
    physical stat at 5, `balance.yaml` `adventureRequirement`) can beat
    one or two enemies but not finish a run, so they keep training.
  - The pool holds the zone's **5 regular enemies** (gear set below).
    With the two bosses that is 7 bestiary records per zone, 70 across
    adventure. **The bestiary keeps +2% per record** (operator,
    2026-12-13), and its cap is whatever that gives, about ×6.2 under
    0007 §3's formula, not a ×5.7 target.
  - **Open, for gamey-boi and the sim:** the weight table per area.
- **5 areas per zone stays** (operator, 2026-12-13), 50 areas in all.
  The 5th area holds the zone boss. **The first zone-boss kill opens the
  next zone** (operator, 2026-12-13, confirming gamey-boi's earlier proposal): the
  previous zone must always be beaten once. A newly opened zone can still
  be too hard at first, so zones are gated by that kill and by
  difficulty.
- **Each zone is one gear set** (operator, 2026-12-13, replacing the
  same day's "pair shares jewelry, stronger second boss"):
  - **5 regular enemies per zone, each dropping two items: one hand item
    and one armor piece** (operator, 2026-12-13, replacing a same-day "10
    enemies, one item each"). Across the 5 enemies the hand items are **3
    weapons and 2 shields** (shields count as arm loadout), and the armor
    pieces cover the **5 armor slots** (§6). So each zone is a set of 10.
    _Updated by §19:_ a 15-item set (5 armor, 5 hand items: a shield and
    four weapons, 1 amulet, 2 rings, 2 charms), with new trinket sources.
  - **A run's drop picks one of the enemy's two items at random**
    (operator, 2026-12-13). The split is data: 50/50 to start, or one
    group (hand items or armor) made rarer to balance, tuned with the
    sim.
  - **Each zone has two bosses** (operator, 2026-12-13), and both drop
    rare special items: the zone's **jewelry** (§7).
    - **Zone boss: an amulet. Roaming boss: a ring.**
    - **A rare third piece**, more powerful, can drop at a low chance
      from either boss, so **3 jewelry pieces per zone**. It is a
      long-term chase item: once leveled, its power rewards long play.
      The rare third piece is a **ring in some zones and an amulet in
      others**, set per zone in data, with more rings than amulets because
      more ring slots unlock (§6) (operator, 2026-12-13).
      _Updated by §19:_ 5 trinkets per zone. The zone boss drops the
      amulet, the roaming boss a ring, either boss a rarer ring, and 2
      charms drop at a low chance from every enemy in the zone.
    - **The zone boss** is the tougher one and sits at the end of area 5.
    - **The roaming boss** can turn up at random in any area, in place of
      any single fight, except the area-5 boss fight: the zone boss
      always takes precedence there.
    - **It starts roaming once the zone boss has been beaten once**
      (operator, 2026-12-13). Its appearance chance is data, tuned with
      the sim.
  - Areas may also lean toward bonuses for particular stats (an idea,
    not yet decided).
- **Pairs are a tone grouping** (0005 §3): zones 1–4 and 6–9 are four
  pairs that share a tone, and zones 5 and 10 are special zones, each
  giving a map piece on its first clear. Special zones have 5 areas and a
  big area-5 boss, and follow the same set and boss rules.
- **The Light Golem stays in Quest 1** (operator, 2026-12-13), as 0005 §5
  and 0008 §1 have it. Adventure's final boss is the Hydra (0005 §5).
- **Focus page, per zone** (operator, 2026-12-13): **10 successful runs
  in each of the zone's 5 areas, 50 in all, unlock focus on the zone's
  first enemy**, on **its own focus training page**, an alternative to
  the area runs.
  - **About 25 focus runs of each enemy unlock the next**, weakest first.
    Both numbers are data, tuned with the sim.
  - **Both bosses join the end of the chain** (operator, 2026-12-13):
    the zone boss, then the roaming boss, each on a respawn cooldown, so
    the jewelry can be farmed on purpose.
  - **Unlocking a focus page gives a completion bonus** (for example
    completion points or a stat bonus). Its form is open, and it has to
    fit 0007's open stacking rule.
  - The threshold (10 per area) is data, tuned with the sim.
- **Combat auto-resolves** (operator, 2026-12-13): see §9.
- **Once the boss can be focused, it respawns on a cooldown.** While it
  runs, the player can
  **wait on the boss** (idle) or **fight other enemies for EXP and drops**
  and switch back when it's ready. An "auto-return to the boss when ready"
  option is the natural QoL for this.

### 8b. Adventure pays back character EXP (operator, 2026-12-13)

> **Superseded for the early game by §15** (2026-12-15): EXP is spent to
> set out, and the payback below is unlocked by KP upgrades later rather
> than paid from the start.

- **Going on an adventure costs character EXP**, and **winning pays EXP
  back**. A successful run that doesn't take too long returns more EXP than
  it cost, so adventure is a net gain when played well, on top of AP and
  drops.
- This keeps character EXP useful after the level cap, alongside Second
  Wind ([0012](0012-retreat-and-knowledge.md) §27), and fits the stall
  rule (0012 §23): with no EXP, the player can't set out.
- **Scaling** (operator, 2026-12-13): **each zone gives more AP and EXP
  than the one before, and costs more**, about ×10 per zone. The AP
  growth rate is for the sim. (The first proposal, ×1.6 per area on its
  own, fell behind income; the level scaling below closes the gap.)
- **"Doesn't take too long"** (operator, 2026-12-13): an area at the edge of
  the player's strength, where each fight is a long back-and-forth, earns
  less or about breaks even. A cheaper, lower area cleared quickly, at 2–3
  hits per foe, earns the most. So EXP farming rewards picking an area
  you can beat comfortably, not the hardest one you can survive.
- **Mechanism: a fixed reward per run** (operator, 2026-12-13). Slow
  runs simply earn less per minute; there is no hidden penalty for hits
  taken or time spent.
- **Death forfeits the entry cost** (operator, 2026-12-13), along with
  the run's EXP and loot (§4, §8a). This makes picking an area you beat
  comfortably the clear best play.
- **Level-scaled** (operator, 2026-12-14): the entry cost and the reward
  are also multiplied by `powerMultiplier^(level−1)` (`balance.yaml`,
  ×10 per character level), the same factor as click, idle and Research.
  The zone's ×10 sits on top. This replaces the ×1.6-per-area curve
  alone, which fell behind income (about 2 new areas per retreat against
  ×10 per level). The per-area step inside a zone is for the sim.
- **The payback is ordinary character EXP** (operator, 2026-12-14). It
  counts toward the next level like clicks and Research, so there is no
  second pool and no save change.

### 9. Combat and pacing

**Operator's direction (2026-12-12), to ideate later:** combat power is
**base stats × masteries × gear**. The masteries could be boosted by AP
purchases, which KP in turn boosts. Each of these is one multiplicative
layer.

**Fights auto-resolve** (operator, 2026-12-13), NGU-style. They tick on
their own from attack, attack speed, defense and HP. The player picks the
area and the run type, and adventure stays an idle action that runs
alongside Practice clicking (OUTLINE).

**Range and movesets** (operator, 2026-12-13, an idea to shape, not
final):

- **Every creature has a moveset of attacks**, each with a range:
  **short or long** in the operator's words, or the Tomes' four
  subtypes (below); the vocabulary is open. Normal creatures have **2–3 attacks**; a boss can have
  more (zone 5's Yeti has about 5, 0005 §5).
- **Fights have a range posture.** The two sides move, and a creature
  that is better at long range tries to keep its distance, while a
  short-range one closes in. The player's side picks it with a **stance**
  (operator, 2026-12-14, below).
- **Candidate range vocabulary:** the Tomes already tag attack spells
  with a `subtype` of melee, short-range, long-range or area
  (`tomes-2.0.yaml`, e.g. Tome 10 ch. 3–7). Reusing it for creature
  attacks would let the Tome spells drop into the same combat later.

_Pending gamey-boi:_

- the combat constants for §9a's model (damage, speed, mitigation)
- the AP rate and what it buys
- drop rates by enemy and boss
- the item-level and jewelry curves
- set bonuses
- a time-to-zone pacing table for active, idle and mixed play under the
  0005 structure

### 9a. Combat model, active layer, offline and preview (operator, 2026-12-14)

Combat takes after Idling to Rule the Gods and NGU Idle, fully idle for
now ([itrtg.md](../reference/itrtg.md), [ngu-idle.md](../reference/ngu-idle.md)).
The goal is the basic workflow first, refined later.

- **Fights resolve in rounds, ITRTG pet-dungeon style.** Each round
  every combatant acts once, and speed adds a chance of a 2nd and then
  3rd action, capped at 3. Agility gives speed, Strength attack,
  Willpower defense and Endurance HP (§1). ITRTG's damage, (attack −
  defense/2) × (1 − D/(D+200)), is the starting shape. Gamey-boi tunes
  the constants, and the round structure makes a fight log easy to show.
- **The later active layer is Unleash-style buffs**: a few timed buffs
  on cooldowns (for example a heal, an attack boost, a second breath)
  that extend or speed up a run when the player is active. An Auto
  toggle casts them at a lower rate for idle players. **v1 ships fully
  idle**, with only a buff hook in the combat round so the buffs drop in
  later without reworking the loop.
- **Three kinds of play** (operator, 2026-12-14): **active** is clicking
  in Practice or interacting with adventure; **idle** is the game open
  and left alone; **offline** is idle with the game closed. Runs
  auto-repeat while idle at full rate; only offline is reduced.
- **Offline adventure starts at nothing and is bought with upgrades**
  (operator, 2026-12-14). At first, closing the game pauses adventure.
  Upgrades then pay **a share of the online rewards** (for example 15%
  or 25%) **for a capped time**, and later upgrades raise the share and
  the time, **up to about 24 hours by the late game**. Quests follow the
  same rule (0008). Which tree sells these upgrades, and their steps,
  is a balancing call: **both AP and KP add to it**, for example part of
  the duration from each (operator, 2026-12-14). Gamey-boi proposes the
  split (Open questions).
  - **Mechanism: expected value.** On load, the game estimates runs per
    hour and the win rate from the same combat code, pays that share of
    the average for the time allowed, and replays no fights. A likely
    death stops the repeats, as it does online (§10).
- **Each area shows a win-chance readout** (safe, risky or deadly, or a
  percentage), from the combat code the simulator uses
  ([0014](0014-balance-simulator.md)). It backs §8b's "farm what you beat
  comfortably". ITRTG's full SIM button was set aside for now.
- **Run length is fixed per zone in data**, 12 fights to start, and may
  be rebalanced per zone later. It is never a player choice.
- **Elements and alignments belong to magic enemies**, and their
  weaknesses apply. Adventure shows only a glimpse of this, in its two
  big bosses (the Yeti, frost, and the Hydra, fire; 0005 §5). **Their
  attacks are Tome spells, but the player can't resist or counter magic
  yet, so in adventure they play as a unique special-attack loadout.**
  The player learns later that these are the spells in the Tomes.
  **Elements and alignments start to matter in combat with quests**
  (0008), and are designed there.
- **Bosses pay a decaying compounding bonus**, after ITRTG's Ultimate
  Beings: each kill multiplies a bonus, by less each time, down to a
  small permanent × per kill. It is one more source under the stacking
  rule (Open questions). **Gamey-boi decides what it multiplies**
  (global, adventure only or something else), as a pacing lever, and the
  sim sets its rates (operator, 2026-12-14).
- **Fight view: the upgrade-details split again.** Standard play shows
  HP bars only. On desktop, a details panel with a short fight log and
  all combat stats stays open at the side, like the upgrade details. On
  mobile it opens on demand.

### 10. Stat EXP, runs and stances (operator, 2026-12-14)

From the operator's answers to the adventure gap list (2026-12-14).

- **Stat EXP comes straight from kills**, not by converting AP. **Within
  each zone, areas 1–4 each favour one or two stats** and between them
  cover all four; **area 5, the boss area, gives all four** (operator,
  2026-12-14, correcting the earlier "each zone favours one or two
  stats; zones 5 and 10 give all four", a zone/area mix-up). Retreat
  needs all four at the cap (0012 §26), so a run mixes areas.
- **Stat EXP per kill grows with the enemy**, so deeper zones pay much
  more. Gamey-boi's caution stands: if it grows like the ×1.6-per-area
  rewards, depth alone can overshoot the stretch, so the sim sizes it
  together with the AP tree.
- **What multiplies adventure's stat EXP**: Second Wind and future KP
  upgrades. The "from studying" upgrades are not on that list.
- **The "few hours" stretch is timed from the adventure unlock**, not
  from L5 (0012 §26).
- **A reload resumes the run in progress** (operator, 2026-12-14): the
  save keeps the run's seed and how far it got, and the same seed replays
  the same fights, so a reload loses nothing. Closing the game pauses the
  run (v1 has no offline, §9a).
- **Runs auto-repeat while idle** until a death (§8a). The zone and
  roaming bosses are idle-friendly too, on a respawn cooldown.
- **Character EXP**: zone 1's first area starts about level with
  Research, then pays far more as the player levels, on steep curves.
  Adventure should feel like large numbers. How cost and reward scale
  is for the scaling session (Open questions).
- **HP carries across a run's fights** and refills between runs, so
  pushing deeper is weighed against safe combat.
- **Stances**: forward, center or rear. Forward keeps the gap close and
  rear keeps distance. Enemies prefer different ranges, so watching
  fights and switching pays early on. **Center is the full-idle choice.**
  A later skill picks the best stance automatically.
- **The AP tree's active branch speeds up Practice clicking, and its
  passive branch speeds up Research** (0012 §24). Further upgrades speed
  up stat growth.
- **In-run status**: fights done out of 12, and an HP bar (details in
  §9a's fight view).
- **Number directions** (gamey-boi proposes, playtests decide):
  - damage formula and Agility → attack speed: gamey-boi's call, then
    playtested
  - items "charge up" with item EXP to their ceiling (§5); later
    upgrades give higher-level drops (§5's KP upgrade), which speeds up
    recovery after a retreat
  - drops are rare to start and improve with upgrades
  - spawn weights are worked out with the operator as he designs each
    zone's enemies
  - AP per kill starts in single digits and scales up hugely later, like
    everything else
- **Text**: zones 1–2 ship with placeholders that are easy for the
  operator to fill in (0005).

## Alternatives considered

| Option | Pros | Cons | Why not |
| ------ | ---- | ---- | ------- |

## Rollout & verification

To be written once §9 has numbers. It needs a sim ([0014](0014-balance-simulator.md)) to turn
pacing targets into tests.

### 11. Scaling-pass anchors (operator, 2026-12-14)

The targets gamey-boi's scaling pass (ROADMAP §3) works back from.

- **The stretch from the adventure unlock to the first retreat: about
  1 h for a very active player, 2–3 h for most players** (the
  10-minute check-in). This refines 0012 §26's "a few hours".
- **Run 1 ends short of clearing zone 1, or just dipping into zone 2.**
  Boss KP mostly comes after the first retreat (0012 §29). Tunable.
- **Levels get significantly harder each time, and each zone is a much
  bigger jump that should feel punishing**: something to reach for.
  Moving up a zone needs the previous zone's gear and more levels.
  About ×10 per zone (§8b) is a ballpark, and the sim may change it.
- **Zones 5 and 10 are like the others**, except for their special
  bosses (0005 §5); they may be harder or scale up more.
- **Agility matters for attack speed**: more Agility, more attacks.
  Rescaling §9a's speed thresholds or Agility's speed per level is
  fine. **Agility also shortens the travel cooldown** before a run
  reaches its area (now the prepare and recover phases, §14).
- **A run starts slow and gets faster**: about 3–5 minutes for a
  12-fight run (with travel) at the start of zone 1, falling to about
  a minute once the player is strong there (moved up by §14's fixed
  phases). Run time follows from attack, attack speed, enemy HP and the
  prepare and recover phases.
- **12 fights per run for now**; later runs or zones may add enemies.
- **Basic stat blocks for enemies for now.**
- **Act I numbers (studying, Second Wind) may change too** if the
  targets need it, as long as the balance is checked with the sim.
- Numbers from the pass are proposals until the operator accepts them.

### 12. Answers to gamey-boi's round 1 (operator, 2026-12-14)

From the operator's answers to the queued questions in
`design/drafts/adventure-scaling.md` (round 1, otherwise still a proposal).

- **Active lever: Concentration.** Clicking in the adventure view
  during a run powers Concentration, a buff that multiplies the
  player's combat stats; the faster the clicking, the bigger the
  multiplier, and upgrades raise it further. This is how a very active
  player reaches about 1 h (§11) while v1 combat stays otherwise idle.
  (It replaces gamey-boi's "cheer" on Practice. The operator first
  thought of "Focus", which focus runs, §8a, already use.)
  **Refined (operator, 2026-12-14):** press-and-hold (the "lazy" tap
  and hold, 5 clicks/s, a rate that may become upgradable) is the
  baseline active boost and still needs someone at the machine: a
  decent bonus, about ×1.2 at base and up to about ×1.5. **Tapping
  faster than the hold rate gives more still**, and upgrades raise that
  ceiling. There is no separate autoclicker. This replaces round 2's cap
  of Concentration at the hold rate.
  **Sizing left to gamey-boi (operator, 2026-12-14):** the intent is to
  reward active play of any kind, with holding as a solid baseline, and
  to reward the fastest clickers further. Gamey-boi picks the hold and
  fast-tap multipliers in round 3; the ×1.2–1.5 figures above are a
  guide, not fixed.
  **Shape: momentum (operator, 2026-12-14).** Clicking fills a
  multiplier bar, and the faster the clicking, the higher it fills. The
  bar drains, so holding a higher multiplier takes a higher sustained
  click rate. Balance around 5 clicks/s (tap and hold) as the solid
  baseline. Above it, returns diminish the faster the player goes: a
  softening curve, not a hard cap.
- **Idle is the primary way to play** (operator, 2026-12-14): a fully
  idle player still progresses; being active stretches which areas and
  bosses the player can beat. Gamey-boi's round-2 pacing (the zone 1
  boss reachable on run 1) stands for now. Beating it early as an
  active push could become an achievement later.
- **Discipline multiplies adventure's character-EXP payback, and the
  entry cost scales with it.**
- **The decaying boss bonus multiplies adventure stat EXP and AP** (§9a
  left this to gamey-boi; its option B).
- **What multiplies adventure stat EXP**: mostly AP upgrades, plus some
  KP upgrades (and Second Wind, §10). The studying % upgrades still
  don't apply.
- **Offline split**: AP upgrades buy the share and KP upgrades buy the
  duration, as gamey-boi's option A proposes. Fine for now.
- **The AP tree's shape is deferred** to a later session.
- **The 10-minute check-in pace (about 1.7–2.2 h to the first retreat)
  looks about right.**

### 13. Answers to gamey-boi's round 3 (operator, 2026-12-14)

From the operator's answers to round 3's open questions in
`design/drafts/adventure-scaling.md` (R3.5; the rest of round 3 is still
a proposal).

- **The "very active player" (§11's 1 h anchor) taps about 10/s.** The
  holder sits between that and the check-ins (round 3: about 83–90 min).
- **Run 1's depth for active players** (a holder at zone-2/area-1, a
  fast tapper at zone-2/area-2 or 3, braked by the area chain) **is fine**:
  it still reads as dipping into zone 2.
- **Clicks count up to 15/s.** Faster input is ignored. The multiplier
  curve itself has no cap; this limit on input binds only on scripts.
- **Hold and taps don't stack.** A hold counts as one tap every 200 ms,
  as on Practice now, so tapping during a hold gains nothing.
- **The hold rate becomes upgradable later**, so that holding gets
  faster. Whether an upgrade speeds up Concentration's hold, Practice's
  hold or both is deferred to balancing; some upgrades may do one and
  some both.
- **KP:** B(n)'s growth (×1.6 a retreat, from run 3) is fine, and open
  to whatever balancing needs. **A boss's first defeat pays KP that can
  be spent at once and takes effect in the same run:** a one-off shot in
  the arm, once per boss, and the only way to gain KP mid-run. All other
  KP comes from retreating, and only after the retreat (0012 §9 and §29,
  reconciled there).
- **Renown counts from a fixed area 5** (the zone-1 boss), at round 3's
  +11.5% per area capped at area 50 (0012 §22, draft §13).
- **The journey gate** (0012 §28): journey AP ≥ 1,000 and journey EXP ≥
  1e13 for the first retreat, then ×10 AP and ×1,000 EXP per retreat.

### 14. Adventure v1 playtest round 1 (operator, 2026-12-15)

From the operator's first look at PR #71's adventure view.

- **Runs play out blow by blow.** The view shows the fight as it
  happens: the player's HP and the enemy's, which enemy of 12 it is and
  how many are beaten, each hit as it lands, and a count of each enemy
  type killed this run. It never shows a run's total time, which would
  read as a fixed timer and give the outcome away (a run is resolved
  when it starts). Kill speed sets the pace: a strong player kills an
  enemy in 2–3 hits.
- **Each run has a prepare phase before it and a recover phase after
  it, about 30 s each** (placeholders, in `adventure.yaml`). They
  replace §11's single travel phase. Agility shortens both somewhat, and
  a mid-game upgrade (later; AP or KP) shortens or removes them.
- **No pause between enemies, and no recover after a death**: a death
  returns the player to idle at once. Only a won run, coming back with
  its loot, waits out the recover phase.
- **Hits to kill (clarified 2026-12-15)**: at first a fight is a long
  exchange of small hits that wears the enemy down, and the player
  isn't killed at once either. A very strong player kills an enemy in
  one or two hits (one hit takes about half its HP). Gear is the main
  thing that moves the player between areas and zones: farm one gear
  set to reach the next.
- **§11's "about a minute" anchor for a strong zone-1 run moves up** by
  the fixed phases (at least about 75 s). The operator is fine with
  that: it can be tuned down.
- **No spoilers.** The player sees zone 1 and its first area only; later
  areas appear as they open, and a zone not yet open shows as "???".
  **Enemy names stay hidden until the player first meets them**, which
  is the bestiary's seen list ahead of the bestiary itself (0007); its
  names appear only once met as well.
- **Layout.** Wide screens: three panes, zones and areas on the left,
  the fight in the middle, the details (the fight log) on the right,
  docked like the upgrades page's details panel. Narrow screens: the
  zone and area pickers, then the fight log as a panel to expand, then
  the fight. Zones and areas are carousels: one zone at a time, and one
  area at a time within it, holding only what's open.
- **Gear is the essential blocker between zones (2026-12-15).** Zone 2
  can't be won on stats alone at v1's stat cap (scaling draft, round
  5). The player needs zone-1 gear, levelled up somewhat with AP (not
  to full mastery), to reach zone 2. So gear comes into adventure v1
  before zone 2 matters; until then the playtest is zone 1.
- **Later**: each enemy's own named attacks ("sword", "claw") in the
  log, as flavour. Not needed for the playtest.
- **Later conversation**: entry cost, and balancing adventure against
  idling and the other systems.

### 15. Adventure v1 playtest round 2 (operator, 2026-12-15)

- **Character EXP is fuel, not income, at first.** This replaces §8b's
  "a well-played run is a net EXP gain" for the early game:
  - **A run costs character EXP to start**, as now. Adventure turns EXP
    into stat EXP, AP and gear; Research and Practice keep it fuelled.
  - **AP upgrades make entry cheaper, and add a chance of getting some
    of the entry back.**
  - **KP upgrades make it profitable later on**: the §8b payback is
    something the player unlocks, not a v1 reward.
  - **Stat EXP from kills stays as it is** (§10).
  - The sizes, and what v1 pays before the AP tree exists, are for
    gamey-boi. The AP tree's shape is still deferred (§12).
- **Drops, confirmed for v1** (§4 holds the rules):
  - each kill has a small chance to drop that creature's item;
  - the first kill of a creature guarantees one of its items, banked
    only on a safe return (a death carries the guarantee to the next
    run);
  - the chest holds one item, rolled from the run's enemies weighted by
    how many of each were killed that run; upgrades raise it above one
    later;
  - AP and stat EXP come on top.
- **Stopping a run is a way home.** Stopping mid-run starts the recover
  phase; once it finishes the player is home safe and keeps the items
  that dropped during the run, including a first-kill guaranteed item.
  The chest is forfeit: it is only for a completed run. A death still
  loses everything (§4) and skips recovery (§14).
- **Entry starts slow and tough** (operator, 2026-12-15): early runs
  are expensive against Research income, and AP upgrades make them
  cheaper and easier. Rising costs are also what pushes the player to
  retreat. gamey-boi sizes it against Research income.
- **The Retreat page comes later.** It no longer appears with
  adventure at level 5 ([0012](0012-retreat-and-knowledge.md) §26);
  it waits for a later milestone, such as the first won run.
  gamey-boi proposes the milestone from the pacing.
- **Upgrade cards keep their current number format** for now; the
  operator may standardize on three decimals later.
- **Travel reads as a journey**: a bar that fills left to right while
  preparing and drains back right to left while recovering, not a
  countdown.
- **The first death gets a chapter 2 journal entry**, the operator's to
  write, with a new story trigger. Saves don't record earlier deaths,
  so a player who already died on the preview sees it on their next
  death (accepted).
- **Number display**: large numbers condense with three digits after
  the decimal ("33.751 B"), with a short or long suffix ("33.751
  billion") in Settings. Where the long form doesn't fit, as in the top
  bar on a phone, the short form is used. The top bar condenses EXP
  once the exact number gets too wide. A config preference, not the
  save.

### 16. Answers to gamey-boi's round 6 (operator, 2026-12-15)

Answers to [design/drafts/adventure-scaling-round-6.md](../drafts/adventure-scaling-round-6.md) §R6.7.

- **No AP slice in v1.** Zone 2 waits until AP upgrades start; the
  playtest stays in zone 1 until then. Round 6 found that without an
  AP sink no player reaches stats 25 in v1, so 0017's zone-2 target is
  tested then, not now.
- **Entry: tough for idle, slightly easier for active.** Partly active
  play is still expected for the best pace for now; the gap tapers
  later.
- **What scales the entry is open.** Rather than Discipline (§12), the
  operator leans toward scaling each area's entry with its number of
  victories. For gamey-boi.
  Decided (operator, 2026-12-16): **each area's entry scales with its
  victories**, so EXP gain stays important; difficulty scales through
  stats and equipment.
- **Enemies' character EXP rewards are removed** (the v1 runs pay none,
  §15).
- **Gear gives flat stat bonuses** that help most at first, not
  percentages: the first weapon (a baseball bat, say) adds +X attack
  and makes the zone easier. **Gear also has special properties,
  NGU Idle-style**, that start small and grow as the item levels
  ([reference](../reference/ngu-idle.md)). This replaces round 6's
  percentage shape.
- **Gear is curated, not an automatic upgrade.** A new item should
  start weaker than, or close to, the levelled item it would replace,
  and the loadout marks that it can become better. Example loop: find
  zone-2 gear while pushing with active help, then level it back in
  zone 1.
- **Item EXP is kept on a death.**
- **Runs stay idle when the bank runs dry**: no auto-restart once
  Research refills it for now; QoL upgrades can help later.
- **When the Retreat page appears is still open.** Candidates: the
  first zone-1 boss kill (round 6's pick), all stats at 20, the first
  defeat, or the first few defeats.
- **Stopping** (replaces §15's details where they differ):
  - stop is offered only during combat; a won run can't be stopped,
    and neither can preparing or the trip home;
  - an "are you sure" prompt comes later, with a setting to turn it
    off;
  - stopping early can become a strategy for farming first-kill
    guaranteed items; the operator will write it up in Notes later;
  - a Library action waits until the player is home (or for a spare
    idle slot, once multitasking is unlocked).
- **The first-death journal entry sits early in chapter 2**, right
  after adventure unlocks: losing is expected early.
- **UI follow-ups**: the Library stays blocked while a run is out, for
  now. On narrow screens the fight comes first, the fight log below it
  and the zone and area pickers last; wide screens keep zones left and
  the log right. Number notation becomes one list of four: short
  suffix, long suffix, scientific, engineering.
- **Tabled: randomness in combat stats.** Some spread in attack and
  defense per blow or per fight would make fights more varied, but it
  makes win chances harder to predict. Revisit later.

### 17. Adventure layout, round 3 (operator, 2026-12-16)

Notes ahead of the operator's mockups, which will settle the details.
This replaces §14's layout and carousels, and §16's pane order.

- **Laid out like the upgrades page, mirrored.** Wide screens have two
  panes: the fight and its details docked on the **left**, and the
  list of places to fight on the right. Narrow screens stack them as
  the upgrades page does.
- **Order, top to bottom on narrow screens**:
  1. the fight: the enemy being fought, and the zone and area the run
     is in;
  2. the fight log, a panel to expand;
  3. the list of zones and areas.
- **The fight pane stays clean.** The blow-by-blow moves into the
  details (the fight log), under a summary of the run's kills. The
  main pane no longer carries it.
- **Zones are collapsible headers**, like the upgrade categories: a
  header such as "New York" that expands and collapses, with its areas
  listed under it. The carousels go.
- **Answers (operator, 2026-12-16)**:
  - a zone header shows the zone's name and its description;
  - each area is a tile, like an upgrade card, with its description,
    entry cost and stats such as times beaten and win chance, and its
    own start button;
  - the log panel holds, top to bottom: this run's kills ("Sewer Rat
    x3"), the current fight's blow-by-blow, then past fights, each
    opening to its rounds. The fight pane keeps the HP bars, the
    travel bar and the stop button;
  - built now from these notes; the mockups adjust details later.
- **Runs aren't cancelled by accident** (operator, 2026-12-16): while a
  run is going, every area's start button is greyed out (no restart).
  Stopping asks first, in a popup: the player keeps what they've earned so
  far but loses the run's progress in the area. The button reads "return
  home".
- **Only open zones are listed.** The list starts with zone 1 and
  grows as zones open; no "???" preview of a zone that isn't open yet
  (replaces §14's "???"). Enemy names stay hidden until met (§14).

- **The fight log holds two things** (operator, 2026-12-16): the
  current fight's blow-by-blow, and below it the enemies beaten this run,
  each with the AP (and, once gear exists, the items) it dropped. The
  past-fights list goes.
- **Auto-retry, off by default** (operator, 2026-12-16): a toggle on the
  Adventure page. Off, a won run pays out (chest included) and stops
  there: the idle slot empties (the orange cue) and the player picks the
  next area. On, it repeats the area as before (§8a's auto-repeat). Turning
  it off mid-run lets that run finish first. A UI preference kept with the
  other settings (like tap to buy), not in the save. This replaces "runs
  auto-repeat while idle" as the default.
- **Later, maybe once quests are worked on** (operator, 2026-12-16):
  - **Varied combat**: spread in attack, plus blocking, dodging and
    similar, revisiting §16's tabled randomness. NGU Idle's manual moves
    (Parry and Block halve damage, Charge, buffs) are prior art
    ([ngu-idle.md](../reference/ngu-idle.md) "Combat").
  - **Enemy flavour lines**: things each enemy says during a fight, an
    NGU Idle-style motif in the operator's recollection; our NGU reference
    doesn't document it yet. Goes with §14's named attacks.

### 18. The feel, playtest round 3 (operator, 2026-12-17)

After playing the AP/Bestiary preview: the page works, but doesn't feel
like the game he wants. This sets the target; the layout in §17 stays
unless a line here changes it.

- **The target is ITRTG crossed with NGU Idle**: ITRTG for the feel of an
  idle action, NGU for how stats and gear are shown.
- **Numbers ticking in the main pane**; flavour belongs in the details.
- **Fixed-width font (JetBrains Mono) for anything about stats**: HP,
  damage, levels, costs, rates, estimates. The helper text may stop
  grating once it is in the fixed font too.
- **No unspent AP on the Adventure page.** The AP balance shows only on the
  AP page (0018).
- **No AP per kill in the fight log, and no chest in the text.** This
  replaces §17's "each with the AP it dropped" and §15's chest wording.
- **The top of the page shows the AP this run has earned so far**,
  potential until the run ends safely (AP is still paid only at the end of
  a won run).
- **Each area shows a rough estimate of the AP a full run earns.**
- **The fight log stays blow by blow, but much slower**: the blows come far
  too fast now. They get faster over time as the player progresses.
- **Enemies occasionally say something** in the blow-by-blow, NGU-style
  (moves §17's "enemy flavour lines" forward from "later").
- **Past runs get their own section** in the details, apart from the
  fight log: the last few runs and how each ended.
- **Fight speed** rises with agility and with AP and KP upgrades
  (operator, 2026-12-17).
- **Enemy lines come later**, as their own design doc and feature: said
  only occasionally, a few times a fight at most, depending on its length.
- **Fight balance (same day)**: zone 1 area 3 is easy at stats 16–18 with no
  gear; gear must become necessary as the player progresses. Shortcuts
  belongs much later (about 500 AP); auto-retry after 25–50 won runs. See
  gamey-boi's rebalance draft.

### 19. Gear sets, trinkets and the gear page (operator, 2026-12-19)

From a huddle (gamey-boi, fronty-boi) and two rounds of answers. This
replaces parts of §6 (starting slots, weapon and offhand), §7 (jewelry
sources) and §8a (a set of 10 plus 3 jewelry pieces). NGU Idle's item
system is the main inspiration for the feel
([ngu-idle.md](../reference/ngu-idle.md) "Items").

- **Each tier (zone) is a 15-item set**: 5 armor pieces, 5 hand items,
  1 amulet, 2 rings and 2 charms. Adventure has 10 tiers; the whole game
  may reach several dozen if questing grows.
- **Hand items**, per tier: a shield, a main-hand-only weapon, an
  off-hand-only weapon, a weapon that fits either hand, and 1 extra
  weapon (any of the three weapon kinds).
- **Two hand slots, main hand and off hand.** Shields go only in the off
  hand; each weapon says which slot it fits. A setting swaps which side
  is the left and which the right hand, at any time. It's a UI
  preference kept with the other settings, not in the save.
- **Where trinkets drop** (trinkets = jewelry and charms):
  - the 2 charms: at a low chance from every enemy in the zone;
  - the amulet: the zone boss;
  - a ring: the roaming boss;
  - a rarer, stronger ring: either boss.
- **Starting slots: 1 amulet, 2 rings, 2 charms.** More slots of all
  three come from many places over time, to reward long play: AP, KP,
  milestones and achievements all grant some (replaces §6's
  achievements-only rule and its 1 ring to start). Longer-term; not v1.
- **Charms are carried, not worn**, but they're picked on the same
  loadout page as weapons, armor and jewelry.
- **Charms level like jewelry** (§7): level = drop count, up to about
  1,000, no item EXP.
- **Every item has special properties.** Weapons and armor carry
  smaller ones; jewelry and charms are much more powerful but rarer,
  which is what farming a targeted zone is for.
  - A bonus can go to one stat, to every stat, or to a stat group (for
    example the magic stats).
  - Jewelry and charms carry a broad bonus plus a large bonus to one
    stat, so a piece stays useful as extra slots open.
  - Specials can be multipliers (×) as well as flat bonuses: this is how
    gear bridges the big gaps between tiers.
  - **The number of specials per item grows with the tier.**
- **Stacking: gear % adds within gear.** All gear % bonuses to a stat sum
  into one (1 + Σ%), which multiplies with the other sources (bestiary,
  mastery, KP, …), per this doc's rule: add within a source, multiply
  across sources. (At +20% on 15 items, adding gives ×4.0; multiplying
  each would give ×15.4.)
- **Set bonus: all 5 armor pieces of one tier worn.** Its percentage
  scales with the lowest item level in the set, so the whole set has to
  be levelled. Hand items and trinkets don't count toward it.
- **Each tier's jewelry is stronger than the last**, sometimes in
  different stats, so a newer piece may not suit every play style.
  NGU's item scaling is the model.
- **The gear page** is its own loadout page with the **full fight pane**
  docked on it, so combat stays in view while changing gear. Every stat
  shows a breakdown listing every source, in the style of NGU and
  Antimatter Dimensions.
- **The Adventure page** keeps the player's stat sheet (not the gear
  page), and the fight pane shows ticking numbers: damage per second,
  kills per minute, AP per hour and stat EXP per hour.
- **Open**:
  - what the armor set bonus boosts (a stat %, drop chance, item EXP,
    or set per tier), and its curve against the lowest level;
  - how many specials per item at each tier, and their sizes
    (gamey-boi, then the sim, which doesn't model gear yet);
  - the full fight pane plus a 15-slot loadout at 375px (fronty-boi will
    likely propose stacking or collapsing it on narrow screens);
  - rings can't drop until the roaming boss spawns (it isn't in v1).

## Open questions

- The late-game cap raise: when it comes, and how big (double?). Decide
  later (operator, 2026-12-14): not before Tome work starts, and probably
  a late-game unlock of new power. Tying it to Tome tiers is a candidate.
- Big numbers: decided (operator, 2026-12-12). Plain JS doubles: exact
  integers stop at 2^53 ≈ 9e15 (MDN `Number.MAX_SAFE_INTEGER`), but
  doubles keep about 15–16 significant digits up to ≈1.8e308
  (`Number.MAX_VALUE`), which covers L20 at about 1e57. Only display
  formats are needed: the number notation setting shipped in 0.16.0.
- Retreat signal (operator, 2026-12-14): the Retreat page previews
  **KP gained, the next run's level cap, and the new global multiplier**,
  each as now → after (AD-style). Kept and lost items aren't listed.
- **Scaling session**, directions settled (operator, 2026-12-14); the
  numbers are for gamey-boi and the sim:
  - entry cost and reward: level-scaled (§8b)
  - **the stat power curve: linear at first, and a KP upgrade turns on
    exponential growth**, ×(1+r) per stat level above a threshold. Early
    combat stays readable, and retreats bring the spike. r and the
    threshold are for the sim.
  - **the big multipliers** (bestiary, gear mastery, achievements,
    lifetime KP, the boss bonus) compound on purpose: **they are the
    intended source of scaling against the ×1000 cost per level**
    (`balance.yaml`), with adventure helping (operator, 2026-12-14).
    Gamey-boi balances them together. **Bonuses add within one source, and the
    sources multiply.** Certain upgrades may deliberately stack on top
    within a group, for example a KP upgrade that fixes an extra ×
    to some growth, as long as each one is sized so it can be balanced.
- **Offline upgrades** (§9a): both AP and KP add to them (operator,
  2026-12-14). Open: the split between the AP tree and the KP pages
  (the Hermit page fits, 0012 §25), and the share and duration steps up
  to about 24 hours.
- **Adventure nav colours while adventure runs** (0003): the operator left
  them to fronty-boi and gamey-boi to propose.
