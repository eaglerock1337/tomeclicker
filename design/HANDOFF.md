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

## Playing the team roles without subagents

The roles in AGENTS.md § Team are prompts in `.claude/agents/<role>.md`. Claude
Code runs them as subagents; any other agent plays them itself:

- **Act as a role** by reading its file and following it for that piece of work.
  The `model` and `tools` lines in the frontmatter are Claude Code settings;
  ignore them.
- **The lead role is the default.** A session talks to the operator as staffy-boi
  (`.claude/agents/staffy-boi.md`): it owns the design docs, splits work into
  slices, and runs `npm run validate` before calling anything done.
- **Slices run one after another**, not in parallel. Commit each slice on its own
  (see Commits below) so a stack can be cut from them.
- **Review before reporting done:** switch to reviewy-boi and read the whole diff
  against the hard rules (saves, balance numbers in YAML, coverage, the
  operator's text). Fix what it finds.
- **Balance numbers come from gamey-boi** (curves, costs, pacing tables, with
  derivations). **Story text is the operator's:** story-boi only drafts options,
  and placeholders start with `TODO(operator):`.

The workflow skills are in `.agents/skills/<name>/SKILL.md`: `huddle`,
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
- **Never `pkill -f <pattern>` when the pattern also appears in your own shell
  command**: it matches and kills the shell. Stop dev servers by PID, and include
  the node child process.

## Where we are

_Last updated 2026-12-19._

**Stack [#83](https://github.com/eaglerock1337/tomeclicker/pull/83)** is fully
merged: docs #81, slice 1 #82 (0.23.0), slice 2 #84, slice 3 #86 and the docs
condense #87 (by 0.25.0). Open: the status-line setting PR (branch
`claude/peaceful-keller-uk6cj1-status-setting`, off `main`). Multi-PR work goes
in a native GitHub stack, each PR built linearly on the one below (no
merge-ups). Delivered so far:

- **Gear design** recorded in [0006](decisions/0006-combat-ap-equipment.md) §19
  (15-item tier sets, main- and off-hand slots, trinket drops, 1 amulet + 2 rings
  \+ 2 charms to start, specials with multipliers that add within gear, the
  5-armor set bonus scaled by the lowest level, a gear page with the full fight
  pane), with pointers in 0006 §6, §8a and [0017](decisions/0017-gear-v1.md).
- **[0020](decisions/0020-ui-consistency-pass.md), the app-wide UI pass** (Draft),
  from a fronty-boi huddle with the operator's answers.
- **0020 slice 1** (`6d11314`, 0.23.0): page width tiers (`width` prop on
  `ViewLayout`, CSS variables in `app.css`) and one shared number formatter
  (`formatValue` / `formatRate` in `utils/format.ts`; 3 decimals once condensed;
  `narrow` forces the short suffix in tight pills).
- **Follow-ups to slice 1** (operator, 2026-12-19): `MAX_LEVEL_LABEL` is lowercase
  "max level"; the journal uses the text tier **on trial** (it was 66rem on
  desktop; revert if he dislikes it); the "level:" colon stays.
- **0020 slice 2** (#84): the `--font-data` token for every number and stat (0020
  §5).
- **0020 slice 3** (#86): the header's running-action line
  (`Game.runningActionSummary()`; 0020 §2), responsive per the operator: phones
  show "5/12" and both HPs, 768px+ the enemy name and a labelled percent,
  1024px+ the area at the EXP row's size, centered, with a full
  width blue bar flush on the EXP bar.
- **Status-line setting**
  ([#88](https://github.com/eaglerock1337/tomeclicker/pull/88), open, validate
  green): Settings "status line: everywhere / not on adventure / off"
  (`Config.statusLine`, default `not-adventure`, in `tomeclicker_config`, not
  the save). Also drops "won n" from the line (`RunningActionSummary.won` is
  gone; "fight n of m" implies it). Waits on the operator's merge.
- **Stray remote branch `status-setting`**: pushed by mistake, same commit as
  #88. Delete it only with the operator's OK.
- **Defeat stops the run** (checked 2026-12-19, operator asked): any lost fight
  is a death; `finish()` ends the run with no recover and no repeat. If he
  reports a run continuing after a loss, ask what the header showed.

**Next, in order** (each is one slice; play the role named):

0. **Long haul rework** (waits on the operator's answers below), then buildy-boi.
   Operator, 2026-12-19: the full recover skip is too strong; he wants several
   purchases totalling a 50% shorter recover on a won, repeating run. gamey-boi
   proposes: 2 levels × 25%, additive, costs `[400, 800]`, effect
   `recoverCutAdd: 0.25` (zod `positive.max(1)`, replaces `skipRecoverOnRetry`
   in `config-loader.ts`); in `AdventureManager.skipsRecover`/`advance`, jump
   `elapsed = max(elapsed, fightsEnd + cut × recoverSeconds)` instead of to
   `totalSeconds`; description "with auto-retry on, a won run's recover phase
   is 25% shorter a level." Worth +13% runs/h at capped z1/a1 (skip: +32%),
   +4.5% at z1/a5 (skip: +9%). Existing level 1 stays valid (= 25%); no
   migration. Tests to change: `tests/unit/ap-upgrades.test.ts` ~471 (now
   "cuts 25% a level") and ~488 (the unaffordable case). Record the answer in 0018. **Open, ask him:** (a) approve the numbers; (b) no AP refund for
   current owners (recommended; resets at retreat); (c) drop the "next entry
   affordable" check, keep "repeat on" (recommended); (d) quick march (active
   row 4, halves a phase per click, ~+88% runs/h at 5 clicks/s) is now much
   stronger than long haul: nerf it too? (e) where long haul felt too strong
   (area, stats) to confirm 50% fixes it.
1. **0020 slice 4: Settings as grouped cards** (display, save, gameplay, danger).
2. **0020 slice 5: the Adventure page's three logs:** combat log (the fight log),
   journey log (today's "past runs" renamed), session log (in memory only, since
   the window opened; no save change).
3. **0020 slice 6: Retreat as a locked teaser**, reusing the Adventure page's
   locked-state pattern. Waits on the operator's text (story-boi drafted tone
   options; he writes it).
4. **Gear sizing** (gamey-boi, 0006 §19 open items): specials per item per tier
   and their sizes, what the armor set bonus boosts, then teach the sim gear. Then
   gear v1 for zone 1 (0017), which also unlocks zone 2 (`rules.openZones` in
   `zones.yaml`).
5. **0020 slice 7: Statistics links to the Gear breakdown**, once Gear exists.
6. **Fight speed** (gamey-boi first; 0006 §18): the blow-by-blow is far too fast;
   agility and AP/KP upgrades speed it up later.
7. **Teach the sim to buy AP upgrades** (buildy-boi; draft
   [ap-upgrades-and-bestiary](drafts/ap-upgrades-and-bestiary.md) §7), then check
   zone-1 pacing (1–2 h).

Also open:

- **AP is evolutionary, KP revolutionary** (operator): AP cells give small steady
  gains, KP the big jumps. Keep new AP cells small.
- The Bestiary stories use JetBrains Mono as a trial; confirm with the operator
  after he plays.
- Zone 2's seven bestiary stories (`zones.yaml`) are still `TODO(operator)`; they
  wait until zone 2 opens.
- Players who already reached zone 2 keep their progress there, but can't start a
  zone-2 run while the lock is on. A run already going finishes; with auto-retry
  on it then stops as 'unaffordable', which is the wrong label. Fix that if it
  matters before gear ships.
- Enemy lines in fights: later, their own design doc (0006 §18): said only
  occasionally, a few times a fight at most.
- Library action names stay as they are; they allude to their stat.
- Retreat isn't wired: `AdventureManager.resetJourney()` exists but nothing calls
  it. When it is, also call `Game.recalculateIdleExpRate()`.
- Comments in `adventure.svelte` and `game.ts` still call auto-retry "0018 A1"; it
  now sits in supplies row 3.
- Later: move the bestiary's stories out of `zones.yaml` into their own data file
  (0007 Open questions).
