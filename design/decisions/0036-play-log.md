# 0036: Play log

- **Status**: Accepted (operator, 2026-12-31). Live since 0.82.0
- **Date**: 2026-12-31
- **Scope**: `play-log.ts`, the save, `scripts/play-report.mjs`

## Context

A playtest report used to need questions: how long were you idle, what did you buy, what was running? The save kept lifetime totals and
the play time at each level's first reach ([0020 §10](0020-ui-consistency-pass.md)), nothing more.

## Goals / Non-goals

- Goal: a save file alone tells how a game went, idle time included (operator).
- Goal: the times a speedrun would be read by (operator). Showing them in the game comes later.
- Non-goal: sending anything anywhere. The log lives in the save and leaves only when the player exports it.

## Decision

`gameState.playLog` ([save 3.4](../SAVE-MIGRATIONS.md)) holds three things, all with **play time and clock time**:

- **Events**: every change of level, stat, upgrade, AP upgrade, knowledge node, item, worn gear, idle slot, death count, and the auto-retry,
  auto-research and preferred area switches. Also the first win in an area each journey, each enemy's first kill, marathons, the name,
  adventure's unlock and each retreat, plus every time the game is opened (with its version) or left for a minute or more.
- **Samples** of the running totals: once a minute of play. They hold EXP by source, taps, hold clicks, deaths, kills and the time counters below.
- **Each retreat's totals**, kept for good. Two of them bracket a journey. KP ever earned and the journey's AP are in them since save 3.6.

**Time counters**: clicking (a click in the last 2 s), engaged (any tap or key in the last 30 s), away (closed, or frozen by the device),
hidden (running in a background tab), and play time by what held the idle slot: research, training, adventure or nothing.
Play, away and hidden time add up to the clock.

It compares the game with what it looked like a second ago, so no manager reports to it and times are good to a second.

**Size**: 2,500 events and 480 samples at most, about 130 KB. When events are full, the oldest routine ones go (purchases, idle slot changes) and
the splits stay. When samples are full, every other one goes and the gap doubles. Levels of one upgrade bought within a minute are one event.

**Reading it**: `npm run play:report -- <save.json>`, with `--all` for every event.

**Limits**: a hard reset clears it. An older save's log starts when 3.4 first loads it, and `sincePlayMs` says so. Watching without touching the
screen for 30 s counts as not engaged. A save can be edited, so its times prove nothing to others.

## Alternatives considered

| Option                          | Why not                                                        |
| ------------------------------- | -------------------------------------------------------------- |
| Each manager reports its events | Hooks in every manager, and a new feature could forget its own |
| Log every click and run         | Too big for a save; the samples give the rates                 |
| A server that collects it       | The game has none, and players would have to agree to it       |

## Later

- Personal bests for each split. Journeys and their times are on the [Statistics page](0020-ui-consistency-pass.md#10-statistics-page).
- Splits to the tenth of a second, if speedrunning needs them.
