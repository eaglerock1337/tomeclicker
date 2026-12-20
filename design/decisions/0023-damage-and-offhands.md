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

### Operator answers, 2026-12-20

These supersede the direction above where they differ.

- **Build first, balance once.** Damage ranges and offhand rolls go into
  the resolver before any further balance work, since they are wanted
  anyway. Every new effect is a YAML knob where 0 turns it off. The
  comparison by knob (offhand at 0, range at 0, old enemy stats) runs after
  implementation, with the scripts committed, instead of as a gate before
  it. Legacy rules must replay bit-identically.
- **Two roles.** An offhand weapon is "I want to clear this faster"; a
  shield is "I need to take this carefully". Balance checks both: the
  weapon wins on time per clear, the shield wins on survival at zone
  boundaries.
- **Offhand weapon.** It adds damage through an extra hit and can parry.
  - The extra hit uses a cadence window: after a landed main hit, the
    offhand may strike only if the enemy has not acted yet this round (no
    strike back, no block in between). More speed (agility) gives more such
    windows, building on the existing per-round speed ordering. Size and
    damage share are for gamey-boi.
  - Parry absorbs 25–50% of a hit when it fires. Its chance starts low
    (about 20%) and grows through AP, KP and gear later.
- **Shield.** One roll per incoming hit with two bands: a smaller chance
  to deflect the hit entirely, else a chance to block part of it, else a
  full hit. This replaces "neither response negates the entire hit" for
  the shield; deflect is the shield's own advantage.
- **Enemies.** Enemies roll the same damage range. Per-enemy block, parry,
  deflect and extra-hit values are allowed in `zones.yaml` from the start.
- **Enemy curves.** Each enemy is harder than the one before on a
  punishing scale, and each zone's scale is steeper still. Gear bridges
  both gaps: unleveled gear helps short-term persistence to the boss, but
  bridging a zone gap needs leveled gear. Enemy changes stay a separate
  knob and commit within the same balance pass.
- **Saves.** An optional rules field on the saved run, absent meaning the
  old rules; no format version bump. Add a test that loads an old mid-run
  save and log the leftover in [SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md).
  The operator expects such fields to accumulate until a major migration.
- **Order.** This doc ships first; item EXP, drops and chests follow; then
  the zone 2 gate is balanced with leveled gear.

### Ideate round 1, 2026-12-20

- **Extra-hit window: surplus actions** (operator, 2026-12-20). A window
  opens only on actions the player has beyond the enemy's in that round
  (player 2, enemy 1: one window). An evenly matched round gives none, so
  Agility is what buys windows.
- **Hand item attack ratios** (operator, 2026-12-20). Within a zone, an
  offhand-only weapon has about 50% of a focused main weapon's attack. An
  either-hand weapon has about 80% in the main hand and half that (about
  40%) in the off hand. Example: main 100, offhand-only 50, either-hand 80
  main / 40 off. Either-hand items let a player train one weapon for either
  slot but never reach a specialist's peak.
- **Follow-up hits: Agility sets the chance, Strength the damage**
  (operator, 2026-12-20). Every surplus-action window rolls a chance to
  fire; it never fires automatically. Formulas are in round 2.
- **Defense rolls are flat per hit** (operator, 2026-12-20). Parry, block
  and deflect roll a fixed chance on each incoming hit; upgrades raise the
  chance later. Speed does not change them.
- **Damage range comes from the main weapon type** (operator, 2026-12-20).
  Hand items carry a range type in `gear.yaml` (e.g. steady, normal, wild).
  Unarmed fighters and enemies default to the trial's ±14% (6/7–8/7), with
  per-enemy overrides. Widths and kinds are in round 2.
- **Shield starting bands** (operator, 2026-12-20): 10% deflect, else 50%
  block absorbing 25%, else a full hit. Average mitigation 10% + 50% × 25%
  = 22.5%, before the shield's defense stat. Provisional for gamey-boi.
- **Enemy traits follow their drop** (operator, 2026-12-20). An enemy that
  drops a shield blocks and deflects; one that drops an offhand weapon gets
  follow-up hits and parries. Players see the trait before they earn the
  item.

### Ideate round 2, 2026-12-20

- **Range widths** (operator, 2026-12-20): three widths, ±7%, ±14% and
  ±28%. A 14-damage hit becomes 13–15, 12–16 or 10–18.
- **Range follows weapon kind** (operator, 2026-12-20). Each main weapon
  kind sets its range; kind names are the operator's. Wider kinds average
  a little more damage in exchange for a lower floor (e.g. +5% at ±28%);
  the premium per kind is for gamey-boi.
- **Weapon kinds also set attack speed** (operator, 2026-12-20). Lighter,
  faster kinds give more surplus actions, so more follow-up windows: they
  pair with an offhand weapon. Heavier kinds are slower with a higher
  ceiling and a wider range: they pair with a shield. Early zones keep the
  choice simple so the offhand is a clear early decision; higher tiers add
  kinds for more varied play. The zone 1 main weapons already differ this
  way (one gives attack, one gives speed in `gear.yaml`).
- **Follow-up chance** (operator, 2026-12-20): the offhand item's base
  chance plus a bonus that grows as the player's speed beats the enemy's,
  capped. This keeps combat scale-free. Upgrades add to the base. Base,
  slope and cap are for gamey-boi.
