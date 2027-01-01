# Design docs

Write a design doc **before** adding or reworking a game system, bringing in
new technology, or making an architectural decision. Examples: a new page or
mechanic, a prestige layer, a balance overhaul, a big-number library, the
Svelte 5 runes migration, cloud saves. Routine fixes and tuning within an
accepted doc don't need one.

- File name: `NNNN-short-slug.md`. Copy [TEMPLATE.md](TEMPLATE.md), or run `/design-doc <slug>`.
- Status lifecycle: `Draft` → `Accepted` → `Implemented`, or `Rejected`, or
  `Superseded by NNNN`. The operator moves a doc to Accepted. A Draft whose
  parts have shipped stays Draft and says which parts in its Status line.
- Numbers are never reused; the index below groups docs by area, not number.
- Keep it short. It records a decision and its reasons. Tasks belong in the
  plan or PR, not here.
- Mechanics state their **pacing target** (time to each milestone under
  explicit player models). Cite prior art from [../reference/](../reference/).
- Get a second opinion on high-stakes docs with `/second-opinion <path>`.

## Index

Grouped by area. "Shipped" names the release where the decision (or the
part already built) landed; the doc's own Status line has the detail.

| #                                         | Title                                               | Status                          | Shipped                                                                                                                 |
| ----------------------------------------- | --------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Workflow**                              |                                                     |                                 |                                                                                                                         |
| [0001](0001-agent-workflow.md)            | Agent workflow and docs layout                      | Implemented                     | n/a                                                                                                                     |
| **Act I**                                 |                                                     |                                 |                                                                                                                         |
| [0002](0002-act-1-progression.md)         | Act I canonical progression curve                   | Implemented                     | 0.10.0–0.12.0                                                                                                           |
| [0003](0003-ui-cue-vocabulary.md)         | UI cue vocabulary and next goal                     | Implemented                     | 0.4.2–0.14.0                                                                                                            |
| [0004](0004-notes-page.md)                | Notes, the in-character help page                   | Implemented                     | 0.12.0                                                                                                                  |
| [0015](0015-early-upgrade-structure.md)   | Early upgrade structure                             | Implemented                     | 0.10.0                                                                                                                  |
| [0016](0016-capitalization.md)            | Capitalization standard                             | Implemented                     | 0.15.0                                                                                                                  |
| [0033](0033-tutorial-bar.md)              | Tutorial bar                                        | Accepted                        | 0.79.0, changed in 0.83.0                                                                                               |
| [0035](0035-theme-step.md)                | Choosing a theme on the way to adventure            | Accepted                        | 0.81.0                                                                                                                  |
| **Adventure (Act II)**                    |                                                     |                                 |                                                                                                                         |
| [0005](0005-adventure-mode.md)            | World and progression structure                     | Accepted                        | Zones 1 and 2 playable                                                                                                  |
| [0006](0006-combat-ap-equipment.md)       | Combat, AP and equipment                            | Accepted                        | Combat 0.22.0, gear 0.40.0, levels 0.51.0                                                                               |
| [0007](0007-bestiary-and-mastery.md)      | Bestiary and mastery                                | Accepted                        | 0.22.0, intel in 0.34.0                                                                                                 |
| [0008](0008-quests.md)                    | Quests                                              | Draft                           | —                                                                                                                       |
| [0017](0017-gear-v1.md)                   | Gear in adventure v1, the zone-1 loadout            | Superseded by 0024              | First slice in 0.40.0, continued by 0024                                                                                |
| [0018](0018-ap-upgrades.md)               | AP upgrades, the adventure grid                     | Draft                           | 0.22.0, revised in 0021, auto-farm in 0.50.0, fifth scaler in 0.62.0, life lessons in 0.91.0                            |
| [0019](0019-act-interludes.md)            | Act interludes, the journal's cutscenes             | Draft                           | Act II in 0.22.0                                                                                                        |
| [0021](0021-adventure-playtest.md)        | Adventure playtest, intel and recovery              | Implemented                     | 0.29.0–0.37.0                                                                                                           |
| [0022](0022-ui-and-fight-speed.md)        | UI cleanup and fight speed                          | Implemented                     | 0.38.0, sim in 0.39.0                                                                                                   |
| [0023](0023-damage-and-offhands.md)       | Damage ranges and offhand defense                   | Accepted (numbers provisional)  | 0.41.0                                                                                                                  |
| [0024](0024-arsenal-and-item-mastery.md)  | Arsenal, item level and item mastery                | Accepted                        | Slices 1–3 through 0.44.0, slot bonus in 0.49.0, zone 1 themes in 0.54.0, zone 2 items in 0.58.0, second ring in 0.66.0 |
| [0025](0025-offline-progress.md)          | Offline progress                                    | Accepted (v1, Library only)     | 0.61.0                                                                                                                  |
| [0027](0027-zone-marathons-and-ladder.md) | Zone marathons, enemy ladder, challenge mode        | §1 to §3 live, rest a draft     | 0.69.0, zone 2 in 0.75.0                                                                                                |
| [0030](0030-dodging.md)                   | Dodging, chances items can change                   | Accepted                        | 0.74.0                                                                                                                  |
| [0031](0031-rebalance.md)                 | The rebalance before sharing                        | Draft, round 1 live             | 0.76.0                                                                                                                  |
| **Retreat and beyond**                    |                                                     |                                 |                                                                                                                         |
| [0012](0012-retreat-and-knowledge.md)     | Retreat and knowledge                               | Draft                           | First retreat in 0.56.0, KP tree tier 1 in 0.63.0                                                                       |
| [0013](0013-meditation.md)                | Meditation                                          | Draft                           | —                                                                                                                       |
| [0026](0026-story-repeats.md)             | Repeating the story after a retreat                 | Accepted, remembering not built | 0.71.0, chapter 3 in 0.78.0                                                                                             |
| [0034](0034-milestones.md)                | Milestones and conveniences                         | Accepted, first stage built     | Back to the books in 0.80.0, at level 4 in 0.83.0                                                                       |
| [0037](0037-intuition.md)                 | Intuition: optional advice in the character's voice | Draft, an idea                  | —                                                                                                                       |
| [0038](0038-expertise-and-set-bonuses.md) | Expertise and set bonuses that matter               | Draft, ideas                    | —                                                                                                                       |
| **UI**                                    |                                                     |                                 |                                                                                                                         |
| [0020](0020-ui-consistency-pass.md)       | App-wide UI pass before the Gear page               | Implemented                     | Slices 1–6 through 0.28.0, §9 in 0.45.0                                                                                 |
| [0029](0029-ui-pass-before-sharing.md)    | UI pass before sharing                              | Draft, live except the sidebar  | 0.68.0, link preview in 0.70.0                                                                                          |
| **Technical**                             |                                                     |                                 |                                                                                                                         |
| [0009](0009-save-migrations.md)           | Save format versioning and migrations               | Implemented                     | 2.0–3.4, see [ledger](../SAVE-MIGRATIONS.md)                                                                            |
| [0028](0028-fresh-start.md)               | Fresh start with save 3.0                           | Accepted                        | 0.73.0                                                                                                                  |
| [0032](0032-one-release-per-pr.md)        | One release per merged PR                           | Accepted                        | n/a                                                                                                                     |
| [0010](0010-profiles-and-backups.md)      | Save profiles and backups                           | Draft                           | save details in 0.13.0                                                                                                  |
| [0011](0011-svelte-5-runes.md)            | Svelte 5 runes migration, performance first         | Implemented                     | 0.10.0, tick bridge in 0.14.0                                                                                           |
| [0014](0014-balance-simulator.md)         | Headless balance simulator                          | Implemented                     | 0.10.0, AP trial in 0.39.0                                                                                              |
| [0036](0036-play-log.md)                  | Play log: a playtest read from the save             | Accepted                        | 0.82.0                                                                                                                  |
