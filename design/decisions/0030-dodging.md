# 0030: Dodging, and combat chances that items can change

- **Status**: Accepted (operator, 2026-12-30), with provisional numbers. Live since 0.74.0
- **Date**: 2026-12-30
- **Scope**: every fight, the win chances, the simulator, zone 2's marathon

## Context

Agility only sets how many actions a fighter gets. [Zone 2's marathon](0027-zone-marathons-and-ladder.md) has to test Agility, and
in the simulator enemies that only get faster make it tie with Strength and Endurance. The operator expected Agility to affect
evasion, as in most RPGs.

## Goals / Non-goals

- Goal: **dodging for both sides, in every fight** (operator, 2026-12-30). It isn't a marathon rule.
- Goal: combat feels more like an RPG, and **later mechanics can work the same way** (operator, 2026-12-30). He named parrying.
- Goal: **items can change these chances later** (operator, 2026-12-30). He expects that to be a big part of how items open up
  the character.
- Non-goal now: item bonuses to these chances beyond the police badge and the foam finger, or changes to parrying, blocking and deflecting. Those have fixed chances since
  [0023](0023-damage-and-offhands.md).

## Decision

**A fighter faster than its attacker may dodge a hit, and takes no damage from it.**

| Speed next to the attacker's | Same or slower | 1.5 times | 2 times | 3 times |
| ---------------------------- | -------------- | --------- | ------- | ------- |
| Chance to dodge              | 0%             | 12.5%     | 25%     | 46%     |

- It uses the curve follow-ups already have: a slope for each step of extra speed, then diminishing returns. It never reaches 100%.
  Both numbers are in `combat.dodge` in `adventure.yaml`, and a slope of 0 turns it off.
- The dodge comes before the offhand, so a shield only matters for the hits that aren't dodged. Follow-ups can be dodged, and
  a dodged hit doesn't open one.
- The combat log says "dodged". Win chances, time away and the simulator include it, since they run the same code.

**Items.** Each chance is a base plus what speed adds. A follow-up already takes its base from the weapon. **The police badge is the first
item to give dodging a base** (operator, 2026-12-30, since he wants more kinds of combat effects on items later): 10% at level 1, +0.5
points a level, at most 20%, provisional. The foam finger adds up to 5 points ([0031](0031-rebalance.md)). Any gear can carry a
`dodgeChance`. With a base, a fighter can dodge at any speed. Parrying's chance could move from
`adventure.yaml` to the item in the same way; that isn't built.

**Saved runs.** Save 3.0 ([0028](0028-fresh-start.md)) goes out first (operator, 2026-12-30), so a run in progress may have started
without dodging. `COMBAT_RULES` rises to 5, and an older run finishes without it. The save format doesn't change.

## Pacing

Simulated with the rule on and off, 4 players for each path, zone 1 journeys. Hours:

| Slope    | First retreat, active | First retreat, passive | Second, active | Second, passive |
| -------- | --------------------- | ---------------------- | -------------- | --------------- |
| 0 (off)  | 6.9                   | 9.4                    | 3.7            | 4.7             |
| 0.1      | 6.9                   | 9.4                    | 3.7            | 4.9             |
| **0.25** | **6.6**               | **9.0**                | **3.9**        | **4.6**         |

- With 4 players, a difference of 0.2 h can be chance.
- In zone 2 only its last area changes: the first win at Montclair Heights goes from 71% to 93%. The other four are at 100% either
  way. The rebalance absorbs that.

**Zone 2's marathon** under this rule, for 48 recorded players with 10 boss wins. The badge has its new speed and doesn't heal, as the
operator ruled (2026-12-30); the metrocard does. "Behind" is one stat 4 levels lower:

| Fights, last enemy's speed, badge's base dodge | Typical | Agility at the cap | Metrocard instead | Behind in Strength | Agility | Willpower | Endurance |
| ---------------------------------------------- | ------- | ------------------ | ----------------- | ------------------ | ------- | --------- | --------- |
| 30, 2.25 times, none                           | 94%     | 100%               | 99%               | -23                | -29     | 0         | -16       |
| 30, 2.25 times, 5%                             | 99%     | 100%               | 99%               | -12                | -17     | 0         | -7        |
| 30, 2.5 times, 5%                              | 82%     | 97%                | 91%               | -26                | -31     | 0         | -19       |
| 30, 2.5 times, 8%                              | 89%     | 99%                | 91%               | -24                | -30     | 0         | -17       |
| **30, 2.5 times, 10% (built)**                 | **93%** | **100%**           | 91%               | -22                | **-28** | 0         | -17       |
| 33, 2.5 times, 10%                             | 74%     | 93%                | 74%               | -27                | -32     | -1        | -21       |
| 40, 2.25 times, none                           | 36%     | 56%                | 72%               |                    |         |           |           |

- **Agility counts most**, and a win takes about 8 minutes. Margins are 4 to 12 points on the typical win rate, so the badge and
  the metrocard are about equal at 10 wins.
- With 3 wins instead of 10 (upgrades lower the wins needed) the typical player wins 62% with the badge and 69% with the metrocard. With 15
  wins it is 100% and 99%.
- Montclair Heights after the first boss win goes from 98% without the dodge to 100%.

## Alternatives considered

- **Enemies dodge from half your speed**: Agility counts double any other stat in the marathon, but ordinary enemies would dodge
  too, and an equal one half the time. That feels like missing, not like a fast enemy.
- **Only enemies dodge**, or only in the marathon: simpler to balance, ruled out by the operator.
- **A damage bonus for the faster fighter**: hard to see in a fight.

## Open questions

- Which stat or item raises parrying.
- Whether a stat page should show the chance to dodge. It depends on the enemy, so the bestiary may be the better place.
