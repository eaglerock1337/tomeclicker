# 0028: Fresh start at 0.100.0

- **Status**: Draft. The reset and the credit are the operator's direction (2026-12-29). How they work is a proposal.
- **Date**: 2026-12-29
- **Scope**: `save-manager.ts`, `save-migrations.ts`, a notice after the update, the knowledge manager, the save (drops old progress)

## Context

The game plays so differently from its early versions that the operator wants everyone to restart (2026-12-27). He wants it to come with
the release he shares, [0.100.0](../ROADMAP.md#3-ready-to-share-01000), so that nobody he invites loses progress to it later.

## Goals / Non-goals

- Goal: every player of an earlier version starts over, and is told why.
- Goal: a **one-time credit** for how far they had got, as a reward for playing the very early version.
- Goal: the credit helps a player catch up without opening systems early. A large one is paid out over time: nobody opens KP
  with 500 in hand.
- Non-goal: resets after 1.0. From then on [no save is ever lost](../SAVE-MIGRATIONS.md).

## Decision

Settled (operator, 2026-12-29): the reset comes with 0.100.0, a notice after the update explains it, and there is a credit.

Proposed (staffy-boi):

- **Force the reset.** Then no old save needs supporting past zone 2's early opening. The notice offers the old save as an export first.
- **Base the credit on retreats made and bosses beaten**, which the save records.
- **Pay it as bonus KP at each of the new save's first retreats** until it runs out, so KP opens when it normally does.
- The envelope's `firstVersion` tells a new save from an old one. An imported old save takes the same path, and must not be
  a way to claim the credit twice.

## Alternatives considered

| Option                       | Trade-off                                                             |
| ---------------------------- | --------------------------------------------------------------------- |
| Strongly recommend a reset   | The operator's other option. Kinder, but old saves still need support |
| Pay the whole credit at once | Simple, but a big one would open KP too early (operator)              |

## Rollout & verification

Dropping saved data needs the operator's approval of the final design ([policy](../SAVE-MIGRATIONS.md)). Tests: old saves of each
kind load into the notice, the export holds the old save, the credit is paid once and only once.

## Open questions

- Forced or strongly recommended?
- How large the credit is, and over how many retreats (gamey-boi).
- What a player who never retreated gets.
