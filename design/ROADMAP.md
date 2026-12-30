# Roadmap

| Milestone                                        | What it is                                           | State           |
| ------------------------------------------------ | ---------------------------------------------------- | --------------- |
| [1. Foundations](#1-foundations--done-0100)      | Tooling, saves, the simulator                        | ✅ Done, 0.10.0 |
| [2. Act I](#2-act-i--done-0150)                  | Clicking, the library, the retreat preview           | ✅ Done, 0.15.0 |
| **[3. Ready to share](#3-ready-to-share-01000)** | Zones 1 and 2 from start to end, for outside players | **Now**         |
| [4. After sharing](#4-after-sharing)             | More to chase in what is already there               | Next            |
| [5. The rest of act II](#5-the-rest-of-act-ii)   | Zones 3 to 10, full knowledge, quests                | Planned         |
| [6. 1.0](#6-10)                                  | The Tomes unlock                                     | Far off         |

**Next up:** the [retreat scene and story repeats](decisions/0026-story-repeats.md).

[Decision index](decisions/README.md) · [Handoff](HANDOFF.md) ·
[Save formats](SAVE-MIGRATIONS.md) · [Balance drafts](drafts/) ·
[Prior art](reference/README.md) · [Original outline](OUTLINE.md)

## 1. Foundations ✅ Done (0.10.0)

- **[Tooling and quality checks](../AGENTS.md)** — Node 22, linting and coverage ratchet.
- **[Svelte 5](decisions/0011-svelte-5-runes.md)** — initial component migrations and performance harness.
- **[Versioned saves](decisions/0009-save-migrations.md)** — compact format and migration chain.
- **[Balance simulator](decisions/0014-balance-simulator.md)** — six personas and PR comparisons.
- **[Early upgrades](decisions/0015-early-upgrade-structure.md)** — fewer purchases and a level 5 cap.
- **[UI cues](decisions/0003-ui-cue-vocabulary.md)** — consistent colours and pulses.

## 2. Act I ✅ Done (0.15.0)

- **[Progression](decisions/0002-act-1-progression.md)** — next-level previews and Second Wind.
- **[Retreat preview](decisions/0012-retreat-and-knowledge.md)** — level 5 Journal entry, requirements and journey EXP.
- **[Notes](decisions/0004-notes-page.md)** — in-character help unlocked by progress.
- **[Navigation](decisions/0003-ui-cue-vocabulary.md)** — unread, name and off-screen cues.
- **[Save safeguards](SAVE-MIGRATIONS.md)** — single writer and [save details](decisions/0010-profiles-and-backups.md).
- **[UI copy](decisions/0016-capitalization.md)** — lowercase convention.
- **[Meditation](decisions/0013-meditation.md)** — removed the development unlock.

## 3. Ready to share (0.100.0)

Zones 1 and 2 play well from start to end, players know it is an early version, and whoever reaches the end can tell the
operator so (operator, 2026-12-29).

**In the game already**

- **[World](decisions/0005-adventure-mode.md)** — New York and NJ Transit, five areas each, with [enemy levels](drafts/0024-zone-2-levels.md).
- **[Combat](decisions/0006-combat-ap-equipment.md)** — [timing](decisions/0022-ui-and-fight-speed.md), [damage and offhands](decisions/0023-damage-and-offhands.md), and [AP upgrades](decisions/0018-ap-upgrades.md) with auto-farm.
- **[Bestiary](decisions/0007-bestiary-and-mastery.md)** — stories, bonuses and [intel](decisions/0021-adventure-playtest.md).
- **[Arsenal](decisions/0024-arsenal-and-item-mastery.md)** — drops, item levels, mastery, jewelry and charms.
- **[Act II interlude](decisions/0019-act-interludes.md)** — the cutscene that opens adventure.
- **[Retreat and knowledge](decisions/0012-retreat-and-knowledge.md)** — the first retreat and the KP tree's tier 1.
- **[Offline progress](decisions/0025-offline-progress.md)** — a KP upgrade pays the library for time away.

**How long it lasts** ([simulated](decisions/0031-rebalance.md#where-it-stands) with the marathons and round 1 of the rebalance; nobody has played it through yet)

| Reached                        | Active | Passive |
| ------------------------------ | ------ | ------- |
| Zone 1's boss                  | 5.5 h  | 7.5 h   |
| First retreat                  | 7 h    | 9.5 h   |
| Zone 2's boss, on journey five | 28.5 h | 35.5 h  |

**Build**, in this order ([details](HANDOFF.md#next-session-starts-here)):

- [x] **[UI pass](decisions/0029-ui-pass-before-sharing.md)** — early goals, header bars that fit, a page menu, polish.
- [x] **Early version notice** — a banner from level 2, and the about page.
- [x] **[Zone 1's marathon](decisions/0027-zone-marathons-and-ladder.md)**, which opens zone 2.
- [x] **[Retreat scene and story repeats](decisions/0026-story-repeats.md)**, with the "story pop-ups" setting.
- [x] **End of content notice** — his line, after zone 2's boss, and after its marathon once that ships.
- [x] **The notice's link**, to form 2, on the adventure and KP pages.
- [x] **Feedback link** on the about page, to form 1.
- [ ] **Help pages** for act II.
- [ ] **[Fresh start for everyone](decisions/0028-fresh-start.md)** — old saves reset with save 3.0 under a new key, with 1 to 3 KP as thanks. Built; ships before 0.100.0, as a normal version bump (operator, 2026-12-30).

**Then test and release:**

- [ ] **Dodging and [zone 2's marathon](drafts/0027-marathon-numbers.md#b-zone-2)**, right before the rebalance or with it (operator, 2026-12-30). [Dodging](decisions/0030-dodging.md) is built, for both sides in every fight, and so is the marathon (30 fights to 2.5 times the speed).
- [ ] **[Rebalance](#the-rebalance)**, once the features are in, and measure the hours again.
- [ ] **The operator's playtest from a fresh start**, through the first retreat at least.
- [ ] **Release it as 0.100.0** ([how](HANDOFF.md#tooling-gotchas)).

**Waiting on the operator:**

- [x] **Two feedback forms**, from the [drafted questions](drafts/sharing-words.md#3-feedback-forms).
- [x] **[Link preview image](https://github.com/eaglerock1337/tomeclicker/pull/179)**, released in 0.70.0.
- [x] **What save 3.0 may drop**: approved 2026-12-30.
- [ ] **Help page text**, in the [inbox](inbox/0004-notes.yaml).
- [ ] **[Weapon kind names and reach tags](decisions/0023-damage-and-offhands.md)**, in the [inbox](inbox/README.md).
- [ ] **[Arsenal values](decisions/0024-arsenal-and-item-mastery.md)**: training slot sources, the levelling bonus's size, and the placeholder names (Homecoming, Keepsake, Drills).

### The rebalance

[Round 1](decisions/0031-rebalance.md) is built: zone 2's entrance is a gate again.

- [ ] **Zone 1 pace.** The new droppers make the first retreat 0.7 h later active and 1.1 h later passive. Kept until the operator's playtest (2026-12-27). If it changes, retune zone 2 too.
- [ ] **Gear sizing** ([0024](decisions/0024-arsenal-and-item-mastery.md)): the foam finger's special, which does almost nothing, and zone 1's item curves. Zone 2's specials, the pairings and the zone 2 boundary are [checked](decisions/0031-rebalance.md).
- [ ] **KP upgrades**, sized from the playtest of the first retreat ([0012 §32](decisions/0012-retreat-and-knowledge.md)).
- [ ] **Pace by playstyle**: purchase order, restart delays and first boss times, with stat growth, defeats and HP remaining by area.
- [ ] **Longer persona runs**, through the first retreat: focus thresholds, roaming bosses, boss bonus decay, offline rewards and the cost of sustained entry.
- [ ] **Per-tier kind split and follow-up soft cap.** Proposed in [0023 numbers §6](drafts/0023-numbers.md), not built.

## 4. After sharing

- [ ] **[Per-enemy ladder](decisions/0027-zone-marathons-and-ladder.md#4-the-per-enemy-ladder)**, with its special reward.
- [ ] **[Challenge mode](decisions/0027-zone-marathons-and-ladder.md#5-challenge-mode-operators-idea-not-designed)** — optional runs that bring won marathons back. An idea, not designed.
- [ ] **Achievements** — keep them in mind while building, because their bonuses matter. Start from the [outline](OUTLINE.md)'s page and the ladder's reward.
- [ ] **KP tier 2** ([0012 §33](decisions/0012-retreat-and-knowledge.md)).
- [ ] **[Remembering](decisions/0026-story-repeats.md#remembering-operator-2026-12-29)** — the rest of chapter 3, and how the journal marks a repeat.
- [ ] **[Meditation](decisions/0013-meditation.md)**, at the first or second retreat.
- [ ] **[Named sidebar](decisions/0029-ui-pass-before-sharing.md)** on desktop, always open.
- [ ] **Adventure screens** — area cards with less competing information, checked with the operator on phone and desktop in both themes. Then a stat sheet and more Statistics breakdowns.
- [ ] **Items that change combat chances** — dodging, parrying and the like ([0030](decisions/0030-dodging.md)).
- [ ] **Words to revisit** — "lv" in the phone header and the idle status line, if the operator still wants to ([0029 §3](decisions/0029-ui-pass-before-sharing.md)).
- [ ] **A remark under each adventure goal**, the operator's to write ([0029 §9](decisions/0029-ui-pass-before-sharing.md)).

## 5. The rest of act II

- [ ] **Zones 3 to 10** ([layout](decisions/0005-adventure-mode.md)) — enemies, items and names are the operator's to write ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)). Magic glimpses start in zone 3 or 4.
- [ ] **[A marathon for each](decisions/0027-zone-marathons-and-ladder.md#3-one-stat-for-each-zone-operator-2026-12-30)**, leaning on one stat.
- [ ] **The other charm's abilities** in zones 3 and 4 (gamey-boi).
- [ ] **Later knowledge** ([0012](decisions/0012-retreat-and-knowledge.md)) — overflow, Renown, milestones and the full trees.
- [ ] **The map and [Quest 1](decisions/0008-quests.md)**, through the Light Golem. The Act III interlude and the Tomes follow.

## 6. 1.0

Part of the Tomes game is in (operator, 2026-12-29). At the least, the player unlocks the Tomes and finds a splash screen in place
of their page: coming soon, with another form to hurry the operator along. From then on [no save is ever lost](SAVE-MIGRATIONS.md).

## Later

Ideas and directions, not planned yet.

- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.
- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gruvbox for the advanced game** (operator, 2026-12-29) — an idea, not designed: warm Gruvbox-style colours as a sign of a more advanced part of the game, for example the Tomes of Magic. Or new themes to unlock on top of the Bob Ross ones, or in their spirit.
- **Gameplay ideas** — named attacks, occasional enemy lines, combat variation, training momentum, more [offline progress](decisions/0025-offline-progress.md) (adventure, bigger steps) and the Act IV dream reset.
- **Gold and a store** (operator, 2026-12-28) — an early idea, not decided: gold to find, maybe only once quests start, with something like a store to spend it in. It could fill gaps between the other systems.
- **Simpler code by 1.0** (operator, 2026-12-27) — sleek, efficient and easy to understand, with few special cases: simple formulas whose ratios are tuned by testing, like [Progress Knight](reference/progress-knight.md).
- **Skip CI on a plain rebase** (operator, 2026-12-30) — an idea for another time. Today the preview workflow's `plan` job tests an unchanged diff at most twice, and always tests a PR based on main.
- **Engineering** — remaining runes migrations, component tests, TypeScript 7 when supported and GitHub App deployment credentials for HLC mk3.

### Long-term shape (operator, 2026-12-27)

A direction, not a design yet.

- Around level 20 the player ends up fully upgraded. From then on, growth comes from other
  sources, which multiply on top.
- Each prestige resets that climb. A second prestige layer, beyond retreats, later lets the
  player skip that whole stretch, as a quality of life reward.
- Discipline's cap (`upgrades.yaml`) is 60 as a first guess, to be tuned in play. On the current
  curves, reaching level 20 (1e57 EXP) affords about 54 levels, so the last few need the other
  multipliers. An idea for stretching it further: an upgrade that raises Discipline's cap.
