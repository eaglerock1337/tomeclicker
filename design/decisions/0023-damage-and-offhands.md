# 0023: Damage ranges and offhand defense

- **Status**: Accepted (numbers provisional), 2026-12-20. Shipped in 0.41.0
- **Date**: 2026-12-20
- **Scope**: Adventure hits, equipment, combat log, estimates and run replay

## Context

[Combat](0006-combat-ap-equipment.md) rolls extra actions from relative speed,
and repeated hits with the same attack and defense deal identical damage.
[Gear](0017-gear-v1.md) changes the four combat stats, but the resolver cannot
tell a shield from a weapon in the off hand.

## Goals / Non-goals

- Vary hits within a readable range, with a first kill possible without gear.
- Let players trade a shield's absorption for a weapon's attack and parry.
  Check which wins more runs and clears farms faster.
- Keep results identical across reloads and across the fight, win chance,
  Bestiary and simulator.
- Judge this apart from spawn weights and enemy strength.

## Prior art

[ITRTG](../reference/itrtg.md) inspired the speed rolls and subtractive
defense, which stay to isolate the new rolls.

Background: the Codex trial predates the 2026-12-20 answers, mixed trial and
live settings, and its scripts were never committed. Its numbers are not sized.

## Decision

### Approach

- **Build first, balance once** (operator, 2026-12-20). Ranges and offhand rolls
  enter the resolver first. Each effect is a YAML knob where 0 turns it off.
- **Legacy rules replay bit-identically** (operator, 2026-12-20). See Saves.
- **Knob-at-0 comparison after build** (operator, 2026-12-20). Offhand at 0,
  range at 0 and old enemy stats, with committed scripts.

### Roles

- **Heavy plus shield wins survival** at zone boundaries (operator, 2026-12-20).
- **Light plus offhand wins farming** on time per clear (operator, 2026-12-20).
  Faster play earns more, and both pairings keep a use.
- **The kind split widens by tier** (operator, 2026-12-20). Zones 1 and 2 share one split, doubled on 2027-01-01 (operator).

### Weapon kinds

- **Range** (operator, 2026-12-20): ±7%, ±14% or ±28%. A 14-damage hit becomes
  13–15, 12–16 or 10–18. Unarmed fighters and enemies without a weapon use ±14%.
- **Speed and premium** (operator, 2026-12-20). Lighter kinds are faster and pair
  with an offhand; heavier kinds are slower and pair with a shield. Wider kinds
  average a little more damage. Kind speed is ordinary speed (0006 §14).
- **Zone 1** (operator, 2026-12-20; droppers since moved, [0024](0024-arsenal-and-item-mastery.md)
  §6). Sewer Rat main is heavy (with the Influencer
  shield). Angry Commuter main is light (with the Jogger's offhand). Bodega Cat's
  either-hand weapon is normal. Higher tiers add kinds.
- **Names** are `TODO(operator):` placeholders.

### Hand items

- **Attack ratios** (operator, 2026-12-20). Against a focused main weapon at 100:
  offhand-only 50; either-hand 80 in the main hand, 40 in the off hand. Either-hand
  items never reach a specialist's peak.
- **Gear data** (operator, 2026-12-20). Zone 1 offhand goes from 0.7 to 0.5
  attack; either-hand gives half its attack in the off hand (0.8 to 0.4). Saves
  keep their items.
- **Off hand only** (operator, 2026-12-20). Parry only in the off hand; empty
  hands grant neither.
- **An offhand weapon's attack feeds only follow-ups** (operator,
  2026-12-21). It no longer adds to main hits; its special and other bonuses
  still apply to the player. Weak early, it grows with item level.

### Follow-up hits

- **Surplus-action windows** (operator, 2026-12-20). A window opens for each
  action beyond the enemy's that round, so an even round gives none and Agility
  buys windows. Only a landed main hit opens one: any defense (deflect,
  block or parry) closes the window (operator, 2026-12-21).
- **Chance** (operator, 2026-12-20). Each window rolls once and never fires
  automatically: the item base plus 0.25 per speed-ratio step above 1. Upgrades
  add to the base.
- **Soft cap** (operator, 2026-12-20). Past the cap, extra chance has diminishing
  returns and never makes a follow-up certain.
- **Damage** (operator, 2026-12-20). 50% of Strength attack plus the offhand
  item's attack, then the main weapon's range and enemy defense.
- **Buffs apply** (operator, 2026-12-21). Once round attack buffs exist,
  follow-ups get them too.
- **Outside the action cap** (operator, 2026-12-20). At most one per window, so
  at most two per round (3 actions against 1).

### Defenses

- **Flat chances per hit** (operator, 2026-12-20). Parry, block and deflect roll
  a fixed chance; speed does not change them. Upgrades raise them later.
