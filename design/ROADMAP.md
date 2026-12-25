# Roadmap

**Now: finishing New York.** [Auto-farm](decisions/0018-ap-upgrades.md),
[enemy levels](decisions/0006-combat-ap-equipment.md) (§8c) and the expertise / mastery
names ([0024](decisions/0024-arsenal-and-item-mastery.md) §4) wait for the operator's merge
(#146–#148). Next is the [first retreat](decisions/0012-retreat-and-knowledge.md) (§31),
starting with knowledge points, then zone 2.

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

## 3. Adventure and gear in New York

Zone 1 is playable from start to finish. Shipped so far:

- **[Adventure](decisions/0005-adventure-mode.md)** — five areas with [combat](decisions/0006-combat-ap-equipment.md), recovery and intel ([playtest](decisions/0021-adventure-playtest.md)), and [Agility-based timing](decisions/0022-ui-and-fight-speed.md).
- **[Act II interlude](decisions/0019-act-interludes.md)** — leads into adventure.
- **[Bestiary](decisions/0007-bestiary-and-mastery.md)** — stories, stats and first-kill pickups.
- **[AP upgrades](decisions/0018-ap-upgrades.md)** — the grid, choice pairs and permanent scalers.
- **[Damage and offhands](decisions/0023-damage-and-offhands.md)** — damage ranges, weapon kinds, parry, shields and follow-ups.
- **[Arsenal](decisions/0024-arsenal-and-item-mastery.md)** — drops, item levels, trained bonuses, the roaming boss, jewelry, charms and the slot bonus.
- **[Green and blue cues](decisions/0003-ui-cue-vocabulary.md)** — from the nav icon to the button.
- **[Shared unlock and retreat page](decisions/0020-ui-consistency-pass.md)** — §9.
- **[Progression sims](decisions/0014-balance-simulator.md)** — `gear-progression`, `retreat` and `arrivals` cover drops, AP buying and win chance by area.

Left to do:

- [ ] Merge #146–#148, then playtest: area and boss difficulty, auto-farm's prices (600 and 3,000 AP, not simulated), and mastery on armor.
- [ ] **Items and charms thread** (branch `claude/epic-bohr-graa9c`, docs only, not merged): the operator's item names and flavor text so far, the pizza charms, charms that are always active and survive a retreat, "affinity" for jewelry's growth, and new droppers for the hand items. Merge the docs once its open names are settled, then build it.
- [ ] Before building it: decide what the slot bonus does for charms once they have no slot, check the early fights again with the new droppers, and plan for saves with a charm equipped.
- [ ] [Weapon kind names](decisions/0023-damage-and-offhands.md) and reach tags, from the operator. They block nothing.
- [ ] **Adventure area cards.** Less competing information, and a new look at the area list, fight and logs together, on phone and desktop.
- [ ] Adventure stat sheet, live fight rates and more Statistics breakdowns.
- [ ] Small fixes: the last area still says to beat the boss once it is beaten, "save exported" shows without checking the clipboard copy, and an off-hand either-hand weapon shows its full attack though half counts.
- [ ] **Legacy runs.** A run started before [0023](decisions/0023-damage-and-offhands.md) still finishes under the old rules. Decide whether to switch such runs over or leave them to end on their own.

## 4. The first retreat

The level 5 mystery tab, stat checklist, journey EXP and AP are live, and the
[plan](decisions/0012-retreat-and-knowledge.md) (§31) and [first numbers](drafts/0012-first-retreat-numbers.md)
are accepted as starting values. Slice 1, one shared "fresh run" setup, shipped in 0.46.0.
Slices 2 to 4 are released together.

- [ ] **Slice 2, knowledge points** (draft #139, save 2.12): rebase it onto main, and size the KP bonuses again now that areas are harder.
- [ ] Settle the AP gates, and whether areas should get harder in later runs ([0006 §8c](decisions/0006-combat-ap-equipment.md)).
- [ ] **Slice 4's mockups** for the operator: the retreat page (now → after) and the knowledge page.
- [ ] **Slice 3, the retreat**: the reset, locked items (charms stay), half the trained levels kept and the ×3 catch-up ([0024 §2](decisions/0024-arsenal-and-item-mastery.md)).
- [ ] **Slice 4, the two pages.**
- [ ] Extend the sims to cover boss bonus decay and focus thresholds across retreats.
- [ ] After it: how a stretch past the gates pays, training slots, auto-refine, and auto-farm made permanent through retreats.
- [ ] Revisit [Meditation](decisions/0013-meditation.md) at the first or second retreat.

## 5. Zone 2

New Jersey's areas and enemies are in the data, but the zone is closed. It opens before
players reach their third retreat (operator, 2026-12-25).

- [ ] Set its enemy levels, scaled well above New York's. Starting at level 6 is the proposal ([0006 §8c](decisions/0006-combat-ap-equipment.md)).
- [ ] Its 15 items, from the [item kit](drafts/0024-item-kit.md), and a gear loader for more than one zone.
- [ ] Size the way in again: today's numbers were set before the slot bonus and enemy levels.
- [ ] Per-tier kind split and follow-up soft cap ([0023 numbers §6](drafts/0023-numbers.md)). They change nothing in zone 1.
- [ ] Bestiary prose, with the operator.
- [ ] Open it, and check it at phone and desktop widths.

## 6. Quests and Tomes

- [ ] The map and [Quest 1](decisions/0008-quests.md) through the Light Golem.
- [ ] The Act III interlude and the Tomes.
- [ ] Later zones, with magic glimpses from zone 3 or 4.

## Later

- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.
- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gameplay ideas** — named attacks, occasional enemy lines, combat variation, training momentum, achievements, offline progress (what it pays, and the cost of sustained entry), item expertise speeding up levelling, and the Act IV dream reset.
- **Engineering** — remaining runes migrations, component tests, TypeScript 7 when supported, gzip and cache rules in nginx, and GitHub App deployment credentials for HLC mk3.
