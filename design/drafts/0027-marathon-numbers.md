# Marathon numbers for zones 1 and 2 (gamey-boi draft)

- **Status**: Proposal for the operator. Nothing here is in the game.
- **Date**: 2026-12-30, simulated on 0.67.1
- **For**: [0027](../decisions/0027-zone-marathons-and-ladder.md) §1 to §3

## Recommendation

|                      | Zone 1                                             | Zone 2                                                             |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------------ |
| Length               | **50 fights**, as now                              | **40 fights**                                                      |
| What changes         | Enemies climb from level 1 to 5, area by area      | Enemies stay at the zone's first level, and **speed climbs to ×2** |
| What helps           | Metrocard: 10% chance a round to heal 1% of max HP | Police badge: **the same regen**, plus **+5.3% speed**, growing    |
| Wins, 10 boss wins   | 98%                                                | 94%, or 74% for a player who skipped Agility                       |
| Without what helps   | 35%                                                | 80% with the metrocard instead, or 52% for one who skipped Agility |
| Fighting and travel  | 9 minutes                                          | 9.5 minutes                                                        |
| Entry, before levels | **1,117,000** (1.3 Penn Station entries)           | **9,096,000** (1.1 Montclair entries)                              |
| Pays                 | As any run does, plus the roaming boss's ring      | The same                                                           |

