# Handoff

How a new agent session (Codex, or a fresh Claude Code session) picks up where
the last one stopped. [AGENTS.md](../AGENTS.md) has the rules; this page has the
working knowledge that isn't in the code, and the current state of work.

Keep **Where we are** current **with every commit that changes the plan or the
state of work**, not only at the end of a session: the operator wants Codex (or
a fresh session) able to take over at any point (operator, 2026-12-19). It names
the branch, what's committed, what's in flight, and the next slices in order.

## Starting a session

1. Read [AGENTS.md](../AGENTS.md), then this page, then [ROADMAP.md](ROADMAP.md)
   and any design doc the current work names.
2. Run `npm ci` before the first commit: without it the Husky hooks are inactive
   and commits skip the pre-commit checks.
3. Check `git status` and `git log --oneline -10` on the branch named below.

## Using boi-squad

Codex starts as staffy-boi and routes work automatically. To request a
specific role, use `$boi-squad` in Codex or `/boi-squad` in Claude Code. If skill discovery
is unavailable, read [the skill](../.agents/skills/boi-squad/SKILL.md)
directly. The lead uses the prompts in `.claude/agents/<role>.md` for
delegated work when supported and authorized, or applies them in session.

- **Act as a role** by reading its file and following it for that piece of work.
  In-session roles keep the current model. Only for delegated Codex
  specialists, translate the role’s model tier using the
  [dispatch table](../.agents/skills/boi-squad/SKILL.md#codex-dispatch).
  Use the host’s tools within the role’s boundaries.
- **The lead role is the default.** A session talks to the operator as staffy-boi
  (`.claude/agents/staffy-boi.md`): it owns the design docs, splits work into
  slices, and runs `npm run validate` before calling anything done.
- **Slices run one after another**, not in parallel. Commit each slice on its own
  (see Commits below) so a stack can be cut from them.
- **Review before reporting done:** use reviewy-boi to check the whole diff
  against the hard rules (saves, balance numbers in YAML, coverage, the
  operator's text). Fix what it finds.
- **Balance numbers come from gamey-boi** (curves, costs, pacing tables, with
  derivations). **Story text is the operator's:** story-boi only drafts options,
  and placeholders start with `TODO(operator):`.

The workflow skills are in `.agents/skills/<name>/SKILL.md`: `boi-squad`, `huddle`,
`design-doc`, `ideate`, `debrief`, `second-opinion`. If your agent doesn't load
them as skills, read the file when the operator names one and follow it.
`second-opinion` calls Codex, so from Codex skip it (the skill says so).

## Working with the operator

- **He thinks out loud and adds decisions in bursts.** In design conversations,
  record each answer in the design doc as it comes, but commit and push only once
  he says to.
- **He dictates by voice.** He often swaps "zone" and "area": in the docs a
  **zone** is the big unit (the Subway, NJ Transit; 10 of them) and an **area**
  is one of the 5 steps inside a zone. Dictation also turns "Tomes" into "tones",
  "tombs" or "homes", and "tiers" into "tears". When a numeric answer only fits
  one reading, say which one you took; when both fit, ask.
- **Ask, then build.** He answers numbered question lists well. Put a
  recommendation first in each question.

## Commits, branches and PRs

- Conventional Commits. commitlint wants the subject's first word lowercase (an
  uppercase abbreviation like "AP" as the first word fails too), a header of at
  most 100 characters and body lines of at most 100.
- The pre-commit hook runs check, Prettier, ESLint and the tests with coverage,
  then `git add .`, so it stages **everything** in the tree. Keep scratch files
  outside the repo. To split work into several commits, set the other paths aside
  first (`git stash push -u -m <tag> -- <paths>`).
- **Multi-PR work is a native GitHub stack**, not hand-chained PRs:
  - each branch is built by cherry-picking or rebasing onto the one below it;
    never merge the lower branch into the upper one (stacks need linear history);
  - create the stack with the REST API:
    `gh api -X POST repos/eaglerock1337/tomeclicker/stacks -H 'X-GitHub-Api-Version: 2026-03-10' --input <json>`
    with `{"pull_requests": [bottom, …, top]}`; each PR's base is the head branch
    of the PR below it;
  - when the bottom PR merges, GitHub rebases the ones above it on the server:
    fetch before touching an upper branch;
  - the operator merges with rebase-merge, so never add a "Merge branch 'main'"
    commit (GitHub's Update branch button does); rebuild the branch linearly
    instead.
- **Only the operator merges PRs** (operator, 2026-12-22): get a PR green and
  report it; never merge, since a merge to main releases to production. Add the
  `preview` label only when he asks.
- A `preview` label on a PR deploys it to GitHub Pages. Pages serves one build
  per origin, so an older build deployed there can meet a newer save: say so
  before a preview playtest with real saves.

## Tooling gotchas

- `npm run build` (also inside `validate` and the hook) rewrites what a running
  `vite preview` serves, which then hangs on "Loading…". Restart the preview
  after every build before taking screenshots.
- Check layouts at 375px and 1280–1700px wide: the root font size varies with
  window width, so the middle desktop widths are the tightest.
- Legacy-mode (non-runes) Svelte: a template call with no reactive argument never
  re-runs (pass `game`), and `$: if (game) …` re-runs every tick (guard on the
  value actually changing).
- Svelte 5 trims spaces at the edges of an element's content: write `{' · '}`,
  not `<span> · </span>`.
- Svelte `in:`/`transition:` fades unmounted mid-animation under happy-dom raise
  an unhandled `AbortError`; catch `animation.finished` in the test.
- After `npm install <pkg>`, run `npm run check` (it re-runs `svelte-kit sync`),
  or svelte-check can't find `$app/tsconfig`.
- Settings changed with `bind:value` on the shared Config object don't reach the
  root page's `$:` blocks: change config through a handler and reassign it.
- **Subagent worktrees start on an old base.** The agent must run
  `git checkout -B <branch> origin/<branch>` first. Agents without a shell
  (docy-boi) can't do that, so run them in the main checkout, with no other
  agent editing the same files.
- **Stale preview:** Pages serves the HTML with `cache-control: max-age=600`,
  so a new preview can take several hard refreshes to show. When the operator
  reports a playtest result, believe it and investigate yourself (deploy log,
  the bundle on the live site, Playwright against tomeclicker-dev.marks.dev)
  rather than asking him to re-check.
- **Stacked PRs can't be merged with `PUT …/pulls/{n}/merge`.** It returns 403
  and points to `merge-async`. `POST …/stacks/{n}/unstack` dissolves a stack.
  Merging is the operator's anyway.
- **A worktree's branch can't be rebased from the main checkout**: remove the
  worktree first (`git worktree remove --force <path>`).
- **After amending a lower stack branch, rebase the upper ones with
  `--onto`**: a plain `git rebase <lower>` replays the old, pre-amend commit and
  conflicts.
- happy-dom's `matchMedia` reports a match for every query: tests of
  width-dependent defaults must stub it (see `stubWidth` in
  `adventure-view.test.ts`).
- `[hidden]` loses to any `display:` rule on the same element; add
  `.x[hidden] { display: none; }` when a component hides a flex or grid box.
- **Never `pkill -f <pattern>` when the pattern also appears in your own shell
  command**: it matches and kills the shell. Stop dev servers by PID, and include
  the node child process.

## Where we are

**Now (2026-12-25, after v0.49.0).** The operator is merging the last of stack 141, bottom to
top. None changes the save format (2.11):

1. #146 `claude/auto-farm`: training's fourth AP upgrade ([0018](decisions/0018-ap-upgrades.md)).
2. #147 `claude/enemy-levels`: level = area number in New York, `rules: 2` on new runs
   ([0006 §8c](decisions/0006-combat-ap-equipment.md)).
3. #148 `claude/swap-mastery-names`: on screen, item mastery reads "expertise" and the slot
   bonus "mastery". The code, saves and older docs keep the old names
   ([0024](decisions/0024-arsenal-and-item-mastery.md), top).

The debrief's docs are on `claude/pensive-lovelace-txhj5k`, on top of #148, with no PR yet.

**Another thread is open:** `claude/epic-bohr-graa9c` (docs only, no PR) holds the operator's item
names, the pizza charms, always-active charms that survive a retreat, new hand item droppers, and
zones 3 and 4. It adds 0024 §6 and changes the inbox, so read it before touching items, charms or
names. It predates the names swap and enemy levels. Don't edit it from another session.

**Next, in order** ([ROADMAP](ROADMAP.md) §4 and §5 have the full lists):

1. **Knowledge points** (0012 §31, slice 2): built, draft #139 on `claude/0012-knowledge`, save
   2.12, on top of the debrief's docs. Its KP bonuses are set D, resized by
   gamey-boi after enemy levels ([numbers](drafts/0012-first-retreat-numbers.md) §9). **Hold it until slices 3 and 4 are ready**: alone, it pays bonuses
   with no page.
2. **[Mockup](mockups/README.md)** of slice 4's retreat and knowledge pages: made and
   reviewed. Knowledge gets its own upgrade page after AP upgrades; its name is his.
3. **The retreat itself** (slice 3): raise `retreatCount` and `knowledge.earned` together, call
   `applyPlanned`, and keep the retreat page reachable below the new level cap. Then slice 4. Slices 2 to 4 are released together.
4. **Zone 2**: levels, items, then opening it. Its enemy 1 must not drop the heavy weapon
   ([kit](drafts/0024-item-kit.md) §2.3).

**Waiting on the operator:** whether later runs get harder areas (0006 §8c) and the item names
(the thread above). Runs from before 0023 finish under the old rules (operator, 2026-12-25).

**Known and left open:** the last area's hint says to beat the boss once it is beaten, export
doesn't check its clipboard copy, an off-hand either-hand weapon shows its full attack though half
counts, unknown story triggers only warn, pinch zoom is off, and reopening the game pays
nothing for the time away until offline progress is designed.

**Sims:** `gear-progression` (drops to zone 2), `retreat` (runs 1 to 3 with KP), `arrivals` (win
chance as each area opens), `adventure`, `gear` and `offhand`. Pacing with everything in the
stack, active / passive hours from the adventure unlock: boss 5.0 / 6.0, first retreat 6.1 / 7.1.

### Integration notes

- Keep zone 2 progress on old saves. A pre-existing run can finish while the
  zone is closed, then auto-retry can report “unaffordable” for a locked area.
- The [zone 1 worksheet](drafts/zone-1-gear.yaml) is for editing names and swapping drops
  without touching the game or its tests.
- Test saves for playtests are in [playtest/gear](../playtest/gear/README.md).
- When wiring retreat, decide how to handle defeat recovery before calling
  `AdventureManager.resetJourney()`. Recalculate idle EXP after the reset.
- Bestiary review follow-ups include catalog rebuilds on ticks, the shared
  1024px breakpoint and phone coverage for the safe-return read hint.
- Leave the stray remote `status-setting` branch alone without operator approval.
