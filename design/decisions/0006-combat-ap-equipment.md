# 0006: Combat, AP and equipment

- **Status**: Accepted (operator, 2026-12-14) for the design settled
  2026-12-13/14, including the combat model, offline rule and scaling
  directions (§8b, §9a). The numbers stay provisional: they come from
  gamey-boi's scaling pass (`design/drafts/adventure-scaling.md`) and
  are tuned later
- **Date**: 2026-12-12
- **Scope**: adventure manager, combat resolution, AP, equipment and drop
  tables (YAML), the stats manager (kill stat EXP), save format (equipped
  items, item counts)

## Current scope

Zone 1 uses victory-scaled entry, seeded fights and kill stat EXP. A win pays
AP. A voluntary return can open Bestiary records but pays no AP. Defeat
preserves kills and stat EXP and occupies the idle slot through recovery.
Runs pause offline. See [0018](0018-ap-upgrades.md) for purchases,
[0021](0021-adventure-playtest.md) for settlement and
[0022](0022-ui-and-fight-speed.md) for the timing trial and measurements.

The sections below record the wider design. Gear follows §19 and
[0017](0017-gear-v1.md). Roaming bosses came with
[0024](0024-arsenal-and-item-mastery.md) slice 3. Stances, focus runs, offline
rewards and boss KP are future mechanics.

## Goals / Non-goals

- Goal: run 1 gets through zone 1 and partway into zone 2 (operator,
  2026-12-14, replacing "about zone 5"). Max character level, which takes
  several prestiges, plus deep gear mastery, is needed to beat zone 10
  (0005 §4).
- Goal: gear tells the story. Junk in adventure (a Yankees cap, a baseball
  bat), proper adventuring armor in quests.
- Goal: collecting gear is a progression path (§3), alongside the bestiary
  (0007).
- Non-goal: the bestiary and its bonus (0007). Magic and spell loadouts
  (Act III).

## Prior art

- OUTLINE's armor tiers and set bonuses.
- [NGU Idle](../reference/ngu-idle.md): per-enemy drops, boss-only items,
  items merged to level 100, and set completion bonuses.

## Decision

### 1. Level and stat caps

Operator, 2026-12-12:

- **Run 1 reaches character level 5.** Each retreat adds +1 to the level
  cap, so **15 retreats reach max level 20**.
- The stat cap is 5 × character level: 25 at level 5, and level 20 lets the
  four physical stats reach 100 each. Once magic unlocks, Intelligence and
  Wisdom make it six stats. (OUTLINE's "first stat max 20 at level 4"
  predates this.)
- Base power keeps scaling steeply: stat 70 should be far stronger than
  stat 60, not 17% stronger.
- **Late game (idea):** raise the level cap, and with it the stat cap,
  again, perhaps doubling it (level 40, stat 200) during the later Tome
  stages.

[Balance settings](../../src/lib/config/balance.yaml) cap the first run at
level 5 and physical stats at 25.

- Stat EXP to reach level n is 200·(1.5ⁿ − 1) (`STAT_BASE_COST` 100,
  `STAT_COST_MULTIPLIER` 1.5). Going 0→20 costs about 504× going 0→5.
- The original starting target for Adventure was 2.5× the stat EXP rate
  of fully upgraded studying. AP upgrades should widen that gap. Measure
  time to stats 25 separately from boss timing ([0012 §26](0012-retreat-and-knowledge.md)).

**Stat rules from OUTLINE stand** (operator, 2026-12-12):

| Stat         | Gives        | Actual value                 |
| ------------ | ------------ | ---------------------------- |
| Strength     | attack       | its level                    |
| Agility      | attack speed | its level                    |
| Willpower    | defense      | its level                    |
| Endurance    | HP           | 5 × level (500 at level 100) |
| Intelligence | mana         | 5 × level                    |
| Wisdom       | mana regen   | level ÷ 4 per second         |

### 2. Gear registers

- **Adventure**: junk that works, barely (Yankees cap, baseball bat).
- **Quest 1+**: proper adventuring armor; serious, the game turns.

Item lists are the operator's (story-boi can draft options).

### 3. Gear mastery (operator, 2026-12-12)

Mastering an item raises **that item's** stats and **the slot's** stats
overall, so the bonus stays when the player equips something better in that
slot. The player never stops getting stronger, so completionism pays.
Reaching zone 10's boss should need most gear well into its mastery, not
all of it.

**Across retreats** (operator, 2026-12-12): item mastery is kept, the items
are not. After a retreat the item has to be found again, and it comes back
at its base stats with its ceiling intact (§5). Prestige should never feel
like a loss.

Mastery is concretely the 100 item levels of §5 (jewelry and charms: §7).
Still for gamey-boi: the size of the item and slot bonuses, and how they
stack with the bestiary bonus (0007).

_Superseded by [0024](0024-arsenal-and-item-mastery.md) §1, §2 and §4 (operator, 2026-12-21/22):_ "mastery" is now two things. Item level (refine, +1 per drop, up to +100) scales main stats ×1 → ×2 and caps specials; item mastery is an EXP track that fills the specials. The slot bonus stays, tied to effective mastery. Across retreats, refine and held duplicates are kept, and mastery is kept by the Progress Knight rule (half the levels, then ×3 faster back to the best ever; 0024 §2), not lost in full. "Prestige should never feel like a loss" is now the aim the Keepsake node works towards, not a hard rule. The text above is kept as the operator wrote it.

