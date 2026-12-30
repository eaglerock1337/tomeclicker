# 0028: Fresh start at 0.100.0

- **Status**: Draft. The reset and the credit are settled (operator, 2026-12-30). Not built.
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

The reset comes with 0.100.0, a notice after the update explains it, and there is a credit (operator, 2026-12-29).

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

Proposed (staffy-boi):

- An imported old save takes the same path, and must not be
  a way to claim the credit twice.

## Alternatives considered

| Option                                  | Trade-off                                                       |
| --------------------------------------- | --------------------------------------------------------------- |
| Strongly recommend a reset              | Kinder, but old saves need support through every balance change |
| Up to 10 or 25 KP, spread over retreats | More than players have earned, and more to track                |
| Pay the whole credit at once            | Simple, but a big one would open KP too early (operator)        |

## Rollout & verification

Dropping saved data needs the operator's approval of the final design ([policy](../SAVE-MIGRATIONS.md)). Tests: old saves of each
kind load into the notice, the export holds the old save, the credit is paid once and only once.

## Open questions

- Which saved data 3.0 drops or renames, listed for the operator's approval before it is built.
