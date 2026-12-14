# Roadmap

Where the game is, and where it's going next. Each item links to the design
doc that holds the detail; this page stays short.

## Where things live

| File                                     | What it is                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------- |
| [OUTLINE.md](OUTLINE.md)                 | The operator's original ideas. Historical; design docs win.                      |
| [STORY.md](STORY.md)                     | The story and lore (the operator's).                                             |
| [decisions/](decisions/README.md)        | Design docs, one per mechanic or technical decision, with all the detail.        |
| [reference/](reference/README.md)        | Notes on prior art (Antimatter Dimensions, Grimoire, NGU Idle, Progress Knight). |
| [SAVE-MIGRATIONS.md](SAVE-MIGRATIONS.md) | The save format and the workarounds waiting for the next migration.              |
| `tomes*.yaml`, `tiers*.yaml`             | The operator's Tomes of Magic and tier data.                                     |
| [archive/](archive/README.md)            | Pre-2026 design material, for history only.                                      |
| [../AGENTS.md](../AGENTS.md)             | Stack, commands and hard rules for anyone working on the code.                   |
| [../DEPLOYMENT.md](../DEPLOYMENT.md)     | How the preview and production sites are built and deployed.                     |

## 1. Foundations ✅ Done (0.10.0)

The groundwork for everything after Act I.

- **Health pass**: current dependencies, Node 22, ESLint and Prettier on
  everything, and a coverage ratchet enforced in CI.
- **Svelte 5 runes** ([0011](decisions/0011-svelte-5-runes.md)): 8 of 9
  components, with a performance harness and no slowdown.
- **Save format 2.0** ([0009](decisions/0009-save-migrations.md)): versioned
  saves with migrations, about 5× smaller. Tested with a real save.
- **Balance simulator** ([0014](decisions/0014-balance-simulator.md)): six
  player personas, `npm run sim`, and a `persona` PR label that reports the
  change in pacing.
- **Act I rebalance** ([0015](decisions/0015-early-upgrade-structure.md)):
  fewer, bigger early upgrades, and the first run capped at level 5.
- **UI cues** ([0003](decisions/0003-ui-cue-vocabulary.md)): what each
  colour and pulse means.

## 2. Finish Act I ✅ Done (0.15.0)

The first run, from the first click to being ready for the first retreat.

- **Retreat page** ([0012](decisions/0012-retreat-and-knowledge.md) §26–28):
  shown at level 5, with the requirements, the rewards (KP greyed until it
  exists) and a disabled Retreat button.
- **Level 5 additions** ([0012](decisions/0012-retreat-and-knowledge.md) §27):
  the "reaching your peak" journal entry, and Second Wind, ×2 stat EXP for
  the final stretch.
- **Next-level preview** ([0002](decisions/0002-act-1-progression.md)):
  greyed upgrades and categories, marked "Unlocks at level N".
- **Notes** ([0004](decisions/0004-notes-page.md)): the character's notes on
  how each system works, as collapsible acts and topics that unlock with
  progress, with a blue unread badge like the Journal's.
- **Navbar colours** ([0003](decisions/0003-ui-cue-vocabulary.md)): a green
  name badge, a yellow Adventure icon while it waits on a name, and status
  colours that stay on the current page.
- **Off-screen nav cues** ([0003](decisions/0003-ui-cue-vocabulary.md)): a
  chevron at the navbar's edge, in the cue's colour, points to a cued button
  that's scrolled out of view.
- **Journal arrows** ([0003](decisions/0003-ui-cue-vocabulary.md)): a chapter
  arrow glows blue toward unread entries.
- **Save format 2.1** ([0012](decisions/0012-retreat-and-knowledge.md) §28,
  [0009](decisions/0009-save-migrations.md)): a journey EXP counter, seeded
  from lifetime EXP on existing saves, ready for retreat.
- **One tab at a time** ([SAVE-MIGRATIONS](SAVE-MIGRATIONS.md)): a second tab
  is read-only until the first closes, so two tabs can't overwrite each
  other's saves.
- **Save details** ([0010](decisions/0010-profiles-and-backups.md)): Settings
  shows the save version, saved time, character and storage key; migration
  history waits for real save management.
- **Lowercase UI** ([0016](decisions/0016-capitalization.md)): player-facing
  text is lowercase, except story, Notes and character-voice lines, the About
  credits and abbreviations.
- **Meditation unlock**: the dev-only unlock is removed, ahead of its redesign
  ([0013](decisions/0013-meditation.md)).

## 3. Adventure 📝 Designing

Zones, combat, gear and adventure points, which carry the player from level 5
to the first retreat. Adventure starts at about 2.5× the stat EXP rate of
maxed studying (0012 §26).

Settled (operator, 2026-12-13):

- **World**: 10 zones of 5 areas. Two pairs, zone 5 as the turning point,
  two more pairs, zone 10 final. The tone turns at zone 5, and the
  two-piece map comes from the first clears of zones 5 and 10
  ([0005](decisions/0005-adventure-mode.md)).
- **Gear**: each zone is a gear set. Its 5 regular enemies each carry a hand
  item and an armor piece. The zone boss and roaming boss drop 3 jewelry pieces
  between them ([0006](decisions/0006-combat-ap-equipment.md) §4, §8a).
- **Combat**: auto-resolved, with range-based movesets (0006 §9).
- **Runs**: an end-of-run treasure chest; dying loses everything from the
  run. Focus runs farm one enemy (0006 §4, §8a).
- **Bestiary**: Pokédex-numbered, #001–#070 for adventure
  ([0007](decisions/0007-bestiary-and-mastery.md) §1).

Settled (operator, 2026-12-14), from the gap list:

- **Run 1** gets through zone 1 and partway into zone 2.
- **Stat EXP** comes straight from kills; each zone favours one or two
  stats, and zones 5 and 10 give all four (0006 §10).
- **Death** keeps the run's stat EXP, loses its AP, and sends the idle
  slot back to Research (0006 §8a).
- **KP**: each boss pays on its first defeat, 1 KP in zone 1 and scaling
  up to the most in zone 10; numbers from playtesting (0012 §29).
- **Acts**: quests are a new chapter of Act II, opened by zone 10's final
  boss (still to be chosen). Act III starts with Quest 1's Light Golem
  (0008 §1a).

- [ ] Scaling session: entry cost and reward, the stat power curve, and how
      the big multipliers compound (0006 Open questions)
- [ ] Name the zones and each zone's 5 areas (the operator's; zones 6–10
      still unnamed)