### 4. Drops: run-share draw, bosses farmable (operator, 2026-12-12)

From NGU Idle's model ([reference](../reference/ngu-idle.md)):

- **Each zone has its own enemies**, and each regular enemy has two items,
  one hand item and one armor piece (2026-12-13, §8a).
- **Some items drop only from bosses**: the zone's amulet and rings (§8a,
  §19). Once strong enough, the player can **farm the bosses** for them.
- Drop tables live in YAML with the zone and enemy data (hard rule 3).
- **The end-of-run treasure chest** (operator, 2026-12-13):
  - **Every completed run ends in a chest with one guaranteed item** from a
    creature fought that run, **weighted by fights**: if 6 of the run's 12
    were one creature, its item has a 50% chance. Area spawn weights
    therefore shape the loot, and item ceilings (§5) set the pace, not luck.
  - **During the run, each kill has a small chance to drop** that
    creature's item on the spot.
  - **Both can be trained up**: a higher per-kill drop chance, and extra
    items in the chest (for example a chance at a second, later a third).
    What raises them (AP, KP or milestone upgrades) and the numbers are
    open, for gamey-boi and the sim.
  - **Bestiary pickup.** Every Adventure enemy across all ten zones offers
    one guaranteed item on first kill via [Pick Up Gear](0017-gear-v1.md#bestiary-pickup).
    Regular enemies award one of their two items at random. A safe return
    banks ordinary drops. Defeat loses those drops. Only wins pay the chest.

  - **A later upgrade biases the split** between an enemy's two items. What
    unlocks it, and how far it goes, is open.
  - **Bosses** offer their guaranteed boss item through the same pickup.
    Boss kills still roll ordinary drops and contribute to the chest.
- **Focus runs are how a player targets a specific item, or farms a
  jewelry piece** (operator, 2026-12-13); they need the whole zone unlocked
  first (the focus page in §8a).

### 5. Item levels: drops set the ceiling, item EXP fills it (operator, 2026-12-12)

- Items have **100 levels**.
- **Drops set the item's level ceiling** (its mastery), up to 100. The
  ceiling persists through retreats. **Each drop normally adds 1.**
- **Higher-level drops come from a KP page upgrade** (operator,
  2026-12-12): about 5 levels, each giving a chance at a higher-level drop.
  One level makes level-2 drops possible, five make up to level 6 possible.
  A level-n drop adds n to the ceiling.
- **Drops past a ceiling of 100 feed the item's own mastery.** It builds
  EXP, and its level sets the item's **starting level after a retreat** (for
  example mastery 5 means the re-found item starts at level 5).
- **Item EXP raises the item's level** up to the ceiling, and with it the
  item's stats. **Equipped items earn item EXP** from fighting (operator);
  items in the inventory earn nothing (an NGU Daycare-style mechanic is
  "later, if at all"). **Item EXP is kept on a death** (§16).
