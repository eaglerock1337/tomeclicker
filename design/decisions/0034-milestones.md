# 0034: Milestones and conveniences

- **Status**: Accepted in shape (operator, 2026-12-31). Stage 1 of the automatic actions is live (0.80.0, moved to level 4 in 0.83.0). The page and milestones 2 to 6 are built, ahead of 0.100.0 (operator, 2026-12-31)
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
| 1     | Training ends or runs out           | Research                                    | 1 B EXP, a special upgrade      | Built, below                        |
| 2     | An adventure ends                   | Research                                    | 600 AP, auto-farm's first level | Built ([0018](0018-ap-upgrades.md)) |
| 3     | An adventure ends                   | A stat the player picks                     | Open                            | An idea                             |
| 4     | An adventure or a stat's level ends | The weakest stat, so the four stay balanced | Open                            | An idea                             |

Auto-farm's second level (3,000 AP), which sets out to an area once research has paid for it, is built and stays its own thing.
Stages 3 and 4 must say how they share the slot with it: both training and an area's entry cost EXP. They replace the "smart switcher"
in [0012 §23](0012-retreat-and-knowledge.md) for now. His numbers for the stages were examples.

**Stage 1:**

- **"Back to the books"** (his name): a special upgrade with one level, from character level 4, for **1 B EXP** (§6). It opens
  with the adventure page (operator, 2026-12-31): level 3 should be a minor slog of restarting by hand, then level 4 brings a quick
  solution. It was first at level 2, then at level 3.
- As a special upgrade it gets the existing cues without extra work (operator): it counts on the Upgrades icon, and the
  header's progress line fills toward it once discipline, which is cheaper, is bought.
- Once owned it has a switch. A retreat takes the upgrade away until milestone 2.
- **Until it is bought, the idle slot stays empty when training ends.** That was free before, so this replaces "what
  happens for free today stays free" in 0018 for this case.
- Auto-farm of either level includes it: its second level sets out only when research pays.
- Chosen while building, open to change:
  - The switch is in the library, is on when bought, and is a browser setting like auto-retry's.
  - With nothing running, the library names the upgrade from level 4. At level 3 it says that research won't start by itself yet, so
    start it before you leave (operator).
  - The tutorial bar says `new upgrade` for it once the adventure page opens. On a first journey that also takes one level in
    each stat.
  - A journey already at level 4 when the update arrives keeps it for free until its retreat (save 3.3).
- An area entry the player can't pay for still hands the slot to research for free.

### 3. Retreat milestones

They count lifetime retreats and unlock by themselves.

| Retreats | Gives                                        | State                                 |
| -------- | -------------------------------------------- | ------------------------------------- |
| 1        | Hiding the tutorial bar                      | Built (0033)                          |
| 2        | Research starts when training ends, for good | Built                                 |
| 3        | The story pop-ups setting                    | Built ([0026](0026-story-repeats.md)) |
| 4        | Healing in every fight                       | Built, §5                             |
| 5        | Start at level 2                             | Built                                 |
| 6        | The progress line can expand                 | Built, §7                             |
| 10       | Open                                         | See the open questions                |
| 15       | A second idle slot                           | 0012 §18                              |

### 4. The milestones page (operator)

- **Not after the first retreat**: that would be too much at once. The tutorial bar's notice is that retreat's bonus.
- **Once the page opens, that bonus is its first entry, already green** (operator, 2026-12-31), so the ladder shows a slow evolution of what
  you have earned. It isn't marked as new. Before this it wasn't called a milestone.
- **From the second retreat** the page appears. It is a ladder like Antimatter Dimensions': each entry is the next one up,
  with the lifetime retreat count shown.
- **Tabs for later kinds**: it starts with retreats. A higher prestige layer, or earnings, can add tabs. The tab row
  waits until there are two.

**As built** (chosen while building, open to change):

