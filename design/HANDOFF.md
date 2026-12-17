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

**Just shipped (stack #80, merged as one):** AP upgrades (0018), the Bestiary
(0007), the act II interlude (0019) and save format 2.5, then the operator's
first playtest fixes: the AP grid rebalanced (0018 "Applied, round 4"), an
AD-style AP page, the adventure page's feel pass (0006 §18), locked stats
masked as ???, Bestiary stories in JetBrains Mono, haggling shown as "muscle
memory" (id `haggling` kept for saves), and **zone 2 locked** by
`rules.openZones: 1` in `zones.yaml`.

Start new work on a fresh branch from `main`.

**Next, in order** (each is one slice; play the role named):

1. **Make zone 1 need gear, then unlock zone 2 with gear v1** (gamey-boi
   sizes, buildy-boi builds; [0017](decisions/0017-gear-v1.md)). The
   operator coasted through zone 1 area 3 at stats 16–18 with no gear;
   gear must become necessary as the player progresses. The draft
   [drafts/ap-rebalance-playtest-1.md](drafts/ap-rebalance-playtest-1.md) §3
   has a tougher zone-1 enemy curve, but it ships **with** gear (without it
   the zone-1 boss takes ~11 h). Size zone-1 items to the draft's budget (+k
   to every stat, k = areas cleared). When gear lands, raise or remove
   `openZones`. 0017's open questions need the operator first.
2. **Fight speed** (gamey-boi, then buildy-boi and fronty-boi; 0006 §18):
   the blow-by-blow is far too fast. Slow it down, then let agility and AP
   and KP upgrades speed it up (AP upgrades need a speed effect key). This
   changes run length and AP per hour, so size it with gamey-boi first.
3. **Teach the sim to buy AP upgrades** (buildy-boi; draft
   ap-upgrades-and-bestiary §7), then have gamey-boi check zone-1 pacing
   (1–2 h target) against the rebalanced grid. Round 4's numbers are
   unsimulated.

Also open:

- **AP is evolutionary, KP revolutionary** (operator): AP cells give small
  steady gains, KP the big jumps. Keep new AP cells small.
- The Bestiary stories use JetBrains Mono as a trial; confirm with the
  operator after he plays.
- Zone 2's seven bestiary stories (`zones.yaml`) are still `TODO(operator)`;
  they wait until zone 2 opens.
- Players who already reached zone 2 keep their progress there, but can't
  start a zone-2 run while the lock is on. A run already going finishes;
  with auto-retry on it then stops as 'unaffordable', which is the wrong
  label. Fix that if it matters before gear ships.
- Enemy lines in fights: later, their own design doc (0006 §18): said only
  occasionally, a few times a fight at most.
- Library action names stay as they are; they allude to their stat.
- Retreat isn't wired: `AdventureManager.resetJourney()` exists but nothing
  calls it. When it is, also call `Game.recalculateIdleExpRate()`.
- Comments in `adventure.svelte` and `game.ts` still call auto-retry "0018
  A1"; it now sits in supplies row 3.
- Later: move the bestiary's stories out of `zones.yaml` into their own data
  file (0007 Open questions).