- **Item EXP split: the player chooses the mode** (operator, 2026-12-13):
  - **Lead + share** (gamey-boi's proposal): one pinned Lead item takes 50%
    of item EXP, the rest split the other 50%. Collector nodes can raise the
    Lead share to 75%.
  - **Even split**: every equipped item gets the same share.
  - An item at its ceiling passes its share on, so the choice only changes
    the order items level in, never the total. No choice is a trap.
  - Rejected: sliders (too fiddly on mobile), routing by style (armour
    stalls in easy zones), random (no player choice).
- **Stats are fixed per item**: no random rolls. An item is a name, a level
  and a ceiling.
- **A maxed item is about ×2 to ×10 as strong as at level 0.** NGU uses ×2
  ([reference](../reference/ngu-idle.md)); the operator leans higher, the
  sim decides.
- **After a retreat the item has to drop again** before it can be equipped.
  **Its ceiling survives, its level resets** (operator, 2026-12-12): the
  re-found item has base stats and is levelled again up to its ceiling.
- **The slot bonus from §3 is cumulative** (operator, 2026-12-13): every
  mastered item adds to its slot's bonus, so mastering every weapon keeps
  paying. Additive-per-item is the biggest runaway risk (gamey-boi); the sim
  sizes the per-item amount so it can't flatten zone 10 on its own.

_Superseded by [0024](0024-arsenal-and-item-mastery.md) §1 and §2 (operator, 2026-12-21/22):_ the ceiling and the item EXP are separate tracks. A drop refines the item (+1, up to +100; a surplus past +100 becomes mastery EXP). Refine sets main stats (×1 → ×2 at +100) and the cap on specials. Mastery EXP fills the specials up to that cap. Every equipped item gets the full kill EXP, so the Lead + share and even-split modes are dropped, and mastery EXP comes from the kill's base stat EXP with its own multipliers (0024 §2.2). Items in the arsenal earn only through training slots (0024 §8), which replaces "items in the inventory earn nothing". The retreat rule is 0024 §2, which replaces "its ceiling survives, its level resets". The "×2 to ×10" line is now ×2 for main stats, and specials scale on their own curve. The text above is kept as the operator wrote it.

### 6. Inventory and slots (operator, 2026-12-12)

- **No slot limit and no inventory management.** The inventory is a **list
  of every item found**, each with its level and ceiling; the player picks
  what to equip from it. A duplicate drop raises the ceiling. No loot
  filters, no "inventory full", no trash.
- **Equipment slots** (§19 is current): **5 armor slots** (helm, gauntlets,
  breastplate, legs, boots; operator, 2026-12-13, adding gauntlets), **two
  hand slots** (main hand, off hand), and to
  start **1 amulet, 2 rings and 2 charms**.
- **More slots unlock over time**, to about **10–12 rings** and **3–4
  amulets**, from AP, KP, milestones and achievements (§19). **Deferred**:
  extra slots aren't needed until well into questing.

_Superseded in part by [0024](0024-arsenal-and-item-mastery.md) §1 and §3 (operator, 2026-12-21/22):_ the inventory is the **arsenal**, the gear page left of the bestiary. It holds one copy of each item, and a duplicate drop refines the item (+1) rather than raising a ceiling. Refining is a click, with an automatic-refine upgrade later. Training slots (0024 §8) are extra slots that only earn mastery EXP. The slot counts and sources above are not yet re-decided. The text above is kept as the operator wrote it.

### 7. Jewelry: the long-term mastery (operator, 2026-12-12)

- **Rare, special items**, much more powerful than regular gear. Sources
  are in §19.
- **Jewelry's level is its mastery: the drop total.** There's no ceiling to
  fill and **no item EXP**. Max level is about 1,000. Charms level the same
  way (§19).
- **A re-found piece comes back at its full level at once** after a
  retreat. This is the game's passive "gets better over time" track.
- **Later jewelry drops count for more** (for example +3), so 1,000 is
  reachable without 1,000 literal drops.
- **A maxed piece is about ×10** its level-1 power.
- Upgrades (tree nodes, milestones) can **raise the jewelry drop chance**
  later.

_Superseded in part by [0024](0024-arsenal-and-item-mastery.md) §5 (operator, 2026-12-22):_ jewelry keeps its level as the drop count, up to about 1,000, and its ×10 main stats. It also gets **main and special stats**. Its specials scale with the drop level alone, on a square-root curve, with **no jewelry mastery and no item EXP**. "Max level" and "later drops count for more" stand. Whether a re-found piece keeps its full level at once is not yet stated in 0024; the gamey-boi draft (§10) assumes it does. The text above is kept as the operator wrote it.

### 8. Adventure points (operator, 2026-12-12)

- **No NGU-style boosts.** Kills award **adventure points (AP)** instead.
- **AP resets at retreat** (operator, 2026-12-16): upgrade purchases and
  unspent AP both go; KP is what persists. Ways to unlock AP upgrades
  permanently come over time. (This replaces the earlier "purchases survive,
  respec" and "carry some unspent AP over" ideas.)
- **The AP upgrades are their own tree**, AD-style (operator, 2026-12-12),
  buying multipliers and **unlocking abilities**. This takes the
  active/passive role off the KP trees (0012 §24). The AP page's layout and
  the active/passive question are settled in [0018](0018-ap-upgrades.md)
  (rows 3–4 exclusive).
- **Shaped like Antimatter Dimensions' upgrades** (operator, 2026-12-16):
  many upgrades with few levels each, plus a few permanent scalers with
  diminishing returns and rising cost, like AD's forever-scaling upgrades
  (which get their own autobuyers). Which scalers exist comes from scaling
  tests and need.
  - **Its own upgrade page, after the main Upgrades page**, laid out as an
    AD-style grid.
  - **Autobuyers are KP territory**, later: from milestones (total retreats)
    or KP unlocks, not AP.
  - The first AP payout opens its page. The Bestiary has a separate introduction
    and may open earlier on a voluntary return ([0007](0007-bestiary-and-mastery.md)).

  - **Free features can move behind AP unlocks** (auto-retry and the like).
- **AP upgrade: Discipline toward stat EXP** (operator, 2026-12-13). AP buys
  a growing share of Discipline's multiplier applied to stat EXP, capped at
  about **25%**. Discipline itself stays character-EXP only (0012 §27).
  - **Lead recommendation: the share is an exponent**, stat EXP ×
    Discipline^share. At Discipline level 9 (×512): 10% gives ×1.9, 25% gives
    ×4.8 (about ×1.19 per Discipline level, close to gamey-boi's damped ×1.2
    proposal). A linear share (1 + share × (D − 1)) would give ×129 at 25%,
    which flattens the stat wall on its own.
  - Size it with the sim, together with Second Wind and the AP rate.

### 8a. Death and bosses (operator, 2026-12-12)

- **Zones are played in short runs** (operator, 2026-12-12).
  - **The first run is a mixed run**: about 12 random enemies from the
    area's weighted pool. Only area 5's mixed run ends with the zone boss.
  - **Focus runs** fight one enemy: about 12 of it, then a chance at an
    item. They unlock through the focus page below (2026-12-13): a
    zone-wide gate first, then a chain per enemy.
  - The unlock counts are their own completion counts, **not bestiary
    kills**. All thresholds are data, tuned with the sim.
- **Focus unlocks reset at retreat.** Superseded: they are kept for good (operator, 2026-12-29;
  [0021](0021-adventure-playtest.md)). A retreat-count QoL milestone later
  unlocks the first focus run in each zone, then eventually all of them.
- **Area unlocks reset at retreat.** Each area normally requires ten wins
  in the previous area. Shortcuts reduces the requirement.
- **Defeat** forfeits the entry fee, AP and pending loot. Keep kill counts
  and stat EXP. The slot stays occupied through [recovery](0021-adventure-playtest.md),
  then goes idle without retry. An unaffordable repeat after a win hands
  the slot back to Research. Additional idle slots may come later.

- **Zones are split into areas** with their own enemies (0005 §3), for
  example Secaucus Junction inside NJ Transit. Runs and focus unlocks apply
  per area.
- **Enemies are a zone pool, weighted per area** (operator, 2026-12-13,
  replacing a fixed 3 enemies per area). Each zone has a graded pool of
  enemies, weakest to strongest, and each area draws from it with its own
  spawn weights: area 1 is mostly the weakest and second-weakest with a low
  chance of the third, area 2 shifts toward the second and third, and so on
  up the pool.
  - **Purpose:** a fresh character at the adventure unlock (every physical
    stat at 5, `balance.yaml` `adventureRequirement`) can beat one or two
    enemies but not finish a run, so they keep training.
  - The pool holds the zone's **5 regular enemies**. With the two bosses that
    is 7 bestiary records per zone, 70 across adventure. **The bestiary keeps
    +2% per record** (operator, 2026-12-13); its cap is whatever that gives,
    about ×6.2 under 0007 §3's formula.
  - **Open, for gamey-boi and the sim:** the weight table per area.
- **5 areas per zone** (operator, 2026-12-13), 50 areas in all. The 5th area
  holds the zone boss. **The first zone-boss kill opens the next zone**
  (operator, 2026-12-13): the previous zone must always be beaten once. A
  newly opened zone can still be too hard, so zones are gated by that kill
  and by difficulty.
- **Each zone is one gear set** (operator, 2026-12-13; set contents: §19):
  - **5 regular enemies per zone, each dropping two items: one hand item and
    one armor piece.** The armor pieces cover the **5 armor slots** (§6). Per
    §19 the hand items are a shield and four weapons.
  - **A run's drop picks one of the enemy's two items at random.** The split
    is data: 50/50 to start, or one group made rarer to balance, tuned with
    the sim.
  - **Each zone has two bosses** (operator, 2026-12-13), dropping the zone's
    rare trinkets (§19): the **zone boss drops the amulet, the roaming boss a
    ring**, either boss a rarer, stronger ring, and 2 charms drop at a low
    chance from every enemy in the zone.
    - **The zone boss** is the tougher one and sits at the end of area 5.
    - **The roaming boss** can turn up at random in any area, in place of any
      single fight, except the area-5 boss fight: the zone boss always takes
      precedence there.
    - **It starts roaming once the zone boss has been beaten once**
      (operator, 2026-12-13). Its appearance chance is data, tuned with the
      sim.
    - **Built** (0024 slice 3): 3% a fight, at most one a run, about 3 runs in
      10 (`rules.roamingBossChance` in `zones.yaml`). Whoever can beat the zone
      boss beats zone 1's roaming boss in every area, so win chances in areas
      1–4 don't move. **Open for the retreat build:** the first zone boss kill
      counts for good, so a player fresh from a retreat would meet it in area 1,
      where it cuts an otherwise certain run to about 68%. Gating it on a zone
      boss win this journey would fix that.
  - Areas may also lean toward bonuses for particular stats (an idea, not
    decided).
- **Pairs are a tone grouping** (0005 §3): zones 1–4 and 6–9 are four pairs
  that share a tone, and zones 5 and 10 are special zones, each giving a map
  piece on its first clear. Special zones have 5 areas and a big area-5
  boss, and follow the same set and boss rules.
- **The Light Golem stays in Quest 1** (operator, 2026-12-13), as 0005 §5
  and 0008 §1 have it. Adventure's final boss is the Hydra (0005 §5).
- **Superseded in part** (operator, 2026-12-29): the transition run opens focus, in the zone's own list, and the
  counts now rise per enemy ([0021](0021-adventure-playtest.md#the-per-enemy-ladder-operator-2026-12-29-not-built)).
- **Focus page, per zone** (operator, 2026-12-13): **10 successful runs in
  each of the zone's 5 areas, 50 in all, unlock focus on the zone's first
  enemy**, on **its own focus training page**, an alternative to the area
  runs.
  - **About 25 focus runs of each enemy unlock the next**, weakest first.
    Both numbers are data, tuned with the sim.
  - **Both bosses join the end of the chain**: the zone boss, then the
    roaming boss, each on a respawn cooldown, so the jewelry can be farmed on
    purpose.
  - **Unlocking a focus page gives a completion bonus** (for example
    completion points or a stat bonus). Its form is open, and it has to fit
    0007's open stacking rule.
- **Combat auto-resolves** (operator, 2026-12-13): see §9.
- **Once the boss can be focused, it respawns on a cooldown.** While it
  runs, the player can **wait on the boss** (idle) or **fight other enemies
  for EXP and drops** and switch back when it's ready. An "auto-return to
  the boss when ready" option is the natural QoL.

### 8c. Enemy levels and the New York ramp (operator, 2026-12-25)

After 10 idled wins on Flatbush Avenue the next area already showed about 97%.
The operator approved the [ramp draft](../drafts/area-difficulty-ramp.md)'s
recommendation ("let's go for it"). Built the same day.

- **An area's enemies have its level.** In New York the level is the area
  number. The zone boss has area 5's level, the roaming boss the level of the
  area it turns up in.
- **Each level past 1 adds 5% to all four combat stats and 30% to stat EXP**,
  compounding (`rules.enemyLevels` in `zones.yaml`). AP, character EXP and entry
  costs don't change. Item mastery EXP is the kill's base stat EXP, so it rises
  too (item level still caps it).
- **Level 1 strengths (λ) changed with it:** Overzealous Jogger 10.35 → 12.3,
  Angry Commuter 13.8 → 14, zone boss 14.95 → 14.2, roaming boss 13.8 → 13.2.
- **Zone 2 is levels 6 to 10** since it opened (2026-12-29,
  [numbers](../drafts/0024-zone-2-levels.md#opening-the-zone-2026-12-29)).
  **Its first area is level 6** (operator, 2026-12-25). Still open: challenges with
  much higher levels.
- **The player sees** a small "L.2" beside the enemy's name in the fight (operator,
  2026-12-27; it was "level 2", which stood out too much). The
  bestiary shows stats, damage and stat EXP at the lowest level the enemy is met
  at, says which, and says what a level adds. A level picker waits.
- **Runs in progress keep their numbers.** A new run saves `rules: 2`. A run
  with `rules: 1`, or none, replays with the retired strengths
  (`retiredStrengths`) and no levels. No new save field.

**Pacing** (retreat sim, set C, 8 seeds, a player who idles the 10 wins and moves
on from a 10% win chance; active / passive, hours from the adventure unlock;
`npm run sim -- arrivals`):

| Area | Opens       | Win chance on opening | Climb to 75% |
| ---- | ----------- | --------------------- | ------------ |
| 1    | 0           | 0%                    | 35 / 66 min  |
| 2    | 1.3 / 1.8 h | 61% / 61%             | 7 / 8 min    |
| 3    | 2.0 / 2.6 h | 69% / 31%             | 5 / 11 min   |
| 4    | 2.9 / 3.6 h | 35% / 27%             | 12 / 12 min  |
| 5    | 3.9 / 4.8 h | 0%                    | 58 / 54 min  |

|           | Run 1     | Run 2     | Run 3     |
| --------- | --------- | --------- | --------- |
| Boss      | 4.9 / 5.7 | 1.6 / 1.9 | 1.4 / 1.6 |
| Retreat N | 5.8 / 6.9 | 3.1 / 3.7 | 3.3 / 3.8 |

These two tables and the sims below were run with expertise's first, larger curve. With the linear
one (0024 §4) the same sim gives the boss at 5.0 / 6.0 h and retreat 1 at 6.1 / 7.1 h. Over 24
seeds the boss moves by 0.2 h at most, so the approved strengths stay.

The plain retreat sim, whose player waits for an 80% area before moving on, has
the boss at 5.2 / 6.0 h and retreat 1 at 6.1 / 7.0 h (3.6 / 4.0 and 4.9 / 5.8
before). The gear sim has the boss at 5.0 / 5.1 h (3.2 / 3.3 before).

**Known misses, accepted:**

- The passive boss lands past 5 h, over the 3–5 h target.
- Areas 2–5 still open at 100% in runs 2 and 3, so the ramp only shapes run 1. Levels that
  rise with each retreat (below) answer this.
- Areas 2–4 are short climbs, not the length of area 1's.
- Without gear, stats of 25 no longer finish New York (area 5 is out of reach).

**Enemy levels rise with each retreat** (operator, 2026-12-26). With KP alone, later runs were
mostly walkovers. **Each retreat adds 2 levels to every area that has one**
(`rules.enemyLevels.perRetreat` in `zones.yaml`), so New York is levels 1–5 in run 1, 3–7 in run 2
and 5–9 in run 3. **2 is gamey-boi's starting value for the operator to review, not final.**

- **The level rules above don't change.** Two levels are ×1.10 to the four combat stats and ×1.69
  to stat EXP. AP, character EXP and entry costs stay.
- **Run 1 is exactly as it was.** A run in progress keeps its enemies, since a retreat ends it
  first, so there are no new combat rules and no save field: the rise comes from `retreatCount`.
- **Now 1 level a retreat** (operator, 2026-12-29), so New York is levels 2–6 in run 2 and 3–7 in
  run 3. With 2, zone 2 outgrew the player ([runs 1 to 4](../drafts/0024-zone-2-levels.md)). The figures
  below are for 2. A run in progress after a retreat, saved before this change, replays against the
  weaker enemies once (accepted: only its remaining fights change, and nothing earned is lost).
- **In the sim**, area 4 opens at 27–35% in run 2 and area 5 at 15–19%, instead of 69–73% and 97%.
  Areas 2 and 3 stay fairly easy. Run 2 takes 66% / 58% of run 1, so passive is just under the
  60–75% target. Tables, and a smaller "combat" node that would fix it:
  [numbers](../drafts/0012-first-retreat-numbers.md) §10.
- **Zone 2 rises too**, now that it has levels.

### 8b. Adventure pays back character EXP (operator, 2026-12-13)

> **Superseded for the early game by §15** (2026-12-15): EXP is spent to set
> out, and the payback below is unlocked by KP upgrades later rather than
> paid from the start.

- **Going on an adventure costs character EXP**, and **winning pays EXP
  back**. A successful run that doesn't take too long returns more EXP than
  it cost, on top of AP and drops. This keeps character EXP useful after the
  level cap, alongside Second Wind ([0012](0012-retreat-and-knowledge.md)
  §27), and fits the stall rule (0012 §23): with no EXP, the player can't
  set out.
- **Scaling** (operator, 2026-12-13): **each zone gives more AP and EXP than
  the one before, and costs more**, about ×10 per zone. The AP growth rate is
  for the sim.
- **Level-scaled** (operator, 2026-12-14): the entry cost and the reward are
  also multiplied by `powerMultiplier^(level−1)` (`balance.yaml`, ×10 per
  character level), the same factor as click, idle and Research. The zone's
  ×10 sits on top. (A ×1.6-per-area curve alone fell behind income: about 2
  new areas per retreat against ×10 per level.) The per-area step inside a
  zone is for the sim.
- **"Doesn't take too long"** (operator, 2026-12-13): an area at the edge of
  the player's strength, with long back-and-forth fights, earns less or
  about breaks even. A cheaper, lower area cleared quickly, at 2–3 hits per
  foe, earns the most. EXP farming rewards picking an area you beat
  comfortably, not the hardest one you can survive.
- **Mechanism: a fixed reward per run** (operator, 2026-12-13). Slow runs
  earn less per minute; no hidden penalty for hits taken or time spent.
- **Death forfeits the entry cost** (operator, 2026-12-13), along with the
  run's EXP and loot (§4, §8a).
- **The payback is ordinary character EXP** (operator, 2026-12-14): no
  second pool and no save change.

### 9. Combat and pacing

**Operator's direction (2026-12-12), to ideate later:** combat power is
**base stats × masteries × gear**. The masteries could be boosted by AP
purchases, which KP in turn boosts. Each is one multiplicative layer.

**Fights auto-resolve** (operator, 2026-12-13), NGU-style. They tick on
their own from attack, attack speed, defense and HP. The player picks the
area and the run type, and adventure stays an idle action that runs
alongside Practice clicking (OUTLINE).

**Range and movesets** (operator, 2026-12-13, an idea to shape, not final):

- **Every creature has a moveset of attacks**, each with a range (short or
  long, or the Tomes' four subtypes; the vocabulary is open). Normal
  creatures have **2–3 attacks**; a boss can have more (zone 5's Yeti has
  about 5, 0005 §5).
- **Fights have a range posture.** A creature better at long range tries to
  keep its distance, a short-range one closes in. The player's side picks
  with a **stance** (§10).
- **Candidate vocabulary:** the Tomes tag attack spells with a `subtype` of
  melee, short-range, long-range or area (`tomes-2.0.yaml`, e.g. Tome 10 ch.
  3–7). Reusing it would let Tome spells drop into the same combat later.

_Pending gamey-boi:_ the combat constants for §9a's model (damage, speed,
mitigation); the AP rate and what it buys; drop rates by enemy and boss; the
item-level and jewelry curves; set bonuses; a time-to-zone pacing table for
active, idle and mixed play under the 0005 structure.

### 9a. Combat model, active layer, offline and preview (operator, 2026-12-14)

Combat takes after Idling to Rule the Gods and NGU Idle, fully idle for now
([itrtg.md](../reference/itrtg.md), [ngu-idle.md](../reference/ngu-idle.md)).
Basic workflow first, refined later.

- **Fights resolve in rounds, ITRTG pet-dungeon style.** Each round every
  combatant acts once, and speed adds a chance of a 2nd and then 3rd action,
  capped at 3. Agility gives speed, Strength attack, Willpower defense and
  Endurance HP (§1). ITRTG's damage, (attack − defense/2) × (1 − D/(D+200)),
  is the starting shape. Gamey-boi tunes the constants; the round structure
  makes a fight log easy to show.
- **The later active layer is Unleash-style buffs**: a few timed buffs on
  cooldowns (a heal, an attack boost, a second breath) that extend or speed
  up a run when the player is active. An Auto toggle casts them at a lower
  rate for idle players. **v1 ships fully idle**, with only a buff hook in
  the combat round.
- **Three kinds of play** (operator, 2026-12-14): **active** is clicking in
  Practice or interacting with adventure; **idle** is the game open and left
  alone; **offline** is idle with the game closed. Runs auto-repeat while
  idle at full rate (§17: auto-retry is off by default); only offline is
  reduced.
- **Offline adventure starts at nothing and is bought with upgrades**
  (operator, 2026-12-14; the sizes and currencies are now in
  [0025](0025-offline-progress.md)). At first, closing the game pauses adventure.
  Upgrades then pay **a share of the online rewards** (for example 15% or
  25%) **for a capped time**, and later upgrades raise the share and the
  time, **up to about 24 hours by the late game**. Quests follow the same
  rule (0008). **Both AP and KP add to it**; AP buys the share and KP the
  duration (§12, fine for now).
  - **Mechanism: expected value.** On load, the game estimates runs per hour
    and the win rate from the same combat code, pays that share of the
    average for the time allowed, and replays no fights. A likely death stops
    the repeats, as it does online (§10).
- **Each area shows a win-chance readout** (safe, risky or deadly, or a
  percentage), from the combat code the simulator uses
  ([0014](0014-balance-simulator.md)). It backs §8b's "farm what you beat
  comfortably". ITRTG's full SIM button was set aside.
- **Run length is fixed per zone in data**, 12 fights to start, rebalanced
  per zone later. Never a player choice.
- **Elements and alignments belong to magic enemies**, and their weaknesses
  apply. Adventure shows only a glimpse, in its two big bosses (the Yeti,
  frost, and the Hydra, fire; 0005 §5). **Their attacks are Tome spells, but
  the player can't resist or counter magic yet, so in adventure they play as
  a unique special-attack loadout.** The player learns later these are the
  spells in the Tomes. **Elements and alignments start to matter in combat
  with quests** (0008), and are designed there.
- **Bosses pay a decaying compounding bonus**, after ITRTG's Ultimate
  Beings: each kill multiplies a bonus, by less each time, down to a small
  permanent × per kill. It is one more source under the stacking rule (Open
  questions). The sim sets its rates; **it multiplies adventure stat EXP and
  AP** (§12).
- **Fight view: the upgrade-details split again.** Standard play shows HP
  bars only. On desktop a details panel with a short fight log and all
  combat stats stays open at the side; on mobile it opens on demand (layout
  now: §17).

### 10. Stat EXP, runs and stances (operator, 2026-12-14)

- **Stat EXP comes straight from kills**, not by converting AP. **Within
  each zone, areas 1–4 each favour one or two stats** and between them cover
  all four; **area 5, the boss area, gives all four**. Retreat needs all four
  at the cap (0012 §26), so a run mixes areas.
- **Stat EXP per kill grows with the enemy**, so deeper zones pay much more.
  If it grows like the ×1.6-per-area rewards, depth alone can overshoot the
  stretch, so the sim sizes it together with the AP tree.
- AP upgrades, the Bestiary and Second Wind multiply kill stat EXP. Study
  bonuses do not apply. KP and boss bonuses are future work.

- **A reload resumes the run in progress** (operator, 2026-12-14): the save
  keeps the run's seed and how far it got, and the same seed replays the same
  fights. Closing the game pauses the run (v1 has no offline, §9a).
- **Character EXP** funds entry. The proposed payback in §8b waits for KP.

- **HP carries across a run's fights** and refills between runs, so pushing
  deeper is weighed against safe combat.
- **Stances**: forward, center or rear. Forward keeps the gap close and rear
  keeps distance. Enemies prefer different ranges, so watching fights and
  switching pays early on. **Center is the full-idle choice.** A later skill
  picks the best stance automatically.
- **The AP tree's active branch speeds up Practice clicking, and its passive
  branch speeds up Research** (0012 §24). Further upgrades speed up stat
  growth.
- **In-run status**: fights done out of 12, and an HP bar.
- **Number directions** (gamey-boi proposes, playtests decide):
  - damage formula and Agility → attack speed: gamey-boi's call, then
    playtested
  - items "charge up" with item EXP to their ceiling (§5); higher-level
    drops (§5's KP upgrade) speed up recovery after a retreat
  - drops are rare to start and improve with upgrades
  - spawn weights are worked out with the operator as he designs each zone's
    enemies
  - AP per kill starts in single digits and scales up hugely later
- **Text**: zones 1–2 ship with placeholders that are easy for the operator
  to fill in (0005).

## Scaling and playtests

[Original responses, §§11–18](../drafts/adventure-playtests.md) retain the
scaling assumptions, layout iterations and playtest observations behind the
decisions. The target is about 3–5 hours from Adventure unlock to the
zone 1 boss (operator, 2026-12-24; it was 1–2 hours). Later zones should require progressively more gear.

- **§§11–13** — tune entry, rewards and stat growth together. The first
  retreat timing needs a fresh measurement.
- **§§14–16** — keep unmet names hidden, allow a safe voluntary return and
  scale entry with victories. Character EXP funds entry. Kills train stats.
  Equipped gear will level through combat.
- **§§17–18** — keep live numbers in the fight pane and separate the
  blow-by-blow from run history. Slower early rounds shipped in 0.38.0.
  Speed upgrades, named attacks and occasional enemy lines remain ideas.
- **§17, combat log summary** (operator, 2026-12-25) — "I like the combat log
  summary at the bottom, but instead of having 2 across, of the creatures, it
  should have the list of the amount of enemies killed and how many items
  picked up from those characters." One row per enemy: name, beaten, items.
  Items are what that enemy's kills have dropped this run, plus its chest pick
  once the run is won. A defeat loses them, so the column then reads "items
  lost". A chest item that several enemies could drop stays out of the rows
  (none can today).

### 19. Gear sets, trinkets and the gear page (operator, 2026-12-19)

From a huddle (gamey-boi, fronty-boi) and two rounds of answers. This is the
current gear design and replaces older gear text in §6 (starting slots, hand
slots), §7 (jewelry sources) and §8a (a set of 10 plus 3 jewelry pieces).
NGU Idle's item system is the main inspiration for the feel
([ngu-idle.md](../reference/ngu-idle.md) "Items").

- **Each tier (zone) is a 15-item set**: 5 armor pieces, 5 hand items, 1
  amulet, 2 rings and 2 charms. Adventure has 10 tiers; the whole game may
  reach several dozen if questing grows.
- **Hand items**, per tier: a shield, a main-hand-only weapon, an
  off-hand-only weapon, a weapon that fits either hand, and 1 extra weapon
  (any of the three weapon kinds).
- **Two hand slots, main hand and off hand.** Shields go only in the off
  hand; each weapon says which slot it fits. A setting swaps which side is
  the left and which the right hand, at any time (a UI preference, not in
  the save).
- **Where trinkets drop** (trinkets = jewelry and charms):
  - the 2 charms: at a low chance from every enemy in the zone;
  - the amulet: the zone boss;
  - a ring: the roaming boss;
  - a rarer, stronger ring: either boss.
- **Starting slots: 1 amulet, 2 rings, 2 charms.** More slots of all three
  come from AP, KP, milestones and achievements, to reward long play
  (replacing §6's achievements-only rule and its 1 ring to start).
  Longer-term; not v1.
- _Superseded by [0024](0024-arsenal-and-item-mastery.md) §6 (operator, 2026-12-25):
  charms have no slots and are always active._
- **Charms are carried, not worn**, but picked on the same loadout page as
  weapons, armor and jewelry.
- **Charms level like jewelry** (§7): level = drop count, up to about 1,000,
  no item EXP.
- **Every item has special properties.** Weapons and armor carry smaller
  ones; jewelry and charms are much more powerful but rarer, which is what
  farming a targeted zone is for.
  - A bonus can go to one stat, to every stat, or to a stat group (for
    example the magic stats).
  - Jewelry and charms carry a broad bonus plus a large bonus to one stat, so
    a piece stays useful as extra slots open.
  - Specials can be multipliers (×) as well as flat bonuses: this is how
    gear bridges the big gaps between tiers.
  - **The number of specials per item grows with the tier.**
- **Stacking: gear % adds within gear.** All gear % bonuses to a stat sum
  into one (1 + Σ%), which multiplies with the other sources (bestiary,
  mastery, KP, …): add within a source, multiply across sources. (At +20% on
  15 items, adding gives ×4.0; multiplying each would give ×15.4.)
- **Set bonus: all 5 armor pieces of one tier worn.** Its percentage scales
  with the lowest item level in the set, so the whole set has to be
  levelled. Hand items and trinkets don't count toward it.
- **Each tier's jewelry is stronger than the last**, sometimes in different
  stats, so a newer piece may not suit every play style. NGU's item scaling
  is the model.
- **The gear page** uses the header status line to track combat while
  changing equipment (0017 playtest). Every stat shows
  a breakdown listing every source, in the style of NGU and Antimatter
  Dimensions.
- **The Adventure page** keeps the player's stat sheet (not the gear page),
  and the fight pane shows ticking numbers: damage per second, kills per
  minute, AP per hour and stat EXP per hour.
  - **Built** as expected averages for the area at the player's current stats
    and bonuses (`getRunRates`), from the same estimate as the win chance.
    Measured rates would jump with every run. Damage counts fighting time only;
    the rest count whole trips, with travel, returns and defeats. Quick march
    clicks and entry costs aren't counted.
- **Open**:
  - what the armor set bonus boosts (a stat %, drop chance, item EXP, or set
    per tier), and its curve against the lowest level;
  - how many specials per item at each tier, and their sizes (gamey-boi,
    then the sim, which doesn't model gear yet);
  - a 15-slot loadout at 375px (fronty-boi will
    likely propose stacking or collapsing it on narrow screens).

## Open questions

- The late-game cap raise: when it comes, and how big (double?). Decide
  later (operator, 2026-12-14): not before Tome work starts, probably a
  late-game unlock of new power. Tying it to Tome tiers is a candidate.
- Big numbers: decided (operator, 2026-12-12). Plain JS doubles: exact
  integers stop at 2^53 ≈ 9e15 (MDN `Number.MAX_SAFE_INTEGER`), but doubles
  keep about 15–16 significant digits up to ≈1.8e308 (`Number.MAX_VALUE`),
  which covers L20 at about 1e57. Only display formats are needed: the
  number notation setting shipped in 0.16.0.
- Retreat signal (operator, 2026-12-14): the Retreat page previews **KP
  gained, the next run's level cap, and the new global multiplier**, each as
  now → after (AD-style). Kept and lost items aren't listed.
- **Scaling session**, directions settled (operator, 2026-12-14); the
  numbers are for gamey-boi and the sim:
  - entry cost and reward: level-scaled (§8b)
  - **the stat power curve: linear at first, and a KP upgrade turns on
    exponential growth**, ×(1+r) per stat level above a threshold. Early
    combat stays readable, and retreats bring the spike. r and the threshold
    are for the sim.
  - **the big multipliers** (bestiary, gear mastery, achievements, lifetime
    KP, the boss bonus) compound on purpose: **they are the intended source
    of scaling against the ×1000 cost per level** (`balance.yaml`), with
    adventure helping (operator, 2026-12-14). Gamey-boi balances them
    together. **Bonuses add within one source, and the sources multiply.**
    Certain upgrades may deliberately stack on top within a group, for
    example a KP upgrade that fixes an extra × to some growth, as long as
    each one is sized so it can be balanced.
- **Offline upgrades** (§9a): both AP and KP add to them (operator,
  2026-12-14). Open: the split between the AP tree and the KP pages (the
  Hermit page fits, 0012 §25), and the share and duration steps up to about
  24 hours.
