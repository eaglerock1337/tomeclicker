# AGENTS.md — tomeclicker

Canonical context for any AI agent (Claude Code, Codex, …) working in this repo.
Status and goals: [design/ROADMAP.md](design/ROADMAP.md). Game vision:
[design/OUTLINE.md](design/OUTLINE.md). Story (archival): [design/STORY.md](design/STORY.md).

## Default lead

In Codex, start every main session as [staffy-boi](.claude/agents/staffy-boi.md).
Read that prompt after this file. Own the plan, choose specialists from
§ Team, integrate their work and verify the result. Use
[boi-squad](.agents/skills/boi-squad/SKILL.md) for routing without waiting for
a command. A delegated specialist follows its assigned role and reports to
the lead. Only the lead dispatches.

## What this is

TomeClicker is an open-source incremental RPG for the web by Peter Marks
(EagleRock). It starts as a plain clicker and slowly turns into an RPG
(stats, adventure, equipment), then a prestige loop (retreats, knowledge),
and finally a magic system built on the 50 Tomes of Magic. Each system
teaches the player something, then gets superseded by the next one
("mechanical obsolescence").

The operator is a career sysadmin/SRE and the game's designer. Use precise
technical vocabulary. The **tomes, tiers and story are his creative work**:
agents propose, he decides.

## Stack

- SvelteKit 3 + Svelte 5, with components in runes, except the root
  `src/routes/+page.svelte`, which is still legacy `$:` (design 0011). TypeScript 6, Vite 8, `@sveltejs/adapter-static`. Kit config lives
  in the `sveltekit()` options in `vite.config.js`; imports use
  `#lib/<path>.ts` (Node subpath imports), not `$lib`. Node 22.
- Game data in YAML (`src/lib/config/upgrades.yaml`, `src/lib/data/story-content.yaml`),
  validated with zod in `src/lib/config/config-loader.ts`.
- Vitest + happy-dom. Husky pre-commit, commitlint (Conventional Commits),
  releases by `scripts/release.mjs`: a version and a GitHub release for each merged PR
  ([0032](design/decisions/0032-one-release-per-pr.md)). `npm run release:plan -- <branch>` shows what a branch would release.

## Layout

```
src/lib/game.ts            # Game: top-level state, unlock conditions
src/lib/managers/          # idle-action, save, stats, story, upgrade managers
src/lib/config/            # upgrades.yaml + zod loader
src/lib/constants/game.ts  # typed names for balance.yaml's numbers
src/lib/data/              # story content + loader
src/lib/views/             # one Svelte view per game page
src/lib/components/        # ViewLayout, StoryModal
tests/unit/, tests/helpers/  # Vitest; GameBuilder fixtures in helpers/
design/                    # OUTLINE, STORY, ROADMAP, decisions/, reference/, archive/
design/tomes*.yaml, tiers*.yaml  # operator's tome/tier data. Don't move or reformat.
docs/                      # Pages build output, gitignored. CI builds it. Never commit.
```

## Commands

- `npm run dev`: dev server. `npm run build` / `npm run preview`: static build.
- `npm run validate`: `check` + `lint` + `test:run` + `build`. **This is the done-gate.**
- `npm run format`: Prettier write. `npm run test:coverage`: coverage. It also
  raises the ratchet floors in `vitest.config.ts` (the pre-commit hook runs it
  and stages them).

## Hard rules

1. **`npm run validate` passes before anything is reported done.** Report
   failures verbatim and never skip or weaken a test to get green. _Why:
   CI runs the same checks, and the pre-commit hook will block the commit anyway._
2. **Saves are a contract.** Any change to persisted state ships with a
   versioned migration in `save-manager.ts` and a test that loads an old save.
   _Why: players lose progress otherwise, and that's the one unforgivable bug
   in an idle game._ Until a migration is needed, prefer a code workaround and
   log it in [design/SAVE-MIGRATIONS.md](design/SAVE-MIGRATIONS.md), so the
   workarounds get resolved together in one batched migration. Before game version
   1.0, additive changes are approved in advance (operator, 2026-12-25; the policy is
   in the same file). Converting, renaming or dropping saved data needs his approval.
3. **Balance numbers live in data, not code.** Costs, rates, curves and unlock
   thresholds go in YAML/config and get a design-doc or ROADMAP reference.
   _Why: balance is tuned constantly, and magic numbers scattered through
   managers caused the 0.1.5 churn._
4. **The operator owns story, tomes and tiers.** Agents may draft text or
   numbers for review, but never commit them as final without approval, and
   never edit `design/tomes*.yaml`, `design/tiers*.yaml` or `design/STORY.md`
   unless asked. Tests never pin his story wording or a placeholder's: check
   that text exists and reaches the screen, so he can edit it without
   touching a test.
5. **Operator data is authoritative.** If his playtest report contradicts
   your model of the code, say so and ask for a disambiguating data point.
6. **Never hand-edit `docs/`, `CHANGELOG.md`, or the version in `package.json`.** The last two
   stopped at 0.72.1 (0032): the git tag is the version.
7. **Coverage only ratchets up.** Never lower a floor in `vitest.config.ts` or
   delete tests to get green without operator approval. CI fails a lowered floor
   unless the PR has the `coverage-drop` override label (his to apply). _Why: the operator's quality
   ratchet. Drops are allowed only when he decides to trade coverage for
   progress._

