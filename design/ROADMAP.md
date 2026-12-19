# Roadmap

Where the game is, and where it's going next. Each item links to the design
doc that holds the detail; this page stays short.

## Where things live

| File                                     | What it is                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| [OUTLINE.md](OUTLINE.md)                 | The operator's original ideas. Historical; design docs win.               |
| [STORY.md](STORY.md)                     | The original story and lore (the operator's). Archival.                   |
| [decisions/](decisions/README.md)        | Design docs, one per mechanic or technical decision, with all the detail. |
| [drafts/](drafts/)                       | Balance working notes behind the adventure design docs.                   |
| [reference/](reference/README.md)        | Notes on prior art (Antimatter Dimensions, NGU Idle, ITRTG and others).   |
| [SAVE-MIGRATIONS.md](SAVE-MIGRATIONS.md) | The save format and the workarounds waiting for the next migration.       |
| `tomes*.yaml`, `tiers*.yaml`             | The operator's Tomes of Magic and tier data.                              |
| [archive/](archive/README.md)            | Pre-2026 design material, for history only.                               |
| [../AGENTS.md](../AGENTS.md)             | Stack, commands and hard rules for anyone working on the code.            |
| [HANDOFF.md](HANDOFF.md)                 | How a new session (Codex or Claude) picks up the work in flight.          |
| [../DEPLOYMENT.md](../DEPLOYMENT.md)     | How the preview and production sites are built and deployed.              |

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

## 3. Adventure 📝 Designed, v1 in playtest

Zones, combat, gear and adventure points, which carry the player from level 5
to the first retreat and on to the Tomes. Combat takes after Idling to Rule
the Gods and NGU Idle ([reference](reference/README.md)). Design settled with
the operator 2026-12-13/14; 0005–0007 accepted 2026-12-14, numbers still
provisional.

Design:

- **World** ([0005](decisions/0005-adventure-mode.md)): 10 zones of 5 areas,
  in two pairs, the turning-point zone 5, two more pairs and the final zone 10. The apartment is home. Each zone has a zone boss and a roaming boss;
  zone 5's Yeti and zone 10's Hydra are Great-tome creatures that fight with
  Tome spells and each give a piece of the map (0005 §3–5).
- **Combat** ([0006](decisions/0006-combat-ap-equipment.md) §9a):
  auto-resolved rounds, ITRTG-style, with stances and range-based movesets.
  Fully idle in v1, with a hook for later Unleash-style buffs. Each area shows
  a win chance.
- **Runs** (0006 §8a, §10): 12 fights that auto-repeat, ending in a treasure
  chest. Death loses the run's AP and loot but keeps its stat EXP. Focus runs
  farm a single enemy.
- **Rewards**: stat EXP straight from kills, character EXP paid back on a
  level-scaled curve (0006 §8b), EXP as entry fuel (0006 §15–16), and KP from
  each boss's first defeat
  ([0012](decisions/0012-retreat-and-knowledge.md) §29). EXP is fuel: AP makes
  entry cheaper, KP makes it profitable later (operator, 2026-12-15).
- **Gear**: each zone is a gear set, with jewelry from its bosses (0006 §4,
  §8a, §19).
- **Bestiary** ([0007](decisions/0007-bestiary-and-mastery.md)):
  Pokédex-numbered, #001–#070, with an adventure-only bonus.
- **Scaling**: compounding multipliers answer the ×1000 cost per level. They
  add within a source and multiply across sources; stats grow linearly until a
  KP upgrade makes them exponential (0006 Open questions).
- **Active, idle and offline** (0006 §9a): runs repeat at full rate while the
  game is open. Offline pays nothing at first; AP and KP upgrades buy a share
  of the rewards for a growing time, up to about 24 hours.
- **Quests** ([0008](decisions/0008-quests.md)): a new chapter of Act II,
  opened by the Hydra. Quest 1 ends at the Light Golem with the first Tomes,
  which starts Act III; later quests are radiant.

Shipped and built:

- **Scaling pass** (gamey-boi and the sim, 2026-12-14 to 2026-12-17): a pure
  combat core (`src/lib/adventure/`) and an adventure sim harness
  (`npm run sim`); the operator's anchors and answers (0006 §11–17, 0012 §29);
  rounds 1–6 in [drafts/adventure-scaling.md](drafts/adventure-scaling.md) and
  [round 6](drafts/adventure-scaling-round-6.md), the AP rebalance in
  [drafts/ap-rebalance-playtest-1.md](drafts/ap-rebalance-playtest-1.md).
- **Data**: `src/lib/config/zones.yaml` holds zones 1–2 (placeholder names, each
  zone's gear set and boss jewelry as names and slots), validated by `zones.ts`.
  Ids are structural (`zone-1/area-3`) so saves can key on them.
- **Adventure v1** (0.19.0–0.21.0: PR #71 in 0.20.0, PR #72 in 0.21.0; save
  formats 2.2 in 0.19.0, 2.3 in 0.20.0, 2.4 in 0.21.0): the adventure
  manager (`adventure-manager.ts`; runs auto-repeat in the idle slot, replay
  from a saved seed, pause when the game closes; an unaffordable entry hands the
  slot back to Research), the view (win chances, blow-by-blow with both HP bars,
  three panes with zone and area carousels, no spoilers), prepare and recover
  phases, a travel bar, condensed numbers, stop-and-return, the first-death
  journal entry, and nav colours while a run is going (neutral dot running,
  yellow after a death, [0003](decisions/0003-ui-cue-vocabulary.md)). Playtest
  rounds 1–3: 0006 §14–17.
- **AP upgrades** ([0018](decisions/0018-ap-upgrades.md)) and the **Bestiary tab**
  ([0007](decisions/0007-bestiary-and-mastery.md)), shipped in 0.22.0 with save
  format 2.5: own AD-style grid page after Upgrades, opened by
  the first AP (0006 §8); rebalanced after the 2026-12-17 playtest.
- **Gear design** recorded in 0006 §19 (operator, 2026-12-19): 15-item tier sets,
  trinket drops, specials with multipliers, the armor set bonus, a gear page with
  the fight pane.

Left:

- [ ] **Before Gear** — [0021](decisions/0021-adventure-playtest.md) folds in
      both playtest waves. Fix story order and reveals, then HUD, logs and
      Settings, ordered Bestiary stories and 1/10/100 intel, AP grid and earlier scalers, timed defeat
      recovery and the pacing check. Gear and prestige remain separate.
      Slices 1–3 (with 4a) shipped in 0.29.0–0.34.0. The rest (4b scaler
      prices, 5 defeat recovery, the locked-story button) are open in stack
      [#99](https://github.com/eaglerock1337/tomeclicker/pull/99), awaiting preview.
- [ ] **Gear sizing** (gamey-boi), then **gear v1**, the zone-1 loadout
      ([0017](decisions/0017-gear-v1.md), Draft). Zone 2 can't be won without most
      of zone 1's set, partly levelled (scaling draft round 5); gear is flat stats with NGU-style
      specials (0006 §16, §19). Sizing: specials per item per tier, what the
      armor set bonus boosts, and teaching the sim gear. Gear also opens zone 2
      (`rules.openZones` in `zones.yaml`)
- [ ] **Scaling pass, remainder**: focus thresholds, the boss KP curve, the
      decaying boss bonus, offline steps, and the stretch from level 5 to the
      first retreat
- [ ] What scales the entry is open (with gear sizing)
- [ ] Playtest and polish rounds on the Pages preview
- [ ] Phase B, the persona stretch in the sim harness (scaling draft R3.6), to
      verify round 3's pacing
- [ ] Fight-pane numbers (0006 §19): damage per second, kills per minute, AP per
      hour and stat EXP per hour ticking on Adventure, plus the player's stat
      sheet there
- [ ] Fight speed (0006 §18, gamey-boi first): the blow-by-blow is far too fast;
      agility and AP/KP upgrades speed it up later
- [ ] Teach the sim to buy AP upgrades, then check zone-1 pacing at 1–2 h
      ([drafts/ap-upgrades-and-bestiary.md](drafts/ap-upgrades-and-bestiary.md) §7)
- [ ] Layout round 3 (operator, 2026-12-16, 0006 §17): upgrades-style layout with
      the fight and log on the left, zones as collapsible headers listing only
      open zones, the blow-by-blow under a kill summary. Waiting on the
      operator's mockups
- [ ] Bestiary mastery and the self-narrated prose stories (0007); zone 2's seven
      stories are `TODO(operator)`
- [ ] Story cutscenes (operator, 2026-12-16, [0019](decisions/0019-act-interludes.md)):
      the Act II interlude shipped in 0.22.0 (`act2-interlude` in
      `story-content.yaml`, replacing `ch2-adventure-unlock`; the operator writes
      its lines). Still unbuilt: the Tomes (Act III) scene
      ([layout draft](drafts/bestiary-ap-interlude-layouts.md) §3)
- [ ] Glimpses of magic, from zone 3 or 4 (0005 §5)
- [ ] The map and Quest 1, once retreats exist (0008)
- [ ] Later: each enemy's own named attacks in the fight log (0006 §14)
- [ ] Later, maybe with quests: varied combat (attack spread, blocking, dodging)
      and enemy flavour lines during fights (0006 §17)
- [ ] Later: some randomness in attack and defense, if win chances can still be
      predicted (0006 §16, tabled)
- [ ] The operator's: names for zones 6–10 and all 50 areas, and Quest 1's zones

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

## 5. App-wide UI pass 📝 In progress

[0020](decisions/0020-ui-consistency-pass.md) (Draft): pages line up, numbers
read the same everywhere, and the Gear page lands in a consistent frame. UI
only, no save change.

Shipped:

- **Slice 1** (0.23.0): page width tiers (`width` prop on `ViewLayout`, CSS
  variables in `app.css`) and one shared number formatter (`formatValue` /
  `formatRate` in `utils/format.ts`).
- **Slice 2** (PR #84): the `--font-data` number font token (0020 §5).
- **Slice 3** (PR #86, with a story typo fix): the header's running-action
  line (0020 §2), responsive: phones show the fight step and both HPs, 768px+
  adds the enemy name, 1024px+ the area. The 0.26.0 status setting controls visibility and drops the won count.

- **Slices 4–6** (phase 2, 0.28.0): Settings as grouped cards, the Adventure
  page's three logs, and Retreat at level 5 with a five-journey and 75-enemy
  teaser and later stat checklist.

Trials (operator, 2026-12-19; either may revert): the journal on the text width
tier, and "max level" lowercase.

Left:

- [ ] Verify the [0021 playtest changes](decisions/0021-adventure-playtest.md) on both AP paths before Gear.
- [ ] Slice 7: Statistics links to the Gear breakdown (once Gear exists)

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
- Offline progress outside adventure: the meditation redesign leaves it
  to its own decision ([0013](decisions/0013-meditation.md)); adventure
  and quests have theirs (0006 §9a)
- Cloud saves
- HLC mk3: a GitHub App instead of the expiring deploy token
