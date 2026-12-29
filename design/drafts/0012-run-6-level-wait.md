# The level wait from run 6 (staffy-boi draft)

- **Status**: Proposal, not in the game. The operator picks. It doesn't affect runs 1 to 5.
- **Date**: 2026-12-29
- **For**: [0012](../decisions/0012-retreat-and-knowledge.md) and [0018](../decisions/0018-ap-upgrades.md)
  ("The level wait")

**The problem.** "Fresh perspective" carries run 5, but run 6 doesn't finish in 36 hours, 20 of them spent
waiting for the level. A level costs ×1,000 more and pays ×10 more EXP, so each retreat has
to find another ×100. AP grows about ×3 a run and lifetime KP adds +100% each, so the gap widens every run.

**What was tried.** Two levers, each from run 6 on, so runs 1 to 5 don't move:

- **More character EXP from KP:** every lifetime KP from the 10th multiplies it, on top of today's bonus.
- **Cheaper levels:** from level 9 to 10 on, each level costs ×100 or ×30 more, not ×1,000.

Median hours to retreat, active / passive. Zone 2 open with its
[draft levels](0024-zone-2-levels.md), +1 enemy level a retreat, 4 seeds, 36 h limit ("—" didn't finish):

| Run | Today       | EXP ×10 a KP | EXP ×50 a KP | Levels ×100 | Levels ×30  |
| --- | ----------- | ------------ | ------------ | ----------- | ----------- |
| 5   | 17.0 / 20.3 | same         | same         | same        | same        |
| 6   | — / —       | 17.6 / 23.6  | 14.7 / 18.5  | 22.2 / 32.4 | 20.6 / 30.5 |
| 7   | — / —       | 26.8 / —     | 20.5 / 29.1  | — / —       | — / —       |

In the runs of the four changed columns that didn't finish, little of the time is spent waiting for a level
(about 6 h at most). Zone 2 is used up by then, with its boss beaten in the first 3 to 7 hours, so run 7 is
where zone 3 is needed.

**Recommended: EXP ×10 a KP from the 10th.** Run 6 takes about as long as run 5, and it makes a late
KP worth something, where +100% on top of +900% is hardly felt. Cheaper levels help less and leave
passive players at 32 hours.

**Open questions**

- Automatic, as simulated, or a repeatable KP node that opens when "cover your basics" is full? A node gives
  late KP something to buy, but then it competes with the other nodes. That wasn't simulated.
- Do nothing until zone 3? Run 6 starts after about 50 hours of play (active) or 60 (passive).

**Limits.** The sim doesn't model time away, plays a fixed node order, and keeps the third retreat's gate
for every later one. This was a throwaway script on `playRuns` (`src/lib/sim/adventure/retreat.ts`).
