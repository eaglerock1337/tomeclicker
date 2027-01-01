# 0033: Tutorial bar

- **Status**: Accepted (operator, 2026-12-31). Live since 0.79.0, changed in 0.83.0
- **Date**: 2026-12-31
- **Scope**: header, Settings, `Game` (derived goal), `Config`

## Context

A new player gets a glowing nav icon ([0029 §1](0029-ui-pass-before-sharing.md)), but nothing says what to do or
how far along they are unless they open the `???` page. Stats must also be trained in turn, and nothing
outside the Library says when to switch. The header line below the EXP bar is empty until adventure opens.

## Goals / Non-goals

- Goal: answer "what do I do?" at every moment before adventure (operator).
- Goal: teach the four stats and their colors before combat uses them (operator).
- Non-goal: listing upgrades. The bar shows one goal at a time, the next unlock.
- Non-goal: anything after adventure opens. The status line ([0021 §3](0021-adventure-playtest.md)) takes over.

## Decision

### 1. One line: meters, or an instruction (operator)

The bar sits where the status line goes, **at the same height**, from level 2 until adventure is revealed. The
operator turned down a first mockup with a goal line above the stats: it was too tall and too wordy.

- **Normally it tracks progress.** At level 2 it says `reach level 3: get 1 M EXP` over the progress so far (operator: a bare number wasn't clear). From level 3 it is the four stats side by
  side. With every stat at its goal but level 4 not reached, it is the EXP again. While the EXP line above fills toward that
  same level, the whole strip fills with it, with the line's green and the track's blue
  each fading from 100% to 0% toward the other, in every theme (operator, 2026-12-31: a direct blend looked too bright).
  Prussian blue's `--blue` is a purple and looked garish there, so its level bar has its own blue, `--level-blue` (operator).
- **When there is something to do, the whole line turns into a short instruction** on a cue color ([0003](0003-ui-cue-vocabulary.md)).
  Doing it brings the meters back. Highest first:

| When                                                                                         | Color  | Words                                                       |
| -------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------- |
| Only the name is missing                                                                     | yellow | `choose a name`                                             |
| Only the theme step is left ([0035](0035-theme-step.md))                                     | yellow | `choose a theme`                                            |
| Adventure can be unlocked                                                                    | green  | `adventure awaits...answer its call` (operator, 2027-01-01) |
| Nothing is running, and a stat or research can start (operator, 2026-12-31)                  | orange | `idle: train a stat`, `idle: start research`                |
| A level is affordable                                                                        | green  | `level up`                                                  |
| Back to the books can be bought, and the adventure page is open ([0034](0034-milestones.md)) | green  | `new upgrade`                                               |
| The stat in training reached its goal, and another can start                                 | green  | `train another stat`                                        |

Choosing research at level 4 is not nagged: the instruction needs an empty slot or a finished stat. At level 3 a stat's
study ends at its first level and research takes over (0003), so there `train another stat` shows whenever an
untrained stat can start and none is being studied, as on the Library's green box.

The goals come from what the pages already use (`getStatGoal()`, `ADVENTURE_GOAL_LEVEL`, `adventureUnlockCue()`),
so the bar and the pages can't disagree. The first journey counts toward one level in each stat, then 5. Later journeys
have no `???` page and count toward 5 from the start.

### 2. The stats, in their colors (operator)

- Each stat has a quarter of the line: its short name and level, over its part of the bottom track, in its Statistics
  page color (`--stat-*`).
- The track fills toward the stat's **next level**, not the whole goal, and starts again at each level. At the goal it
  stays full (operator, 2027-01-01).
- An untrained stat shows only `???`, **in its own color**, until its first level.
- The stat being trained is tinted and bold. One at its goal shows a ✓ in place of the number.
- Never by color alone (0003 rule 5): always the name or `???`, the number or the ✓.

### 3. Later journeys (operator)

- The bar returns after each retreat, because knowing when to switch stats still helps.
- **From the first retreat, Settings can turn it off.** Before that there is no switch. It is on by default.
- **A one-time notice says so** (operator, 2026-12-31), under the header like the early version banner: `↑ you can hide this in settings` (the arrow points at the bar),
  with `tap for settings` added on wide screens. A tap opens Settings, and a `dismiss` button at the far right ends it. Either one ends it for good. It was first a blue line in the bar itself.

### 4. Where it is stored

Nothing in the save. The goal is derived; the switch and the "told about it" flag go in `Config`, with defaults for older configs.

### 5. What it changes

[0029 §1](0029-ui-pass-before-sharing.md) said the early goals add no new text. The operator is fine with this exception,
because the bar gives only what the next step needs (2026-12-31). The nav glow stays.

## Alternatives considered

| Option                        | Why not                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| A line for every open upgrade | A dozen or more by level 4. The Upgrades page already does it. |
| Goals only on the `???` page  | That is today. The player has to go looking for it.            |
| A goal line above the stats   | Too tall and too wordy (operator, 2026-12-31).                 |
| First journey only            | The operator wants the switching help on later journeys too.   |

## As built

- The rules are in `src/lib/utils/tutorial-bar.ts` and the line in `TutorialBar.svelte`. Tests: `tutorial-bar.test.ts`.
- Tapping the bar opens the page it points to. The stats open the Library.
- `adventure awaits...answer its call` doesn't show on the adventure page itself, whose button already says it.
- No save change. `Config.tutorialBar` is the switch and `Config.hints.tutorialSettingSeen` ends the notice (`TutorialNotice.svelte`).
- Checked in the running app at 320, 375 and 1280px: every state is as tall as the status line.

## Open questions

- `train another stat` may be a bit much (operator, 2026-12-31). He is keeping it for now. His other idea was to show it
  over the finished stat only.
