# Roadmap

**Now — getting ready to share.** Zone 2 is open and its stories are written. The next milestone is 0.100.0, the version the
operator shares more seriously ([section 3](#3-ready-to-share-01000)). Next: build the
[UI pass](decisions/0029-ui-pass-before-sharing.md). The [handoff](HANDOFF.md#next-session-starts-here) has the build order.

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

The goal (operator, 2026-12-29): zones 1 and 2 play well from start to end, players know it is an early version,
and whoever reaches the end can tell him so. One release number marks it.

**How much there is to play** (sim, 2026-12-29, [table](drafts/0024-zone-2-levels.md#hours-to-the-end-of-zone-2-2026-12-29)),
active / passive: the zone 1 boss at about 6 / 9 h, the first retreat at 8 / 10.5 h, and the end of zone 2 at about
34 / 41 h, on the fifth journey. No person has played it through yet, and the transition run isn't in these numbers.

To build:

- [ ] **[UI pass](decisions/0029-ui-pass-before-sharing.md)** (operator, 2026-12-29): goals for levels 1 and 2, help on the first fights, header bars that fit, a page menu, a new link preview and small polish. The act headings and the `???` page's text are done.
- [ ] **Early version notice**: the banner, from level 2, and new wording on the about page ([details](HANDOFF.md#next-session-starts-here)).
- [ ] **End of content notice** (operator, 2026-12-29). It stands where zone 3 would be, so it appears once zone 2's marathon is won: more is
      coming soon, with a link to let the operator know they got there. Today the boss area only says "stay tuned."
- [ ] **Feedback links** (operator, 2026-12-30): two Google Forms, one for general feedback and one for players who ran out of content. He makes them
      from questions an agent writes.
- [ ] **[Transition run](decisions/0027-zone-marathons-and-ladder.md)**: a marathon that ends with the roaming boss and opens the next zone. **Zone 2 gets its own too**, with
      enemies that speed up, before the end of content notice.
- [ ] **[Retreat scene and story repeats](decisions/0026-story-repeats.md)**. The scene and the first chapter 3 entry are written.
- [ ] **Help pages** for act II. The operator writes them in the [inbox](inbox/0004-notes.yaml).

Then, in this order (proposed):

- [ ] **Rebalance**, once the features are in, and measure the hours again.
- [ ] **The operator's playtest from a fresh start**, through the first retreat at least.
- [ ] **[Fresh start for everyone](decisions/0028-fresh-start.md)** (operator, 2026-12-29). It goes with this
      release: players of older versions reset, and get 1 to 3 KP at their first retreat for how far they had got.
- [ ] **Release it as 0.100.0** (operator, 2026-12-29). It needs a deliberate step ([how](HANDOFF.md#tooling-gotchas)).

After sharing (operator, 2026-12-29):

- [ ] **[Per-enemy ladder](decisions/0027-zone-marathons-and-ladder.md#4-the-per-enemy-ladder)**, with its special reward.
- [ ] **Achievements** (operator, 2026-12-29): keep them in mind while building, because their bonuses matter. Start from the
      [outline](OUTLINE.md)'s achievements page and the ladder's completionist reward.
- [ ] **KP tier 2** ([0012 §33](decisions/0012-retreat-and-knowledge.md)). The operator put outside testers before it.

## 4. Adventure and Gear

Zones 1 and 2 are playable. Shipped so far:

- **[World](decisions/0005-adventure-mode.md)** — New York and NJ Transit, five areas each, with [enemy levels](drafts/0024-zone-2-levels.md) that rise by 1 a retreat.
- **[Combat](decisions/0006-combat-ap-equipment.md)** — fights that play out alone, [Agility-based timing](decisions/0022-ui-and-fight-speed.md) and live fight rates.
- **[Damage and offhands](decisions/0023-damage-and-offhands.md)** — damage ranges, weapon kinds, parries and shields.
- **[AP upgrades](decisions/0018-ap-upgrades.md)** — the grid, five scalers and auto-farm.
- **[Bestiary](decisions/0007-bestiary-and-mastery.md)** — stories and bonuses, with [intel and defeat recovery](decisions/0021-adventure-playtest.md).
- **[Arsenal](decisions/0024-arsenal-and-item-mastery.md)** — drops, item levels, expertise, mastery, jewelry and charms, with both zones' items.
- **[Act II interlude](decisions/0019-act-interludes.md)** — the cutscene that opens adventure.

Tuning, with the rebalance:

- [ ] **Zone 1 pace.** The new droppers make the first retreat 0.7 h later active and 1.1 h later passive. Kept until the operator's playtest (2026-12-27). If it changes, retune zone 2 too.
- [ ] **Gear sizing** ([0024](decisions/0024-arsenal-and-item-mastery.md)): specials, the e-bike battery's shock, armor bonus and item curves, and the zone 2 boundary with and without a partly levelled set.
- [ ] **Pace by playstyle**: purchase order, restart delays and first boss times, with stat growth, defeats and HP remaining by area.
- [ ] **Longer persona runs**, through the first retreat: focus thresholds, roaming bosses, boss bonus decay, offline rewards and the cost of sustained entry.
- [ ] **Per-tier kind split and follow-up soft cap.** Proposed in [0023 numbers §6](drafts/0023-numbers.md), not built.

Screens:

- [ ] **Adventure area cards.** Less competing information, and one look at the area list, active fight and logs together, on phone and desktop. Check it with the operator at 375px and desktop widths in both themes.
- [ ] **Adventure stat sheet** and further Statistics breakdowns.

Waiting on the operator, in the [inbox](inbox/README.md):

- [ ] **A remark under each adventure goal**, in the character's voice ([0029 §9](decisions/0029-ui-pass-before-sharing.md)).
- [ ] **Weapon kind names and reach tags** ([0023](decisions/0023-damage-and-offhands.md)).
- [ ] **Arsenal values** ([0024](decisions/0024-arsenal-and-item-mastery.md)): training slot sources, the levelling bonus's size, and the placeholder names (Homecoming, Keepsake, Drills).

Zone 3 and on:

- [ ] **Enemies, items and names** ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)), his to write, and magic glimpses from zone 3 or 4.
- [ ] **The other charm's abilities** in zones 3 and 4 (gamey-boi).

Cleanup:

- [ ] **Legacy runs.** A run from before [0023](decisions/0023-damage-and-offhands.md) finishes under its old rules (operator, 2026-12-25). Proposed: retire that code with the [fresh start](decisions/0028-fresh-start.md).

## 5. Retreat and beyond

Shipped so far:

- **[Retreat](decisions/0012-retreat-and-knowledge.md)** — the first retreat, its checklist and its pages.
- **[Knowledge](decisions/0012-retreat-and-knowledge.md)** — the KP tree's tier 1, with KP income that grows from the fourth retreat.
- **[Offline progress](decisions/0025-offline-progress.md)** — a KP upgrade pays the Library for time away.

Still to do:

- [ ] **Playtest the first retreat**, then size the KP upgrades from it ([0012 §32](decisions/0012-retreat-and-knowledge.md)).
- [ ] **Later knowledge** ([0012](decisions/0012-retreat-and-knowledge.md)): overflow, Renown, milestones and the full trees.
- [ ] **[Remembering](decisions/0026-story-repeats.md#remembering-operator-2026-12-29)** (operator, 2026-12-29). The rest of chapter 3, between the repeats, and how the journal marks a repeat. A direction with open questions.
- [ ] **[Meditation](decisions/0013-meditation.md)**, at the first or second retreat.
- [ ] **The map and [Quest 1](decisions/0008-quests.md)**, through the Light Golem, then the Act III interlude and Tomes.

### Long-term shape (operator, 2026-12-27)

A direction, not a design yet.

- Around level 20 the player ends up fully upgraded. From then on, growth comes from other
  sources, which multiply on top.
- Each prestige resets that climb. A second prestige layer, beyond retreats, later lets the
  player skip that whole stretch, as a quality of life reward.
- Discipline's cap (`upgrades.yaml`) is 60 as a first guess, to be tuned in play. On the current
  curves, reaching level 20 (1e57 EXP) affords about 54 levels, so the last few need the other
  multipliers. An idea for stretching it further: an upgrade that raises Discipline's cap.

## What 1.0 means (operator, 2026-12-29)

Part of the Tomes game is in. At the least, the player unlocks the Tomes and finds a splash screen in place of their page: coming
soon, with another form to hurry him along. From then on [no save is ever lost](SAVE-MIGRATIONS.md). It is a long way off.

## Later

- **Named sidebar** (operator, 2026-12-29) — page names always open at the left on desktop, soon after sharing ([0029 §4](decisions/0029-ui-pass-before-sharing.md)).
- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.
- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gruvbox for the advanced game** (operator, 2026-12-29) — an idea, not designed: warm Gruvbox-style colours as a sign of a more advanced part of the game, for example the Tomes of Magic. Or new themes to unlock on top of the Bob Ross ones, or in their spirit.
- **Gameplay ideas** — named attacks, occasional enemy lines, combat variation, training momentum, more [offline progress](decisions/0025-offline-progress.md) (adventure, bigger steps) and the Act IV dream reset.
- **[Challenge mode](decisions/0027-zone-marathons-and-ladder.md#5-challenge-mode-operators-idea-not-designed)** (operator, 2026-12-29) — an idea: longer runs, or runs of bosses only, for bonuses.
- **Gold and a store** (operator, 2026-12-28) — an early idea, not decided: gold to find, maybe only once quests start, with something like a store to spend it in. It could fill gaps between the other systems.
- **Simpler code by 1.0** (operator, 2026-12-27) — sleek, efficient and easy to understand, with few special cases: simple formulas whose ratios are tuned by testing, like [Progress Knight](reference/progress-knight.md).
- **Engineering** — remaining runes migrations, component tests, TypeScript 7 when supported and GitHub App deployment credentials for HLC mk3.
