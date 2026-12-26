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

**Now (2026-12-25, after v0.48.0).** The retreat groundwork and UI fixes through #144 are
merged. The open stack, bottom to top: #145 `claude/slot-bonus` (the slot bonus, 0024 §4), #146
`claude/auto-farm` (training row 4, 0018), #147 `claude/enemy-levels`, then
`claude/swap-mastery-names` (on screen, item mastery reads "expertise" and the slot bonus "mastery"). None changes the save
format. Next, in order:

1. **Built, awaiting review** on `claude/enemy-levels`: enemy levels in New York
   ([0006 §8c](decisions/0006-combat-ap-equipment.md), operator, 2026-12-25). Level = area
   number, +5% combat stats and +30% stat EXP a level, `rules: 2` on new runs, no save
   format change. Zone 2 keeps its numbers and is scaled up later. The AP gates in 0012 §30
   are now 27–43% of a set C player's AP and need a ruling with the retreat. The operator
   wants a debrief after this, then a talk about knowledge points.
2. The first retreat ([0012 §31](decisions/0012-retreat-and-knowledge.md)). Knowledge points
   are draft PR #139 (`claude/0012-knowledge`, save 2.12), to be rebased onto the stack; its
   numbers were sized before the ramp. Then the retreat itself (slice 3). Slice 4's two pages
   need a mockup for him first. Auto-farm should become permanent through retreats later.
3. Zone 2's gear set alongside (0024 slice 4), including a gear loader for more than one zone.
4. Small bugs found on the way: the boss card still says to beat the boss once it is beaten,
   and export doesn't check its clipboard copy.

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
`npm run sim -- gear` for the fixed-stat comparison. Before
opening zone 2, model drops, refine and mastery over time. Boss jewelry
remains separate. The release uses 15% stronger zone 1 enemies. See [test saves](../playtest/gear/README.md).

