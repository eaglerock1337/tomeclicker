# Roadmap

Single source of project status. Vision: [OUTLINE.md](OUTLINE.md). Decisions:
[decisions/](decisions/README.md).

## Current state (2026-12-10)

- v0.3.0 (2025-11-10) is live on the Pages preview. Act I runs through level ~3–4:
  practice, upgrades, study (ruminate/training), meditation, the adventure
  gate, journal/story, stats, and about.
- The repo was idle for ~13 months. Dependencies and CI are unverified since then.
- Prod (`tomeclicker.marks.dev`) is on the old marks.dev cluster with expired
  deploy credentials, and is **paused** until the move to the new HLC cluster.
- The agent workflow was reset per [0001](decisions/0001-agent-workflow.md).

## Next

1. **Health pass** (no design doc needed):
   - update dependencies and check CI is green
   - make the prod workflows manual-only while credentials are expired
   - delete 7 stale branches (operator-approved 2026-12-10; must be run by the operator)
   - drop `@anthropic-ai/claude-code` from runtime `dependencies`
2. **[0002](decisions/0002-act-1-progression.md) Act I canonical curve.** Reconcile
   the sources and move the numbers to YAML.
3. **0003 Headless balance simulator.** `npm run sim` reports time to each
   milestone, so pacing targets become tests.
4. **0004 Svelte 5 runes migration.** Decide whether it comes before or after the next big views.
5. **0005 Adventure and combat v1 → 0006 Equipment → 0007 Retreat / Knowledge.**
6. **Big numbers.** Decide when plain JS numbers stop being enough (see
   AD's break_infinity.js in [reference](reference/antimatter-dimensions.md)).

## Later

- Hosting interim: deploy `main` to GitHub Pages too, while PRs labelled
  `preview` keep deploying their own builds (shape TBD). Only needed if the new
  cluster slips.
- Tomes and tiers as game data: the operator's YAML on
  `chore/redo-tomes-and-tiers` becomes the starting point for runtime config
  (zod schema + loader, like `upgrades.yaml`) once Act III work begins.

- Prod deploy on the new HLC cluster (happy-little-cloud; credentials refreshed there).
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
