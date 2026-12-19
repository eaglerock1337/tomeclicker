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
- **Never `pkill -f <pattern>` when the pattern also appears in your own shell
  command**: it matches and kills the shell. Stop dev servers by PID, and include
  the node child process.

## Where we are

_Last updated 2026-12-19._

**Stack [#83](https://github.com/eaglerock1337/tomeclicker/pull/83)** is fully
merged: docs #81, slice 1 #82 (0.23.0), slice 2 #84, slice 3 #86 and the docs
condense #87 (by 0.25.0). The status-line setting is in the 0.26.0 checkout. Multi-PR work goes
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
  ([#88](https://github.com/eaglerock1337/tomeclicker/pull/88), in 0.26.0): Settings "status line: everywhere / not on adventure / off"
  (`Config.statusLine`, superseded by `statusLineSwitches` in the 0021 stack). Also drops "won n" from the line (`RunningActionSummary.won` is
  gone; "fight n of m" implies it).
- **Stray remote branch `status-setting`**: pushed by mistake, same commit as
  #88. Delete it only with the operator's OK.
- **Defeat** now starts a timed recovery (0021 slice 5, #99 stack) instead of
  ending at once; still no repeat after a loss.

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

**0021 stack [#99](https://github.com/eaglerock1337/tomeclicker/pull/99)** is open,
every slice built and validated (2026-12-19, an unattended run). The operator
previews and merges bottom-up with rebase-merge; GitHub rebases the PRs above.
Fetch before touching any upper branch.

| PR                                                            | Branch                              | Slice                                                                   |
| ------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------- |
| [#94](https://github.com/eaglerock1337/tomeclicker/pull/94)   | `claude/adoring-johnson-6chxhl`     | docs: operator answers on 0021, HANDOFF                                 |
| [#95](https://github.com/eaglerock1337/tomeclicker/pull/95)   | `claude/0021-s1-story`              | 1: interlude-gated reveal, Bestiary journal entry, mystery Retreat      |
| [#96](https://github.com/eaglerock1337/tomeclicker/pull/96)   | `claude/0021-s2a-hud`               | 2a: numbers under 10,000 exact, header AP, "defeat" wording             |
| [#97](https://github.com/eaglerock1337/tomeclicker/pull/97)   | `claude/0021-s2b-settings`          | 2b: status-line switches, Settings disclosures                          |
| [#98](https://github.com/eaglerock1337/tomeclicker/pull/98)   | `claude/0021-s2c-logs`              | 2c: log disclosures, combat columns, AP earned                          |
| [#100](https://github.com/eaglerock1337/tomeclicker/pull/100) | `claude/0021-s4a-ap-grid`           | 4a: AP column tints, locked prices; max-level note at the reveal        |
| [#101](https://github.com/eaglerock1337/tomeclicker/pull/101) | `claude/0021-s3-bestiary`           | 3: intel 1/10/100, ordered stories, story pane                          |
| [#102](https://github.com/eaglerock1337/tomeclicker/pull/102) | `claude/0021-s4b-scalers`           | 4b: gamey-boi's scaler prices and `opens` gates                         |
| [#103](https://github.com/eaglerock1337/tomeclicker/pull/103) | `claude/0021-s5-recovery`           | 5: timed defeat recovery, defeat-recovery scaler, HANDOFF               |
| [#104](https://github.com/eaglerock1337/tomeclicker/pull/104) | `claude/0021-bestiary-locked-story` | a blocked Bestiary story is a disabled "unlock previous enemies" button |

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

1. **Operator previews the stack** bottom-up and merges. Things to eyeball are
   listed in each PR's Additional Notes (light-theme contrast on the AP grid,
   the 375px header and logs, the phone Bestiary sheet, a finished run's card
   still saying "fighting" under the "run is done" banner).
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
