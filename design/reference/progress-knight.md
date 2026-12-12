# Progress Knight

- **Source**: https://github.com/ihtasham42/progress-knight. Unlicense, per
  the repo sidebar. A TypeScript/Vite build with the game logic in
  `src/game/`.
- **Read**: 2026-12-12, by a fetch agent. Files read: `engine.ts`,
  `state.ts`, `modifiers.ts` and the README.
  - Not read: `definitions.ts`, `catalog.ts` and `content/` (per-task
    values, rebirth thresholds).
  - Not reachable: the fandom wiki (DNS failure).

## Leveling (verified from source)

- **XP needed for the next level**, from `engine.ts` `xpRequired`:
  `Math.round(maxXp * (level + 1) * Math.pow(1.01, level))`. `maxXp` is a
  per-task constant, for example 100. Cost grows linearly, with a gentle
  1% compound on top.
- **XP gain per in-game day**: `baseXpPerDay` (10) × the rebirth
  multiplier × happiness × other multipliers. Time warping speeds up the
  days, not the XP per day.

## Rebirth: the max-level multiplier (verified from source)

- **Rebirth bonus = 1 + the task's best level ÷ 10**
  (`rebirthXpMultiplier`). The README says the same.
- At rebirth, `best = max(current level, stored best)` is stored per task
  in `legacy.bestLevels`. Only the normal "eye" rebirth stores it, not the
  evil one.
- **What persists**: settings, permanent unlocks, legacy counters (rebirth
  counts, evil) and best levels. Everything else restarts from
  `newGame()`: coins, age, job, skill and property.

## Patterns relevant to TomeClicker

| Progress Knight                         | TomeClicker                                                                |
| --------------------------------------- | -------------------------------------------------------------------------- |
| Jobs and skills level by time on a bar  | **Meditations** (OUTLINE "focus page"), starting with Hindsight (0012 §17) |
| XP per level `maxXp·(L+1)·1.01^L`       | The starting curve for meditation, spell and skill bars                    |
| Best level ÷ 10 speeds up the next life | The max level at retreat speeds up the next run's leveling of that bar     |
