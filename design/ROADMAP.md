# Roadmap

| Milestone                                        | What it is                                           | State           |
| ------------------------------------------------ | ---------------------------------------------------- | --------------- |
| [1. Foundations](#1-foundations--done-0100)      | Tooling, saves, the simulator                        | ✅ Done, 0.10.0 |
| [2. Act I](#2-act-i--done-0150)                  | Clicking, the library, the retreat preview           | ✅ Done, 0.15.0 |
| **[3. Ready to share](#3-ready-to-share-01000)** | Zones 1 and 2 from start to end, for outside players | **Now**         |
| [4. After sharing](#4-after-sharing)             | More to chase in what is already there               | Next            |
| [5. The rest of act II](#5-the-rest-of-act-ii)   | Zones 3 to 10, full knowledge, quests                | Planned         |
| [6. 1.0](#6-10)                                  | The Tomes unlock                                     | Far off         |

**Next up:** the rest of the rebalance, from the operator's playtest, and the help pages.

**On a phone:** the [inbox page](inbox/README.md) shows what is left, lets the operator mark what matters most, and holds the forms he fills in.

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

_Before adventure_

- **[Tutorial bar](decisions/0033-tutorial-bar.md)** — stat meters and short instructions in the header until adventure opens.
- **[Back to the books](decisions/0034-milestones.md)** — research after studying a stat is an upgrade at level 4.
- **[Theme step](decisions/0035-theme-step.md)** — a look at the color themes, beside the name, before the first adventure.
- **[Act II interlude](decisions/0019-act-interludes.md)** — the cutscene that opens adventure.

_Adventure_

- **[World](decisions/0005-adventure-mode.md)** — New York and NJ Transit, five areas each, with [enemy levels](drafts/0024-zone-2-levels.md).
- **[Combat](decisions/0006-combat-ap-equipment.md)** — [timing](decisions/0022-ui-and-fight-speed.md), [damage and offhands](decisions/0023-damage-and-offhands.md), [dodging](decisions/0030-dodging.md) and [AP upgrades](decisions/0018-ap-upgrades.md) with auto-farm.
- **[Bestiary](decisions/0007-bestiary-and-mastery.md)** — stories, bonuses and [intel](decisions/0021-adventure-playtest.md).
- **[Arsenal](decisions/0024-arsenal-and-item-mastery.md)** — drops, item levels, mastery, jewelry and charms.
- **[Zone marathons](decisions/0027-zone-marathons-and-ladder.md)** — zone 1's opens zone 2; zone 2's is "survive the ride to montclair".

_Starting over_

- **[Retreat and knowledge](decisions/0012-retreat-and-knowledge.md)** — the first retreat and the KP tree's tier 1.
- **[Milestones](decisions/0034-milestones.md)** — a page from the second retreat. Each early retreat gives something for good: conveniences, then healing in every fight at 4, a start at level 2 at 5 and a bigger progress line at 6.
- **[Story repeats](decisions/0026-story-repeats.md)** — the retreat scene, chapter 3, repeats after it, and the "story pop-ups" setting.
- **[Offline progress](decisions/0025-offline-progress.md)** — a KP upgrade pays the library for time away.

_For outside players_

- **[UI pass](decisions/0029-ui-pass-before-sharing.md)** — early goals, header bars that fit, a page menu, the early version notice and the about page.
- **[Feedback](drafts/sharing-words.md)** — the end of content notice and the about page link to the operator's two forms.
- **[Play log](decisions/0036-play-log.md)** — the save records what happened when and where the time went, so a playtest needs no questions.
- **[Fresh start for everyone](decisions/0028-fresh-start.md)** — old saves reset with save 3.0 under a new key, with 1 to 3 KP as thanks.

### What is left before 0.100.0

The operator's half, in any order:

- [x] **Playtest from a fresh start**, through the first retreat ([results](decisions/0031-rebalance.md#playtest-2-to-the-first-retreat-operator-2027-01-02)).
- [ ] **Help pages** for act II. The [inbox](inbox/README.md) lists them in a suggested order. The first six are needed (operator, 2026-12-31, weapons added 2027-01-01): introduction, combat, arsenal, weapons, adventure points, retreat and knowledge.
- [ ] **The final checklist and judgment calls** on the inbox page's 0.100 stop, such as what to tell players about length and where to share first.

Then the agents:

- [ ] **Put the help pages in the game**, all six in draft PR #208 (operator, 2027-01-01), with triggers for the arsenal and weapons pages.
- [ ] **[Rebalance](#the-rebalance) round 2**, all of it, and measure the hours again.
- [ ] **Remove the free back to the books and the open life lessons for older saves, and the KP fill for old retreats** ([ledger #14 to #16](SAVE-MIGRATIONS.md#ledger)), just before the release.
- [ ] **Release it as 0.100.0** ([how](HANDOFF.md#tooling-gotchas)). Until then features ship as normal versions (operator, 2026-12-30).

### How long it lasts

[Simulated](decisions/0031-rebalance.md#where-it-stands) with the marathons and round 1 of the rebalance. Nobody has played it through yet.

| Reached                        | Active | Passive |
| ------------------------------ | ------ | ------- |
| Zone 1's boss                  | 5.5 h  | 7.5 h   |
| First retreat                  | 7 h    | 9.5 h   |
| Zone 2's boss, on journey five | 31.5 h | 39 h    |

### The rebalance

[Round 1](decisions/0031-rebalance.md) is live (0.76.0): zone 2's entrance is a gate again.

All of round 2 comes before 0.100.0 (operator, 2026-12-31). His playtest is in, so these can start:

- [x] **Zone 1's boss** is [10% stronger](decisions/0031-rebalance.md#a-stronger-boss-operator-2027-01-02) (operator, 2027-01-02).
- [ ] **Make boss fights an event**: a boss looks like any fight, winning has no moment, and it is easy to miss (operator, 2027-01-02). Not designed.
- [ ] **Zone 1 pace.** The new droppers make the first retreat 0.7 h later active and 1.1 h later passive. Kept until the playtest (operator, 2026-12-27). If it changes, retune zone 2 too.
- [ ] **KP upgrades**, sized from the first retreat ([0012 §32](decisions/0012-retreat-and-knowledge.md)).
- [ ] **Shield or off-hand weapon**: the shield is much safer ([0031](decisions/0031-rebalance.md#open-questions)).

The simulator half ([results](decisions/0031-rebalance.md#round-2-ways-to-play-2027-01-01)):

- [x] **Gear sizing** ([0024](decisions/0024-arsenal-and-item-mastery.md)): zone 1's item curves stay. Zone 2's specials, the pairings and the zone 2 boundary are [checked](decisions/0031-rebalance.md).
- [x] **Pace by playstyle**, through the first retreat: AP order, restart delays, check-ins, odds thresholds and entry costs, with stats, defeats and HP left by area. No numbers changed.
- [x] **Bigger difference between slow and fast weapons**, doubled in both zones (operator, 2027-01-01, [results](decisions/0031-rebalance.md#weapon-weights-doubled-2027-01-01)). The follow-up soft cap waits for zone 3.
- [x] **Fast weapons pair with an offhand weapon**, so that pairing farms best (operator, 2027-01-01, [results](decisions/0031-rebalance.md#fast-weapons-pair-with-an-offhand-weapon-2027-01-01)).
- [ ] **Zone 2's boss** comes 2 to 3.5 h later since then. Settle it with the KP upgrades.

## 4. After sharing

Things the operator will write or choose are marked _his_.

**More to do in the first two zones**

- [ ] **[Per-enemy ladder](decisions/0027-zone-marathons-and-ladder.md#4-the-per-enemy-ladder)**, with its special reward.
- [ ] **[Challenge mode](decisions/0027-zone-marathons-and-ladder.md#5-challenge-mode-operators-idea-not-designed)** — optional runs that bring won marathons back. An idea, not designed.
- [ ] **Achievements** — keep them in mind while building, because their bonuses matter. Start from the [outline](OUTLINE.md)'s page and the ladder's reward.
- [ ] **[Expertise and set bonuses that matter](decisions/0038-expertise-and-set-bonuses.md)** (operator, 2027-01-01) — partial sets first, then effects you can feel. Ideas, not designed.
- [ ] **Items that change combat chances** — dodging, parrying and the like ([0030](decisions/0030-dodging.md)).

**Retreats that give more**

- [ ] **KP tier 2** ([0012 §33](decisions/0012-retreat-and-knowledge.md)).
- [ ] **[Meditation](decisions/0013-meditation.md)**, at the first or second retreat.
- [ ] **[Remembering](decisions/0026-story-repeats.md#remembering-operator-2026-12-29)** — more of chapter 3, and how the journal marks a repeat.

**Clearer screens**

- [ ] **[Keep the screen on](decisions/0025-offline-progress.md#a-locked-phone-operator-2026-12-31)** — a setting for phones that lock quickly. No date chosen; small enough to come sooner.
- [ ] **[Named sidebar](decisions/0029-ui-pass-before-sharing.md)** on desktop, always open.
- [ ] **Adventure screens** — area cards with less competing information, checked with the operator on phone and desktop in both themes. Then a stat sheet and more Statistics breakdowns.

**Names, words and values**

- [ ] **[Weapon kind names and reach tags](decisions/0023-damage-and-offhands.md)** (_his_).
- [ ] **[Arsenal values](decisions/0024-arsenal-and-item-mastery.md)** (_his_): training slot sources, the levelling bonus's size, and the placeholder names (Homecoming, Keepsake, Drills).
- [ ] **[Marathon lines](decisions/0027-zone-marathons-and-ladder.md)** (_his_): both challenge lines are placeholders.
- [ ] **Words to revisit** — "lv" in the phone header and the idle status line, if the operator still wants to ([0029 §3](decisions/0029-ui-pass-before-sharing.md)).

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

**Before 1.0**

- **Stat bonuses from the color theme** (operator, 2026-12-31) — not designed: the tube of paint you bring gives a bonus. It seems like a purely cosmetic choice until then. Open: whether changing the theme mid-journey changes the bonus.
- **Simpler code by 1.0** (operator, 2026-12-27) — sleek, efficient and easy to understand, with few special cases: simple formulas whose ratios are tuned by testing, like [Progress Knight](reference/progress-knight.md).

**Help and information**

- **[Intuition](decisions/0037-intuition.md)** (operator, 2026-12-31) — optional help as the character's internal monologue. It reads your play style from the play log and suggests what to do next, upgrades or a build. A page by about level 5, replacing the adventure page's goal card (operator, 2027-01-01).
- **Speedrun times** (operator, 2026-12-31) — journeys and their times are on the Statistics page. Personal bests for each split can follow, from the [play log](decisions/0036-play-log.md).
- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.

**Gameplay**

- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gold and a store** (operator, 2026-12-28) — an early idea, not decided: gold to find, maybe only once quests start, with something like a store to spend it in. It could fill gaps between the other systems.
- **Smaller ideas** — named attacks, occasional enemy lines, combat variation, training momentum, more [offline progress](decisions/0025-offline-progress.md) (adventure, bigger steps) and the Act IV dream reset.

**Looks**

- **[Color swatches for the themes](decisions/0035-theme-step.md)** (operator, 2026-12-31) — see each theme's colors before picking it, on iOS too. More themes, or ones to unlock, could follow.
- **Gruvbox for the advanced game** (operator, 2026-12-29) — not designed: warm Gruvbox-style colors as a sign of a more advanced part of the game, for example the Tomes of Magic. Or new themes to unlock on top of the Bob Ross ones, or in their spirit.

**Engineering**

- **Skip CI on a plain rebase** (operator, 2026-12-30) — for another time. Today the preview workflow's `plan` job tests an unchanged diff at most twice, and always tests a PR based on main.
- **The rest** — remaining runes migrations, component tests, TypeScript 7 when supported and GitHub App deployment credentials for HLC mk3.

### Long-term shape (operator, 2026-12-27)

A direction, not a design yet.

- Around level 20 the player ends up fully upgraded. From then on, growth comes from other
  sources, which multiply on top.
- Each prestige resets that climb. A second prestige layer, beyond retreats, later lets the
  player skip that whole stretch, as a quality of life reward.
- Discipline's cap (`upgrades.yaml`) is 60 as a first guess, to be tuned in play. On the current
  curves, reaching level 20 (1e57 EXP) affords about 54 levels, so the last few need the other
  multipliers. An idea for stretching it further: an upgrade that raises Discipline's cap.
