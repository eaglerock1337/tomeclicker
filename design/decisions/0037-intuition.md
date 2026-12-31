# 0037: Intuition

- **Status**: Draft. An idea from the operator (2026-12-31), for after 0.100.0. Nothing is decided beyond what is marked as his
- **Date**: 2026-12-31
- **Scope**: advice to the player, reading the [play log](0036-play-log.md)

## Context

The [tutorial bar](0033-tutorial-bar.md) says what to do until adventure opens, then stops. After that the player works out upgrades, gear and
builds alone.

## The idea (operator)

- An automatic help feature called something like **intuition**: your own internal monologue telling you what to do next.
- The game already records how you play, so it can **recognize your play style** and recommend upgrades that suit it.
- When a fight needs a certain build to win, it can **suggest that build**.
- **The player chooses how much help they get.**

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
3. Does it take over from the tutorial bar, or appear somewhere of its own?
4. Would the character's lines be written by the operator for each kind of advice?
5. Does using it count against a timed run?