- **Follow-up damage** (operator, 2026-12-20): 50% of the player's Strength
  attack plus the offhand item's attack, then the main weapon's range and
  the enemy's defense. The main weapon's attack does not add to it.
- **Gear data follows the ratios** (operator, 2026-12-20). In the build,
  the zone 1 offhand weapon goes from 0.7 to 0.5 attack, and an either-hand
  item gives half its attack in the off hand (0.8 to 0.4). Saves keep their
  items; only the stats change.
- **Parry starts at 20% chance absorbing 35%** (operator, 2026-12-20),
  about 7% average mitigation against the shield's 22.5%.
- **The shield keeps its defense stat** (operator, 2026-12-20) and adds the
  bands. gamey-boi checks that the shield doesn't also win time per clear.

### Ideate round 3, 2026-12-20

- **Zone 1 kinds** (operator, 2026-12-20): the Sewer Rat's main weapon is
  heavy (slow, ±28%) and pairs with the Influencer shield; the Angry
  Commuter's is light (fast, ±7%) and pairs with the Jogger's offhand
  weapon; the Bodega Cat's either-hand weapon is normal (±14%). Kind names
  stay placeholders (`TODO(operator):`) until the operator names them.
- **Enemy range follows the weapon it drops** (operator, 2026-12-20).
  Enemies without a weapon drop stay at ±14%.
- **Follow-ups sit outside the 3-action cap** (operator, 2026-12-20): at
  most one per window, so at most two per round (3 actions against 1).
- **Kind speed is ordinary speed** (operator, 2026-12-20). It feeds extra
  actions, follow-up chance and the prepare/recover phase times (0006 §14).
- **Combat log** (operator, 2026-12-20): a follow-up gets its own short
  row; a block, parry or deflect adds a suffix to the hit's row.
- **Delivery** (operator, 2026-12-20): a native stack of PRs, in order:
  gamey-boi's numbers with the damage range; offhand and shield rolls;
  the committed 0023 sim; kinds, gear data and the saved-run field; UI;
  balance pass (order updated in the numbers review below).
- **Sim first, preview after** (operator, 2026-12-20). gamey-boi balances on
  the sim with the knob-at-0 comparison before the operator plays a Pages
  preview.

### Review of gamey-boi's numbers, 2026-12-20

On [the numbers draft](../drafts/0023-numbers.md) (a proposal):

- **The two roles hold** (operator, 2026-12-20): heavy+shield wins
  survival at zone boundaries, light+offhand wins farming. Faster play
  earns more rewards, and both pairings keep a valid use.
- **Commit the sim as its own PR** (operator, 2026-12-20): the 0023 sim
  moves from scratch scripts into `npm run sim`, as a separate PR ahead of
  the balance pass.
- **A harder gearless first kill is acceptable** (operator, 2026-12-20).
  The Influencer's shield trait drops it from about 85% to 59% at level 5.
  This supersedes 0017's softer first-kill aim for this change.
- **The zone 2 gate must scale harder** (operator, 2026-12-20). The draft
  makes Hoboken easier with level 5 gear (5% to 17% clears); the
  enemy-curve pass fixes it, in line with each zone's steep scaling.
- **A deflected hit opens no follow-up window** (operator, 2026-12-20).
  Only a successful strike does.
- **The kind split grows with tier** (operator, 2026-12-20). Kinds differ
  slightly at first and more severely in higher tiers, so heavy becomes
  more specialised and the choice more forced. Zone 1 uses the draft's
  values; how the multipliers widen per zone or tier is for gamey-boi.
- **The follow-up chance cap is soft** (operator, 2026-12-20). Past the
  draft's 60%, extra chance from speed or upgrades has diminishing returns,
  so it always helps a little but never makes a follow-up certain. The
  curve is for gamey-boi.
- **The Bodega Cat gets follow-ups only** (operator, 2026-12-20): quick
  pounces at the either-hand base chance, no parry, normal ±14% range. The
  Jogger then adds parry.
- **The sim PR lands after the rolls slice** (operator, 2026-12-20), in
  the stack right after the resolver gains rolls, so it drives the real
  code and never keeps a second copy of the rules.
- **Light keeps its −4% average damage** (operator, 2026-12-20) as the
  price of speed; heavy stays at +8%.

- **Leave room for distance** (operator, 2026-12-20; not built now). Later,
  range posture should decide hits: a stance closes in or keeps distance,
  the speed gap decides who holds the range, a reach weapon hits better at
  its range, and a fully ranged weapon avoids being hit. It matters most for
  quests and magic ([ROADMAP Later](../ROADMAP.md#later), 0006 §9a "Range
  and movesets", §10 stances). For this build:
  - each weapon kind carries a reach tag in data (the Tomes' subtypes:
    melee, short-range, long-range, area), with no effect yet;
  - the resolver keeps the existing `Stance` hook in `combat.ts`, so range
    can later scale hit chance, damage and defense rolls without
    reshaping the kind data or the saved-run rules field.

## Trial options, pending playtest

The Codex trial below predates the 2026-12-20 answers. Its table mixes
trial enemy settings with live-setting baselines and its scripts are not
in Git, so treat it as background, not as sized numbers.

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

- Weapon kind names (operator's), and each kind's speed modifier and
  average damage premium (gamey-boi).
- Follow-up base chance, speed-ratio slope and cap.
- Upgrade sources, prices and caps for every chance.
