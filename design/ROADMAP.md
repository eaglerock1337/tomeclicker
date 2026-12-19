# Roadmap

Where the game is, and where it's going next. Each item links to the design
doc that holds the detail; this page stays short.

## Where things live

| File                                     | What it is                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| [OUTLINE.md](OUTLINE.md)                 | The operator's original ideas. Historical; design docs win.               |
| [STORY.md](STORY.md)                     | The original story and lore (the operator's). Archival.                   |
| [decisions/](decisions/README.md)        | Design docs, one per mechanic or technical decision, with all the detail. |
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

## 3. Adventure 📝 Designed, numbers next

Zones, combat, gear and adventure points, which carry the player from level 5
to the first retreat and on to the Tomes. The design was settled with the
operator on 2026-12-13/14; the numbers come next, then the build. Combat
takes after Idling to Rule the Gods and NGU Idle
([reference](reference/README.md)).

- **World** ([0005](decisions/0005-adventure-mode.md)): 10 zones of 5
  areas, in two pairs, the turning-point zone 5, two more pairs and the
  final zone 10. The apartment is home.
- **Bosses**: each zone has a zone boss and a roaming boss. Zone 5's Yeti
  and zone 10's Hydra are Great-tome creatures that fight with Tome
  spells, and each gives a piece of the map (0005 §3–5).
- **Combat** ([0006](decisions/0006-combat-ap-equipment.md) §9a):
  auto-resolved rounds, ITRTG-style, with stances and range-based
  movesets. Fully idle in v1, with a hook for later Unleash-style buffs.
  Each area shows a win chance, and the fight log sits in a details panel.
- **Runs** (0006 §8a, §10): 12 fights that auto-repeat, ending in a
  treasure chest. Death loses the run's AP and loot but keeps its stat
  EXP. Focus runs farm a single enemy.
- **Rewards**: stat EXP straight from kills, character EXP paid back on
  a level-scaled curve (0006 §8b), and KP from each boss's first defeat
  ([0012](decisions/0012-retreat-and-knowledge.md) §29).
- **Gear**: each zone is a gear set, with jewelry from its bosses (0006
  §4, §8a).
- **Bestiary** ([0007](decisions/0007-bestiary-and-mastery.md)):
  Pokédex-numbered, #001–#070, with an adventure-only bonus.
- **Scaling**: compounding multipliers are the intended answer to the
  ×1000 cost per level. They add within a source and multiply across
  sources, and stats grow linearly until a KP upgrade makes them
  exponential (0006 Open questions).
- **Active, idle and offline** (0006 §9a): runs repeat at full rate
  while the game is open. Offline (the game closed) pays nothing at
  first; AP and KP upgrades buy a share of the rewards for a growing
  time, up to about 24 hours.
- **Quests** ([0008](decisions/0008-quests.md)): a new chapter of Act II,
  opened by the Hydra. Quest 1 ends at the Light Golem with the first
  Tomes, which starts Act III; later quests are radiant.

Next:

- [ ] **Scaling pass** (gamey-boi and the sim, its own ticket): combat
      constants, per-zone EXP/AP/cost steps, spawn weights, drop and boss
      rates, focus thresholds, the boss KP curve, the decaying boss bonus,
      offline steps, and the stretch from level 5 to the first retreat
  - Done (2026-12-14): a pure combat core (`src/lib/adventure/`) and an
    adventure sim harness (`npm run sim`), the operator's anchors and
    answers (0006 §11–12, 0012 §29), and gamey-boi's rounds 1–2 in
    [design/drafts/adventure-scaling.md](drafts/adventure-scaling.md)
    (proposal, analytic, not sim)
  - Done (2026-12-14): round 2's combat changes in the core and its
    sim check (the per-area table holds within one stat level), and
    round 3 (Concentration as momentum, the KP resize), with the
    operator's answers in 0006 §13
  - Next: Phase B, the persona stretch in the harness (the draft's
    R3.6), to verify round 3's pacing
- [x] Zone, enemy and item YAML schema with a zod loader and tests
  - Done (2026-12-14): `src/lib/config/zones.yaml` holds zones 1–2
    (placeholder names, round 2's numbers, each zone's gear set and boss
    jewelry as names and slots), validated by `zones.ts` against the
    settled structure. Ids are structural (`zone-1/area-3`) so saves can
    key on them. The sim now fights these zones instead of its own copy
- [ ] Adventure v1: zones 1–2 end to end, on a Pages preview (0005
      Rollout, with v1's scope). 0005–0007 accepted 2026-12-14 for the
      settled design; numbers stay provisional
  - Done (2026-12-14): the adventure manager and save format 2.2
    (`src/lib/managers/adventure-manager.ts`). Runs auto-repeat in the
    idle slot and replay from a saved seed, so a reload resumes them;
    closing the game pauses them. An unaffordable entry hands the slot
    back to Research; a death just stops the run
  - Done (2026-12-15): the adventure view (area list with win chances,
    run status, the stop reason, a fight log), adventure-era save
    fixtures for zones 1–2 and a perf baseline for the view
  - Done (2026-12-15): the operator's playtest round 1 (0006 §14):
    prepare and recover phases replace travel (a won run recovers, a
    death returns to idle at once), no pause between fights, a
    blow-by-blow view with both HP bars and no run total, three panes
    with zone and area carousels, and no spoilers (enemies met are
    saved, format 2.3). Scaling rounds 4–5 checked the pacing and the
    hits-to-kill curve
  - Done (2026-12-15): PR #71 merged (0.20.0)
  - Playtest round 2 (operator, 2026-12-15, 0006 §15): EXP is fuel
    (AP makes entry cheaper, KP makes it profitable later), stopping a
    run returns home with its loot, a travel bar instead of a
    countdown, a first-death journal entry, and condensed numbers with
    three decimals and a short or long suffix
  - Done (2026-12-15, PR #72): the travel bar, condensed numbers,
    save format 2.4, stop-and-return (stop only during combat) and the
    first-death trigger; scaling round 6 and the operator's answers
    (0006 §16): no AP slice in v1, so v1 playtests zone 1 only; flat
    gear stats with NGU-style special properties
  - Layout round 3 (operator, 2026-12-16, 0006 §17): an upgrades-style
    layout with the fight and log on the left, zones as collapsible
    headers listing only open zones, the blow-by-blow in the log under
    a kill summary. Waiting on the operator's mockups
  - Next: gamey-boi resizes gear for flat stats and properties, and
    the entry (what scales it is open), then gear in zone 1
    ([0017](decisions/0017-gear-v1.md)); then playtest and polish
    rounds on the Pages preview
- [ ] Gear in v1, the zone-1 loadout ([0017](decisions/0017-gear-v1.md),
      Draft): zone 2 can't be won without most of zone 1's set, partly
      levelled (scaling draft round 5). The gear model (15-item tier
      sets, trinket drops, specials with multipliers, the armor set
      bonus, a gear page with the fight pane) is in 0006 §19
      (operator, 2026-12-19)
- [ ] Fight-pane numbers (0006 §19): damage per second, kills per
      minute, AP per hour and stat EXP per hour ticking on Adventure,
      plus the player's stat sheet there
- [ ] AP upgrades: their own AD-style grid page after Upgrades, opened
      by the first AP (0006 §8, operator 2026-12-16); before gear
- [ ] Bestiary tab and mastery (0007), with the self-narrated prose
      story; before gear (operator, 2026-12-16)
- [ ] Story cutscenes (operator, 2026-12-16): vital milestones (starting
      adventure, finding the Tomes) play several short blurbs in sequence,
      kept in the journal as one monologue. Each is its own page in the
      journal's chapter carousel, between two chapters, titled "act II
      interlude" (operator, 2026-12-16), and only
      opens a major story arc: adventure opens Act II, the Tomes Act III.
      The Act II scene replaces `ch2-adventure-unlock`; the operator
      writes its lines
- [ ] Glimpses of magic, from zone 3 or 4 (0005 §5)
- [ ] The map and Quest 1, once retreats exist (0008)
- [x] Adventure nav colours while a run is going: a neutral dot while
      running, yellow after a death ([0003](decisions/0003-ui-cue-vocabulary.md))
- [ ] Later: each enemy's own named attacks in the fight log (0006 §14)
- [ ] Later, maybe with quests: varied combat (attack spread, blocking,
      dodging) and enemy flavour lines during fights (0006 §17)
- [ ] Later: some randomness in attack and defense, if win chances can
      still be predicted (0006 §16, tabled)
- [ ] The operator's: names for zones 6–10 and all 50 areas, and Quest
      1's zones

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
- Offline progress outside adventure: the meditation redesign leaves it
  to its own decision ([0013](decisions/0013-meditation.md)); adventure
  and quests have theirs (0006 §9a)
- Cloud saves
- HLC mk3: a GitHub App instead of the expiring deploy token
