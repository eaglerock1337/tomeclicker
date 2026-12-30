# 0027: Zone marathons, the enemy ladder and challenge mode

- **Status**: §1 to §3 are accepted and live, both marathons included (0.69.0 and 0.75.0,
  [what is built](#built-so-far)). The rest is a draft. Both marathons' rules and the scheme for all 10 zones are settled
  (operator, 2026-12-30). Zone 2's numbers are provisional. The ladder's special reward and challenge mode aren't designed.
- **Date**: 2026-12-29
- **Scope**: `zones.yaml`, the run resolver, `adventure-manager.ts`, `adventure.svelte`, the story unlocks, the save (additive)

## Context

One win against a zone's boss opens the next zone, so a player can leave without meeting the roaming boss, and a finished zone
has nothing left to do. This was first written up in [0021](0021-adventure-playtest.md), and replaces
[0006 §8a](0006-combat-ap-equipment.md)'s focus runs.

## Goals / Non-goals

- Goal: every player meets the roaming boss before the next zone, and each zone ends on a real test.
- Goal: a finished zone still has something to chase.
- Non-goal before 0.100.0: the ladder and challenge mode ([roadmap §3](../ROADMAP.md#3-ready-to-share-01000)).

## Decision

### 1. The transition run

It makes sure that players meet the
roaming boss before the next zone:

1. Beat the zone boss, then win its area 10 times in all, like every other area. Today one win opens the next zone.
2. A new run appears in the zone's list, for now "leave penn station". It is a **marathon** through the zone's
   enemies that ends with the roaming boss, [50 fights](#2-zone-1s-numbers). Until it is won, areas 1 to 4 are greyed out, with a line such as "leave penn
   station to run these again." Penn Station itself stays open, so the player is stuck there until the marathon is won.
3. Winning it opens the next zone and its first area, and areas 1 to 4 come back. The first of the zone's runs
   against one chosen enemy takes the transition run's place in the list (the focus runs,
   [0006 §8a](0006-combat-ap-equipment.md), not built). Those open in place of the 50 wins there.
4. The other enemies follow, the 5 regular ones and then the 2 bosses. A finished zone lists 12 runs: 5 areas
   and 7 enemies.

Before building (staffy-boi):

- **It is won once** (operator, 2026-12-30; replaces his ruling that it returns after every retreat). On later journeys the 10 boss
  area wins open the next zone. Once won, the marathon leaves the list, until optional challenges bring it back
  ([§5](#5-challenge-mode-operators-idea-not-designed)).
- **Upgrades that need fewer area wins count for its 10 wins too** (operator, 2026-12-30). They only open it sooner: marathons and
  challenges are special, so these upgrades never make one shorter or easier.
- **The roaming boss starts roaming only after it** (operator, 2026-12-30). From then on he turns up at a low chance in any of the
  zone's areas, so his ring can be farmed there, and later on the ladder. #007 becomes a main story that #008 waits for.
- Zone 2 is already open to players with one boss win. They should keep it on that journey, unless
  [0028](0028-fresh-start.md) resets everyone first.
- A run's fight count is one global value (`run.fights`), and the resolver rejects any other length. The marathon
  needs its own.

### 2. Zone 1's numbers

A throwaway sim, 2026-12-29: 6 simulated first journeys, each with its stats and gear at the 10th Penn Station win,
60 marathons each. "Climbing" spends a fifth of the run in each area, in order. Minutes are fighting time only.

| Fights | All at area 5's level | Climbing | Climbing, full HP at each new area | Minutes |
| ------ | --------------------- | -------- | ---------------------------------- | ------- |
| 12     | 100%                  | 100%     | 100%                               | 2       |
| 25     | 0%                    | 100%     | 100%                               | 4       |
| 50     | 0%                    | 63%      | 100%                               | 8       |
| 75     | 0%                    | 0%       | 100%                               | 12      |
| 100    | 0%                    | 0%       | 88%                                | 16      |

HP carries from fight to fight, so without rests the length alone decides it: at area 5's level the player falls at
about fight 22.

**50 fights** (operator, 2026-12-29), as one run: HP carries over throughout, and a defeat means starting again.

**The enemies are mixed by the areas' own spawn weights** (operator, 2026-12-30: "100 enemies or however many", split "maybe [by] the
percentages of the areas"). Built as an equal share of the run for each area, in order, drawn from that area's weights, with the
roaming boss last (staffy-boi's reading). The length stays one number in the zone data. Whether 100 can work is checked in the
simulator with the metrocard's regen: without it, nobody finished 100 (table above).

**Regen from the zone boss's drop carries the player through** (operator's idea, 2026-12-29), in place of the full
heals. The megarat's metrocard would restore some HP every round, more as it levels, so beating the boss enough
times to level it is how a player gets ready. The resolver already takes a heal per round (`RoundBuff.heal`), which nothing uses.

**Settled** (operator, 2026-12-29): the regen is **a small chance to fire each round**, and it works in every run. A
longer run has more rounds for it to fire in, so it could become marathon gear once loadouts matter. Zone 2 keeps its
strength.

The same sim, climbing with no other heals. A heal is a share of max HP:

| Boss wins | Regen each round          | 50 fights | Zone 2's first area | The same, enemies 3% stronger |
| --------- | ------------------------- | --------- | ------------------- | ----------------------------- |
| 10        | none                      | 65%       | 3%                  | 0%                            |
| 10        | **10% chance to heal 1%** | 99%       | 13%                 | 2%                            |
| 10        | 0.1%, always              | 100%      | 13%                 | 2%                            |
| 10        | 10% chance to heal 2.5%   | 100%      | 42%                 | 10%                           |
| 15        | none                      | 100%      | 38%                 | 18%                           |
| 15        | **10% chance to heal 1%** | 100%      | 61%                 | 27%                           |

- **Start at a 10% chance to heal 1%**, at the metrocard's usual level by the 10th win, 2 to 6. Lower at level 1 and
  growing slowly. The zone 2 gate targets about 10% ([0023](0023-damage-and-offhands.md)).
- **A chance heals the same on average as a smaller steady heal**, so chance alone doesn't favour marathons. If it
  should, let it fire only after fight 12: that wins the marathon and changes nothing in a normal run.
- **The regen comes on top of the metrocard's all-stats bonus** (operator, 2026-12-30), as in the table. Healing stays a
  **rare stat** (operator, 2026-12-30): not every amulet has it, but some other items and sets will, so that a player can wear something
  besides the metrocard. It may become common near the endgame.
- The sim's player farms gear steadily, so a real player may arrive weaker: check it in play.

### 3. One stat for each zone (operator, 2026-12-30)

All 10 zones get a marathon, and each leans on one stat. The zone boss's amulet helps with it, because the roaming boss's ring only
drops at the marathon's end.

| Zone   | Leans on      | The challenge                         | What helps                       |
| ------ | ------------- | ------------------------------------- | -------------------------------- |
| 1      | Endurance     | Lasting 50 fights                     | The metrocard's regen            |
| 2      | Agility       | Enemies get faster as the run goes on | The police badge's speed (added) |
| 3      | Strength      | Enemies get tougher                   | Its amulet                       |
| 4      | Willpower     | Enemies hit harder                    | Its amulet                       |
| 5      | A mix         | To design with the zone               |                                  |
| 6 to 9 | The same four | The same tests with a harder twist    |                                  |
| 10     | All of them   | Everything combined                   |                                  |

- **The police badge gains a speed bonus.** It gives only all stats today, and zone 2's speed bonus is on the fitness ring.
- **Zone 2's marathon must test Agility** (operator, 2026-12-30: "definitely"). In the simulator, enemies that only get faster make
  Agility tie with Strength and Endurance. It leads clearly only if an enemy faster than you also hits harder
  ([numbers](../drafts/0027-marathon-numbers.md#b-zone-2)). The operator prefers
  **dodging** (2026-12-30): Agility affects evasion, so the faster enemies get, the harder they are to hit. In the simulator it makes
  Agility count twice as much as Strength or Endurance.
- **Dodging is for both sides, in every fight** (operator, 2026-12-30). It is a general mechanic that makes combat more like an RPG,
  and others such as parrying may follow. Items should be able to change those chances later: he expects that to be a big part of
  how items open up the character. The rebalance absorbs the easier normal runs.
- Zone 2's length, how fast its enemies speed up and the badge's bonus come from the simulator (gamey-boi). Proposed, with both
  zones' entry costs, in the [numbers draft](../drafts/0027-marathon-numbers.md).
- Stats have a cap at each level. Once all four reach it nobody is specialized, so the test then falls on gear.
- The marathon's page should name its challenge up front, so that a loss tells the player what to work on.
- Questing may get something like it later (operator, 2026-12-29).

### 4. The per-enemy ladder

It replaces [0006 §8a](0006-combat-ap-equipment.md)'s 25 focus runs for each enemy. Reaching a count opens the next.

| Enemy | 1   | 2   | 3   | 4   | 5   | Zone boss | Roaming boss          |
| ----- | --- | --- | --- | --- | --- | --------- | --------------------- |
| Count | 25  | 50  | 75  | 100 | 150 | 200       | 250, a special reward |

- **It counts full runs** (operator): the boss runs should be earned over time. That is 850 runs of about 12 fights,
  about 60 hours for a zone at the strength players have when it opens, and faster as they grow.
- **What is earned is kept for good** (operator). Counts add up across retreats. On a later journey the earned runs
  open again once the boss area has its 10 wins (fewer with an upgrade).

### 5. Challenge mode (operator's idea, not designed)

Marathons should perhaps be rare, yet players may want more of them. A challenge mode could offer longer runs for bonuses:
more enemies with a number of bosses among them, or bosses only. These optional challenges take the place of a marathon already won
(operator, 2026-12-30).

## Rollout & verification

1. The marathon's own fight count and rules in zone data, then zone 1's. Tests: the 10 wins, the greyed areas, the unlock, a reload
   mid-marathon, and an old save with zone 2 open.
2. Zone 2's marathon with dodging, right before the rebalance or with it (operator, 2026-12-30). The end of content notice doesn't wait
   for it.
3. After 0.100.0: the ladder, then challenge mode.

## Built so far

**Zone 2's marathon** (2026-12-30, live since 0.75.0), "survive the ride to montclair" (operator's name, 2026-12-30): 30 fights at
the zone's first level, the last enemy 2.5 times as fast, entry 7,021,406 by the same rule as zone 1's. The police badge gains 4% speed
at level 1, up to 40% from its special, and a base chance to dodge. The end of content notice now waits for this marathon. The numbers are
provisional ([0030](0030-dodging.md#pacing)), and the challenge line is a placeholder. As in zone 1, its roaming boss
appears only at the marathon's end until it is won.

Zone 1's marathon and the metrocard's regen, 2026-12-30. The numbers marked provisional are staffy-boi's to show the operator.

- **Data**: `marathon` in `zones.yaml` (name, 50 fights, entry); `regen` on the amulet in `jewelry.yaml`.
- **Regen** (provisional): 8% a round at level 1, +0.5 points a level, at most 20%, healing 1% of max HP.
- **Entry** (provisional, not specified above): 1,117,078 character EXP, half of what a won marathon pays before multipliers,
  the rule the areas' entries follow. It doesn't grow with wins.
- **Rewards** (provisional): as any run. Each kill pays its stat EXP (all four stats evenly), a win pays every enemy's
  character EXP and AP and the chest, and a defeat loses all but the stat EXP. It never repeats.
- **Saves** (2.14): a save with zone 2 open keeps it until its next retreat, with areas 1-4 not held and
  the roaming boss roaming as before
  ([ledger #13](../SAVE-MIGRATIONS.md)).
- **Sim** (`npm run sim -- arrivals`, set D, 8 seeds): run 1 reaches zone 2 about 0.9 h later (6.7 h active, 7.9 h
  passive, from 5.7 and 6.9 h), and wins its first area 96% of the time on arrival, against 0% before: the 10 wins and the
  marathon now do the gating. The marathon is won on 98% of tries as it opens (68% with no regen). Later runs reach zone 2
  0.1 to 0.5 h later. The retreat comes up to 0.3 h sooner.
- **Screen** (provisional wording): the marathon is listed after its zone's areas while it waits, with its length from
  the data, the challenge (`marathon.challenge` in `zones.yaml`) and, once the metrocard is found, that it can heal.
  Held areas are greyed. The adventure page's goal is the marathon's name from the boss's defeat until it is won, unless
  an older save has the next zone open. Auto-farm on a held area says that it waits. The metrocard's details show its
  chance to heal, and the combat log shows healed HP.
- **To check with the operator**: the roaming boss now roams from the first area of every later journey, where he can end an
  early run; and 0023's target of about 10% at zone 2's first area no longer describes a first journey.

## Open questions

- Which later items and sets heal.
- Zone 2's numbers (§3).
- What the ladder's special reward is. He wants a mastery buff for completionists: it makes things a little easier for a
  persistent player, isn't overpowered, and is never needed to beat the game. It should fit with achievements.