- **Parry** (operator, 2026-12-20): 20% chance to absorb 35%.
- **Shield** (operator, 2026-12-20). One roll: 10% deflect, else 50% block 25%,
  else a full hit (22.5% average). Bands are absolute. Keeps +1 defense.
- **One defense per hit** (operator, 2026-12-20). Only the equipped response rolls.

### Enemies

- **Ranges and traits follow the drop** (operator, 2026-12-20). Enemies roll
  their drop's range, ±14% with none. A shield drop blocks and deflects; an
  offhand drop gives follow-ups and parry. Players see the trait before the item.
- **Bodega Cat** (operator, 2026-12-20): follow-ups only, no parry. Jogger adds
  parry.
- **Overrides** (operator, 2026-12-20). Per-enemy values live in `zones.yaml`.
- **Curves** (operator, 2026-12-20). Each enemy is harder than the one before,
  each zone steeper still. Gear bridges gaps only as far as its level allows.
  Enemy changes are a separate knob in the balance pass.
- **First kill and zone 2** (operator, 2026-12-20). A harder gearless first kill
  is accepted, superseding 0017's softer aim. The zone 2 gate must scale harder.
  _Superseded for the gate by [0024](0024-arsenal-and-item-mastery.md) §4 (operator, 2026-12-22):_ the gate is a full 7-piece set (5 armor and 2 hands) at +20 refine and mastery 20, not six level-5 pieces. The Pigeon λ 19.6 from the balance pass is unchanged. The gate numbers stay provisional (gamey-boi's draft, 0024 §1).

### Saves

- **Saved-run rules field** (operator, 2026-12-20). Optional, recorded at entry;
  absent means old rules, so old runs replay bit-identically. No version bump.
- **Test and ledger** (operator, 2026-12-20). A test loads an old mid-run save;
  leftovers go in [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md).

### Display

- **Fight pane**: the ordinary damage range against the selected enemy.
- **Combat log** (operator, 2026-12-20). A follow-up gets its own row. Block, parry
  or deflect sits on the hit's row in the **defender's** column, in smaller
  text: you hit for 6, the enemy blocked 2, reads `6 dmg` left and `blocked 2`
  right (operator, 2026-12-21).
- **Log box** (operator, 2026-12-21): one fixed height that scrolls, holding
  only the current fight. It never grows the page.

### Delivery

- **Native PR stack**, merged together for one release (operator, 2026-12-20):
  damage range; offhand and shield rolls; the 0023 sim on the real code as its
  own PR; kinds, gear data and saved-run field; fight pane and log UI; balance
  pass with enemy curves as their own commit.
- **Sim first, preview after** (operator, 2026-12-20). Afterwards: item EXP, drops,
  chests, then the zone 2 gate.

### Distance

Not built now (operator, 2026-12-20). Kinds carry a reach tag (melee,
short-range, long-range or area) with no effect yet. The `Stance` hook in
`combat.ts` stays, so range can later scale hit, damage and defense without
reshaping kinds or the saved-run field. See [ROADMAP Later](../ROADMAP.md#later),
0006 §9a and §10.

## Numbers

gamey-boi's [numbers draft](../drafts/0023-numbers.md) is approved as starting
values (operator, 2026-12-20), tuned in the balance pass.

| Kind   | Speed | Range | Damage |
| ------ | ----: | ----: | -----: |
| heavy  |  −10% |  ±28% |   +16% |
| normal |    0% |  ±14% |     0% |
| light  |  +10% |   ±7% |    −8% |

Light is +20% speed with a weapon in the off hand, for the player only (operator, 2027-01-01, [results](0031-rebalance.md#fast-weapons-pair-with-an-offhand-weapon-2027-01-01)).
The gap between heavy and light was doubled in both zones on 2027-01-01 (operator), from −5/+8% and +5/−4%. Enemies carry the
damage too. Results are in [0031](0031-rebalance.md#weapon-weights-doubled-2027-01-01).

- **Follow-up**: base 25% offhand-only, 20% either-hand in the off hand, plus
  0.25 per speed-ratio step, soft cap near 60%.
- **Parry** 20% for 35%. **Shield** 10% deflect, else 50% block 25%.
- **Known cost**: the Influencer's shield cuts the gearless level 5 first kill
  from about 85% to 59% (draft simulation), accepted above.

## Implementation constraints

- Resolve the equipped slot for either-hand weapons; key the win estimate cache
  on offhand effects.
- Use separate seeded streams for each side's damage and for defense.
- Test both outcomes at probability boundaries, replay after a mid-run swap and
  reload, and check estimated against live wins.

## Open questions

- Kind names (operator).
- Whether the split widens again from zone 3, and the soft cap curve. The [draft](../drafts/0023-numbers.md) stops at double,
  because past it a heavy weapon with a shield clears slower than empty hands.
- Zone 2 gate and enemy curves (balance pass).
- Upgrade sources, prices and caps for every chance.
