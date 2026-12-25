# Roadmap

**Now — the arsenal.** [0024](decisions/0024-arsenal-and-item-mastery.md) slices 1 and 2
(drops, refining and item mastery for the 10 zone 1 items, and the arsenal page) and
slice 3 (the roaming boss, jewelry and charms) are released in v0.44.0. Next are the
[first retreat](decisions/0012-retreat-and-knowledge.md) (§30) and slice 4, zone 2's items, from gamey-boi's [item kit](drafts/0024-item-kit.md). The slices are in [0024's rollout](decisions/0024-arsenal-and-item-mastery.md#rollout--verification).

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

## 3. Adventure and Gear

[Zone 1](decisions/0005-adventure-mode.md) is playable. The [Act II interlude](decisions/0019-act-interludes.md)
leads into [combat](decisions/0006-combat-ap-equipment.md),
[AP upgrades](decisions/0018-ap-upgrades.md) and the [Bestiary](decisions/0007-bestiary-and-mastery.md).
[Recovery and intel](decisions/0021-adventure-playtest.md) shipped, followed by
[Agility-based timing](decisions/0022-ui-and-fight-speed.md). The simulator
models AP purchases and recovery. Zone 2 has data but remains closed. Zone 1
pickups, equipment and the Gear page shipped in 0.40.0, and fixed-stat
opening retries and zone 2 entry are modelled.

- [ ] Compare purchase order, restart delays and first boss times in both playstyles. Track stat growth, defeats and HP remaining by area.
- [ ] Finish sizing [Gear v1](decisions/0017-gear-v1.md) in the simulator. Choose specials, armor bonus and item curves. Test the zone 2 boundary with and without a partly levelled set.
- [ ] **Arsenal and item level** ([0024](decisions/0024-arsenal-and-item-mastery.md), accepted 2026-12-23). The gear page becomes the arsenal, left of the bestiary, with one row per zone. The layout is approved ([mockup](mockups/arsenal/), fake data). A drop refines an item (+1, up to +100) and scales its main stats ×1 → ×2. Item mastery EXP fills its specials up to the refine level. Retreat keeps half the mastery levels, then a ×3 catch-up. Numbers are gamey-boi's [provisional draft](drafts/0024-gear-numbers.md). Slices 1 and 2 (drops, refine, mastery and the page) are merged, and slice 3 (jewelry) are released. Next: the balance pass and zone 2's items. Item names from the [inbox](inbox/README.md) can come at any time.
- [ ] **Legacy runs.** A run in progress before [0023](decisions/0023-damage-and-offhands.md) still replays under the old rules (no `run.rules`). The operator wants an old save to act like the new one. Decide whether to switch in-progress legacy runs to the new rules.
- [ ] **Per-tier kind split and follow-up soft cap.** Proposed in [0023 numbers §6](drafts/0023-numbers.md), not built. It changes nothing in zone 1, so it can wait for zone 2 gear.
- [ ] **Weapon kind names and reach tags.** Owed by the operator ([0023](decisions/0023-damage-and-offhands.md)).
- [ ] **0024 operator inputs.** 15 items per zone, charm names, training slot sources, levelling bonus size, and placeholder names (Homecoming, Keepsake, Drills). Fill in the [inbox](inbox/README.md).
- [x] **Enemy levels in New York** ([0006 §8c](decisions/0006-combat-ap-equipment.md), 2026-12-25): each area is a level harder. Scaling zone 2 to follow is open.
- [ ] Build remaining zone 1 drops and item progression, open zone 2 and test at phone and desktop widths. Add the Adventure stat sheet, live fight rates and further Statistics breakdowns.
- [ ] Extend persona runs through the first retreat. Check focus thresholds, roaming bosses, boss bonus decay, offline rewards and the cost of sustained entry.
- [ ] Complete zone 2 Bestiary prose with the operator. Add later zones, names and magic glimpses from zone 3 or 4.

### Damage and offhands ✅ Done (v0.41.0)

[0023](decisions/0023-damage-and-offhands.md) is accepted with provisional
numbers. The stack shipped together as one release.

- **[Damage ranges](decisions/0023-damage-and-offhands.md)** — each hit rolls within a range set by weapon kind (heavy, normal, light).
- **[Offhands](decisions/0023-damage-and-offhands.md)** — offhand and shield rolls, follow-ups, parry and shield bands.
- **[Weapon kinds and enemy traits](decisions/0023-damage-and-offhands.md)** — kinds in gear data, traits from drops, and the saved-run `rules` field.
- **[Fight pane](decisions/0023-damage-and-offhands.md)** — damage range and defenses in the defender's column, with a fixed-height log.
- **[Zone 2 gate](decisions/0023-damage-and-offhands.md)** — enemy curves rebalanced and a stronger Aggressive Pigeon restore the gate (superseded gate: [0024](decisions/0024-arsenal-and-item-mastery.md) §4).
- **[0023 sim](decisions/0023-damage-and-offhands.md)** — `npm run sim -- offhand` on the real code.

### Deferred UI work from the Gear playtest

Shipped in **v0.41.1**: upgrade card clipping fixed, the AP "choose one" pair
redesigned ([0018](decisions/0018-ap-upgrades.md)), and cost pills condensed
([0020](decisions/0020-ui-consistency-pass.md) §6).

The log typography, smaller unlock hint and win chance colors in #111
are a first pass. Still open:

- [x] **Adventure unlock page.** Shares one layout with Retreat ([0020](decisions/0020-ui-consistency-pass.md) §9), approved by the operator (2026-12-24).
- [ ] **Adventure area cards.** Reduce the amount of competing information. Revisit the layout of the area list, active fight and logs together on phone and desktop.
- [x] **Arsenal (gear page).** Redesigned under [0024](decisions/0024-arsenal-and-item-mastery.md) §3, unreleased. Live combat stays in the header while changing gear.
- [x] **Retreat page.** Both stages use the same shared layout, approved by the operator (2026-12-24).

Check these screens at 375px and desktop widths in light and dark themes
with the operator before closing the visual review.

## 4. Retreat and beyond

The level 5 mystery tab reveals the stat checklist after five wins and
75 lifetime kills. Journey EXP and AP are tracked. Retreat remains disabled.

- [ ] Size and implement [retreat and knowledge](decisions/0012-retreat-and-knowledge.md), including effort thresholds, resets, boss KP and the knowledge tree.
- [ ] Revisit [Meditation](decisions/0013-meditation.md) at the first or second retreat.
- [ ] After retreats, build the map and [Quest 1](decisions/0008-quests.md) through the Light Golem, then the Act III interlude and Tomes.

## Later

- **Player tools** — [profiles and backups](decisions/0010-profiles-and-backups.md), cloud saves, rate breakdowns, UI scale and one-level upgrade descriptions.
- **Distance and stances** — range posture decides hits: a stance tries to close in or keep distance, the speed gap decides who holds the range, reach weapons hit better at their range and fully ranged ones avoid being hit. Matters most for quests and magic. Builds on [0006 §10](decisions/0006-combat-ap-equipment.md) stances and the reach tag from [0023](decisions/0023-damage-and-offhands.md).
- **Gameplay ideas** — named attacks, occasional enemy lines, combat variation, training momentum, achievements, offline progress outside Adventure and the Act IV dream reset.
- **Engineering** — remaining runes migrations, component tests, TypeScript 7 when supported and GitHub App deployment credentials for HLC mk3.
