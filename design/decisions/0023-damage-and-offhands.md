# 0023: Damage ranges and offhand defense

- **Status**: Draft
- **Date**: 2026-12-20
- **Scope**: Adventure hits, equipment, combat log, estimates and run replay

## Context

[Combat](0006-combat-ap-equipment.md) rolls extra actions from relative
speed. Repeated hits with the same attack and defense deal identical damage.
[Gear](0017-gear-v1.md) currently changes the four combat stats. The combat
resolver cannot tell a shield from a weapon in the off hand.

## Goals / Non-goals

- Vary individual hits within a readable range, including at low levels where
  one point matters. Keep a first kill attainable without equipment.
- Let players choose between absorbing damage with a shield and keeping
  more attack with a weapon that can parry. Check which choice wins more
  runs and which clears a farmable area faster.
- Keep the same result across reloads and use the same rules for the fight,
  win chance, Bestiary and simulator.
- Evaluate this separately from changing spawn weights and enemy strength.
  A livelier combat log alone cannot demonstrate smoother progression.

## Prior art

[ITRTG](../reference/itrtg.md) inspired the existing speed rolls and
subtractive defense. The trial keeps both to isolate the effect of the
new rolls.

## Direction from the operator

A shield should block most incoming attacks. An offhand weapon keeps
its attack bonus and has a lower chance to parry part of a hit. Neither
response negates the entire hit. A weapon that fits either hand grants
parry only when actually in the off hand. Empty hands grant neither.

Gear specials and later currency upgrades can improve the corresponding
chance. Separate trigger chance from the share absorbed so both have room
to grow. Only one defense can trigger per hit. The source, prices, stacking
and caps for upgrades are open.

## Trial options, pending playtest

On both sides, roll each hit uniformly from 6/7 to 8/7 of the usual damage
after defense. A 14-damage hit becomes 12–16 before a block. Keep fractional
damage internally. Roll the equipped response once per incoming hit.

Without gear, Flatbush clears at stats 6 and 7 stayed at 1.4% and 53.4%
with or without the range on #111. Continue tuning enemy distribution
separately. The initial full-parry experiment is superseded.

Start playtesting with a 60% chance to block 20% of damage and a 20%
chance to parry 15%. This averages 12% and 3% mitigation respectively
before accounting for the items' existing stat bonuses. Test gear specials
or currency upgrades as percentage points added to chance.

| Area and uniform stat level | Shield clear rate | Weapon clear rate |
| --------------------------- | ----------------: | ----------------: |
| Flatbush 6                  |             19.5% |              4.8% |
| Flatbush 7                  |             30.4% |             20.8% |
| Flatbush 9                  |              100% |             99.9% |
| Hoboken 25                  |             27.3% |              3.3% |

At Flatbush 9 the weapon takes 252 seconds per clear versus 280 with
the shield, including failures and recovery. Check the Hoboken gap during
playtesting. Adding ten percentage points to each chance gives 31.8% vs
4.3% there. Increasing absorption to 60% and 30% instead at base chances
gives 74.4% vs 5.0%, making a shield too strong for this gear check.

Each cell uses 3,000 paired seeds with the experimental Flatbush spawn weights (54/34/12), Cat strength 7.176, Jogger 11.178, Commuter 15.732, Penn boss 19.8835
and unchanged Zone 2. Flatbush uses level-one hand items only. Hoboken
uses six level-five pieces including armor. Both use the same main weapon.
The Influencer shield adds defense and the Cat weapon adds attack, so these
compare whole loadouts. No stat leveling during trials. These are simulated
scenarios, independent of when each item becomes available.

## Implementation constraints

- Configure trial values in YAML. Resolve the actual equipped slot for
  either-hand weapons. Include offhand effects in the win estimate cache key.
- Use separate seeded streams for each side's damage and for defense.
  Record the rules version and offhand effect at entry. Keep the old rules
  for existing paid runs through a tested save migration.
- Show the ordinary damage range against the selected enemy, and show
  actual damage and the amount blocked or parried in the combat log.
- Verify both outcomes at the probability boundaries, replay after a
  mid-run swap and reload, and agreement between estimated and live wins.

## Open questions

How much mitigation should come from
the shield's base defense versus its block roll? Enemy-specific defenses
and counterattacks are outside this first trial.