- **Zone 1: keep 50.** 100 can't be won with this regen. It would need three times the healing.
- **Zone 2: a speed climb alone doesn't make Agility the most important stat.** With these numbers it ties with Strength and
  Endurance. Making it lead takes one new rule ([question 1](#questions-for-the-operator)).
- **Both amulets need the regen.** If only the metrocard has it, wearing the badge in zone 2's marathon is a mistake: 45% against 80%.
- **Upgrades shrink the 10 wins to 3 in zone 2**, for every simulated player ([question 2](#questions-for-the-operator)).

## A. Zone 1

One run, HP carried throughout, an equal share for each area in order, enemies drawn by the area's weights at its level, and the
pigeon king last. The megarat isn't in it. Win rates:

| Fights | Regen        | 10 wins | 15 wins  | 20 wins  | Minutes to win |
| ------ | ------------ | ------- | -------- | -------- | -------------- |
| 50     | none         | 35% ±4  | 86% ±3   | 100%     | 8 to 9         |
| **50** | **10% × 1%** | **98%** | **100%** | **100%** | **8 to 9**     |
| 60     | 10% × 1%     | 50% ±4  | 92% ±2   | 100%     | 9 to 11        |
| 75     | none         | 0%      | 0%       | 0%       |                |
| 75     | 10% × 1%     | 1%      | 14% ±2   | 59% ±2   | 11 to 12       |
| 100    | none         | 0%      | 0%       | 0%       |                |
| 100    | 10% × 1%     | 0%      | 0%       | 0%       | about 14       |

**What 100 would need**, at 15 to 17.5 minutes:

| Change                                 | 10 wins | 15 wins | 20 wins |
| -------------------------------------- | ------- | ------- | ------- |
| 10% × 2%                               | 2%      | 18%     | 53%     |
| 10% × 3%                               | 61%     | 86%     | 97%     |
| 10% × 1%, then 10% × 3% after fight 12 | 61%     | 86%     | 97%     |
| 10% × 1%, and full HP at each new area | 100%    | 100%    | 100%    |

- If he wants 100, the third row is the one to take. The second also works in normal runs and opens zone 2 too easily: 72% in its
  first area at 10 wins. The last goes against "HP carries over throughout".
- **50 isn't free.** The sim's player farms steadily. With every stat one level lower, 50 is won 67% of the time at 10 wins and 96%
  at 15. Two levels lower, 15% and 61%. Five more Penn Station wins take about 25 minutes.
- **The regen also weakens the gate into zone 2.** These players clear Hoboken 4% of the time without it and 26% with it, at 10
  wins. The target is about 10% ([0023](../decisions/0023-damage-and-offhands.md)). 0027 had 3% and 13%.
- The metrocard is level 3 at 10 wins for a typical player (2 to 5), 4 at 15 and 5 at 20. The regen here is the same at every
  level: "lower at level 1, growing slowly" has no numbers yet.

**0027's earlier table can't be reproduced exactly.** Its script wasn't kept. Its shape holds, including the fall at fight 22 at area
5's level. Its 63% to 65% for 50 fights without regen is 35% here. The likely reason is the player: letting the roaming boss appear
before the marathon, as the old sim may have done, gives 88% to 92%, and a player who farms gear before moving on gets 79% to 85%. So
the numbers without regen depend heavily on the player. With regen, all of these win 50 at least 98% of the time.

## B. Zone 2

**When it is played.** Every simulated player reached Montclair's boss on the fifth journey: character level 9, stat cap 45, enemies
four levels up. At 10 wins their stats average 43 and the badge is level 3 (1 to 5).

**Who "didn't train Agility" is.** Areas give 80% of their stat EXP to their favored stats, so avoiding Agility gives it about a
quarter as much. A level costs ×1.5, so that is only ln 4 / ln 1.5 = 3.4 levels. The table uses 4 below typical. "Trained" is
Agility at the cap.

40 fights, speed climbing evenly from ×1 to ×2, everyone with the regen:

| Agility      | Boss wins | Badge with speed | Badge as today | Metrocard instead | The speed adds |
| ------------ | --------- | ---------------- | -------------- | ----------------- | -------------- |
| trained, cap | 10        | 99% ±1           | 96% ±3         | 92% ±4            | 3 ±2           |
| typical, 43  | 10        | **94% ±4**       | 85% ±7         | 80% ±8            | 10 ±4          |
| skipped, 39  | 10        | **74% ±9**       | 59% ±11        | 52% ±11           | 15 ±4          |
| trained, cap | 3         | 87% ±7           | 78% ±8         | 77% ±8            | 9 ±2           |
| typical, 41  | 3         | 71% ±9           | 53% ±10        | 51% ±10           | 17 ±4          |
| skipped, 37  | 3         | 36% ±10          | 21% ±8         | 20% ±8            | 15 ±3          |

- **It can always be won.** At 15 wins the typical player wins 99.8% and the one who skipped Agility 96%.
- **The stat cap ends the test.** With all four stats at 45 and 20 wins, everyone wins, with any amulet. Nobody has all four there
  before 20 wins, so the test counts when it opens.
- A loss usually comes at the last fights, after about 11 minutes.

**The speed climb.** Enemies start at an average speed of 22 to 30, by area, against the player's 63. At ×2 the last ones reach about
60 and the crossfit mom 68, so she is the first to outpace the player.

| Fights, climb | Trained, badge | Typical, badge | Skipped, metrocard |
| ------------- | -------------- | -------------- | ------------------ |
| 50, to ×1.5   | 98%            | 95%            | 63%                |
| 50, to ×1.75  | 87%            | 76%            | 36%                |
| **40, to ×2** | **99%**        | **94%**        | **52%**            |
| 40, to ×2.25  | 88%            | 68%            | 24%                |
| 35, to ×2.5   | 89%            | 73%            | 28%                |

40 to ×2 separates players well without shutting out the typical one, and "twice as fast by the end" is easy to say.

**Does it test Agility?** Points lost when one stat is 4 levels lower, at 10 wins, badge with speed:

| Marathon                                             | Strength | Agility | Willpower | Endurance |
| ---------------------------------------------------- | -------- | ------- | --------- | --------- |
| Levels climb as in zone 1, no speed climb, 38 fights | 26       | 19      | **39**    | 23        |
| Levels climb, speed to ×1.5, 25 fights               | 26       | 22      | **46**    | 21        |
| **First level only, speed to ×2, 40 fights**         | 19       | 20      | 0         | 16        |
| The same, faster enemies also hit harder             | 21       | **43**  | 13        | 18        |

- Margins are ±6 to 10 points, so Agility, Strength and Endurance are a tie in the third row.
- **If levels climb too, the run tests Willpower**, zone 4's stat, with or without the speed. So zone 2's enemies should stay
  at the zone's first level. They are still drawn by each area's weights, in order.
- Speed only sets how many actions each side gets, so it can't matter more than HP does. The last row adds a rule: an enemy
  faster than you hits harder by the same ratio. Twice your speed is double damage. The typical win rate stays at 92%.

**Superseded**: this section lets the badge heal, which the operator ruled out, and has no dodging. [0030](../decisions/0030-dodging.md#pacing) has
the numbers as built: 30 fights to ×2.25.

**Dodging instead** (operator's idea, 2026-12-30: Agility should affect evasion, so enemies that keep getting faster can't be hit).
Same players and levels, 10 wins, 40 marathons each, throwaway scripts. Points lost with one stat 4 levels lower:

| Rule in the marathon                                      | Typical | Agility at cap | Strength | Agility | Willpower | Endurance |
| --------------------------------------------------------- | ------- | -------------- | -------- | ------- | --------- | --------- |
| 40 fights to ×2, speed only                               | 95%     | 99%            | 20       | 21      | 0         | 17        |
| 40 to ×2, faster enemies hit harder                       | 93%     | 99%            | 22       | 44      | 13        | 18        |
| **34 to ×1.75, enemies dodge from half your speed**       | 84%     | 98%            | 20       | **40**  | 1         | 19        |
| 40 to ×1.5, the same dodging                              | 96%     | 100%           | 15       | 26      | 0         | 13        |
| 40 to ×2.1, enemies dodge only once faster than you       | 83%     | 96%            | 25       | 36      | 1         | 22        |
| 40 to ×2.5, both sides dodge when faster (the player too) | 66%     | 89%            | 23       | 39      | 1         | 22        |

- "From half your speed": the chance is enemy speed / player speed − 0.5, so 25% at three quarters of your speed and 50% when equal.
  The last fights reach about 45%.
- Margins are ±3 to 11 points on the typical win rate.
- The badge has its new speed here.
- **If the player dodges everywhere**, normal runs get easier: at a gentle 25% for twice the enemy's speed, Montclair's first win goes
  from 71% to 93%. That belongs in the rebalance. Regular runs with enemies that dodge weren't measured.

**The badge's new speed**: `base: { speed: 0.04 }` and `special: { speed: 0.4 }`, added to today's all stats. That is two thirds of
the fitness ring's, so the ring stays the better speed item.

| Level         | 1    | 2    | 3    | 5     | 10    | 20    | 100   | 1,000  |
| ------------- | ---- | ---- | ---- | ----- | ----- | ----- | ----- | ------ |
| Badge speed   | 5.3% | 5.8% | 6.3% | 7.0%  | 8.3%  | 10.3% | 20.2% | 80.0%  |
| All, as today | 4.2% | 4.7% | 5.1% | 5.8%  | 7.0%  | 8.8%  | 17.5% | 67.5%  |
| Ring speed    | 8.1% | 9.1% | 9.8% | 11.0% | 13.2% | 16.6% | 32.7% | 127.5% |

Bonuses add up with the rest of the gear, so the player's real gain at 10 wins is about 5%. The size matters little: from 3% / 30% to 6% /
60% the typical win rate goes from 93% to 97%, and the skipped one from 71% to 81%.

**Normal zone 2 runs** barely change:

- Runs are 3% to 6% shorter.
- At the first boss win, Montclair goes from 71% to 81%. By 10 wins it is 100% either way, as are the other four areas from the start.
- Regen on the badge does more there: Montclair goes from 71% to 92%, but the metrocard gives that player 93% already.
- Over whole journeys (12 players), the fifth journey is about 0.1 h shorter and the sixth 0.1 to 0.4 h, except one player's,
  which came out 0.9 h longer, probably by chance.

## C. Entry cost and rewards

**Use the rules every run has.** An area's entry is half of the character EXP its run pays. The same rule gives:

| Zone | Its character EXP | Entry (half) | Next to the boss area's entry at 10 wins | AP    | Stat EXP  |
| ---- | ----------------- | ------------ | ---------------------------------------- | ----- | --------- |
| 1    | 2,234,000         | 1,117,000    | 1.3 times                                | 149   | 193,000   |
| 2    | 18,192,000        | 9,096,000    | 1.1 times                                | 1,213 | 2,508,000 |

These are before the level, Discipline and AP multipliers, as in `zones.yaml`. The enemies' own rewards set them, so a new
length changes them too.

- **It is affordable.** From an empty purse, zone 1's takes about 11 minutes at home (7 to 22) and zone 2's about 5 (3 to 9), before AP
  discounts. At 10 wins a typical player already holds twice zone 1's entry and seven times zone 2's.
- **AP discounts apply, and the entry never grows**, as it is won once.
- **A win pays** the enemies' character EXP, AP and drops, one chest, and the roaming boss's ring and KP, which his first defeat
  already gives.
- **A defeat** costs the entry and keeps the stat EXP of the enemies beaten, like any run. Losing on purpose isn't worth it: zone 2's pays
  about 0.26 million stat EXP a minute against Montclair's 0.68 million.
- No extra prize. The next zone, or the end of zone 2, is the reward.

## Questions for the operator

**Answered** (operator, 2026-12-30): 2, keep his ruling. 3, no: healing is a rare stat that some other items and sets get. 4, 50 for now.
For 1 he wants Agility to be the test, so the extra rule is asked again. 5 waits for the rebalance.

1. **Should Agility clearly lead in zone 2?**
   - _My pick: build the plain speed climb first._ It needs no new combat rule, and Agility and the badge both matter in it.
   - Or add "an enemy faster than you hits harder". Agility then counts double any other stat, but it is a new rule to explain, and
     it is close to zone 4's "enemies hit harder".
2. **Should the marathon wait for 10 wins whatever upgrades you have?** You ruled that upgrades count. By the fifth journey the sim's
   player needs only 3, with a level 1 badge or so.
   - _My pick: keep your ruling._ The typical player then wins 71% at once, and a loss sends them back to level the badge.
   - Or always ask for 10, which gives 94% and costs about half an hour more.
3. **Do later amulets have the regen too?** _My pick: yes, all of them_, or players keep wearing the metrocard.
4. **50 or 100 fights in zone 1?** _My pick: 50._ For 100, let the regen heal 3% after fight 12, and expect 16 minutes.
5. **The gate into zone 2.** With the regen it is 26% at 10 wins, above the 10% target. _My pick: leave it until the rebalance._
   Otherwise the seagull needs to be a little stronger.

## Method and limits

**Simulated.** Throwaway scripts on `playRuns` (`src/lib/sim/adventure/retreat.ts`, variant D, `pushAt: 0.1`) recorded the real
stats and gear at each boss win. Marathons were then fought with the game's `resolveFight` and `time.ts`.

- 48 players in each zone: scenario seeds 1 to 24, active and passive. The roaming boss stays away before his marathon, and once the
  marathon opens the player fights only in the boss area.
- Zone 1: 200 marathons for each player and cell. Zone 2's main and stat tables: 100. Weaker players: 100. The table of climbs: 40, with 20 players.
  Normal runs: 300 to 400.
- ± is a 95% margin over players, not over single fights, because players differ much more than fights do. In zone 2 at 10 wins
  the middle 80% of typical players run from 77% to 100%.
- "The speed adds" compares the same player with and without it.
- Time to reach 10 wins, from the adventure unlock of that journey, active / passive: 6.4 / 7.6 h in zone 1, 8.8 / 10.5 h in zone 2.

**Estimated, not simulated.**

- How far behind Agility falls when it is skipped (the 3.4 levels).
- That the marathon gets easier on a sixth journey: the stat cap rises 11% and enemies 5%.

**Not covered.** The regen while players are still working toward the 10 wins, which would bring them there a little sooner. A regen that
grows with level. Changing gear for the marathon. AP travel upgrades in the minutes. Time away. The newer KP nodes: the sim buys
a fixed order, and another order could need more than 3 wins. Real players, who may arrive weaker than these.
