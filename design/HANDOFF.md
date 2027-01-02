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
`design-doc`, `ideate`, `debrief`, `second-opinion`, `ponytail`. If your agent doesn't load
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
- **When he owes a line of text, prompt him**: ask with 3 short drafts in different tones. He picks one, or answers with his own
  words (operator, 2026-12-30). Read back anything dictation garbled.
- **Ask, then build.** Use prompted questions, not lists in chat. The rule, for the terminal and elsewhere, is in
  [AGENTS.md § Workflow](../AGENTS.md#workflow).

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
  - GitHub links only the last commit of a stacked PR back to it, so the release script finds each PR's end by date and title;
  - merging the top PR lands the whole stack, and each PR still gets its own release ([0032](decisions/0032-one-release-per-pr.md));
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
- **The pre-commit hook doesn't run in a new worktree**: `.husky/_` is gitignored, so it's missing there and commits skip every check
  without a word. Run `npm run prepare` in the worktree (needs `node_modules`), or run `npm run validate` before committing.
- **Never use a bare `git stash` in a worktree**: all worktrees share one stash.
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
- **Playwright with a test save**: put a fixture from `tests/fixtures/saves/` in localStorage as
  `tomeclicker_save_v2`. The fixtures predate the `act2-interlude` story, so add it to
  `story.entryStates` as unlocked and acknowledged, or the adventure page stays on its unlock
  screen. Acknowledge the other stories too: each unread one opens a modal over the page.
- **Screenshots: open the dev server at `/?skip-story`** (operator, 2026-12-29). Story modals cover
  the page and each holds its button back for 3 seconds. The flag drops them as they unlock, and they stay
  unread in the journal. It works in `npm run dev` only: against a build (`vite preview`, the live
  site), click "add to journal" on each until none is left. Look at every shot before reporting it.
- **Cutting a chosen version**: `scripts/release.mjs` takes it from the commits and the last tag. Its `RELEASE_RULES`
  win over the defaults, so `feat!:` or a `BREAKING CHANGE` on a `feat` gives a **minor** release, not 1.0. For 1.0, add
  `{ "breaking": true, "release": "major" }` to `releaseRules`. For 0.100.0, a `v0.99.0` tag on main makes the next `feat`
  release 0.100.0 (the unit test covers the number; not tried live). Pushing a tag by itself deploys nothing.
- happy-dom's `matchMedia` reports a match for every query: tests of
  width-dependent defaults must stub it (see `stubWidth` in
  `adventure-view.test.ts`).
- `[hidden]` loses to any `display:` rule on the same element; add
  `.x[hidden] { display: none; }` when a component hides a flex or grid box.
- **Never `pkill -f <pattern>` when the pattern also appears in your own shell
  command**: it matches and kills the shell. Stop dev servers by PID, and include
  the node child process.

## Where we are

**Now (2026-12-31, 0.83.0).** Everything planned for sharing is live except the help pages. What is left is in the
[roadmap](ROADMAP.md#what-is-left-before-01000), and the operator's half of it is on the [inbox page](inbox/README.md).

**Players' saves are on 3.5.** Nothing before 3.0 needs loading, but every later change must keep 3.x saves working, and a change to
fights must let a run in progress finish under its old rules (`COMBAT_RULES`).

**Merged on 2027-01-01 (#227):** the simulator half of the rebalance. A new sim, `playstyles`, and its results
([0031](decisions/0031-rebalance.md#round-2-ways-to-play-2027-01-01)). It also doubles the difference between slow and fast weapons in both zones, which brings zone 2's boss 2 to 3.5 h later. He is near the first retreat, not in zone 2 yet.

**In PR #228 (2027-01-01):** a defeat now takes 5 times a normal return to recover from, up from 2 ([0021 §6](decisions/0021-adventure-playtest.md#6-balance-trial)). Fast weapons are 20% faster with a weapon in the off hand ([0031](decisions/0031-rebalance.md#fast-weapons-pair-with-an-offhand-weapon-2027-01-01)), and a
locked AP upgrade names the one to buy first. The adventure page's card changes its line in four steps as an area is won ([0029 §2](decisions/0029-ui-pass-before-sharing.md)).

**Merged on 2027-01-01, from his playtest in zone 1:** mastery counts only the items not worn ([0024 §4](decisions/0024-arsenal-and-item-mastery.md)), a retreat EXP
requirement that means something ([0012](decisions/0012-retreat-and-knowledge.md)), life lessons on the AP page ([0018](decisions/0018-ap-upgrades.md#life-lessons-operator-2027-01-01)) and a
goal card in the character's voice ([0029](decisions/0029-ui-pass-before-sharing.md)). His ideas for gear bonuses ([0038](decisions/0038-expertise-and-set-bonuses.md)) and an
intuition page ([0037](decisions/0037-intuition.md)) are written down, not built.

**On `claude/vigilant-franklin-vde285` (2027-01-02), in its own PR:** Practice's click amount follows the number format and counts adventure
bonuses, and the stat rows on the statistics page fit a phone ([0020 §6](decisions/0020-ui-consistency-pass.md)).

**Inbox read on 2027-01-02:** all six act ii help texts are finished, so PR #208 can be completed. He approved two corrections (operator,
2027-01-02): weapons says "Slow weapons do more damage but are less consistent.", and adventure points says "the upgrade before it in its
category". On zone 1's pace so far: "feels fine", but 25 in each stat seems a long goal, so the game might stress that zones are what to
stretch for. The 0.100 stop's judgment calls are still blank.

### Next session starts here

1. **His playtest is under way**, from a hard reset on his phone (2026-12-31). His first save, up to three area wins, is read and his answers are in
   [0031](decisions/0031-rebalance.md#playtest-1-a-new-game-to-three-area-wins-operator-2026-12-31): act I's pace stays. Feedback comes as he plays. When he sends his exported
   save, read it with `npm run play:report -- <file>` ([0036](decisions/0036-play-log.md)) before asking him anything about pace, idle time or
   purchases. Then finish round 2 of the [rebalance](ROADMAP.md#the-rebalance). All of it
   comes before 0.100.0 (operator, 2026-12-31). The simulator half is done: zone 1's pace, KP upgrades and the shield need his save.
2. **Read the inbox page's answers** (how is in the [inbox README](inbox/README.md)). Copy finished help pages to `notes.yaml` as
   `act ii`, with new triggers for the arsenal and weapons pages. Six are needed for 0.100.0, all in PR #208 (operator, 2027-01-01). On its roadmap tab he marks what matters most to him.
3. **Milestones** ([0034](decisions/0034-milestones.md)) 2 to 6 are merged, ahead of 0.100.0, so the rebalance measures with them. Act ii's help pages are in draft PR #208, which waits for all six texts (operator, 2027-01-01).
4. **Then 0.100.0**: remove the code from [ledger #14 and #15](SAVE-MIGRATIONS.md#ledger) and [release](#tooling-gotchas).

**Watch for in his save**: how long level 3 takes and how often nothing was running there. Level 3 is a minor slog of restarting research by
hand on purpose, until [back to the books](decisions/0034-milestones.md) at level 4 (operator). In the sim, 30-minute check-ins reach
adventure about 3 hours later than when the upgrade was sold at level 3 (0034 §6). Those players never learn to start research by hand, so
expect less.

**Don't promise players a length yet.** The sim says 7 to 9.5 hours to the first retreat and 31 to 39 to zone 2's boss, on the fifth
journey. Its marathon comes after that. Wait for his own playtest.

### Waiting on his playtest

- **Zone 1's pace.** He is keeping the slower first run for now (2026-12-27). To get the old pace back, lower zone 1's λ in `zones.yaml`,
  then check zone 2's gate again (`npm run sim -- gear`).
- **Whether the KP upgrades feel too strong.** He pictured more, smaller levels ([0012 §32](decisions/0012-retreat-and-knowledge.md),
  [numbers draft](drafts/0012-first-retreat-numbers.md) §10 and §11). Also whether the third retreat's AP gate drops.
- **How finding items again should work** after a retreat. He agrees with "at least once" for now.
- **The short tile names** (`short` in `gear.yaml` and `jewelry.yaml`): staffy-boi chose some to fit, such as "yanks cap". "police badge" is
  cut off on its tile at 375px or less. It is his wording.
- **The e-bike battery's shock** (12% chance, half the hit) hasn't been through the sim.

Don't change zone 1's balance or convert `+page.svelte` to runes during the playtest. Keep recovery unchanged pending a harder
playtest ([gear notes](decisions/0017-gear-v1.md#first-run-difficulty)). Pinch zoom is off.

### Rulings to keep in mind

- **Enemies rise 1 level a retreat, not 2** (operator, 2026-12-29), because zone 2's draft levels outgrew the player
  ([results](drafts/0024-zone-2-levels.md)). A fifth AP scaler, "fresh perspective", shortens the wait for a level from run 5
  ([0018](decisions/0018-ap-upgrades.md)).
- **KP income** (operator, 2026-12-29): the bonus per KP stays small and players earn more KP over time, like heavenly chips and Time
  Theorems, filling the gap by about retreat 6. He is fine with the [amounts](drafts/0012-run-6-level-wait.md) for now. KP upgrades come in
  tiers, about 50 then 250 KP ([0012 §33](decisions/0012-retreat-and-knowledge.md), [numbers](drafts/0012-kp-tree.md)). Tier 2 waits for
  his answer on its major upgrade (farm one area while pushing another), and comes after sharing.
- **Combat** ([0023](decisions/0023-damage-and-offhands.md), operator, 2026-12-21): the Influencer stays a gear check (about 1% gearless at
  level 5 is fine). The zone 2 gate targets about 10% on arrival ([0031](decisions/0031-rebalance.md)).
- **The ladder** counts full runs, 25 up to 250, and is kept through retreats. Design its special reward with him, as a completionist's
  mastery buff.
- **For the next huddle**: the [long-term shape](ROADMAP.md#long-term-shape-operator-2026-12-27), and "ruminate" as the passive
  meditation's name ([0013 §8](decisions/0013-meditation.md)).
- **Zone 3** is Montclair State University, and the North Face vest is saved for it. He gives names first and descriptions later. gamey-boi
  owes the other charm's abilities in zones 3 and 4.

### Checking balance and layout

**Sims**: `npm run sim -- <name>` with `arrivals` (when each area, boss and retreat comes; 25 s),
`gear-progression` (drops and mastery over time; under a minute), `gear`, `retreat`
(3 min), `playstyles` (restart delays, check-ins, AP order; about 90 s, or split it with `PLAYSTYLES=a,b`), or `adventure` with `ADVENTURE_SEEDS=12`. The long ones run only when named. For a
before and after, run `arrivals` in a worktree of `origin/main` too. `arrivals` and
`retreat` model kept gear and KP. The `persona` label runs the personas on a PR.

**Layout during playtests**: check the header, logs and Bestiary sheet at 375px, AP contrast in light mode and finished-run labels.

### Integration notes

- **A new item needs a drawing**: add it to `src/lib/data/item-icons.ts` and name it with `icon`
  in the YAML. `item-icons.test.ts` fails without one.
- **Moving an item to another enemy**: set `from` in `gear.yaml` and rename it in `zones.yaml`
  under the new dropper. Never change the `enemy-N/hand` keys, which are save ids. An enemy's
  weapon comes from its drop, so this changes fights: bump `COMBAT_RULES` in `combat.ts` and keep
  the old droppers for older runs, through a branch on `SavedRun.rules` (`COMBAT_RULES` in `combat.ts` says how).
- **"Mastery" means two things.** Code, saves and docs call item training `mastery`, which players
  read as "expertise". What players read as "mastery" is the slot bonus in code (0024).
- **Enemy levels follow the retreat count**: `AdventureManager.setRetreatCount` rebuilds the areas
  and bestiary records. Call it before `load`, which replays a saved run. The older replay maps
  stay at the base levels; they only serve runs from before retreats.
- **A new zone needs area levels before it opens**, or its enemies won't rise with retreats.
- Bestiary review follow-ups include catalog rebuilds on ticks, the shared
  1024px breakpoint and phone coverage for the safe-return read hint.
- Leave the stray remote `status-setting` branch alone without operator approval.
