# 0038: Expertise and set bonuses that matter

- **Status**: Draft. Ideas from the operator (2027-01-01) with the lead's proposals. Nothing is decided
- **Date**: 2027-01-01
- **Scope**: gear specials and set bonus (`gear.yaml`, `armorSetBonus`), combat rules, arsenal page

## Context

- **Expertise bonuses** ([0024](0024-arsenal-and-item-mastery.md)): most items give a few percent of another stat. A zone 1 item pays +5% of one stat
  at expertise 100, so +1% at expertise 20, about where a player moves to zone 2.
- **Set bonus**: all or nothing. Five pieces from one zone give +5% to every stat at level 100 (+6% in zone 2), sized by the lowest level worn.
  Swapping in one piece from the next zone loses all of it.

## The ideas (operator)

- Expertise bonuses should be more consequential than a bonus in another stat: a percentage to all stats, or something else. It may
  belong with a change to the attack mechanics.
- **Partial sets**: 4 of 5 pieces give half the bonus, all 5 give the full one.
- In the late game, with many bonuses around, 3 of 5 might already give a big one.

## Goals / Non-goals

- Goal: a player can feel what an item's expertise does, and say why they wear it.
- Goal: moving to a new zone's set is a series of small choices, not one cliff.
- Non-goal: changing zone 1's balance during the operator's playtest.

## Prior art

Tiered set bonuses are common in action RPGs, often at 2, 4 and 6 pieces. Nothing in `design/reference/` covers them yet, so check real examples before choosing numbers.

## Proposals (lead, not sized)

### 1. Set tiers

| Pieces of one zone | Bonus                                               |
| ------------------ | --------------------------------------------------- |
| 3                  | Nothing in the first zones. A tier for later ones   |
| 4                  | Half of the all-stats bonus                         |
| 5                  | The full all-stats bonus, and later a unique effect |

- The lowest level among the pieces that count still sizes it, so an old set keeps its value while one new piece is trained.
- With five armor slots, a 3-piece tier lets a 3 + 2 mix work. A 2-piece tier would let two sets pay at once.

### 2. One signature effect per item

Combat already has block, deflect, parry, dodge, follow-up hits, shock damage and healing. Zone 2's shield, foam finger and e-bike battery already use three
of these in place of a stat. The same could reach armor, for example:

| Slot        | Possible effect                                |
| ----------- | ---------------------------------------------- |
| Helm        | Less random damage: the lowest rolls go up     |
| Gauntlets   | A chance for a follow-up hit with any weapon   |
| Breastplate | The first hit of each fight is blocked         |
| Legs        | Heals a little between fights                  |
| Boots       | The first round of each fight has an extra hit |

### 3. Ways to pay it out

| Option                                 | For                                             | Against                                                         |
| -------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| A percentage to all stats              | Simple, always useful                           | Every item feels the same, and it overlaps with the set bonus   |
| A signature effect that grows smoothly | Items differ. Fits how expertise works today    | 1% of an effect at expertise 1 still can't be felt              |
| **Steps at 10, 25, 50 and 100**        | Each step is an event. 10 is within early reach | Flat stretches between steps. Needs a display for the next step |

**The lead would start with** set tiers, because they are small and fix the cliff. Then signature effects paid in steps, together with any change to attack mechanics.

## Rollout & verification

- Derived from saved items, so probably no save change. Chances fixed when a run starts must be saved with the run, and new combat rolls need a new `COMBAT_RULES`.
- gamey-boi sizes every number, and the gear sims compare runs before and after. Both bonuses feed zone 2's gate.
- Nothing changes in zone 1 until the playtest there is done.

## Open questions

1. What should change in the attack mechanics? These effects depend on it.
2. Do zones 1 and 2 get the new effects, or do they start at zone 3?
3. Does an effect replace today's stat bonus, or come on top?
4. Should one zone's full set have an effect of its own?
