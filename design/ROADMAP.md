# Roadmap

**Now — getting ready to share.** Zone 2 is open and its stories are written. The next milestone is a version the
operator can share more seriously ([section 3](#3-ready-to-share)). A huddle settles its open questions first: the
agenda is in the [handoff](HANDOFF.md#next-session-starts-here).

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

## 3. Ready to share

The goal (operator, 2026-12-29): zones 1 and 2 play well from start to end, players know it is an early version,
and whoever reaches the end can tell him so. One release number marks it.

**How much there is to play** (sim, 2026-12-29, [table](drafts/0024-zone-2-levels.md#hours-to-the-end-of-zone-2-2026-12-29)),
active / passive: the zone 1 boss at about 6 / 9 h, the first retreat at 8 / 10.5 h, and the end of zone 2 at about
34 / 41 h, on the fifth journey. No person has played it through yet, and the transition run isn't in these numbers.

To build:

- [ ] **Minor UI tweaks.** The journal's act heading is done (operator, 2026-12-29). The rest comes from an `/ideate` with him.
- [ ] **Early version notice**: the banner, and new wording on the about page ([details](HANDOFF.md#next-session-starts-here)).
- [ ] **End of content notice** (operator, 2026-12-29). It stands where zone 3 would be, so it appears once zone 2's marathon is won: more is
      coming soon, with a link to let the operator know they got there. Today the boss area only says "stay tuned."
- [ ] **Feedback link**, for that notice and the about page. One Google Form or two (general feedback, and "I ran out of content"). Not made yet: he makes it, or connects the tools so an agent can.
- [ ] **[Transition run](decisions/0021-adventure-playtest.md)**: a marathon that ends with the roaming boss and opens the next zone. **Zone 2 needs its own too**, before the end of content notice.
- [ ] **[Retreat scene and story repeats](decisions/0026-story-repeats.md)**. The scene and the first chapter 3 entry are written.
- [ ] **Help pages** for act II. The operator writes them in the [inbox](inbox/0004-notes.yaml).

Then, in this order (proposed):

- [ ] **Rebalance**, once the features are in, and measure the hours again.
- [ ] **The operator's playtest from a fresh start**, through the first retreat at least.
- [ ] **[Fresh start for everyone](decisions/0009-save-migrations.md#fresh-start-at-01000-operator-2026-12-29)** (operator, 2026-12-29). It goes with this
      release: players of older versions reset, and get a one-time credit for what they had done. Needs a design.
- [ ] **Release it as 0.100.0** (operator, 2026-12-29). It needs a deliberate step ([how](HANDOFF.md#tooling-gotchas)).

After sharing (operator, 2026-12-29):

- [ ] **[Per-enemy ladder](decisions/0021-adventure-playtest.md#the-per-enemy-ladder-operator-2026-12-29-not-built)**, with its special reward.
- [ ] **Achievements** (operator, 2026-12-29): keep them in mind while building, because their bonuses matter. Start from the
      [outline](OUTLINE.md)'s achievements page and the ladder's completionist reward.
- [ ] **KP tier 2** ([0012 §33](decisions/0012-retreat-and-knowledge.md)). The operator put outside testers before it.

## 4. Adventure and Gear

[Zone 1](decisions/0005-adventure-mode.md) is playable. The [Act II interlude](decisions/0019-act-interludes.md)
leads into [combat](decisions/0006-combat-ap-equipment.md),
[AP upgrades](decisions/0018-ap-upgrades.md) and the [Bestiary](decisions/0007-bestiary-and-mastery.md).
[Recovery and intel](decisions/0021-adventure-playtest.md) shipped, followed by
[Agility-based timing](decisions/0022-ui-and-fight-speed.md). The simulator
models AP purchases and recovery. Zone 1
pickups, equipment and the Gear page shipped in 0.40.0, and fixed-stat
opening retries and zone 2 entry are modelled. The [arsenal](decisions/0024-arsenal-and-item-mastery.md)
replaced that page: drops, item levels and mastery, then the roaming boss, jewelry and charms
(0.44.0), the slot bonus and auto-farm. New York's enemies gain
[levels](decisions/0006-combat-ap-equipment.md) by area (§8c). [Zone 2](drafts/0024-zone-2-levels.md) opened in 0.65.0
at levels 6 to 10, with its items, and its 7 enemy stories followed in 0.67.0.

- [ ] Compare purchase order, restart delays and first boss times in both playstyles. Track stat growth, defeats and HP remaining by area.
- [ ] Finish sizing gear in the simulator ([0024](decisions/0024-arsenal-and-item-mastery.md)): specials (the e-bike battery's shock too), armor bonus and item curves. Test the zone 2 boundary with and without a partly levelled set.
- [ ] **Item themes** ([0024 §6](decisions/0024-arsenal-and-item-mastery.md)). Zones 1 and 2 are built. Zones 3 and up need enemies and items. The operator's answers go in the [inbox](inbox/README.md).
- [ ] **Zone 1 pace.** The new droppers slow the first run: the first retreat takes 0.7 h longer active and 1.1 h longer passive. Keep it for now: the operator will playtest from a fresh start first (2026-12-27). If it changes, retune zone 2 too.
- [ ] **Other charm abilities** (0024 §6). Charms are always active (0.57.0) and the pizza set bonus is built. gamey-boi owes the other charm's abilities in zones 3 and 4.
- [ ] **Legacy runs.** A run in progress before [0023](decisions/0023-damage-and-offhands.md) still replays under the old rules (no `run.rules`). They finish under the old rules (operator, 2026-12-25). Proposed, not ruled on: retire that code at 1.0.
- [ ] **Per-tier kind split and follow-up soft cap.** Proposed in [0023 numbers §6](drafts/0023-numbers.md), not built. It changes nothing in zone 1, so it can wait for zone 2 gear.
- [ ] **Weapon kind names and reach tags.** Owed by the operator ([0023](decisions/0023-damage-and-offhands.md)).
- [ ] **0024 operator inputs.** Training slot sources, levelling bonus size, and placeholder names (Homecoming, Keepsake, Drills). Fill in the [inbox](inbox/README.md).
- [ ] Add the Adventure stat sheet and further Statistics breakdowns.
- [ ] Extend persona runs through the first retreat. Check focus thresholds, roaming bosses, boss bonus decay, offline rewards and the cost of sustained entry.
- [ ] Add later zones, names and magic glimpses from zone 3 or 4.

### Damage and offhands ✅ Done (v0.41.0)

[0023](decisions/0023-damage-and-offhands.md) is accepted with provisional
numbers. The stack shipped together as one release.

- **[Damage ranges](decisions/0023-damage-and-offhands.md)** — each hit rolls within a range set by weapon kind (heavy, normal, light).
- **[Offhands](decisions/0023-damage-and-offhands.md)** — offhand and shield rolls, follow-ups, parry and shield bands.
- **[Weapon kinds and enemy traits](decisions/0023-damage-and-offhands.md)** — kinds in gear data, traits from drops, and the saved-run `rules` field.
- **[Fight pane](decisions/0023-damage-and-offhands.md)** — damage range and defenses in the defender's column, with a fixed-height log.
- **[Zone 2 gate](decisions/0023-damage-and-offhands.md)** — enemy curves rebalanced and a stronger Aggressive Pigeon restore the gate (superseded gate: [0024](decisions/0024-arsenal-and-item-mastery.md) §4).

### Deferred UI work from the Gear playtest

Shipped in **v0.41.1**: upgrade card clipping fixed, the AP "choose one" pair
redesigned ([0018](decisions/0018-ap-upgrades.md)), and cost pills condensed
([0020](decisions/0020-ui-consistency-pass.md) §6).

The log typography, smaller unlock hint and win chance colors in #111
are a first pass. The unlock and retreat pages now share one layout
([0020](decisions/0020-ui-consistency-pass.md) §9), approved by the operator (2026-12-24), and
the arsenal replaced the gear page. Still open:

- [ ] **Adventure area cards.** Reduce the amount of competing information. Revisit the layout of the area list, active fight and logs together on phone and desktop.

Check these screens at 375px and desktop widths in light and dark themes
with the operator before closing the visual review.

## 5. Retreat and beyond

The level 5 mystery tab reveals the stat checklist after five wins and
75 lifetime kills. Journey EXP and AP are tracked. The
retreat and its pages are released (0.56.0).

- [ ] Playtest the first [retreat and knowledge](decisions/0012-retreat-and-knowledge.md) (§31), released in 0.56.0. Later parts: overflow, Renown, milestones and the full trees.
- [ ] **Enemy levels rise with each retreat** (operator, 2026-12-26; [0006 §8c](decisions/0006-combat-ap-equipment.md)). Now +1 level per retreat (operator, 2026-12-29; first tried at +2, [numbers](drafts/0012-first-retreat-numbers.md) §10).
- [ ] **[Remembering](decisions/0026-story-repeats.md#remembering-operator-2026-12-29)** (operator, 2026-12-29). The rest of chapter 3, between the repeats, and how the journal marks a repeat. A direction with open questions.
- [ ] Revisit [Meditation](decisions/0013-meditation.md) at the first or second retreat.
- [ ] After retreats, build the map and [Quest 1](decisions/0008-quests.md) through the Light Golem, then the Act III interlude and Tomes.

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

- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.
- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gruvbox for the advanced game** (operator, 2026-12-29) — an idea, not designed: warm Gruvbox-style colours as a sign of a more advanced part of the game, for example the Tomes of Magic. Or new themes to unlock on top of the Bob Ross ones, or in their spirit.
- **Gameplay ideas** — named attacks, occasional enemy lines, combat variation, training momentum, more [offline progress](decisions/0025-offline-progress.md) (adventure, bigger steps) and the Act IV dream reset.
- **[Challenge mode](decisions/0021-adventure-playtest.md#challenge-mode-operators-idea-2026-12-29-not-designed)** (operator, 2026-12-29) — an idea: longer runs, or runs of bosses only, for bonuses.
- **Gold and a store** (operator, 2026-12-28) — an early idea, not decided: gold to find, maybe only once quests start, with something like a store to spend it in. It could fill gaps between the other systems.
- **Simpler code by 1.0** (operator, 2026-12-27) — sleek, efficient and easy to understand, with few special cases: simple formulas whose ratios are tuned by testing, like [Progress Knight](reference/progress-knight.md).
- **Engineering** — remaining runes migrations, component tests, TypeScript 7 when supported and GitHub App deployment credentials for HLC mk3.
