# Roadmap

What's next and what's later. Released versions are in
[CHANGELOG.md](../CHANGELOG.md) (semantic-release). Vision: [OUTLINE.md](OUTLINE.md).
Decisions: [decisions/](decisions/README.md).

## Next

1. **Health pass** (no design doc needed):
   - update dependencies and check CI is green
   - delete 7 stale branches (operator-approved 2026-12-10; must be run by the operator)
   - drop `@anthropic-ai/claude-code` from runtime `dependencies`
2. **[0003](decisions/0003-ui-cue-vocabulary.md) UI cues.** Built on
   `claude/confident-turing-rmxkhn`. Still needs a phone check of
   press-and-hold (iOS Safari, Android Chrome) and a look at every theme on
   the Pages preview. The cue animations only load from PR #32 on
   (`src/app.css` was never imported before), so check the pulses on that
   preview or later.
3. **[0004](decisions/0004-notes-page.md) Notes (help page)**, Accepted. The
   character's own notes: snarky but useful, Grimoire-style topics revealed
   as systems unlock. It covers press-and-hold (0003 keeps it out of the
   story). Steps:
   - **Skeleton PR** (agents): Notes view after Journal in the nav
     (`NotebookTabs`), shown from level 2, `src/lib/data/notes.yaml` + zod loader reusing the
     story trigger types, `{placeholder}` numbers filled from config, the
     topic index and the Retired section. Placeholder text only, with tests
     for the loader, the triggers and the interpolation.
   - **Content** (operator): write the ten topics. An agent checks each
     against its must-cover list and the current numbers.
   - **Later**: a blue "new note" cue. It needs saved state, so it waits
     for the batched migration ([ledger](SAVE-MIGRATIONS.md) #4).
   - Still open in 0004: whether the saves topic is readable from the
     start, and whether the notes get a framing device.
4. **[0002](decisions/0002-act-1-progression.md) Act I canonical curve.** Reconcile
   the sources and move the numbers to YAML.
5. **Headless balance simulator** (design doc). `npm run sim` reports time to each
   milestone, so pacing targets become tests.
6. **Svelte 5 runes migration** (design doc). Decide whether it comes before or after the next big views.
7. **Adventure and combat v1 → Equipment → Retreat / Knowledge** (a design doc each).
   Ideas roughed in, all Draft, to firm up after the technical cleanup and
   the save migration (item 8):
   - [0005](decisions/0005-adventure-mode.md) world and progression structure
   - [0006](decisions/0006-combat-ap-equipment.md) combat, AP and equipment
   - [0007](decisions/0007-bestiary-and-mastery.md) bestiary and mastery
   - [0008](decisions/0008-quests.md) quests
8. **Save migration machinery (with the first save migration, before 1.0).**
   Design: [0009](decisions/0009-save-migrations.md) (Draft).
   There is no versioned migration pipeline today. Workarounds are logged in
   [SAVE-MIGRATIONS.md](SAVE-MIGRATIONS.md) and get cleared together in
   that first migration. Scope:
   - a schema version
   - ordered `vN → vN+1` steps, each with a fixture-save test
   - a backup of the pre-migration save in localStorage, so a failed
     migration can roll back

   It ships in a minor release (operator, 2026-12-11), and running it pre-1.0
   proves the path on real player saves.

9. **Big numbers.** Decide when plain JS numbers stop being enough (see
   AD's break_infinity.js in [reference](reference/antimatter-dimensions.md)).

## Later

- Desktop density pass: after PR #30 the desktop layout still feels a bit
  squished on wide, short windows (operator, 2026-12-12). Candidates: the
  Upgrades toggles row and sidebar, Library card height, and the nav's
  height. PR #32 zooms the 1920 layout up on larger windows (limited by
  height) and ramps the font from 16px to 18px between 1100px and 1920px, so
  re-check after playtesting it.
- UI scale setting: a Settings multiplier on the desktop zoom and root size.
  It fixes browser Ctrl+/− partly cancelling the zoom above 1920, and
  devices whose CSS viewport doesn't match their physical size (silicon,
  pending its `innerWidth` and `devicePixelRatio`). Store it in `Config`
  (per-browser localStorage, like `tapToBuy`), so no save migration.
- Nav cues on buttons scrolled out of view (0003 follow-up). The nav now
  scrolls sideways, so a green or yellow cue on a hidden button (Settings,
  at the far end) can't be seen. Options: tint the edge fade with the
  hidden cue's colour, or scroll a newly cued button into view.
- Dead code in `src/routes/+page.svelte` `onMount`: a `touchstart`
  double-tap-zoom guard sits after the cleanup `return`, so it has never
  been registered. Double-tap zoom is blocked by `touch-action:
manipulation` on `html`/`body` instead. Delete the guard unless an
  iOS playtest shows zoom on fast taps.
- Tomes and tiers as game data: the operator's YAML on
  `chore/redo-tomes-and-tiers` becomes the starting point for runtime config
  (zod schema + loader, like `upgrades.yaml`) once Act III work begins.

- Offline/background catch-up for idle actions. Today each tick completes at
  most one cycle and discards leftover progress (`idle-action-manager.ts`,
  `updateIdleActions` and the Research completion). The operator deferred it;
  it needs a cap decision.
- Training momentum (0002 idea): stat training that starts slow and
  compounds while it keeps running. Tuning numbers alone can't produce the
  "start slow, then compound" feel (0002 round 2).
- The first-run level cap is 5 (operator, 2026-12-12). L5 still needs
  content: at 10×, an empty L5 arrives about 17–24 min after adventure
  (0002 round 2).
- HLC mk3: a GitHub App for the cross-repo commits (the tag bump in
  `happy-little-cloud`), replacing the expiring `HLC_GITHUB_TOKEN` PAT. Set up
  once mk3 is in place. Pulls stay credential-free, as on mk2.
- Cloud saves / backend (needs a design doc; backy-boi archived until then).
- Acts II–III: retreats, knowledge, achievements, quests, Tomes of Magic.
- Late-game "amnesia" prestige (operator idea, 2026-12-10). You cast an
  incantation that wipes your memory again and scatters the Tomes across
  the world for you to rediscover. Your "wizard cave" keeps the first set
  of Tomes. It is the payoff of the opening amnesia; the previous
  adventurer was you. Needs a design doc. The lore is pending the
  operator's update to STORY.md.

## Parked branches

- `chore/redo-tomes-and-tiers`: the operator's tome/tier 2.0 work. Keep it;
  it's his to merge.
