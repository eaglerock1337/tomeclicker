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

**Now (2026-12-30, 0.72.0).** The UI pass and zone 1's marathon are live ([0029](decisions/0029-ui-pass-before-sharing.md),
[0027](decisions/0027-zone-marathons-and-ladder.md#built-so-far)). #179, the link preview image, is merged (0.70.0). The story repeats (0026) and the
end of content notice are live (0.71.0). The feedback links are live (0.72.0). He approved what save 3.0 drops (0028, 2026-12-30): it ships
first, as a normal version bump (operator, 2026-12-30). The branches ending in `-marathon`, `-words` and `-zone2-numbers` are superseded.

**He still has to choose** the marathons' placeholder texts, except zone 2's name. Dodging is for both sides in every fight (operator, 2026-12-30, [0027 §3](decisions/0027-zone-marathons-and-ladder.md)).

Dodging ([0030](decisions/0030-dodging.md)) is on `-dodging`, on top of the fresh start (`-fresh-start`), and zone 2's marathon on `-marathon-2`, on top of that.

**Merge order**: the fresh start (#185), dodging (#186), zone 2's marathon (#187), the rebalance (#189). Each ships as its own normal
release (operator, 2026-12-30), so a change to the save or the fights must handle the saves of the one before.
Round 1 of the rebalance ([0031](decisions/0031-rebalance.md)) is built; round 2 waits for his playtest.

Zone 2's marathon and dodging come right before the rebalance, or with
it (operator, 2026-12-30). The order is in the [roadmap](ROADMAP.md#3-ready-to-share-01000). Zone 2 is open with its items and stories, and
the KP tree's tier 1, offline progress v1 and the second ring slot are in. **Rebalancing waits until most features are in**
(operator, 2026-12-29). He is restarting his playtest from scratch on production, on his phone. Feedback comes as he plays.

### Next session starts here

**Getting ready to share** ([roadmap §3](ROADMAP.md#3-ready-to-share-01000)), released as 0.100.0. The operator answered the huddle's
questions on 2026-12-29 and 2026-12-30, and the answers are in the roadmap and its design docs. Still open with him:

- The notices' words are [settled](drafts/sharing-words.md), and the two feedback forms are made and linked.
- **What to tell players about length.** The sim says 7 to 9.5 hours to the first retreat and 28 to 35 to zone 2's boss, on the fifth
  journey. Its marathon comes after that. Wait for his own playtest before promising it.

Then build, in the [roadmap's order](ROADMAP.md#3-ready-to-share-01000):

1. **UI pass** (done): [0029](decisions/0029-ui-pass-before-sharing.md), in its rollout order. His words for it are in §9, and the
   `???` page already has them. He owes a remark for each goal, later.
2. **Early version notice** (done; operator, 2026-12-29).
   - A banner at the top like the green "gear pickups available" one (`FirstKillNotice.svelte`). It stays until the player
     clicks it, which opens the about page, or visits that page. Cut the text short on small screens.
     His final words are in [0029 §9](decisions/0029-ui-pass-before-sharing.md).
   - The about page explains it: major mechanics can change and saves may be reset before 1.0, and from 1.0 on the game stays
     backwards-compatible. It also mentions auto-backup and cloud saves, which aren't built yet ([policy](SAVE-MIGRATIONS.md)).
   - It appears from level 2 (operator, 2026-12-29, [0029 §7](decisions/0029-ui-pass-before-sharing.md)).
3. **Transition run** (zone 1 done): [design and numbers](decisions/0027-zone-marathons-and-ladder.md). 50 fights is
   settled, and regen on the metrocard is a small chance to fire each round. Penn Station stays
   open while the marathon waits; areas 1 to 4 grey out. Each zone tests one
   stat ([scheme](decisions/0027-zone-marathons-and-ladder.md#3-one-stat-for-each-zone-operator-2026-12-30)), so keep the marathon's rules in zone data. It needs a save test, as zone 2 is already open on some saves.
4. **End of content notice and feedback link** (operator, 2026-12-29). It stands where zone 3 would be, once zone 2's marathon is won. It says that more is coming soon, with a link to tell the operator so. **Two Google Forms** (operator,
   2026-12-30): general feedback, and one for players who ran out of content. The first is linked from the about page. The second is linked from:
   - the end of the last open zone, after its marathon (today, after its boss)
   - the KP page, once "a wider world" is owned

   Both open with the **game version and progress** (level, zone) filled in, which the player can see and change before sending. A line by
   the link says so.

   **Built** (2026-12-30): `OutOfContent.svelte` on both pages and the about page's link. The forms' addresses and field ids are in
   `src/lib/utils/feedback.ts` ([words and details](drafts/sharing-words.md#3-feedback-forms)).

5. **Retreat scene and repeats**: [0026](decisions/0026-story-repeats.md), **built** (2026-12-30). The chapter 3 entry doesn't mention
   the KP page yet.

After sharing (operator, 2026-12-29):

- **Per-enemy ladder**: it counts full runs, 25 up to 250, and is kept through retreats. Design the special reward with him, as a
  completionist's mastery buff.
- **Achievements**: keep them in mind while building, since their bonuses matter ([OUTLINE](OUTLINE.md), achievements page).
- [Remembering](decisions/0026-story-repeats.md#remembering-operator-2026-12-29), the second journey's own chapter.

### Background

**Getting ready for outside testers comes before KP tier 2** (operator, 2026-12-29).

**If zone 1's pace changes, check zone 2's gate again** (`npm run sim -- gear`).

**Story inbox** (operator, 2026-12-29): he writes the missing text on a [private page](inbox/README.md) instead of the
inbox files. When he says a part is ready, copy the finished fields into the data files. Zone 2 is in the game. The retreat scene
and the chapter 3 entry wait for [0026](decisions/0026-story-repeats.md). Still to write: help pages, zone 3, names.

**KP income** (operator, 2026-12-29): the bonus per KP stays small and players earn more KP over time, like
heavenly chips and Time Theorems, filling the gap by about retreat 6. He is fine with the
proposed [amounts](drafts/0012-run-6-level-wait.md) for now. KP upgrades come in tiers, about 50 then 250 KP
([0012 §33](decisions/0012-retreat-and-knowledge.md)). The tree is drafted
with a mockup ([numbers](drafts/0012-kp-tree.md)); the smaller lifetime bonus
and the growing KP per retreat are live (operator, 2026-12-29). Tier 1 of the tree is built on the
second mockup. Tier 2 waits for his answer on its major upgrade (farm one area while pushing another).

**Enemies rise 1 level a retreat, not 2** (operator, 2026-12-29), because zone 2's draft levels outgrew the
player ([results](drafts/0024-zone-2-levels.md)). A fifth AP
scaler, "fresh perspective", shortens the wait for a level from run 5 ([0018](decisions/0018-ap-upgrades.md)).

**First training goal** (operator, 2026-12-29, #167): a "?" page from level 3
that becomes adventure at level 4 with one level in each stat ([0003](decisions/0003-ui-cue-vocabulary.md)).
Its three lines are his (2026-12-30).

**Small things open from zone 2's items**

- The e-bike battery's shock numbers (12% chance, half the hit) haven't been through the sim.
- "police badge" is cut off on its tile on screens 375px wide or less. It is his wording.

Not during the playtest: zone 1 balance, or converting `+page.svelte` to runes. Open:

- **His playtest continues** from a fresh start. Statistics now records play time at each level,
  which helps answer the pace question below.
- **Rulings to bring to the next huddle**: the [long-term shape](ROADMAP.md), and "ruminate" as the passive
  meditation's name ([0013 §8](decisions/0013-meditation.md)).
- **Help pages**: he writes them in the [inbox](inbox/0004-notes.yaml). Then copy them to
  `notes.yaml` as `act ii`, and add the triggers the arsenal and auto-farm pages need.

**What #150 brought** ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)): zone 1's item names,
descriptions and new droppers, Penn Station Megarat, zone 2's settled names, lowercase names
([0016](decisions/0016-capitalization.md) rule 5), and new abilities for zone 1's two charms.
No save format change.

**Still to ask him from the zone 1 playtest**

1. How does the slower first run feel? He is keeping it for now and will playtest from a fresh
   start (2026-12-27). The first retreat went from 6.1 to 6.8 h active and 7.1 to 8.2 h passive
   (0024 §6). To get the old pace back, lower zone 1's λ in `zones.yaml`.
2. Are the short tile names fine (`short` in `gear.yaml` and `jewelry.yaml`)? staffy-boi chose
   some to fit, such as "yanks cap".

**Tuning and content still open**

1. **Tune the first retreat from play** ([0012 §31 and §32](decisions/0012-retreat-and-knowledge.md)).
   Waiting on him:
   - whether the KP nodes feel too strong: he will try set D, and pictured more, smaller levels
     (0012 §32, numbers draft §11);
   - later, from play ([numbers draft](drafts/0012-first-retreat-numbers.md) §10): whether the
     combat node shrinks and whether the third retreat's AP gate drops. Enemies now rise
     1 level per retreat;
   - how finding items again should work. He agrees with "at least once" for now.

   Auto-farm should become permanent through retreats later.

2. gamey-boi still owes the other charm's abilities in zones 3 and 4.
3. **Item themes, with him**, whenever he writes them: zone 3's enemies
   and items (Montclair State University; the North Face vest is saved for it). He gives names first
   and descriptions later. Zone 2's items and stories are done.

**Small things left open**: pinch zoom is off.

**Combat rulings still in force** ([0023](decisions/0023-damage-and-offhands.md), operator,
2026-12-21): the Influencer stays a gear check (about 1% gearless at level 5 is fine). The
zone 2 gate targets about 10% for a partly levelled zone 1 set and about 1% for a fresh one. He
still owes kind names and reach tags. Proposed, not built: the per-tier kind split and the
follow-up soft cap ([numbers draft §6](drafts/0023-numbers.md)).

**Sims**: `npm run sim -- <name>` with `arrivals` (when each area, boss and retreat comes; 25 s),
`gear-progression` (drops and mastery over time; under a minute), `gear`, `retreat`
(3 min), or `adventure` with `ADVENTURE_SEEDS=12`. The long ones run only when named. For a
before and after, run `arrivals` in a worktree of `origin/main` too. `arrivals` and
`retreat` model kept gear and KP. The `persona` label runs the personas on a PR.

**Playtest.** Follow the [roadmap](ROADMAP.md) and
[Gear notes](decisions/0017-gear-v1.md#first-run-difficulty). Keep recovery
unchanged pending a harder playtest. During playtests check the header, logs and
Bestiary sheet at 375px, AP contrast in light mode and finished-run labels.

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
