# 0031: The rebalance before sharing

- **Status**: Draft. Round 1 is live since 0.76.0, provisional. Round 2's simulator half is done (2027-01-01, no numbers changed). His playtest reached the first retreat on 2027-01-02; zone 1's boss is 10% stronger since
- **Date**: 2026-12-30
- **Scope**: zones 1 and 2 with dodging, both marathons and save 3.0; the pace of journeys 1 to 5

## Context

The operator wanted the rebalance once most features were in (2026-12-29), and started it on 2026-12-30. Dodging
([0030](0030-dodging.md)) made regular fights easier, and the marathons ([0027](0027-zone-marathons-and-ladder.md)) changed what opens a zone.

## Goals / Non-goals

- Goal: hold the pace to the targets the operator has already set, below.
- Goal: find what is out of line in gear, and change only that.
- Non-goal: zone 1's pace. It stays until his playtest (operator, 2026-12-27).
- Non-goal: sizing the KP nodes, which also waits for his playtest ([0012 §32](0012-retreat-and-knowledge.md)).

## Where it stands

Simulated, 8 players for each path, active / passive. Hours are from the adventure unlock.

| Target                                                                    | Before    | Now           |
| ------------------------------------------------------------------------- | --------- | ------------- |
| First retreat: about 7 h ([0012 §30](0012-retreat-and-knowledge.md))      | 6.5 / 7.2 | 6.5 / 7.4     |
| Second journey: 60 to 75% of the first (same place)                       | 62 / 63%  | 63 / 64%      |
| Zone 2's first area as it opens: about 10%                                | 51 / 84%  | **5 / 13%**   |
| Zone 1 cleared, marathon included: 3 to 5 h ([0018](0018-ap-upgrades.md)) | 6.0 / 6.6 | **6.0 / 6.6** |

Total hours since a new game:

| Journey | Zone 1 boss | Zone 2 boss | Retreat     |
| ------- | ----------- | ----------- | ----------- |
| 1       | 5.5 / 7.5   |             | 7.0 / 9.4   |
| 2       | 9.2 / 12.4  |             | 11.3 / 14.6 |
| 3       | 13.3 / 17.3 |             | 16.6 / 20.9 |
| 4       | 18.5 / 23.5 |             | 24.1 / 29.6 |
| 5       | 25.5 / 31.4 | 28.4 / 35.4 | 31.7 / 40.0 |

- **Every simulated player beats zone 2's boss and reaches good odds in its marathon on journey five**, up to 2.2 h after the marathon opens.
- The sim plays steadily with the game open and retreats as soon as it can. A person will probably take longer.

## Decision

**Zone 2's first three enemies get stronger; the rest stay.** Seagull λ 15.6 to 16.4, dudebro 16.5 to 17.2, conductor 18.3 to 18.7.

| Tried                             | First area as it opens | Zone 2 boss, total | Fifth retreat, total |
| --------------------------------- | ---------------------- | ------------------ | -------------------- |
| No change                         | 51 / 84%               | 29.5 / 35.7 h      | 32.0 / 39.7 h        |
| All of zone 2, +4%                | 7 / 17%                | 32.2 / 40.2 h      | 34.4 / 43.4 h        |
| **Fading: +5%, +4%, +2% (built)** | **5 / 13%**            | **28.4 / 35.4 h**  | **31.7 / 40.0 h**    |

- Raising only the seagull made the second area easier than the first on the second journey.
- The older gate test, a full +20 set with no jewelry at stat 25, now reads about 1%, from 29%. Players arrive with jewelry and charms, so
  the target is measured on arrival instead.
- **A run already in progress** finishes against the enemies it started with: `COMBAT_RULES` rises to 6, and `retiredStrengths` in
  `zones.yaml` keeps the former numbers. The save format doesn't change.
- **Zone 2's marathon** stays at 30 fights and 2.5 times. With these enemies a player with 10 boss wins wins 90% with the badge and 87% with
  the metrocard. With 3 wins it is 53% and 62%.

**The foam finger gives a chance to dodge** (operator, 2026-12-30) in place of follow-up chance: 5 points at full expertise, provisional,
added to the police badge's. In a zone 2 set at full level, on 12 fights a player with no special wins half the time:

| Special                     | Win rate, slower enemies | Win rate, equal speed |
| --------------------------- | ------------------------ | --------------------- |
| None                        | 51%                      | 52%                   |
| +15 follow-up chance (old)  | 55%                      | 52%                   |
| **+5 dodge chance (built)** | **65%**                  | **72%**               |
| +6% HP, for size            | 66%                      | 75%                   |

- The pace of the journeys can't be measured for it: simulated players always choose the shield, so none wears the foam finger.
- A run in progress keeps the chances it started with, so neither the save nor `COMBAT_RULES` changes.

