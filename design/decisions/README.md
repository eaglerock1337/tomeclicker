# Design docs

Write a design doc **before** adding or reworking a game system, bringing in
new technology, or making an architectural decision. Examples: a new page or
mechanic, a prestige layer, a balance overhaul, a big-number library, the
Svelte 5 runes migration, cloud saves. Routine fixes and tuning within an
accepted doc don't need one.

- File name: `NNNN-short-slug.md`. Copy [TEMPLATE.md](TEMPLATE.md), or run `/design-doc <slug>`.
- Status lifecycle: `Draft` → `Accepted` → `Implemented`, or `Rejected`, or `Superseded by NNNN`.
- Keep it short. It records a decision and its reasons. Tasks belong in the
  plan or PR, not here.
- Mechanics state their **pacing target** (time to each milestone under
  explicit player models). Cite prior art from [../reference/](../reference/).
- Get a second opinion on high-stakes docs with `/second-opinion <path>`.

## Index

| #                                       | Title                                       | Status      |
| --------------------------------------- | ------------------------------------------- | ----------- |
| [0001](0001-agent-workflow.md)          | Agent workflow and docs layout              | Accepted    |
| [0002](0002-act-1-progression.md)       | Act I canonical progression curve           | Accepted    |
| [0003](0003-ui-cue-vocabulary.md)       | UI cue vocabulary and next goal             | Implemented |
| [0004](0004-notes-page.md)              | Notes, the in-character help page           | Accepted    |
| [0005](0005-adventure-mode.md)          | World and progression structure             | Draft       |
| [0006](0006-combat-ap-equipment.md)     | Combat, AP and equipment                    | Draft       |
| [0007](0007-bestiary-and-mastery.md)    | Bestiary and mastery                        | Draft       |
| [0008](0008-quests.md)                  | Quests                                      | Draft       |
| [0009](0009-save-migrations.md)         | Save format versioning and migrations       | Implemented |
| [0010](0010-profiles-and-backups.md)    | Save profiles and backups                   | Draft       |
| [0011](0011-svelte-5-runes.md)          | Svelte 5 runes migration, performance first | Implemented |
| [0012](0012-retreat-and-knowledge.md)   | Retreat and knowledge                       | Draft       |
| [0013](0013-meditation.md)              | Meditation                                  | Draft       |
| [0014](0014-balance-simulator.md)       | Headless balance simulator                  | Implemented |
| [0015](0015-early-upgrade-structure.md) | Early upgrade structure                     | Implemented |
| [0016](0016-capitalization.md)          | Capitalization standard                     | Draft       |
