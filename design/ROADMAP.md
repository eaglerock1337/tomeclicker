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
   the Pages preview.
3. **[0004](decisions/0004-notes-page.md) Notes (help page)**, Accepted; next is the skeleton. The
   character's own notes: snarky but useful, Grimoire-style topics revealed
   as systems unlock. The operator writes the text. It covers press-and-hold
   (0003 keeps it out of the story).
4. **[0002](decisions/0002-act-1-progression.md) Act I canonical curve.** Reconcile
   the sources and move the numbers to YAML.
5. **Headless balance simulator** (design doc). `npm run sim` reports time to each
   milestone, so pacing targets become tests.
6. **Svelte 5 runes migration** (design doc). Decide whether it comes before or after the next big views.
7. **Adventure and combat v1 → Equipment → Retreat / Knowledge** (a design doc each).
8. **Save migration machinery (with the first save migration, before 1.0).**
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