**Damage and offhands ([0023](decisions/0023-damage-and-offhands.md)).**
0023 is Accepted, with numbers approved as starting values (operator,
2026-12-20). Kind names are owed by the operator. Native stack 116 merged
together as one release, matching [ROADMAP §3](ROADMAP.md#damage-and-offhands):

1. Done: docs, [#114](https://github.com/eaglerock1337/tomeclicker/pull/114) (`claude/peaceful-dijkstra-6jh8w7`).
2. Done: damage range, [#115](https://github.com/eaglerock1337/tomeclicker/pull/115) (`claude/0023-damage-range`), range 0 in YAML.
3. Done: offhand follow-ups, parry and shield bands, [#117](https://github.com/eaglerock1337/tomeclicker/pull/117)
   (`claude/0023-offhand-rolls`); nothing sets an offhand yet.
4. Done: `npm run sim -- offhand` on the real code, [#118](https://github.com/eaglerock1337/tomeclicker/pull/118) (`claude/0023-sim`).
5. Done: weapon kinds, gear data, enemy traits from drops, optional saved-run
   `rules` field (runs without it replay on legacy rules, golden-tested),
   0023 on for new runs, [#119](https://github.com/eaglerock1337/tomeclicker/pull/119) (`claude/0023-kinds`).
6. Done: fight pane range line, follow-up rows and defense suffixes, bestiary
   ranges (`claude/0023-ui`). Wording is a proposal for the operator.
7. Done: balance pass (`claude/0023-balance`). Only the Aggressive Pigeon
   changes (λ 18 to 19.6): the Hoboken gate is 0.8% fresh and 9.6% partly
   levelled. Zone 1 is untouched. Details in
   [the numbers draft §6](drafts/0023-numbers.md).
8. Preview is up on #121 (`tomeclicker-dev.marks.dev`). Operator playtest
   (2026-12-21): defenses go in the defender's column, the log box is fixed
   height and scrolls, current fight only (`claude/0023-log`).
9. Stack 116 is merged. UI PR #123 is merged and shipped in v0.41.0 and v0.41.1.

**Repo audit fixes (2026-12-22, before 0024).** Two stacked PRs, awaiting the
operator's merge: `claude/clean-house` (dead code out, no release) and
`claude/idle-save-fixes` (a hidden tab pays full Research, a clock moving back
no longer freezes idle actions, a large stat reward pays every level, and
leaving the tab saves). Reopening the game pays nothing for the time away until
offline progress is designed. Left open: nginx has no gzip or cache rules,
unknown story triggers only warn, pinch zoom is off, export doesn't check its clipboard copy. The
release commit already runs the full checks through the pre-commit hook.

**Arsenal, item level and mastery ([0024](decisions/0024-arsenal-and-item-mastery.md)).**
Slices 1 and 2 are merged ([#128](https://github.com/eaglerock1337/tomeclicker/pull/128)). The operator
accepted the doc on 2026-12-23. Item names come later (operator, 2026-12-22) and
block nothing.

- Done: slice 1, the mechanics. Zone 1's 10 regular items drop (3% per kill,
  one chest item per won run), refine by a click to +100, and gain mastery EXP
  while equipped. `src/lib/adventure/loot.ts` rolls the loot,
  `src/lib/adventure/gear.ts` holds the curves, `gear.yaml` the numbers. No
  save format change.
- Done: slice 2, the arsenal page, which replaces the gear page
  (`src/lib/views/arsenal.svelte`, with `PaperDoll`, `ItemTile` and
  `ItemDetails` in `src/lib/components/`). It sits left of the bestiary in the
  nav. It shows only what exists: seven weapon and armor slots, the open
  jewelry slots, 15 items per zone. 0024's Rollout lists how it differs from the mockup.
- **Not built**: training slots, zone 2's
  items, and everything a retreat does to gear.
- Done (2026-12-24): the sim models drops, refining, mastery and jewelry over
  time, zone 2 included: `npm run sim -- gear-progression` (12 seeds, under a
  minute). It runs gamey-boi's [item kit](drafts/0024-item-kit.md) and agrees with
  the draft's run 1 timings (§5.1). The operator left the kit's values to
  gamey-boi (0024 §4).
- Settled (operator, 2026-12-24): jewelry main stats are percentages, about 3–5 h
  to the zone 1 boss is fine, and a new item's mastery bonus starts at 0 (2026-12-25,
  0024 §1; it was half full before). `mastery.startLevel` in `gear.yaml`.
- Merged 2026-12-24: [#129](https://github.com/eaglerock1337/tomeclicker/pull/129)
  (simpler item details, half-trained specials, three-decimal stats, the sim, the kit).
- **Slice 3 merged, released in v0.44.0** (operator go-ahead 2026-12-24: kit numbers, roaming
  boss and save change included), a stack of three PRs:
  1. `claude/sweet-fermi-nemdpp`: the roaming boss, save 2.8. Its chance has no
     limit for a weak player yet: 0006 leaves that to the retreat build.
  2. `claude/0024-jewelry`: `jewelry.yaml`, drops, bonuses, slots, save 2.9.
     On its own, jewelry can be equipped only from the bestiary pickup, so the
     stack was merged together.
  3. `claude/0024-jewelry-arsenal`: jewelry on the arsenal page.
- After it: slice 4, zone 2's set and opening zone 2; its enemy 1 must
  not drop the heavy weapon (kit §2.3). Retreats and KP aren't in the sim.
- Done (2026-12-24): simpler item details and tiles (0024 §3). Two
  small calls wait on the operator: 0024's first two open questions.

- Design settled, not built (operator, 2026-12-25, branch `claude/epic-bohr-graa9c`):
  the pizza charm set for zones 1 to 4, and charms that are always active and
  survive a retreat ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)). Zone 3
  is Montclair State University, zone 4 the interstate rest stop (0005 §3). Next:
  gamey-boi's abilities for zones 2 to 4's other charm,
  his OK on the charm sizes (item kit §4.2a), then names for the
  other items (his picks go in the [inbox](inbox/0024-arsenal.yaml)), starting from the
  [item name draft](drafts/0024-item-themes.md). Charm UI is a separate thread.
  Zone 1's hand items also change hands (inbox): plumber's wrench (fast, Sewer
  Rat), selfie stick (slow, Influencer), commuter's umbrella (off-hand, Angry
  Commuter) and the shield to the Jogger. So does armor: tactical jacket
  (breastplate, Angry Commuter), super shoes (boots, Jogger) and the legs to the
  Bodega Cat. That changes live drops, so gamey-boi
  re-checks the early fights, the Influencer gear check included, and the build
  needs a save plan. Giant Penn Station Sewer Rat becomes Megarat; `zones.yaml`
  and `zones.test.ts` still have the old name.
  Settled names are in 0024 §6: zones 1 and 2 are fully named,
  and zone 1 has all its descriptions (inbox). Aggressive Pigeon
  becomes Hudson Seagull and Drunken Passenger becomes Drunken Hockey Fan, also not
  in `zones.yaml` yet. Zone, enemy
  and item names go lowercase as labels ([0016](decisions/0016-capitalization.md)
  rule 5), not built. Next: zone 2's descriptions, then zone 3's enemies
  and items.

Proposed, not built: per-tier kind split (1.0 in zone 1 to 2.0 in zone 10)
and follow-up soft cap (0.60 to 0.80), with a code spec in the numbers draft
§6. It changes nothing in zone 1, so it can wait for zone 2 gear.

Operator decisions (2026-12-21): the Influencer stays a gear check (about 1%
gearless at level 5 is fine); the zone 2 gate targets about 10% for a partly
levelled zone 1 set and about 1% for a fresh one. Still owed: kind names and
reach tags.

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
