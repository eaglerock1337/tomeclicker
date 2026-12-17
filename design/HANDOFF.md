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

_Last updated 2026-12-17._

**In flight: AP upgrades, the Bestiary and the act II interlude** (0018, 0007,
0019). Stack #80, four PRs to merge together, bottom first: #76
`…-ui-refactor`, #77 `…-ap-logic`, #78 `…-interlude`, #79
`claude/elegant-brahmagupta-k4nub6` (the pages; `preview` label). Branch names
start `claude/elegant-brahmagupta-k4nub6`. **Don't merge yet**: the operator's
playtest (0006 §18, 0018 round 4) found the balance off. New work goes on top
of #79 unless it fixes a lower PR.

**Next, in order** (each is one slice; play the role named):

1. **Rebalance the AP grid** (gamey-boi sizes, buildy-boi builds): apply
   [drafts/ap-rebalance-playtest-1.md](drafts/ap-rebalance-playtest-1.md) §2
   with the operator's round-4 answers in 0018: AP gains are small and steady
   ("evolutionary"); auto-retry stays a cell at about 600 AP, low enough in its
   column that it doesn't gate the rest of supplies; Shortcuts at about 500 +
   1,500 AP at the foot of supplies; hard lessons ×2 at max, seasoned ×1.5,
   zone-1 kill stat EXP ×1.5; area 5's victory scaling eased (the stats-25
   gate stays). Open, use the draft's recommendation unless the operator
   says otherwise: field guide in training row 4 (Q6). YAML only where
   possible; `ap-upgrades.yaml`, `zones.yaml`, `adventure.yaml`.
2. **Adventure page feel** (fronty-boi, 0006 §18): all numbers and helper
   text in JetBrains Mono; no unspent AP and no chest wording on the page;
   "this run: X AP so far" at the top (potential, paid at a safe end); no AP
   per kill in the fight log; each area tile shows a rough AP estimate for a
   full run; a separate "past runs" section with the last few runs and their
   result; blows much slower, speeding up with agility (and later AP/KP
   upgrades, which need a speed effect key). Show the operator screenshots
   before pushing.
3. **Bestiary story font**: Lato is wrong for the prose. Show the operator
   one story in a book serif (EB Garamond or Lora), Caveat and JetBrains Mono;
   he picks.
4. **Merge the stack** once he's happy with a preview.
5. **Gear v1** ([0017](decisions/0017-gear-v1.md)): the tougher zone-1
   enemies from the draft's §3 ship with gear, not before (the boss would take
   ~11 h gearless). Size zone-1 items to the draft's budget (+k to every stat,
   k = areas cleared).

Also open:

- **Zone 2 shouldn't be reachable without gear** (operator, 2026-12-17). Its
  stories can wait. Until gear v1 ships, the zone-1 boss should stop a gearless
  player; the draft's §3 enemy curve does that but ships with gear (or gate
  zone 2 behind gear in the meantime).
- The Bestiary stories use JetBrains Mono as a trial (operator's pick,
  2026-12-17); confirm after he plays with it.
- Haggling is shown as "free transfer" (id unchanged, so saves keep it).

- The operator's text: zone 2's seven bestiary stories (`zones.yaml`) and the
  shared journal entry `ch2-journal-ap-bestiary` (`story-content.yaml`).
- Enemy lines in fights: later, their own design doc (0006 §18).
- Library action names ("study kinetics"…) hint at a locked stat; whether to
  mask them is undecided.
- Retreat isn't wired: `AdventureManager.resetJourney()` exists but nothing
  calls it. When it is, also call `Game.recalculateIdleExpRate()`.
- The sim can't buy AP upgrades yet (draft ap-upgrades-and-bestiary §7);
  gamey-boi's rebalance used a scratch model instead.
- Later: move the bestiary's stories out of `zones.yaml` into their own data
  file (0007 Open questions).
