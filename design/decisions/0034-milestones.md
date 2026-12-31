# 0034: Milestones and conveniences

- **Status**: Accepted in shape (operator, 2026-12-31). Stage 1 of the automatic actions is built; the rest waits until after 0.100.0
- **Date**: 2026-12-31
- **Scope**: special upgrades, retreat, a milestones page, `idle-action-manager.ts`

## Context

[0012 §5](0012-retreat-and-knowledge.md) keys quality of life and automation to the retreat count, but doesn't say which
retreat gives what, or where the player sees it. Some conveniences are also free from the start, so nobody notices them:
research starts by itself when training ends, for example.

## Goals / Non-goals

- Goal: each convenience is a small event. The player buys it, sees it light up and starts using it.
- Goal: each of the first five retreats gives something you can feel (operator).
- Goal: the early game automates itself away, so in the end nobody buys these again.
- Non-goal: other kinds of milestones. The page leaves room for them.

## Prior art

Antimatter Dimensions gives a milestone at each of the first 18 Eternities, then at 25, 30, 40, 50, 60, 80, 100, 200 and
1,000 ([source](https://github.com/IvarK/AntimatterDimensionsSourceCode/blob/master/src/core/secret-formula/eternity/eternity-milestones.js)).
Most of them keep something the player used to earn again, or automate it. An Eternity gets much shorter than our retreats, which the
sim puts at roughly 6 to 16 hours, so our steps widen sooner.

## Decision

### 1. A convenience has three stages (operator)

1. **Bought for a token price**, early. It is highlighted when it first appears, and can be switched on and off once owned.
2. **Bought again on each journey.** Knowledge makes the price matter less and less.
3. **Given for good by a milestone.** It unlocks by itself and is never bought again.

Auto-farm was already planned this way with AP ([0018](0018-ap-upgrades.md)). The [tutorial bar](0033-tutorial-bar.md) and hiding it
are never sold.

### 2. Automatic actions, in stages (operator)

What to do when the idle slot empties is earned one stage at a time:

| Stage | When                                | The slot goes to                            | Cost                            | State                               |
| ----- | ----------------------------------- | ------------------------------------------- | ------------------------------- | ----------------------------------- |
| 1     | Training ends or runs out           | Research                                    | 2,500 EXP, a special upgrade    | Built, below                        |
| 2     | An adventure ends                   | Research                                    | 600 AP, auto-farm's first level | Built ([0018](0018-ap-upgrades.md)) |
| 3     | An adventure ends                   | A stat the player picks                     | Open                            | An idea                             |
| 4     | An adventure or a stat's level ends | The weakest stat, so the four stay balanced | Open                            | An idea                             |

Auto-farm's second level (3,000 AP), which sets out to an area once research has paid for it, is built and stays its own thing.
Stages 3 and 4 must say how they share the slot with it: both training and an area's entry cost EXP. They replace the "smart switcher"
in [0012 §23](0012-retreat-and-knowledge.md) for now. His numbers for the stages were examples.

**Stage 1:**

- **"Back to the books"** (his name): a special upgrade with one level, from character level 2, for **2,500 EXP** (gamey-boi checked it, §6).
- As a special upgrade it gets the existing cues without extra work (operator): it counts on the Upgrades icon, and the
  header's progress line fills toward it, before discipline because it is cheaper.
- Once owned it has a switch. A retreat takes the upgrade away until milestone 2.
- **Until it is bought, the idle slot stays empty when training ends.** That was free before, so this replaces "what
  happens for free today stays free" in 0018 for this case.
- Auto-farm of either level includes it: its second level sets out only when research pays.
- Chosen while building, open to change:
  - The switch is in the library, is on when bought, and is a browser setting like auto-retry's.
  - With nothing running, the library names the upgrade once stats can be studied. Players who check in now and then lose
    hours without it (§6).
  - The tutorial bar says `new upgrade` for it, but only once research power is owned. Both cost 2,500, and research
    power is the better first buy.
  - A journey already past level 2 when the update arrives keeps it for free until its retreat (save 3.3).
  - The card's description is a draft for the operator.
- An area entry the player can't pay for still hands the slot to research for free.

### 3. Retreat milestones

They count lifetime retreats and unlock by themselves.

| Retreats | Gives                                        | State                                 |
| -------- | -------------------------------------------- | ------------------------------------- |
| 1        | Hiding the tutorial bar                      | Built (0033)                          |
| 2        | Research starts when training ends, for good | §2                                    |
| 3        | The story pop-ups setting                    | Built ([0026](0026-story-repeats.md)) |
| 4        | Healing in every fight                       | Decided, §5                           |
| 5        | Start at level 2                             | 0012 §5                               |
| 6        | The progress line can expand                 | §7                                    |
| 10       | Open                                         | See the open questions                |
| 15       | A second idle slot                           | 0012 §18                              |

### 4. The milestones page (operator)

- **Not after the first retreat**: that would be too much at once. The tutorial bar's notice is that retreat's bonus, and it isn't
  called a milestone.
- **From the second retreat** the page appears. It is a ladder like Antimatter Dimensions': each entry is the next one up,
  with the lifetime retreat count shown.
- **Tabs for later kinds**: it starts with retreats. A higher prestige layer, or earnings, can add tabs. The tab row
  waits until there are two.

### 5. The fourth milestone

The operator wants something you can feel, such as a stat gain or health regen. **Decided: +5 points of regen chance** (operator, 2026-12-31), for good. Each
round has a 5% chance to heal 1% of full HP. [0027](0027-zone-marathons-and-ladder.md) calls healing a rare stat; this is the exception. It adds to the metrocard's chance, so together they reach at most 25%.
It helps long fights most and barely moves the rest.

Win chances on journey 5, the first with four retreats (active / passive players, 8 seeds each, 500 runs a figure):

|                                         | None     | Regen +3 | **Regen +5** | Regen +10 | +1 every stat |
| --------------------------------------- | -------- | -------- | ------------ | --------- | ------------- |
| Zone 2 area 4 as it opens               | 24 / 24% | 28 / 28% | **30 / 30%** | 37 / 37%  | 46 / 46%      |
| Zone 2 boss area, as the marathon opens | 86 / 97% | 90 / 98% | **91 / 99%** | 95 / 99%  | 99 / 100%     |
| Zone 2 marathon as it opens             | 21 / 34% | 37 / 53% | **53 / 65%** | 86 / 87%  | 42 / 60%      |

- +10 makes the marathon close to trivial. +1 to every stat is a general power boost, like the knowledge tree's, and
  shortens the journey by 1 to 2 hours.
- Zone 1's marathon is normally won on the first journey, so this rarely touches it.
- Regen is a share of HP, so it never fades. Later marathons must be sized with it.
- From reading the code, it needs no new `COMBAT_RULES` version. Adding chances works only while every source heals 1%.

### 6. The price, checked

2,500 EXP is 0.25% of the way from level 2 to level 3. Time to afford it after level 2, saving for it: under a minute for clickers, about 6
minutes for an idle player who watches, about 8 with 10-minute check-ins, and the next visit with 30-minute ones.

Median minutes to adventure on the first journey (3 seeds; check-in times move in whole visits):

|                     | Free, as today | Bought after research power | Never bought |
| ------------------- | -------------- | --------------------------- | ------------ |
| Holder              | 33.5           | 33.8                        | 34.1         |
| Idle, watching      | 119.5          | 120.2                       | 119.5        |
| 10-minute check-ins | 150            | 150                         | **180**      |
| 30-minute check-ins | 330            | 330                         | **540**      |

"Never bought" is probably too harsh: the simulated player doesn't learn to leave research running. An idle player who buys it before research power
loses about 6 minutes. The sims were experiments and aren't in the repo.

### 7. The sixth milestone: a bigger progress line (operator)

- The header's thin EXP line can expand to the height of the bar below it. It names what it fills toward, with the
  amount and the percentage, in the same colors. It starts thin, and the choice is remembered.
- The idea behind it: the farther you go, the more information you get. It would also help timed runs, which he expects to be
  part of [challenge mode](0027-zone-marathons-and-ladder.md#5-challenge-mode-operators-idea-not-designed).

### 8. More information, for later (operator)

Ideas for later milestones or upgrades, in the spirit of §7. Not designed, and no retreat is chosen:

- **An amount per second on the bars**, where the screen is wide enough.
- **The best upgrade to buy now**, highlighted, with a choice between active and passive play. It needs a rule for "best":
  probably the shortest time to pay for itself at the player's own rates. The simulator's players already choose upgrades by
  a rule, which is a place to start.

## Alternatives considered

| Option                                      | Why not                                                         |
| ------------------------------------------- | --------------------------------------------------------------- |
| Keep it all free                            | Nobody notices what they were given                             |
| Buy once, keep for good                     | Then a milestone has nothing to give                            |
| Sell hiding the tutorial bar                | Paying to remove something feels bad. The operator made it free |
| The milestones page after the first retreat | Too much at once (operator)                                     |

## Rollout & verification

1. Stage 1: built, for 0.100.0.
2. Milestones 1 to 6 as data in YAML, derived from the retreat count, and the page.
3. Milestones 10 and 15 with the systems they need.

## Open questions

- **Milestone 10**: the operator will decide after playing further. The knowledge node "a wider world" (10 KP) already gives both levels of auto-farm, and players can afford it around
  journey 5, so auto-farm there may give nothing new. One idea: one column of AP upgrades stays through retreats
  ([0012 §5](0012-retreat-and-knowledge.md)).
- The first upgrade's description is the operator's.
