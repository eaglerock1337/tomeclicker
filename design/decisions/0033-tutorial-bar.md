# 0033: Tutorial bar

- **Status**: Draft, not built. The operator agreed the shape on 2026-12-31; the layout and words wait for him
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

### 1. One goal, with only what it needs

The bar sits where the status line goes and shows from level 2 until adventure is revealed.

| When                              | Goal        | What it shows                                        |
| --------------------------------- | ----------- | ---------------------------------------------------- |
| Level 2                           | `level 3`   | EXP toward the level                                 |
| Level 3, first journey            | `???`       | character level 4, and one level in each stat        |
| Level 4 with all four stats begun | `adventure` | each stat toward 5                                   |
| All four stats at 5               | `adventure` | that it is ready, or that a name is missing (yellow) |
| Adventure revealed                | none        | the status line, and its switches appear in Settings |

After a retreat adventure has no `???` page ([0003](0003-ui-cue-vocabulary.md)), so level 3 goes straight to `adventure`:
character level 4 and each stat toward 5.

The numbers come from what the pages already use (`getStatGoal()`, `ADVENTURE_GOAL_LEVEL`, `adventureUnlockCue()`),
so the bar and the pages can't disagree.

### 2. The stats, in their colors (operator)

- Each stat shows in its Statistics page color (`--stat-*`), with its level and a thin bar toward the goal.
- An untrained stat shows only `???`, **in its own color**, until its first level.
- The stat being trained is marked.
- **Reaching the goal says to switch**: that stat gets a ✓, and while it is still being trained the bar says to train another.
  The moment pulses once, as 0003 rule 1 allows. It doesn't stop the training.
- Never by color alone (0003 rule 5): always the name or `???`, the number and the ✓.

### 3. Later journeys (operator)

- The bar returns after each retreat, because knowing when to switch stats still helps.
- **From the first retreat, Settings can turn it off.** Before that there is no switch. It is on by default.
- The player is told about the switch. Proposed: one line under the bar on the second journey, gone once Settings has been opened.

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
| First journey only            | The operator wants the switching help on later journeys too.   |

## Rollout & verification

One slice, no save change. Tests: each row of the table, the `???` rule, the ✓ and the switch message, the Settings
switch's gate, and an older config. Check 375px and 1024px in light and dark, then his phone on the preview.

## Open questions

- Which layout, and the words. All words so far are placeholders.
- Whether tapping the bar opens the page it points to (proposed: yes).
- How the player is told about the switch (§3).
