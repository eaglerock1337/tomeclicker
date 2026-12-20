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
- **Subagent worktrees are created from `main`**, not from your branch. To base
  one on the stack tip, run `git checkout -B <name> <sha>` inside it first.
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

Release 0.38.0 includes the [timing trial](decisions/0022-ui-and-fight-speed.md)
and save 2.6. Existing runs retain the old timing. Keep newer saves separate
from older previews.

[PR #108](https://github.com/eaglerock1337/tomeclicker/pull/108)
shipped in 0.39.0 (`550a186`) and adds AP spending and recovery to the
simulator. The `persona` label ran Balance sim successfully. It works
independently of `preview`. Reproduce the [paired comparison](decisions/0022-ui-and-fight-speed.md#ap-spending-trial)
with `ADVENTURE_SEEDS=12 npm run sim -- adventure`.

**[Gear PR #111](https://github.com/eaglerock1337/tomeclicker/pull/111)** shipped in 0.40.0 after docs PR #110. The first
slice covers zone 1 regular pickups, save 2.7, loadout and combat. Run
`npm run sim -- gear` for the fixed-stat comparison. Next, model acquisition,
ordinary drops, chests and item EXP before opening zone 2. Boss jewelry
remains separate. The release uses 15% stronger zone 1 enemies. See [test saves](../playtest/gear/README.md).

**Damage and offhands ([0023](decisions/0023-damage-and-offhands.md)).**
Codex's trial doc merged to main (`3ebb236`); its trial scripts stayed
outside Git. On 2026-12-20 the operator settled the design in 0023's
"Operator answers" and three ideate rounds (branch
`claude/peaceful-dijkstra-6jh8w7`, docs only): build first and balance
once; weapon kinds set range (±7/14/28%) and speed, heavy pairs with a
shield and light with an offhand weapon; surplus-action follow-up hits
(Agility chance, Strength damage); parry 20% for 35%; shield 10% deflect,
else 50% block 25%; enemy traits and range follow their drop; an optional
saved-run rules field (no version bump); a reach tag for later distance
play. Next, as a native PR stack merged together at the end (one release):

1. Done: gamey-boi's [numbers draft](drafts/0023-numbers.md) (proposal),
   reviewed by the operator in 0023 "Review of gamey-boi's numbers".
   Approval of the draft's values is pending a debrief. Kind names are
   owed by the operator.
2. buildy-boi slices, each effect a YAML knob that turns off at 0, legacy
   rules bit-identical: damage range; offhand and shield rolls; the 0023
   sim on the real code (its own PR); kinds,
   gear ratio fix, slot resolution, saved-run field and estimate cache key.
3. fronty-boi: range line in the fight pane, follow-up rows and defense
   suffixes in the log, checked at 375px.
4. Balance pass on the sim with the knob-at-0 comparison committed, enemy
   curves as their own commit; then a Pages preview. Then item EXP, drops
   and chests.

The [Zone 1 worksheet](drafts/zone-1-gear.yaml) is for editing names and
swapping drop assignments independently of the game and tests. The
[deferred UI list](ROADMAP.md#deferred-ui-work-from-the-gear-playtest)
includes the unresolved Adventure unlock and Retreat screens.

**Playtest.** Follow the [roadmap](ROADMAP.md) and
[Gear notes](decisions/0017-gear-v1.md#first-run-difficulty). Keep recovery
unchanged pending a harder playtest. During playtests check the header, logs and
Bestiary sheet at 375px, AP contrast in light mode and finished-run labels.

### Integration notes

- Keep zone 2 progress on old saves. A pre-existing run can finish while the
  zone is closed, then auto-retry can report “unaffordable” for a locked area.
- When wiring retreat, decide how to handle defeat recovery before calling
  `AdventureManager.resetJourney()`. Recalculate idle EXP after the reset.
- Bestiary review follow-ups include catalog rebuilds on ticks, the shared
  1024px breakpoint and phone coverage for the safe-return read hint.
- Leave the stray remote `status-setting` branch alone without operator approval.
