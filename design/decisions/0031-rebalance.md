# 0031: The rebalance before sharing

- **Status**: Draft. Round 1 (what the simulator can answer) is live since 0.76.0, provisional. Round 2 waits for the operator's playtest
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

## Open questions

- **The shield is much safer than the off-hand weapon.** In the table's fights it wins over 99%. The weapon's gain is speed, once both win.
  Worth a look in round 2.
- **Zone 1 takes an hour longer than its target**, mostly from the droppers and the marathon. Decide after his playtest.
- **Later journeys get longer**: about 4, 5, 7.5 and 7.5 h active after the first, held back by the stat cap. No target exists for them.
- Still to do from the [roadmap's list](../ROADMAP.md#the-rebalance): pace by playstyle, longer persona runs, KP upgrades and the per-tier kinds. All of it
  comes before 0.100.0 (operator, 2026-12-31).