- The ladder is `milestones.yaml`, and everything derives from the retreat count, so the save doesn't change. A save already past a milestone has it at once.
- The page shows every rung, reached or not, and marks the next one. The sentences are functional placeholders for the operator to reword.
- The nav icon, after retreat, carries a blue count of the milestones reached since the page was last opened. That is remembered in the browser, like the other hints.
- Milestone 2 gives "back to the books" already owned, so its cues never come up again. Its switch in the library stays.
- The retreat sim plays with the milestones too. With them, journeys 1 to 4 are unchanged, and the fifth and sixth
  end within half an hour of where they did (8 players a path, from the adventure unlock): 7.3 h against 7.6 h active on the fifth, 10.3 h both ways passive.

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

1 B EXP is what level 4 itself cost, and level 4 multiplies EXP by 10, so earning it takes about a tenth as long (operator).

One simulated first journey each. Upgrades bought meanwhile add to the wait:

|                     | Level 3 lasts, buying at level 3 | Level 3 lasts, buying at level 4 | 1 B EXP after adventure opens | Adventure, buying at level 3 | Adventure, buying at level 4 |
| ------------------- | -------------------------------- | -------------------------------- | ----------------------------- | ---------------------------- | ---------------------------- |
| Fast clicker        | 9 min                            | 9 min                            | 0.3 min                       | 26 min                       | 25 min                       |
| Holder              | 13 min                           | 13 min                           | 0.5 min                       | 34 min                       | 34 min                       |
| 10-minute check-ins | 80 min                           | 100 min                          | 11 min                        | 160 min                      | 180 min                      |
| 30-minute check-ins | 180 min                          | 270 min                          | 90 min (the next visits)      | 390 min                      | 570 min                      |

- **Players who check in pay most.** The simulated ones never learn to start research before they leave, so real ones should lose less.
  The hint at level 3 is there for them (operator).
- **The simulated players who watch without clicking** reach adventure in the same time either way. They study stats instead of saving up, so they
  never buy it on the way.
- The sims were experiments and aren't in the repo.

### 7. The sixth milestone: a bigger progress line (operator)

- The header's thin EXP line can expand to the height of the bar below it. It names what it fills toward, with the
  amount and the percentage, in the same colors. It starts thin, and the choice is remembered.
- The idea behind it: the farther you go, the more information you get. It would also help timed runs, which he expects to be
  part of [challenge mode](0027-zone-marathons-and-ladder.md#5-challenge-mode-operators-idea-not-designed).
- As built: a switch in settings, "bigger progress line", from the sixth retreat. At max level with every special upgrade bought it says so. A tap on the line does nothing.

### 8. More information, for later (operator)

Ideas for later milestones or upgrades, in the spirit of §7. Not designed, and no retreat is chosen:

- **An amount per second on the bars**, where the screen is wide enough.
- **The best upgrade to buy now**, highlighted, with a choice between active and passive play. It needs a rule for "best":
  probably the shortest time to pay for itself at the player's own rates. The simulator's players already choose upgrades by
  a rule, which is a place to start.
- **Choose which upgrade sections count toward the notification number**, with a check box for each (operator, 2026-12-31). In his playtest he
  bought upgrades mostly to clear the count ([0031](0031-rebalance.md#playtest-1-a-new-game-to-three-area-wins-operator-2026-12-31)).
  He leans toward the usual stages (§1): a special upgrade first, then a later milestone that gives it for good. Still a "maybe": no
  price, level or retreat is chosen.

## Alternatives considered

| Option                                      | Why not                                                         |
| ------------------------------------------- | --------------------------------------------------------------- |
| Keep it all free                            | Nobody notices what they were given                             |
| Buy once, keep for good                     | Then a milestone has nothing to give                            |
| Sell hiding the tutorial bar                | Paying to remove something feels bad. The operator made it free |
| The milestones page after the first retreat | Too much at once (operator)                                     |

## Rollout & verification

1. Stage 1: built, for 0.100.0.
2. Milestones 2 to 5 as data in YAML, derived from the retreat count, the page, and the sixth's progress line (§7): built.
3. Milestones 10 and 15 with the systems they need.

## Open questions

- **Milestone 10**: the operator will decide after playing further. The knowledge node "a wider world" (10 KP) already gives both levels of auto-farm, and players can afford it around
  journey 5, so auto-farm there may give nothing new. One idea: one column of AP upgrades stays through retreats
  ([0012 §5](0012-retreat-and-knowledge.md)).