## Checked, no change

- **Both weapon pairings keep a use, with dodging or without.** At equal gear a shield clears an area 1 to 3 levels earlier. An
  off-hand weapon is about 4 to 13% faster once both can win.
- **Item specials in zone 2**, at full level and mastery, each worth 0.6 to 1.0% more overall strength, with two outliers before the
  foam finger changed:
  - **Defense** (the conductor's hat): about 3%, because defense is subtracted from each hit.
  - **Follow-up chance** (the foam finger): 0.2%, so close to nothing.

## Playtest 1: a new game to three area wins (operator, 2026-12-31)

His own save, on 0.83.0 and 0.83.1, played in between other things. He calls it realistic for a decent player who checks in. Play time excludes
time away; the simulator columns are `npm run sim -- act-1`.

| Reached   | Play time | Clock  | Sim, holder | Sim, casual watching | Sim, 10-min check-ins (clock) |
| --------- | --------- | ------ | ----------- | -------------------- | ----------------------------- |
| Level 2   | 2 min     | 17 min | 1 min       | 2 min                | 2 min                         |
| Level 3   | 22 min    | 1 h 24 | 6 min       | 13 min               | 40 min                        |
| Level 4   | 64 min    | 2 h 43 | 19 min      | 46 min               | 2 h 20                        |
| Adventure | 79 min    | 3 h 33 | 34 min      | 70 min               | 3 h                           |

He first set out 18 min of play after adventure opened, and won all three runs, at 3.5 to 4.5 min each.

His rulings and impressions:

- **Act I's pace is about right.** No change.
- **Level 3's restarting** felt like a smaller chore than intended, thanks to the visual guidance. The slot was empty for about 1 of its 42
  minutes. Change nothing until there is more playtest data.
- **Adventure keeps opening on a fight the player can't win yet.** He trained first because the odds looked bad, which is the point.
- **Ten wins to open the second area** feels like a while, but appropriate. No change.
- **An empty slot after a run** is fine this early.
- **Upgrades get bought to clear their cues**: 137 B EXP went to research upgrades after his last research session, partly for later use. His idea for
  that is in [0034 §8](0034-milestones.md).

Not covered yet: level 5, areas 2 to 5, both bosses, the marathon and the retreat. So zone 1's pace and KP sizing stay open.

**These saves measure interrupted play** (operator, 2026-12-31): his phone locks its screen quickly, so the game freezes often and he tests it that way
on purpose. Harder, steady testing comes later. The idle slot was busy in 25 of the 31 gaps of a minute or more, and each gap is paid for at most 90 seconds.

## Round 2: ways to play (2027-01-01)

`npm run sim -- playstyles` plays the first journey in different ways (settings in `tests/sim/playstyles.yaml`), 8 players each, on 0.90.0.
Median hours from a new game, with the game left open. **No number in the game changed.**

| Player                                    | Adventure | Zone 1 boss | First retreat | Slot empty | Defeats |
| ----------------------------------------- | --------- | ----------- | ------------- | ---------- | ------- |
| Steady, active (the other tables' player) | 0.6       | 5.5         | 7.0           | 0          | 14      |
| Steady, passive                           | 2.0       | 7.5         | 9.3           | 0          | 16      |
| Active, restarts after 30 seconds         | 0.6       | 6.0         | 7.5           | 0.5        | 14      |
| Active, restarts after 2 minutes          | 0.6       | 7.4         | 9.1           | 2.1        | 15      |
| Active, restarts after 5 minutes          | 0.6       | 10.7        | 12.5          | 5.3        | 15      |
| Looks every 10 minutes                    | 3.0       | 15.0        | 16.8          | 6.1        | 15      |
| Looks every 30 minutes                    | 9.5       | 40.1        | 43.2          | 25.1       | 11      |
| Farms at 95% odds, never goes on early    | 0.6       | 5.5         | 6.5           | 0          | 7       |
| Farms at 50% odds, goes on at 2%          | 0.6       | 5.5         | 7.1           | 0          | 16      |
| Buys the cheapest AP upgrade each time    | 0.6       | 4.8         | 6.2           | 0          | 13      |
| Researches to level 5 before setting out  | 0.6       | 5.4         | 6.9           | 0          | 13      |

- **Restarting runs by hand is the biggest difference between players.** A first journey is about 80 runs, and auto-retry (600 AP) comes at
  about 5 h. Buying it first saves someone who looks every 10 minutes about 1 h, and does nothing for someone who is back in 2 minutes.
- **Caution pays a little, boldness doesn't.** Going on at 10% odds costs about half an hour against waiting for good odds.
- **The sim's AP list is not the best one.** It saves for 600 AP upgrades, and cheap ones first are 0.8 h faster. A player who buys
  whatever lights up does well, so the other tables are on the slow side for a steady player.
- **Collecting or stats first** makes no difference on the first journey. Neither does the cost of entry: 0.1 h at home active, 0.7 h passive.
- **Area 4 is the long one**, 1.7 h and 18 runs for the steady player, who ends wins there with 34% HP. Area 5 takes 1.5 h, with 43%.
- **Not covered**: time with the game closed, which pays nothing until a KP upgrade, and a phone that locks, which freezes the game.
- With the life lessons ([0018](0018-ap-upgrades.md#life-lessons-operator-2027-01-01)), merged right after, the first retreat moves by 0.2 h or less (0.8 h for 30-minute looks).

### Zone 1's item curves

The steady active player over three journeys, with the item rules changed. Hours to each retreat, from the start of its journey:

| Items                                          | 1   | 2   | 3   | Worn at the first retreat (level / expertise) |
| ---------------------------------------------- | --- | --- | --- | --------------------------------------------- |
| As they are                                    | 7.0 | 4.1 | 5.4 | +7 / 6                                        |
| Never grow                                     | 7.4 | 4.3 | 5.4 | +8 / 0                                        |
| Two chest items, half the expertise cost       | 6.8 | 4.0 | 5.1 | +13 / 11                                      |
| No drops from kills, double the expertise cost | 7.2 | 4.5 | 5.6 | +5 / 5                                        |

- **Finding an item matters far more than growing it.** All growth together saves 0.4 h of the first 7, so the curves can't break the pace.
- **Kept as they are.** Growing faster is safe for the pace if the playtest says items feel flat. That is a question of feel, not balance.
- The [first draft](../drafts/0024-gear-numbers.md) expected +20 / 20 by the first retreat, at about 12 h. Players retreat long before.

## Weapon weights doubled (2027-01-01)

The operator wanted slow and fast weapons to feel more different before 0.100.0, in both zones ([0023](0023-damage-and-offhands.md)). A slow
one now hits 16% harder and is 10% slower, a fast one 8% softer and 10% quicker. Enemies that drop them hit by the same rule.

Median hours from a new game, active / passive, 8 players each:

| Reached                     | Before      | Now             |
| --------------------------- | ----------- | --------------- |
| Zone 1's boss               | 5.5 / 7.6   | 5.3 / 7.4       |
| First retreat               | 7.1 / 9.5   | 7.0 / 9.4       |
| Zone 2's first area, odds   | 6 / 12%     | 4 / 4%          |
| Zone 2's boss, journey five | 29.3 / 35.6 | **31.3 / 39.0** |
| Fifth retreat               | 33.0 / 41.9 | 33.0 / 42.0     |

- **Zone 1 doesn't change pace.** Its rat hits a little softer and its influencer harder.
- **Zone 2's boss comes 2 to 3.5 h later.** The cyclist, a slow weapon enemy, fills its last area. Every simulated player still gets there on
  journey five, and the retreat after it comes at the same time. Left for the rest of round 2.
- **A run in progress** finishes against its former enemies: `COMBAT_RULES` rises to 7. The save format doesn't change.

### Which hands are best (2027-01-01)

Measured for the weapons help page, with the doubled weights. Each zone's own items, all at one level, a full armor set and even stats, in
areas 1, 3 and 5 of both zones (item level and expertise 8 in zone 1, 12 and 60 in zone 2).

- **A shield is safest.** It reaches a 50% win chance 0.5 to 1 stat level before an offhand weapon in zone 1, and 2 to 3 before it in zone 2.
- **An offhand weapon is 2 to 7% quicker** in an area that is always won. A switch held there is within 1%.
- **The main hand hardly changes the odds**, by half a stat level at most.
- **Best with a shield: a slow main hand**, usually the quickest by up to 7% and a hair safer. A fast one won clearly in one area of the
  six, zone 1's third.
- **Best with an offhand weapon: a fast one, since the change below.** Before it, slow was usually 1 to 5% quicker there too, against
  [0023's roles](0023-damage-and-offhands.md#roles).

### Fast weapons pair with an offhand weapon (2027-01-01)

A light main hand is 20% faster with a weapon in the off hand, a switch included, and 10% faster otherwise (operator, 2027-01-01:
`pairedSpeed` in `adventure.yaml`). Same measurement as above, seconds per run where every pairing wins:

| Area | Slow + shield | Slow + offhand | Fast + offhand, before | Fast + offhand, now |
| ---- | ------------: | -------------: | ---------------------: | ------------------: |
| 1-1  |           240 |            225 |                    227 |                 211 |
| 1-3  |           237 |            223 |                    202 |                 179 |
| 1-5  |           271 |            264 |                    267 |                 248 |
| 2-1  |           268 |            261 |                    274 |                 252 |
| 2-3  |           229 |            222 |                    227 |                 209 |
| 2-5  |           228 |            219 |                    223 |                 204 |

- **Against slow with the same offhand**, it is 3 to 8% quicker (20% in 1-3) and reaches a 50% win chance 0.2 to 1 stat level sooner.
- **Slow with a shield stays safest**, 0.5 to 2 stat levels ahead of it.
- **Pace is unchanged** in the simulators, which always wear a shield.
- **Not chosen**: 20 points more follow-up chance alone only ties with slow. With follow-ups at 1.5× damage it is 3 to 17% quicker, but uneven.
- **No `COMBAT_RULES` bump**: a run in progress keeps the player it started with.

## Playtest 2: to the first retreat (operator, 2027-01-02)

The same game as [playtest 1](#playtest-1-a-new-game-to-three-area-wins-operator-2026-12-31), now on 0.93.0, up to the start of the second
journey. Play time from a new game. The simulated player has the game open all the time.

| Reached                 | Play time | Sim, active / passive |
| ----------------------- | --------- | --------------------- |
| Area 3 won              | 3 h 23    |                       |
| Area 4 won              | 4 h 36    |                       |
| Zone 1's boss           | 5 h 21    | 5.3 / 7.4 h           |
| Marathon, pigeon king   | 6 h 02    |                       |
| First retreat           | 6 h 06    | 7.0 / 9.4 h           |
| Level 5, second journey | 6 h 17    |                       |

- **The pace holds**: the first retreat came 0.9 h before the active player's, with the slot empty 14% of the time and 7 defeats.
- **The boss is anti-climactic** (operator). He beat it on his first run of area 5 and never lost there.
- **That win was closer than it looked.** With his stats then and the items of a save 25 minutes later, a run is won 59% of the time, and a
  win leaves 6% HP. Two stat levels later it is always won.
- **The AP and EXP requirements didn't hold him up.** Both were met at about 4 h 25. The last thing he needed was the stats.
- **Auto-retry came at 5 h 35**, so he started nearly every run by hand.
- **The first KP is big**: 0.77 Qa EXP in 5 h 23 before he spent it, 36.9 Qa by the retreat 43 minutes later. Level 5 took 2 h 46 on the first
  journey and 11 minutes on the second.

### A stronger boss (operator, 2027-01-02)

The boss's strength (λ) alone, in `zones.yaml`. Win chances are for his save, 400 runs each. Hours are from the adventure unlock, active / passive (`arrivals`).

| λ          | His first try, stats 22 | At stats 23 | At stats 25 | Boss       | First retreat |
| ---------- | ----------------------- | ----------- | ----------- | ---------- | ------------- |
| 14.2 (was) | 59%                     | 100%        | 100%        | 4.8 / 6.3  | 6.2 / 7.8     |
| 15         | 2%                      | 100%        | 100%        | 5.2 / 6.8  | 6.4 / 8.1     |
| 15.6       | 0%                      | 68%         | 100%        | 5.6 / 7.2  | 6.6 / 8.3     |
| 16.3       | 0%                      | 10%         | 100%        | 6.2 / 8.5  | 6.7 / 9.2     |
| 17.8       | 0%                      | 0%          | 42%         | 7.3 / 10.2 | 7.4 / 10.4    |

- **15.6 is his choice**: a wall for about one stat level, then a real fight, for 0.4 to 0.5 h on the first retreat. Later journeys move by 0.2 h at most.
- **From 16.3 on** the second journey gets longer too, and at 19.2 the simulated players retreat without ever beating the boss.
- **A run in progress** finishes against the former boss (`retiredBossStrength`): `COMBAT_RULES` rises to 8.
- **Strength is only part of it** (operator). Besides winning too easily: it looked like any other fight, winning it had no moment, and he
  missed it because he wasn't watching. None of that is designed yet.

## Open questions

- **The shield is much safer than the off-hand weapon.** In the table's fights it wins over 99%. The weapon's gain is speed, once both win.
  Worth a look in round 2.
- **Zone 1 takes an hour longer than its target**, mostly from the droppers and the marathon. Decide after his playtest.
- **Later journeys get longer**: about 4, 5, 7.5 and 7.5 h active after the first, held back by the stat cap. No target exists for them.
- Still to do from the [roadmap's list](../ROADMAP.md#the-rebalance): zone 1's pace, KP upgrades, the shield, and zone 2's boss after the weapon change. All of it
  comes before 0.100.0 (operator, 2026-12-31).
