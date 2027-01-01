# 0037: Intuition

- **Status**: Draft. An idea from the operator (2026-12-31), for after 0.100.0. Nothing is decided beyond what is marked as his
- **Date**: 2026-12-31
- **Scope**: advice to the player, reading the [play log](0036-play-log.md)

## Context

The [tutorial bar](0033-tutorial-bar.md) says what to do until adventure opens, then stops. After that the player works out upgrades, gear and
builds alone.

The adventure page also has a goal card ([0029 §2](0029-ui-pass-before-sharing.md)), which carries on some of the tutorial bar's job. To the
operator it "feels a little off" there (2027-01-01).

## The idea (operator)

- An automatic help feature called something like **intuition**: your own internal monologue telling you what to do next.
- The game already records how you play, so it can **recognize your play style** and recommend upgrades that suit it.
- When a fight needs a certain build to win, it can **suggest that build**.
- **The player chooses how much help they get.**
- **A page of its own, by about level 5** (operator, 2027-01-01): a kind of help page with the next thing to focus on, such as "farming
  AP might be a good thing to do now". The game knows the strategy, so it can nearly always say.
- **It replaces the adventure page's goal card** in the long run. It can come after 0.100.0.

## Why the goal card falls short

The lead's reading, for the operator to correct:

- It knows one path only: the next area, boss or marathon. Often the best thing to do is something else, such as farming AP, training
  a stat or saving for a level.
- It repeats the page. The area cards below it already show what is locked.
- It is always there, so it reads as part of the page and not as advice.

## A first page (proposed, not decided)

One thought at the top, the reason under it, and a button to the page it is about. Below it, one or two other things worth doing.
The first line that applies wins:

| When                                                        | The advice                              |
| ----------------------------------------------------------- | --------------------------------------- |
| The retreat is ready                                        | Look at the retreat                     |
| A level is affordable                                       | Level up                                |
| The next area or boss has a good chance to be won           | Go there                                |
| The next area's chance is poor, and a stat is behind        | Train that stat, or farm where it grows |
| The next area's chance is poor, and AP would buy real help  | Farm AP in the best safe area           |
| The next area's chance is poor, and worn items can level up | Farm the enemies that drop them         |
| Only a level would help                                     | Save EXP: research, or practice         |

- The facts exist already: win chance, retreat goals, upgrade prices and item levels. The order needs checking against the simulator's players, who follow a
  similar plan, so the advice and the sim agree.
- It should not nag. The page changes quietly, and its icon shows a cue only when the advice becomes a different one.

## What it could use

Proposed, not decided:

- **Play style**: the play log's shares of clicking, engaged and away time already tell an active player from one who checks in.
- **Upgrades**: [0034 §8](0034-milestones.md) has the same need, a rule for the best upgrade to buy now. Probably the shortest time to pay for itself at
  the player's own rates. The simulator's players already buy by a rule. Both should share one.
- **Builds**: the game already works out the chance to win an area with the current gear and stats. The same sum over the gear a player owns
  would find a better set.
- All of it would run in the browser, from the save. Nothing would be sent anywhere.

## Open questions

1. What are the levels of help? For example: off, a hint ("something here hits too fast for me"), or the exact answer.
2. Is it there from the start, bought, or a [retreat milestone](0034-milestones.md)?
3. Partly answered: a page of its own. Does the tutorial bar stay before it, and what guides the player between adventure opening at level 4 and level 5?
4. Would the character's lines be written by the operator for each kind of advice?
5. Does using it count against a timed run?
6. Is the goal card removed when the page arrives, or hidden sooner because it is annoying? The page would be the only place for the next area's win count (such as 7/10), unless the area cards show it.
