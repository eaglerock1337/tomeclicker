# Handoff

How a new agent session (Codex, or a fresh Claude Code session) picks up where
the last one stopped. [AGENTS.md](../AGENTS.md) has the rules; this page has
the working knowledge that isn't in the code, and the current state of work.

Update **Where we are** at the end of every session that leaves work in flight.

## Starting a session

1. Read [AGENTS.md](../AGENTS.md), then this page, then
   [ROADMAP.md](ROADMAP.md) and any design doc the current work names.
2. Run `npm ci` before the first commit: without it the Husky hooks are
   inactive and commits skip the pre-commit checks.
3. Check `git status` and `git log --oneline -10` on the branch named below.

## Playing the team roles without subagents

The roles in AGENTS.md § Team are prompts in `.claude/agents/<role>.md`. Claude
Code runs them as subagents; any other agent plays them itself:

- **Act as a role** by reading its file and following it for that piece of
  work. The `model` and `tools` lines in the frontmatter are Claude Code
  settings; ignore them.
- **The lead role is the default.** A session talks to the operator as
  staffy-boi (`.claude/agents/staffy-boi.md`): it owns the design docs,
  splits work into slices, and runs `npm run validate` before calling
  anything done.
- **Slices run one after another**, not in parallel. Commit each slice on its
  own (see Commits below) so a stack can be cut from them.
- **Review before reporting done**: once a slice is built, switch to
  reviewy-boi and read the whole diff against the hard rules (saves, balance
  numbers in YAML, coverage, the operator's text). Fix what it finds.
- **Balance numbers come from gamey-boi** (curves, costs, pacing tables, with
  derivations). **Story text is the operator's**: story-boi only drafts
  options, and placeholders start with `TODO(operator):`.

The workflow skills are in `.agents/skills/<name>/SKILL.md`: `huddle`,
`design-doc`, `ideate`, `debrief`, `second-opinion`. If your agent doesn't
load them as skills, read the file when the operator names one and follow it.
`second-opinion` calls Codex, so from Codex skip it (the skill says so).

## Working with the operator

- **He thinks out loud and adds decisions in bursts.** In design
  conversations, record each answer in the design doc as it comes, but
  commit and push only once he says to.
- **He dictates by voice.** He often swaps "zone" and "area": in the docs a
  **zone** is the big unit (the Subway, NJ Transit; 10 of them) and an
  **area** is one of the 5 steps inside a zone. Dictation also turns "Tomes"
  into "tones", "tombs" or "homes", and "tiers" into "tears". When a numeric
  answer only fits one reading, say which one you took; when both fit, ask.
- **Ask, then build.** He answers numbered question lists well. Put a
  recommendation first in each question.

## Commits, branches and PRs

- Conventional Commits. commitlint wants the subject's first word lowercase
  (an uppercase abbreviation like "AP" as the first word fails too), a header
  of at most 100 characters and body lines of at most 100.
- The pre-commit hook runs check, Prettier, ESLint and the tests with
  coverage, then `git add .`, so it stages **everything** in the tree. Keep
  scratch files outside the repo. To split work into several commits, set the
  other paths aside first (`git stash push -u -m <tag> -- <paths>`).
- **Multi-PR work is a native GitHub stack**, not hand-chained PRs:
  - each branch is built by cherry-picking or rebasing onto the one below it;
    never merge the lower branch into the upper one (stacks need linear
    history);
  - create the stack with the REST API:
    `gh api -X POST repos/eaglerock1337/tomeclicker/stacks -H 'X-GitHub-Api-Version: 2026-03-10' --input <json>`
    with `{"pull_requests": [bottom, …, top]}`; each PR's base is the head
    branch of the PR below it;
  - when the bottom PR merges, GitHub rebases the ones above it on the server:
    fetch before touching an upper branch;
  - the operator merges with rebase-merge, so never add a "Merge branch
    'main'" commit (GitHub's Update branch button does); rebuild the branch
    linearly instead.
- A `preview` label on a PR deploys it to GitHub Pages. Pages serves one
  build per origin, so an older build deployed there can meet a newer save:
  say so before a preview playtest with real saves.

## Tooling gotchas

- `npm run build` (also inside `validate` and the hook) rewrites what a running
  `vite preview` serves, which then hangs on "Loading…". Restart the preview
  after every build before taking screenshots.
- Check layouts at 375px and 1280–1700px wide: the root font size varies with
  window width, so the middle desktop widths are the tightest.
- Legacy-mode (non-runes) Svelte: a template call with no reactive argument
  never re-runs (pass `game`), and `$: if (game) …` re-runs every tick (guard
  on the value actually changing).
- Svelte 5 trims spaces at the edges of an element's content: write
  `{' · '}`, not `<span> · </span>`.
- Svelte `in:`/`transition:` fades unmounted mid-animation under happy-dom
  raise an unhandled `AbortError`; catch `animation.finished` in the test.
- After `npm install <pkg>`, run `npm run check` (it re-runs
  `svelte-kit sync`), or svelte-check can't find `$app/tsconfig`.
- Settings changed with `bind:value` on the shared Config object don't reach
  the root page's `$:` blocks: change config through a handler and reassign it.

## Where we are

_Last updated 2026-12-16._

**In flight: AP upgrades, the Bestiary and the act II interlude** (0018, 0007,
0019, built on gamey-boi's draft `drafts/ap-upgrades-and-bestiary.md`). Four
stacked PRs, bottom first, to merge together:

1. `claude/elegant-brahmagupta-k4nub6-ui-refactor`: the design docs for this
   work, plus `DetailsPanel` and `UpgradeCard` pulled out of the Upgrades page.
2. `claude/elegant-brahmagupta-k4nub6-ap-logic`: the AP grid and scalers, the
   bestiary's defeat tiers and bonus, entry cost by victories, save format 2.5.
3. `claude/elegant-brahmagupta-k4nub6-interlude`: the act II interlude
   (replaces `ch2-adventure-unlock`).
4. `claude/elegant-brahmagupta-k4nub6`: the AP page and the Bestiary tab, and
   this page.

Open after the stack:

- The operator's text still to write (`TODO(operator)`): zone 2's seven
  bestiary stories in `src/lib/config/zones.yaml`, and the shared journal
  entry (`ch2-journal-ap-bestiary`) in `src/lib/data/story-content.yaml`.
  Zone 1's stories and the interlude lines are written.
- AP numbers are provisional, tuned from the operator's playtest. The sim
  can't buy AP upgrades yet (draft §7).
- Retreat isn't wired: `AdventureManager.resetJourney()` exists but nothing
  calls it. When it is, also call `Game.recalculateIdleExpRate()`.
- UX left for later: tap to buy on the AP page buys at once, so on mobile an
  affordable cell's details can't be read first; the mobile story sheet is the
  standard height, so long prose scrolls.
- Later: move the bestiary's stories out of `zones.yaml` into their own
  data file (operator, 2026-12-17; 0007 Open questions).
- Next after this: gear v1 ([0017](decisions/0017-gear-v1.md)).
