# Roadmap

What's next and what's later. Released versions are in
[CHANGELOG.md](../CHANGELOG.md) (semantic-release). Vision: [OUTLINE.md](OUTLINE.md).
Decisions: [decisions/](decisions/README.md).

> **OUTLINE is a snapshot of the original ideas**, and it isn't kept up to
> date (operator, 2026-12-12). Where it disagrees with a design doc, the
> doc wins. Superseded so far:
>
> - KP from AP, a paid respec, and KP gating the Tomes (0012 §4, §9, §24)
> - "one idle action, ever" (0013 §3)
> - first stat max 20 at level 4 (0006 §1: the cap is 5 × level)
> - the focus page becomes the meditation room (0013)

## Next

Order agreed with the operator 2026-12-12: health pass, close 0003, the
simulator design doc, then runes, saves and the simulator, largely in
parallel. Combat numbers come after the simulator.

Done: [0003](decisions/0003-ui-cue-vocabulary.md) UI cues, closed by the
operator 2026-12-12 as good enough. New cue ideas go under Later.

1. **Health pass.** Nearly done (2026-12-12):
   - Done: in-range updates; `@anthropic-ai/claude-code` dropped; stale
     branches deleted (operator); CI and the `Dockerfile` on Node 22 (Node
     20 reached end of life 2026-04-30).
   - Done, majors: Vitest 5 + happy-dom 21; SvelteKit 3 + Vite 8 +
     vite-plugin-svelte 7 + adapter-static 4 + TypeScript 6 (via
     `sv migrate sveltekit-3`: config in `vite.config.js`, `$lib` → `#lib`);
     ESLint 10 flat config; commitlint 21, plugin-yaml 5,
     prettier-plugin-svelte 4, js-yaml 5; semantic-release 25.
   - `npm audit`: 0 advisories in runtime dependencies. 24 remain in the
     semantic-release chain, with no upstream fix yet.
   - Kept on purpose: `lucide-svelte` 0.544. It's deprecated in favour of
     `@lucide/svelte`, which dropped brand icons. The operator wants the
     current small GitHub glyph, not the official logo (2026-12-12).
     Revisit if it gets a security advisory, or vendor that one SVG.
   - Open: TypeScript 7 is blocked by peer ranges (Kit 3 wants ^6,
     typescript-eslint < 6.1).
   - Follow-up: ESLint only checks plain JS today (Svelte and TS files
     were never linted). Turning on typescript-eslint and
     eslint-plugin-svelte will surface new findings.
   - Follow-up: Vitest 4+ measures V8 coverage more strictly, so reported
     lines dropped from 87% to 79% with no test change. The CI coverage
     step doesn't block; the thresholds need a decision.
2. **Simulator design doc**: [0014](decisions/0014-balance-simulator.md),
   Draft, with the operator's answers recorded 2026-12-12. It runs the real
   `Game` under Vitest fake timers with a seeded RNG, and is hosted in
   Vitest and run in CI on a PR label. There are five player models to
   start, built so more can be added. Targets are deferred. The sim work
   moves 0002's constants to YAML. It covers everything in the game today,
   with extension points for adventure.

3. **Gates before the parallel work:**
   - Done: 0009, 0011 and 0014 accepted (operator, 2026-12-12).
   - the operator's checkpoint saves (~L2, L3 studying, L4–5 with
     adventure). They are 0011's performance fixtures and 0009's old-save
     fixtures.
4. **Runes step 0: performance harness and baseline**
   ([0011](decisions/0011-svelte-5-runes.md)). This lands first, because it
   also checks that the saves and sim work doesn't slow the game.
5. **Three parallel tracks**, each in its own worktree. Merges are staggered:
   harness, then saves machinery, then the sim, with runes going view by
   view throughout.
   - **Runes migration** (0011). **Performance is the main constraint**
     (operator, 2026-12-12): an earlier attempt left the game noticeably
     slower. About half the components already use runes.
   - **Saves** ([0009](decisions/0009-save-migrations.md), Accepted):
     save migration machinery, with the first save migration before 1.0.
     There is no versioned migration pipeline today. Workarounds are
     logged in [SAVE-MIGRATIONS.md](SAVE-MIGRATIONS.md) and get cleared
     together in that first migration. Scope: a schema version; ordered
     `vN → vN+1` steps, each with a fixture-save test; a pre-migration
     backup in localStorage, so a failed migration can roll back. It ships
     in a minor release (operator, 2026-12-11). Steps 1–3 (machinery,
     fixtures, failure path) run in parallel. The settings-view UI waits
     until runes has migrated that view. The first breaking migration
     (1.0 → 2.0) needs operator approval and a preview playtest.
   - **Simulator v1** (0014), with 0002's numbers moved to YAML. Its click
     extraction touches `practice.svelte`, so it lands before runes
     migrates Practice.
6. **[0004](decisions/0004-notes-page.md) Notes** after runes, so the new
   view is written in runes from the start. The character's own notes: snarky but useful, Grimoire-style topics revealed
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
7. **Combat numbers** (0006 §9: base stats × masteries × gear), with sim v2.
8. **Adventure and combat v1 → Equipment → Retreat / Knowledge** (a design doc each).
   Ideas roughed in, all Draft, to firm up after the technical cleanup and
   the save migration (item 5):
   - [0005](decisions/0005-adventure-mode.md) world and progression structure
   - [0006](decisions/0006-combat-ap-equipment.md) combat, AP and equipment
   - [0007](decisions/0007-bestiary-and-mastery.md) bestiary and mastery
   - [0008](decisions/0008-quests.md) quests
   - [0012](decisions/0012-retreat-and-knowledge.md) retreat and knowledge
9. **Number display formats.** Decided (operator, 2026-12-12): no
   big-number library. Plain JS doubles hold about 15–16 significant
   digits up to ≈1.8e308 (MDN `Number.MAX_VALUE`), and L20 costs about
   1e57. What's needed is a display setting: suffixes (today's
   `formatCompact`), scientific and engineering notation. A `Config`
   setting, so no save change.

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
- Meditation rework (operator sketch, 2026-12-12), modeled on Progress
  Knight. Meditation becomes idle activities that each level up over time.
  Every retreat carries each activity's **max level reached** forward as a
  bonus (Progress Knight's max-level multiplier), so meditation gets faster
  each run. Source read: [reference](reference/progress-knight.md).
  **Hindsight is the first meditation** (0012 §17): it lowers the
  level-cost growth. Each meditation uses an idle slot and drains EXP
  while it runs; extra idle slots come from retreat milestones (0012 §18).
  Design doc: [0013](decisions/0013-meditation.md).
- Achievements (operator sketch, 2026-12-12): each one grants its own small
  bonus, and some work as mini challenges (do X under constraint Y). They
  come in later, after retreats. AD's achievement rows are the obvious
  prior art.
- Late-game "amnesia" prestige (operator idea, 2026-12-10). You cast an
  incantation that wipes your memory again and scatters the Tomes across
  the world for you to rediscover. Your "wizard cave" keeps the first set
  of Tomes. It is the payoff of the opening amnesia; the previous
  adventurer was you. Needs a design doc. The lore is pending the
  operator's update to STORY.md.

## Parked branches

- `chore/redo-tomes-and-tiers`: the operator's tome/tier 2.0 work. Keep it;
  it's his to merge.
