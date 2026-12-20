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

_Updated 2026-12-20. Simulator work based on 0.38.0._

The 0021 stack including scaler prices, defeat recovery and the blocked story button
is in the release history. [0022](decisions/0022-ui-and-fight-speed.md) shipped in [PR #107](https://github.com/eaglerock1337/tomeclicker/pull/107).
Show unlocked AP between EXP and level only when the formatted balance fits.
Keep the status line unchanged and defer configurable slots. Save 2.6 and the speed trial have operator approval. Older runs retain their
original timing. Keep 2.6 saves separate from older previews.

The simulator now buys AP upgrades and models defeat recovery. Run
`ADVENTURE_SEEDS=12 npm run sim -- adventure` to reproduce the
[0022 comparison](decisions/0022-ui-and-fight-speed.md#ap-spending-trial).
Regroup before Gear. Both paths missed the 1–2 hour target. Compare purchase
order and UI playtests with the simulation before changing balance. The
operator wants a documentation pass after regrouping. Keep Statistics links for after Gear.

### Historical 0021 debrief (2026-12-19)

**Main is at 0.34.0.** Earlier work, all merged: the 0020 UI pass slices 1–6
(stack #83 and phase 2), the gear design in
[0006](decisions/0006-combat-ap-equipment.md) §19, and the status-line setting
([#88](https://github.com/eaglerock1337/tomeclicker/pull/88), now superseded by
`statusLineSwitches`). ROADMAP §3 and §5 summarize them. Still true from then:

- **Follow-ups to 0020 slice 1** (operator, 2026-12-19): `MAX_LEVEL_LABEL` is
  lowercase "max level"; the journal uses the text width tier **on trial**
  (revert if he dislikes it); the "level:" colon stays.
- **Stray remote branch `status-setting`**: pushed by mistake, same commit as
  #88. Delete it only with the operator's OK.

**Phase 2 is on main through 0.28.0** (93b81fb). The design decisions
landed in #89, AP changes in #90 and UI changes in #91.

- 0018 row 4 now has ten levels per path. Quick march trims 0.1 s per
  level per click. Long haul trims 5% per level on a win with auto-retry
  enabled and enough EXP for entry. Trial prices total 1,200 AP per path.
- 0020 slices 4 and 5 group Settings and separate the Adventure logs.
  Session totals live in memory only.
- 0020 slice 6 shows Retreat at level 5. Five won runs and 75 enemies
  defeated reveal the original intro and physical stat checklist (0020 §9).
  Keep max level, repeat wins and lifetime Bestiary kills visible in both stages.

**0021 stack [#99](https://github.com/eaglerock1337/tomeclicker/pull/99)**: every
slice was built, reviewed by reviewy-boi and validated on 2026-12-19 in an
unattended run. The operator previews and merges bottom-up with rebase-merge;
GitHub rebases the PRs above on the server. **Fetch before touching any upper
branch**, and expect its SHAs to have changed.

| PR                                                            | Branch                              | Slice                                                                   | State          |
| ------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------- | -------------- |
| [#94](https://github.com/eaglerock1337/tomeclicker/pull/94)   | `claude/adoring-johnson-6chxhl`     | docs: operator answers on 0021, HANDOFF                                 | merged         |
| [#95](https://github.com/eaglerock1337/tomeclicker/pull/95)   | `claude/0021-s1-story`              | 1: interlude-gated reveal, Bestiary journal entry, mystery Retreat      | merged, 0.29.0 |
| [#96](https://github.com/eaglerock1337/tomeclicker/pull/96)   | `claude/0021-s2a-hud`               | 2a: numbers under 10,000 exact, header AP, "defeat" wording             | merged, 0.30.0 |
| [#97](https://github.com/eaglerock1337/tomeclicker/pull/97)   | `claude/0021-s2b-settings`          | 2b: status-line switches, Settings disclosures                          | merged, 0.31.0 |
| [#98](https://github.com/eaglerock1337/tomeclicker/pull/98)   | `claude/0021-s2c-logs`              | 2c: log disclosures, combat columns, AP earned                          | merged, 0.32.0 |
| [#100](https://github.com/eaglerock1337/tomeclicker/pull/100) | `claude/0021-s4a-ap-grid`           | 4a: AP column tints, locked prices; max-level note at the reveal        | merged, 0.33.0 |
| [#101](https://github.com/eaglerock1337/tomeclicker/pull/101) | `claude/0021-s3-bestiary`           | 3: intel 1/10/100, ordered stories, story pane                          | merged, 0.34.0 |
| [#102](https://github.com/eaglerock1337/tomeclicker/pull/102) | `claude/0021-s4b-scalers`           | 4b: gamey-boi's scaler prices and `opens` gates                         | open           |
| [#103](https://github.com/eaglerock1337/tomeclicker/pull/103) | `claude/0021-s5-recovery`           | 5: timed defeat recovery, defeat-recovery scaler, HANDOFF               | open           |
| [#104](https://github.com/eaglerock1337/tomeclicker/pull/104) | `claude/0021-bestiary-locked-story` | a blocked Bestiary story is a disabled "unlock previous enemies" button | open           |
| this PR                                                       | `claude/0021-debrief`               | docs: session debrief, HANDOFF for a Codex takeover                     | open           |

None of the open PRs changes the save format. The branch coverage floor dropped to 86 on #101 (operator-approved; that slice
measured 86.99% in CI). The hook raised it back to 87 in this PR, where the
stack tip measures 87.04%. If the operator asks for a fix on
an open PR, commit it on that PR's branch, then rebuild every branch above it
with `git rebase --onto <new-lower-tip> <old-lower-tip> <upper-branch>` (one at
a time, bottom-up) and push with `--force-with-lease`, after he OKs the force
push. Never merge a lower branch up.

Slice 4a sits below 3 because they were built in that order.

**Operator answers, 2026-12-19** (recorded in 0021):

- Status-line switches use a new config key (`statusLineSwitches`); the old
  `statusLine` value is ignored, no migration.
- Bestiary story order: no grandfathering of old unread entries (players will
  reset). The unread badge counts only stories that can be marked read
  (`storyAvailable && unlocked && !read`): read state lives on the record a
  safe return creates.
- Recovery is `R × (1 + 1.0 × 0.85^n)`; quick march and long haul never shorten
  it. A stop during recovery is a no-op.
- The 100-kill sheet uses existing combat and reward data.
- Scaler prices are gamey-boi's (0021 §6): supply lines 100 ×1.5, echo 125 ×1.6,
  bounty 100 ×1.6, defeat recovery 25 ×1.5.
- The max-level Notes topic unlocks when the Retreat is named (`retreatRevealed`).
- Story text keeps straight apostrophes for now; he may switch to curly later.

**Next, in order**:

1. **Operator previews the rest of the stack** (#102 up) and merges. Things to
   eyeball are listed in each PR's Additional Notes (light-theme contrast on the
   AP grid, the 375px header and logs, the phone Bestiary sheet, a finished
   run's card still saying "fighting" under the "run is done" banner). Nobody
   has clicked through these slices in a real browser yet beyond the agents'
   screenshots. Pacing to check while playing: gamey-boi's sim puts the zone-1
   boss at about 130 min with the new prices (258 min with no AP spending),
   just over the 1–2 h target; he keeps 2× and 0.85 unless play says otherwise.
2. **Small follow-ups found in review** (not blocking): the Bestiary badge
   rebuilds the full catalog each tick (memoize); share the 1024px breakpoint
   between `bestiary.svelte` and `DetailsPanel.svelte`; a phone test for the
   "mark it read after a safe return" note; the stale header comment in
   `ap-upgrades.yaml`; the 0021 §6 recovery table still uses the 100 AP baseline;
   the hits list scrolls inside the log body on phones; the sim models recovery
   at scaler level 0 only. When Retreat is wired, decide whether it may cut a
   defeat's recovery short (`resetJourney()` abandons the run).
3. Revisit Journal width and the Bestiary font on preview.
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