- [ ] Bring STORY.md in line with the adventure docs, and decide whether
      the apartment is home (the operator's; 0005 Open questions)
- [ ] Adventure nav colours while a run is going (fronty-boi and gamey-boi
      to propose; [0003](decisions/0003-ui-cue-vocabulary.md), 0006 Open
      questions)
- [ ] Zone, enemy and item YAML schema with a zod loader and tests
- [ ] Numbers from gamey-boi and the sim: combat formula, spawn weights per
      area, drop and boss rates, focus thresholds, per-zone EXP/AP/cost
      scaling, and the per-zone boss KP curve
      ([0012](decisions/0012-retreat-and-knowledge.md) §29)
- [ ] Combat, AP and equipment ([0006](decisions/0006-combat-ap-equipment.md))
- [ ] Bestiary and mastery ([0007](decisions/0007-bestiary-and-mastery.md))
- [ ] Quests ([0008](decisions/0008-quests.md))
- [ ] Simulator past level 5, to size the stretch to the first retreat with
      adventure's AP rate and Second Wind

## 4. Retreat and beyond 📝 Designing

Shipped so far:

- **Number display** (0.16.0): suffix, scientific or engineering notation,
  in Settings. A config preference, so no save change. It covers the big
  numbers that plain doubles allow (0006 Open questions).

- [ ] Retreat and knowledge ([0012](decisions/0012-retreat-and-knowledge.md)),
      including the journey EXP and AP gate (§28)
- [ ] Meditation, at the first or second retreat, redesigned as a Progress
      Knight-style list ([0013](decisions/0013-meditation.md))
- [ ] Save profiles and backups ([0010](decisions/0010-profiles-and-backups.md))

## Later

Ideas without a design doc yet.

- Stats for nerds: an advanced section of the Statistics page that
  replaces its upgrade list with the formulas and live calculations behind
  each rate (click, research, study, crits), maybe with upgrades owned out
  of total (operator, 2026-12-13, 2026-12-14)
- Runes for the root page: the tick-signal bridge landed in 0.14.0
  ([0011](decisions/0011-svelte-5-runes.md) §4 step 1); the remaining steps
  migrate the root and legacy components
- More Svelte component tests: `@testing-library/svelte` is set up, with
  one test so far, the Settings theme picker regression
  (`tests/unit/settings-theme.test.ts`). happy-dom doesn't drive Svelte's
  `bind:value` on a select, so test through `onchange` handlers.
- TypeScript 7, once SvelteKit supports it
- Desktop density, and a UI scale setting
- Training momentum: stat training that starts slow and compounds
- Achievements
- Antimatter Dimensions-style one-level upgrade cards: a plain sentence and
  the benefit value ([0002](decisions/0002-act-1-progression.md) round 3)
- Tomes and tiers as game data (Act III)
- The big "dream" reset, where even the story restarts (Act IV,
  [0004](decisions/0004-notes-page.md) acts; 0012 §28's all-time scope)
- Offline progress: the meditation redesign leaves it to its own decision
  ([0013](decisions/0013-meditation.md))
- Cloud saves
- HLC mk3: a GitHub App instead of the expiring deploy token