Also: the Husky pre-commit hook runs `git add .`, so it stages _everything_ in
the tree. Keep scratch files out of the repo or in the scratchpad, and check
`git status` before committing.

## Conventions

- Tabs + Prettier config as committed; run `npm run format` rather than hand-formatting.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:` …): they drive releases.
  Commit messages use normal capitalization (0016's lowercase rule is for
  player-facing text only), except that commitlint wants the subject's first
  word lowercase.
- One concern per manager; views stay thin and call into `Game`/managers.
- Player-facing text is lowercase, including zone, enemy and item names used as
  labels (`penn station`). Story,
  Notes, item descriptions and character-voice lines are normal sentences, and
  GitHub, theme names, Tomes, the About credits and abbreviations keep their
  capitals:
  [0016](design/decisions/0016-capitalization.md). UI text has no `!`, uses
  `...` for an ellipsis, and ends messages with a period.
- Comments explain _why_. No speculative abstractions.
- Prior art lives in `design/reference/`. Cite it when borrowing a mechanic
  ("AD-style milestone preview"), and borrow ideas, not assets.

## Workflow

- **Small change**: do it, `npm run validate`, report.
- **Multi-file feature**: plan first, then implement.
- **New mechanic, new tech, or an architectural change**: design doc in
  `design/decisions/` ([README](design/decisions/README.md)) before code.
  For balance work, the doc states the target pacing (time to each milestone).
- **Only the operator merges PRs.** Get a PR green and report it. A merge to
  main cuts a release and deploys to production. Add the `preview` label only
  when he asks.
- **Ask the operator with prompted questions, never a list in chat**
  (operator, 2026-12-31): options to pick, the recommended one first, each
  question clear on its own. This covers approvals and follow-ups at the end
  of a report too. Batch them, in as many rounds as needed.
  - **In the terminal**, keep his hands on the keyboard: prompts for
    everything, however many. For long text answers, a file in
    [design/inbox/](design/inbox/README.md) that he edits in his own editor.
  - **Anywhere else** (web, desktop, phone), more than 8 questions, or
    anything he types a lot into, goes on a fill-in page: a private Claude
    artifact that saves his answers.
  - Without a prompt tool (Codex), a numbered list with lettered options.
- **State lives in docs, not agent definitions**: ROADMAP and design docs.
- The pre-2026 design sprawl (0.1.5 sessions, PROPOSAL, MVP, old agents and
  commands) is in `design/archive/`, as historical reference only.

## Team

Use [boi-squad](.agents/skills/boi-squad/SKILL.md) for team work in Codex
and Claude Code. Each role's prompt lives in `.claude/agents/<role>.md`.
For a named role, read its prompt. Delegate when supported and authorized,
or apply the role in session. Keep implementation slices sequential.
Codex maps the Claude tier using the [dispatch table](.agents/skills/boi-squad/SKILL.md#codex-dispatch).
[design/HANDOFF.md](design/HANDOFF.md) explains how, and holds the working
knowledge and current state a new session needs; read it after this file.

| Role              | Claude tier | Responsibility                                                                                                     |
| ----------------- | ----------- | ------------------------------------------------------------------------------------------------------------------ |
| staffy-boi (lead) | inherit     | Talks with the operator, owns design docs and architecture, decomposes, dispatches, integrates, runs the done-gate |
| gamey-boi         | opus        | Game design and balance math: curves, pacing, consistency with OUTLINE and prior art                               |
| story-boi         | sonnet      | Drafts journal/story text in the operator's voice for his approval                                                 |
| fronty-boi        | sonnet      | Svelte views, components, themes, mobile layout                                                                    |
| buildy-boi        | sonnet      | TypeScript game logic, managers, saves, YAML loaders, with tests                                                   |
| reviewy-boi       | sonnet      | Read-only review of a diff against these rules                                                                     |
| docy-boi          | haiku       | ROADMAP, design-doc index, README upkeep                                                                           |
| learny-boi        | haiku       | Tutor: explains concepts with sources                                                                              |

Shared workflow skills live in `.agents/skills/` (symlinked into
`.claude/skills/`): `boi-squad`, `huddle`, `design-doc`, `second-opinion`, `debrief`, `ideate`, `ponytail`.
`ponytail` (the smallest change that fully works) applies to all code work here. It is copied from
[DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) (MIT, v5.4.0, commit
`c018488`), skill only, without the plugin's hooks. The hard rules above win over it.

## Hosting

- **Preview**: GitHub Pages, deployed by `test-and-deploy-preview.yml` for PRs
  labelled `preview`. This is the testing target for now.
- **Production**: `tomeclicker.marks.dev` on HLC mk2. A release starts `build-and-deploy-prod.yml`
  for its newest version, which pushes the Docker image and commits the new tag to
  `happy-little-cloud`.
  ArgoCD then pulls both without credentials, since the image and repos are
  public. The only secrets are the push side: `DOCKER_TOKEN` and
  `HLC_GITHUB_TOKEN` (working as of 2026-12-12).
  HLC mk3 is expected to pull the same way.

## Related repos

- `happy-little-cloud`: HLC GitOps (ArgoCD app-of-apps, Helm charts, including tomeclicker's).
- `nix-config`: NixOS for workstations and the Pi cluster nodes.
