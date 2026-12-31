# 0035: Choosing a theme on the way to adventure

- **Status**: Accepted and built (operator, 2026-12-31), not released
- **Date**: 2026-12-31
- **Scope**: adventure's checklist, Settings, tutorial bar, `Config.hints`

## Context

Nothing tells a new player that the game has color themes. The first unlock click already sends them to Settings for a name.

## Decision

- **A second step beside the name** (operator): after the first unlock click the checklist also asks to `choose your colors`.
  Tapping it opens Settings at the theme list.
- **Opening the list is enough** (operator), so keeping the current theme counts. Opening it at any time before counts too: that player
  already knows.
- **First journey only** (operator). A hard reset asks again.
- **The cues are the name's** ([0003](0003-ui-cue-vocabulary.md)): the adventure icon and the tutorial bar turn yellow, and the Settings badge and
  the display card green. Both
  steps appear at once, so one trip to Settings does both (operator): after the name is saved, the page moves on to the theme list.
- **Nothing new in the save.** Themes belong to the browser, so `Config.hints.themeSeen` remembers it. "Show tips again" asks again
  only while adventure is still locked.

## Alternatives considered

| Option                    | Why not                                          |
| ------------------------- | ------------------------------------------------ |
| Require a different theme | Punishes players who like the default (operator) |
| A one-time notice         | Easy to dismiss without ever seeing the themes   |

## Later, after 0.100.0: preview the colors (operator)

The browser draws the list itself, and iOS ignores our colors in it. A row of swatches in place of the list, each painted with
its theme's own background, text and accent, works the same everywhere. The colors are already in `themes.ts`. With swatches in
plain view, tapping any of them, the current one included, would be the step.
