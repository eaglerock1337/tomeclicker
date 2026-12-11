# Roadmap

Single source of project status. Vision: [OUTLINE.md](OUTLINE.md). Decisions:
[decisions/](decisions/README.md).

## Current state (2026-12-10)

- v0.3.0 (2025-11-10) is live on the Pages preview. Act I runs through level ~3–4:
  practice, upgrades, study (ruminate/training), meditation, the adventure
  gate, journal/story, stats, and about.
- The repo was idle for ~13 months. Dependencies and CI are unverified since then.
- Prod (`tomeclicker.marks.dev`) runs on HLC mk2. The `HLC_GITHUB_TOKEN`
  was regenerated on 2026-12-11; the next release is the first end-to-end
  test of the prod deploy.
- The agent workflow was reset per [0001](decisions/0001-agent-workflow.md).
- Pages (`tomeclicker-dev.marks.dev`) now deploys `main` unless an open PR
  has the `preview` label (see DEPLOYMENT.md). This takes effect once the
  workflow change reaches `main`.
- 0.4.0 round in progress on `claude/nice-hypatia-mysp9t`, per
  [0002](decisions/0002-act-1-progression.md):
  - Research fixes
  - Breakthrough and Settled Mind
  - 20 stat EXP per session
  - the upgrades page style pass with tap-to-buy

## Next

1. **Health pass** (no design doc needed):
   - update dependencies and check CI is green
   - delete 7 stale branches (operator-approved 2026-12-10; must be run by the operator)
   - drop `@anthropic-ai/claude-code` from runtime `dependencies`
2. **[0002](decisions/0002-act-1-progression.md) Act I canonical curve.** Reconcile
   the sources and move the numbers to YAML.
3. **0003 Headless balance simulator.** `npm run sim` reports time to each
   milestone, so pacing targets become tests.
4. **0004 Svelte 5 runes migration.** Decide whether it comes before or after the next big views.
5. **0005 Adventure and combat v1 → 0006 Equipment → 0007 Retreat / Knowledge.**
6. **Save migration machinery (with the first save migration, before 1.0).**
   There is no versioned migration pipeline today. Workarounds are logged in
   [SAVE-MIGRATIONS.md](SAVE-MIGRATIONS.md) and get cleared together in
   that first migration. Scope:
   - a schema version
   - ordered `vN → vN+1` steps, each with a fixture-save test
   - a backup of the pre-migration save in localStorage, so a failed
     migration can roll back

   It ships in a minor release (operator, 2026-12-11), and running it pre-1.0
   proves the path on real player saves.

7. **Big numbers.** Decide when plain JS numbers stop being enough (see
   AD's break_infinity.js in [reference](reference/antimatter-dimensions.md)).

## Later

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
- The first-run level cap needs a decision: at 10×, an empty L5 arrives
  about 17–24 min after adventure (0002 round 2).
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
