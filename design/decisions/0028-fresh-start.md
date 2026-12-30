# 0028: Fresh start with save 3.0

- **Status**: Accepted (operator, 2026-12-30). Built, and ships first of its stack as a normal
  version bump: only the save format goes to 3.0 (operator, 2026-12-30)
- **Date**: 2026-12-29
- **Scope**: `save-manager.ts`, `save-migrations.ts`, a notice after the update, the knowledge manager, the save (drops old progress)

## Context

The game plays so differently from its early versions that the operator wants everyone to restart (2026-12-27). He wants it to come with
the release he shares, [0.100.0](../ROADMAP.md#3-ready-to-share-01000), so that nobody he invites loses progress to it later.

## Goals / Non-goals

- Goal: every player of an earlier version starts over, and is told why.
- Goal: a **one-time credit** for how far they had got, as a reward for playing the very early version.
- Goal: the credit thanks a player without opening systems early.
- Non-goal: resets after 1.0. From then on [no save is ever lost](../SAVE-MIGRATIONS.md).

## Decision

The reset comes with save 3.0, in a normal release ahead of 0.100.0 (operator, 2026-12-30; it was first planned with 0.100.0).
A notice after the update explains it, and there is a credit (operator, 2026-12-29). The notice says "with this version" where it
named 0.100.0.

- **The reset is forced** (operator, 2026-12-30). The notice offers the old save as an export first. No old save needs supporting past
  zone 2's early opening.
- **The credit is 1 to 3 KP, by how far they got** (operator, 2026-12-30). He doesn't expect many to have retreated.

| The old save has                 | Credit |
| -------------------------------- | ------ |
| Won any adventure run            | 1 KP   |
| Reached Penn Station             | 2 KP   |
| Beaten the megarat, or retreated | 3 KP   |

- **It is paid at the new save's first retreat, all at once**, on top of what that retreat pays (about 3 KP). KP opens when it
  normally does.

**A new major save version, 3.0, under its own storage key** (operator's idea, 2026-12-30). The keys already work this way
([save formats](../SAVE-MIGRATIONS.md)): each major has its own, and a newer build never writes to an older one.

- The old save stays untouched under `tomeclicker_save_v2`, so it can be **exported from settings after starting over too**. A hard
  reset still removes every key.
- 3.0 doesn't convert a 2.x save. It reads it only for the credit.
- An old build served by mistake finds its own save and can't damage the new one.
- It is also the chance to clear the [workarounds](../SAVE-MIGRATIONS.md) that wait for a migration.

**The notice's words**: the plain option in the [draft](../drafts/sharing-words.md#1-fresh-start-notice-0028) (operator, 2026-12-30).

### What 3.0 drops (approved by the operator, 2026-12-30)

**The player's progress**: all of it, name and journal included. Only the credit crosses over. Settings are not in the save, so they stay.

**The format**: 3.0 starts from 2.15 and leaves out what exists only for older saves.

| Dropped from the format or the code                                                                                   | Why it can go                                                                          | Ledger      |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------- |
| Replaying a run under old combat rules: no `rules`, or 1 to 3, with the retired enemy strengths and old item droppers | Every 3.0 run starts under today's rules. The `rules` field stays, for the next change | #8, #9, #10 |
| The retired story id `ch2-adventure-unlock`                                                                           | No 3.0 save has seen it                                                                | #7          |
| `loadout.charm`, and `charm` in `seenSlots`                                                                           | Charms are always active                                                               | #11         |
| `adventure.keptZones` and `keptStories`                                                                               | They only spare saves from before zone 1's marathon                                    | #13         |
| Filling in 2.1 to 2.15 fields for older saves, and converting 1.x saves                                               | An older save only opens the notice                                                    |             |

**Renamed**: nothing. Item ids name each item's first dropper (`enemy-4/hand` is an umbrella that enemy 5 drops). They could get
neutral ids now for free, but players never see them. Recommended: leave them.

**Added**: `earlyCredit`, the KP still owed (0 to 3). The first retreat pays it and sets it to 0.

**How the credit is read.** An import replaces the whole save, credit included, so credits can't add up.

| Credit | The old save has                                                  |
| ------ | ----------------------------------------------------------------- |
| 3 KP   | A retreat, or a megarat defeat                                    |
| 2 KP   | Penn Station open or entered, without beating its boss            |
| 1 KP   | Any won run                                                       |
| 0      | Anything less, and every 1.x save: they are from before adventure |

**After it ships**, a save change needs its version bump and old-save test again, and a combat change needs its replay branch
(`COMBAT_RULES`): there is no second reset planned.

## Built

- **The notice** (`FreshStartNotice.svelte`) comes up on the first load that finds a 1.x or 2.x save and no 3.0 one. The game
  waits behind it and nothing is saved until `start over`, so closing the tab only brings it back. Escape does nothing.
- **A damaged old save opens it too**, so it can't lock the new game. It earns what can still be read, or nothing.
- **An imported old save opens the same notice**, with a `cancel` button and a line saying that starting over replaces the
  current game. Neither is in the operator's words: both are for his review.
- **Settings** shows `export old save` while an older save is in the browser. Its line is also for his review.
- **The retreat page's "after" column includes the credit**, so the numbers it promises are the ones paid.
- **Tips show again** after starting over, as after a hard reset. Other settings stay.
- Before 2.5 kills weren't counted, so a win at Penn Station counts as beating the megarat. A save with ten wins in the area
  before it (two fewer per level of shortcuts) had Penn Station open.

## Alternatives considered

| Option                                  | Trade-off                                                       |
| --------------------------------------- | --------------------------------------------------------------- |
| Strongly recommend a reset              | Kinder, but old saves need support through every balance change |
| Up to 10 or 25 KP, spread over retreats | More than players have earned, and more to track                |
| Pay the whole credit at once            | Simple, but a big one would open KP too early (operator)        |

## Rollout & verification

Dropping saved data needs the operator's approval of the final design ([policy](../SAVE-MIGRATIONS.md)). Tests: old saves of each
kind load into the notice, the export holds the old save, the credit is paid once and only once.
