# 0024: Arsenal, item level and item mastery

- **Status**: Accepted (operator, 2026-12-23). Slices 1–3 (drops, refining, item mastery, the arsenal page, jewelry) are released as of v0.44.0, the slot bonus in v0.49.0, zone 1's item themes in v0.54.0, always-active charms in v0.57.0, and zone 2's items and the pizza set in v0.58.0. Zone 2 opened in v0.65.0, and the second ring slot came in v0.66.0. Not built: training slots and items for zones 3 and up
- **Names on screen** (operator, 2026-12-25): what this doc, the code and saves call item
  **mastery** is shown to players as **expertise**, and the **slot bonus** (§4) as **mastery**
- **Date**: 2026-12-21
- **Scope**: gear model (0006 §3, §5, §6), the gear page (renamed
  arsenal), adventure manager, save shape, zones/gear YAML

## Context

0017 shipped only the first slice of gear: first-kill pickups, a loadout and
fixed stats. Item EXP, item levels, refining by duplicates, chests and an
NGU-style inventory are not built, and the operator expected them
(playtest, 2026-12-21). The gear page also needs a redesign.

0006 §5 describes items with a drop-set ceiling and item EXP that fills it,
with a Lead + share EXP split. The operator has now replaced that model
with two separate tracks (below). This doc records the new model and sets
its numbers and pacing before any code.

## Goals / Non-goals

- Goal: every drop of an owned item makes it stronger, so farming pays.
- Goal: long-term use of an item is rewarded through its specials.
- Goal: the arsenal page is clear on desktop and at 375px.
- Goal: a new pacing target for the zone-to-zone climb (gamey-boi).
- Non-goal: jewelry (0006 §7) beyond noting interactions.
- Non-goal: extra jewelry slots (deferred in 0006 §6).

## Prior art

NGU Idle ([reference](../reference/ngu-idle.md)): items level 0 → 100 by
merging duplicates, and level 100 doubles the base stats. Boosts fill
stats, and the Daycare levels items that sit in the inventory. We take the
duplicates-level-the-item idea and the ×2 at 100, and a later
Daycare-style extra. We avoid NGU's inventory management: you hold one of
each item (0006 §6).

## Decision

### 1. Drops refine, mastery fills (operator, 2026-12-21)

**Item level (refining).** Each drop of an item you already own refines it
by +1, like a "+3" weapon, up to +100. You never hold more than one copy.
Item level does two jobs:

- It scales the item's **main stats**: ×1 at level 1, **×2 at level 100**.
- It sets the **mastery cap** of the item's special abilities. At level L
  mastery can raise a special to at most L% of its full effect: 1/100 at
  level 1, all of it at level 100. The shape of that cap (linear,
  logarithmic, …) is gamey-boi's call.
- Surplus drops past 100 become **bonus mastery EXP** for that item.
- **Refining is a click** (operator, 2026-12-21): held duplicates show as
  a count on the item, and the player refines from the arsenal, all of an
  item's held duplicates at once (2026-12-22). A later
  quality-of-life upgrade makes it automatic (confirmed by the operator
  2026-12-25, as a reward for enough retreats; not built).

**Item mastery (EXP).** Equipped items earn mastery EXP from the EXP of
the enemies fought. Mastery fills a special up to the cap that item level
allows, so specials do almost nothing at first, by design. Main stats
carry an item early, and mastery is the long climb.

- **A new item's mastery bonus starts at 0** (operator, 2026-12-25), so it is
  earned. This replaces starting half full (2026-12-24). The EXP prices don't
  change: about 81k reaches mastery 1, and as much again reaches 2. Saves need no
  migration. An item already at mastery 1 or more keeps its bonus, and one with
  less keeps its EXP but reads 0 instead of 0.5% of the full effect until 1.

- **Every equipped item gets the enemy's full EXP** (operator,
  2026-12-21), so filling every slot costs nothing. This replaces the 0006
  §5 Lead + share and even-split modes.

**Arsenal and loadout.** The inventory is the player's home **arsenal**:
every item ever found. The **loadout** is what gets upgraded. Later,
**training slots** work like extra equipment slots that only earn mastery
EXP (NGU Daycare-style). This replaces 0006 §5's "items in the inventory
earn nothing".

### 2. Retreats (operator, 2026-12-22)

- **The slot bonus survives a retreat in full** (operator, 2026-12-25): every item ever found
  still counts, locked ones too. Since 2027-01-01 the items worn don't (§4).
- **Refine and held duplicates are kept.** The arsenal lists every item
  ever found, but an item is locked after a retreat until it drops once in
  the new run.
- **Mastery: Progress Knight style** (operator, 2026-12-22). A retreat
  keeps **half of each item's mastery levels**. The item then earns
  mastery EXP **×3 faster** until it is back at its best-ever mastery, so
  the step back is felt but quickly made up. Banked EXP follows the same
  rule. The floor is mastery 1. (gamey-boi's draft, §6.2, A3.)
- **Keepsake** (placeholder name; operator, 2026-12-22): a late Collector
  KP node raises the share of mastery kept, +5% per level for 5 levels,
  so the loss shrinks over the long game.
- **Re-finding uses ordinary drops**, plus an **early, cheap Collector KP
  node** (placeholder "Homecoming"; operator, 2026-12-22). Level 1: the
  chest prefers a locked item when the run fought its creature. Level 2:
  the first kill of each enemy in a run drops one of its locked items. A
  re-found item's first drop also refines it by +1.

### 3. Arsenal page

- The gear page becomes the **arsenal**, placed left of the bestiary in
  the nav (operator, 2026-12-21; earlier the same day "inventory").
- **Layout: paper doll and grid** (operator, 2026-12-22), like NGU Idle:
  - the loadout as a paper doll at the top: armor slots on the body,
    weapon and offhand at the hands, jewelry around it;
  - extra slots (more jewelry later, training slots) around the doll or
    beside/under it, wherever fits best (fronty-boi's call);
  - below, **one big grid of every item**, like Antimatter Dimensions'
    achievements grid, with **one row per zone (tier)** on a full-width
    screen.
  - each tile shows the **slot icon, the item's short name and its +N**,
    with mastery as a thin bar (operator, 2026-12-22);
  - **unfound items show as dim "?" tiles**, so each row shows what is
    left to collect;
  - where an item's details open (refine, mastery, specials, equip) is
    fronty-boi's call.
- **Mockup review** (operator, 2026-12-22):
  - **Jewelry stays with the paper doll**, in the loadout card around
    the figure (second review, replacing the first review's separate
    jewelry block).
  - **Only unlocked slots are shown**, for jewelry and training alike:
    the player never sees how many slots are still to come, so each new
    one is a surprise. No locked placeholders.
  - **Training slots are their own section**, apart from the loadout,
    and the section stays hidden until the first training slot unlocks.
  - A **body silhouette** behind the doll, so it reads as a body. The head is in front of the
    neck (operator, 2027-01-01).
  - Start with **1 amulet and 1 ring**. Charms should be usable too; how
    many and when is open.
  - **Refining is per item**: one button refines every held duplicate of
    that item ("refine ×3").
  - ~~**Unreached zones show as rows of "?"**, as mocked.~~ Replaced 2026-12-27, below.
  - The **fight pane is dropped** from this page (replaces 0020 §4's left
    column here); the grid takes the full width.
  - Grid, zone rows and tile states stand as mocked; they can change
    later.
- **Simpler item details** (operator, 2026-12-24, with NGU Idle's item tooltip
  as the model). The first panel felt too technical. The replacement
  ([mockup](../mockups/arsenal/item-details-mockup.html), direction approved the
  same day) is built, unreleased:
  - **main stats first**, as the item's main benefit; **special abilities below
    them**, like NGU, but more prominent;
  - the item says **"level 1"**, never "out of 100" or "+1". The cap only shows
    once the player reaches it;
  - a level up changes the main stat, and raises each special's current maximum;
  - **three decimals** on bonuses and combat stats, here and on the Stats page
    (operator, 2026-12-24), so a single level shows: "+1 → +1.010", "+0.025%".
    Whole numbers stay bare;
  - each special shows its **EXP so far and the EXP needed**, its **benefit now**
    and the **most it can reach at this level**;
  - **the eventual maximum is never shown**, so nothing is spoiled. This also
    drops "at +100", "full +5%", the copies still needed and the legend's
    "maxed +100".
- **Third review** (operator, 2026-12-22):
  - **15 items per zone**: 5 armor, 5 hand items (weapons and a shield)
    and 5 jewelry (1 amulet, 2 rings, 2 charms). The operator owes the
    item list; zone 1 has 13 in `zones.yaml` today, with no charms.
  - Doll placement: main hand on the right and offhand on the left under the
    gauntlets, both captioned (operator, 2026-12-28; before, the other way round); the
    amulet beside the neck, off to the side, with room for more later;
    **rings and charms along the bottom**; gauntlets off to the side,
    following common game layouts (fronty-boi's call).
  - **A newly unlocked slot gets the blue "new" ring** until first tapped.
- **Fourth review** (operator, 2026-12-22); this mockup is the layout to
  build ([mockup](../mockups/arsenal/arsenal-mockup.html), fake data):
  - **hand items per zone: 4 weapons and 1 shield**, typically a fast
    weapon, a slow weapon, a switch weapon that goes in either hand and an
    offhand weapon, plus the shield. The mix can shift by zone. This
    replaces the 3 weapons and 2 shields in `zones.yaml`;
  - **both rings are ordinary ring slots.** One ring item may drop less
    often, but there is no "rare ring" slot;
  - the ring and charm row under the doll **grows as slots unlock**;
  - item details have **no "drops from" line**; that stays in the
    bestiary.

- **The level-up tag reads "+n"**, not "×n" (operator, 2026-12-25): each
  unused copy is one level, so a tile shows "+1" or "+2", ready to unlock with
  a click. The details button reads "level up +2". Screen readers hear "2 ready
  to level up". The tag, the tile's border and the boxes around them are green on
  this page, while the nav icon stays blue for level-ups
  ([0003](0003-ui-cue-vocabulary.md)).
- **The slot bonus has its own section, not the paper doll** (operator, 2026-12-25):
  "I want [it] to show up instead in its own section that's expandable and not
  have it on the paper doll." Item stats show "either a bolded or an italicized
  power up value, or just show the base value". This replaces the line under
  each doll tile and the slot bonus block in item details.
  - The **"mastery" card** sits under combat totals, closed until opened
    (nothing saved). Open, it says what the bonus does and lists each type (§4) with
    an item to spare: total levels, bonus, and the bonus at one more level. Types
    with none are left out, and with them the whole card in zone 1, so later ones stay a surprise, and no
    maximum is shown.
  - **Item details** give each main stat as the item's own value, then the slot
    bonus's part in smaller type: "attack +1.363 (+0.525 mastery)" (operator,
    2026-12-25, in place of unlabelled italics). The two add up to what combat
    uses. The panel's heading names the item's type, as the card does. The
    level up preview ("→") is the item's own value too, so it compares like with
    like.

- **After the zone 1 playtest** (operator, 2026-12-27):
  - **A zone that isn't open doesn't appear at all**, so the player never learns how many
    are coming. In an open zone, the "?" tiles and "n / 15 found" stay: knowing how many
    items it has is fine. (A zone with something found also stays, for after a retreat.)
  - **Each item has its own drawing** that looks like the thing it is, set by `icon` in the
    YAML ([item-icons.ts](../../src/lib/data/item-icons.ts)). One color for now, in the
    line style of the font, and a little bigger. Two colors or pixel art may come later.
    The wrench is a pipe wrench, and the coffee is the classic Greek key cup.
    Empty slots keep the slot glyphs, and an item without a drawing falls back to them.
  - **Grid tiles name their slot in small text along the top**, so there is no guessing.
    The paper doll only captions the two hands; elsewhere the place already says it.
  - To fit the label, the equipped check and the badges hang over the tile's top corners,
    and rows of 15 split into three rows of 5 below 1200px instead of 850px.

### 4. Numbers and pacing (operator, 2026-12-22)

**Item values and abilities are gamey-boi's to set** (operator, 2026-12-24):
base stats, special abilities, jewelry drop chances and charm slots, whatever
makes the runs look right. Jewelry must scale very highly over time. The
operator may still swap which creature gives which item, for theme. The values
are in the [item kit](../drafts/0024-item-kit.md), provisional.

gamey-boi's draft:
[`design/drafts/0024-gear-numbers.md`](../drafts/0024-gear-numbers.md).
The operator cares about the zone-to-zone feel and leaves the numbers to
gamey-boi. Settled so far:

- **Specials cap is linear**: at refine +L, mastery can raise a special to
  at most L% of its full effect.
- **Mastery EXP stops at the cap** until the item levels up (operator,
  2026-12-25). This replaces banking EXP past the cap. EXP a save banked under
  the old rule is kept, and copies past +100 still pay theirs at once. In the
  pacing sim (`npm run sim -- gear-progression`) the zone 1 boss, zone 2 and the
  retreats move by about 0.1 h or less, and a full zone 1 set at mastery 10
  takes about 1 h longer. A full set at mastery 20 now needs copies of every
  piece: on the active and passive paths 1 of 12 seeds gets there, from 12 of 12.
  The sim levels up at once, so a player who leaves items full loses more.
- **The special is called the "expertise bonus"** on the page (operator,
  2026-12-25; "mastery bonus" until the names were swapped that day). Jewelry has no mastery, so its own is the "level bonus". The data
  keeps the key `special`.
- **An item found on a run is green, with a "new" tag, until it is tapped or
  equipped** (operator, 2026-12-25). Later copies of it show only the +n.
- **Mastery EXP comes from the kill's base stat EXP**, with its own
  multipliers and upgrades.
- **Zone 2 gate**: a full set at about +20 refine and mastery 20
  (gamey-boi's proposal; numbers stay provisional).
- **The slot bonus stays** (0006 §3), and is now one bonus with the operator's
  "slot mastery" idea (2026-12-25): it grows with the total item levels of
  everything owned for that slot, and raises the worn item's main stats. The
  [draft](../drafts/auto-farm-and-slot-mastery.md) §2 has the reasoning and the first sim.
  Players see it as **"mastery"** (operator, 2026-12-25; first built as "expertise"):
  a slow boost over time, from every item of that type. **Built** (2026-12-25). It is
  **linear**, not a curve (operator, 2026-12-25: a small start and a slow boost
  over time): +0.1% for each item level, +0.05% for each jewelry copy
  (`slotBonusPerLevel` in `gear.yaml` and `jewelry.yaml`, sized by gamey-boi).
  Simulated, a hand reaches about +3% by the first retreat and 10–12% by the
  third, armor 1% and 3%. The first version, 25% × √(total ÷ top level), gave
  2.5% for the very first level. It is derived from the saved items, so there is
  no save change, and a run keeps the stats it started with. **Zone 2 stays as
  it is for now** and is scaled up once zone 1 is settled. Where it shows is in §3 (operator, 2026-12-25):
  its own card and the part in parentheses after an item's main stats.
- **Only the items you don't wear count** (operator, 2027-01-01, playtest): "the sum of all versions, of
  all items, subtracted by the version number of the item you're using". Before, the worn item's own
  levels counted too, so a type with a single item already had a bonus.
  - Mastery starts in zone 2, as he asked. New York has one item of each type but two rings,
    so nothing counts until an item from a second zone is found (charms aside). That start is staffy-boi's reading.
  - Two rings or two either-hand weapons worn together both count as in use.
  - An unworn item's details show the bonus it would have once equipped.
  - The size per level is unchanged. Simulated (`arrivals`, 8 seeds), the boss and the retreat of journeys 1 to 3
    move by 0.1 h or less. Journeys with zone 3's items aren't simulated.
    Only a player who never retreats feels it (`gear-progression`): zone 2's second area falls at 39 h instead
    of 34 (active), and for 7 of 12 seeds instead of 10.
  - No save change. A run in progress keeps the stats it started with.
- **Each hand type has its own mastery** (operator, 2026-12-26): slow main hand,
  fast main hand, either hand, off-hand weapon and shield. Before, everything that
  fit a hand counted for that hand, and an either-hand weapon for both. Now an
  either-hand weapon has one mastery whichever hand holds it. Armor and jewelry
  still count by slot. New York has one item of each hand type, so until zone 2 a
  hand item's mastery came from its own levels (it has none since 2027-01-01, above). Simulated, that hardly changes
  zone 1: the first retreat stays at 6.1 / 7.1 h (active / passive, 8 seeds), later
  ones move by up to 0.1 h. The "a hand reaches about +3%" figures above
  were for the shared version.
- **The hand types' names** (operator, 2026-12-28): slow main, fast main, offhand, shield and
  switch (the either-hand weapon). Tiles and item details show the type. The two places on the
  paper doll are still main hand and offhand.
- **Charms get no slot bonus once they are always active** (operator, 2026-12-25): "they
  should only have their stats", what the charm itself has built up. Rings and
  amulets keep it.
- **Auto-refine is a KP upgrade.**
- **Training slots** come from a mix of milestones, KP and other persistent
  sources, never AP (it resets at retreat). Upgrades can improve them, for
  example from 50% of kill EXP to 100%.
- **0017's "mastery speeds up levelling" stays as a small bonus.**

### 5. Jewelry (operator, 2026-12-22)

Jewelry keeps 0006 §7's model at heart: its level is its drop count, and
the long game is collecting many. It gets **main stats and special stats**
too. **The main stats are percentages** of the player's own stat, not flat numbers
(operator, 2026-12-24), so they keep pace as stats grow: "+2% all stats" at level 1
becomes "+20%" at level 1,000. **No mastery** (operator, 2026-12-22): specials grow with the drop
level on a square-root curve, `√(level / 1000)`, so the first drops of
boss farming already count. Main stats go from ×1 to ×10 over 1,000
levels. After a retreat a piece is **locked until it drops once** in the
new run, like gear, then comes back at its full level (operator,
2026-12-22; replaces 0006 §7's "back at full level at once"). Drop chances and
slots are the [item kit](../drafts/0024-item-kit.md) §4's (operator, 2026-12-24).

### 6. Item themes and the pizza charms (operator, 2026-12-25)

**Tone.** Early items are goofy, with NGU Idle's kind of whimsy. Later they turn
serious: more traditional, magical armor. This matches the zones' own turn at
zone 5 ([0005](0005-adventure-mode.md) §3).

**The pizza set.** Four charms in four zones, one slice of pizza each. Zone 5 gets
something different.

| Zone                    | Slice             | Heavily boosts     | Why                                |
| ----------------------- | ----------------- | ------------------ | ---------------------------------- |
| 1, New York             | New York slice    | strength, attack   |                                    |
| 2, NJ Transit           | New Jersey slice  | agility, speed     |                                    |
| 3, Montclair State      | dining hall slice | willpower, defense | It takes willpower to eat it       |
| 4, interstate rest stop | rest stop slice   | endurance, HP      | Really crappy pizza on a road trip |

- The operator picked the trained stats. Each one gives exactly one combat stat,
  which is what items boost, so the third column names both.
- Each slice adds to **all stats but heavily favors one**.
- **The set grows with the slices found**: every slice heavily boosts the stats of
  all the slices you have, so 1, 2, 3, then all 4 stats each. That is 1, 4, 9, then
  16 heavy boosts in total.
  gamey-boi's proposed sizes are in the item kit §4.2a.
- **Zone 1's "subway charm 2" becomes the New York slice** (operator, 2026-12-25).
  Its mastery EXP moves to charm 1, and its main stat changes from defense to
  attack.
- **"Subway charm 1" takes both economy abilities**, drop chance and mastery EXP,
  and keeps its all stats bonus (staffy-boi's reading). It is
  named **regular coffee**.
- Names and flavor text (operator, 2026-12-25) are in the
  [inbox](../inbox/0024-arsenal.yaml), in his words.
- **The all stats bonus** on charms is one more good bonus that builds up over
  time.

**Charms are always active** (operator, 2026-12-25). A charm is something you
always carry: once found, it always counts, with nothing to equip and no charm
slots. This replaces the charm slots in §3, in the [item kit](../drafts/0024-item-kit.md)
§4.2 and in 0006 §19.

- **Charms look active in the item grid** (operator, 2026-12-31): the same light tile as an equipped item, without the
  check mark, and a panel behind the two charm places. The panel waits for the first charm found.
- **Charms stay through a retreat**, unlike jewelry, which you equip and must find
  again each run (§5). The low drop chance balances this. gamey-boi
  checked it: a first retreat keeps about 8 levels, worth 0.2–0.3 h (item kit §4.2a).
- **Levels stay as they are**: the drop count, with a very high cap and no mastery.
- They have a section of their own on the arsenal page, between the loadout and every item,
  and also appear in their zone's row. The tiles are the size of every other item's, and one
  opens the same details. The bigger view is an option (operator, 2026-12-27): a button shows
  every charm's bonuses at once.
- **The charm slot is retired** (operator, 2026-12-27). It was live from v0.44.0. A save that
  wears a charm loads unchanged: the old `loadout.charm` is ignored and kept, and every
  charm found counts.
- **The sizes in the item kit §4.2a are approved to try** (operator, 2026-12-27), the four
  slices' set bonus included.
- **Pace** (_sim_, 8 seeds, active / passive): runs 1 to 3 take 6.7 / 9.0, 4.4 / 5.4 and
  5.0 / 5.9 h, against 7.0 / 9.4, 4.5 / 5.6 and 5.2 / 6.3 before.

**The set bonus is built** with zone 2's items (2026-12-28): it starts to matter when a second
slice can drop. Each found slice adds the stat it favors to the others, at the other slice's own
level, and a slice's details show its bonuses with that included (`set` in `jewelry.yaml`).

**Zone 2's items are built** (2026-12-28), and the zone opened the day after. Names are in the
table below. Sizes follow the item kit §2.2 and are provisional.

- `gear.yaml` holds each later zone's items, mastery EXP tier and set bonus under `zones`. The
  other rules are shared, and the balance sim reads the same data.
- An armor set has to be one zone's five pieces. The arsenal counts the zone worn most.
- **The NJT ticket stub gives stat EXP**: +5% all stats and +100% stat EXP at full level.
  staffy-boi's reading of the kit: a mastery EXP charm here would reach
  the +500% cap together with zone 1's coffee, and charms don't grow by zone (kit §4.2a).
- **Chance specials** (operator, 2026-12-28): zone 2's shield adds 20 points of block chance (50% to
  70%) and its off-hand weapon 15 points of follow-up chance (25% to 40%) at full expertise, paid
  by expertise like any special. They replace +6% defense and +6% attack. The foam finger's became a chance to dodge
  on 2026-12-30 (operator, [0031](0031-rebalance.md)).
  - Any piece can carry either one. It pays only while a shield, or an off-hand weapon, is worn.
  - Follow-up points go in before 0023's soft cap. The kit's limit of 90% for deflect plus block
    isn't in the code: today's most is 80%, so add it with the next block special.
  - Measured in zone 2 (full set at level 20, 50 and 100, areas 1, 3 and 5): block reaches a clear
    at the same stat level as +6% defense did, within one. Follow-up needs up to one level more and,
    at level 100, a clear takes 1% to 6% longer. Doubling it to 30 points gains back only part of
    that, so a stronger foam finger needs a second special, not a bigger number.
  - **Where this goes** (operator, 2026-12-28): more specials that add up together, so there are more
    ways to help in combat. Later gates and bosses can then ask for a certain block chance or
    evasion, or for themed armor, such as magic armor at the quest levels.
- **The e-bike battery can shock** (operator, 2026-12-28): a chance for a main hit to do extra
  damage, in place of +6% attack. It is called shock damage and is ordinary damage for now. Once
  elements have rules (0008) it becomes the real thing, so players meet an element before the
  Tomes. He sees it as a kind of enchantment later, for example fire on a flamethrower. Sizes are
  staffy-boi's, provisional: 12% chance at mastery 100 to add half the hit, 6% more damage on
  average. Follow-ups don't shock, a block cuts it, and the DoorDash Cyclist doesn't have it,
  because enemies fight with an item's kind and not its special (`elemental` in `gear.yaml`).
- **Zone 2's drawings** (operator, 2026-12-28): good, with six redrawn. The championship ring is big
  and bulky like a Super Bowl ring, with no football on it. The tracker ring is thin, with
  its chip on the inside of the band and a plain outside. The driftwood is a worn, jagged plank with no twigs. The foam finger has a #1 on it.
  The ticket scanner is a big brick with a phone inside, the scanner in front and a lanyard. The
  conductor hat is the official railroad cap, seen at an angle.
- **Two more redrawn** (operator, 2026-12-28): the championship ring follows Lawrence Taylor's
  Super Bowl XXV ring, from its auction photos, so its two stones are football-shaped. It is
  bulged and seen at an angle, with an oval finger hole set off by a bevel, like a Jostens ring's side profile. The
  e-bike battery is a long brick on its mounting rail.
- **The gate holds** (`npm run sim -- gear`, 2,000 runs): a partly levelled zone 1 set clears the
  first area 13.3% of the time and a fresh one 0.8%.

**Settled gear names** (operator, 2026-12-26). In zones 1 and 2, people drop their
own things and animals drop what they took. Hudson River Seagull
is final (2026-12-28). The [inbox](../inbox/0024-arsenal.yaml) holds the penciled ideas.

| Zone | Enemy                | Hand item                      | Armor or jewelry               |
| ---- | -------------------- | ------------------------------ | ------------------------------ |
| 1    | Sewer Rat            | plumber's wrench (fast)        | Yankees cap (helm)             |
| 1    | TikTok Influencer    | selfie stick (slow)            | touchscreen gloves (gauntlets) |
| 1    | Bodega Cat           | deli salami (either hand)      | comfy sweatpants (legs)        |
| 1    | Overzealous Jogger   | CamelBak backpack (shield)     | super shoes (boots)            |
| 1    | Angry Commuter       | commuter's umbrella (off-hand) | tactical jacket (breastplate)  |
| 1    | Penn Station Megarat |                                | MetroCard pendant (amulet)     |
| 1    | The Pigeon King      |                                | avian signet ring (ring)       |
| 1    | either boss          |                                | token ring (rare ring)         |
| 2    | Hudson River Seagull | piece of driftwood (fast)      | lost mittens (gauntlets)       |
| 2    | Fintech Dudebro      | fancy attaché (shield)         | salmon shorts (legs)           |
| 2    | Impatient Conductor  | ticket scanner (either hand)   | conductor hat (helm)           |
| 2    | Drunken Hockey Fan   | foam finger (off-hand)         | hockey jersey (breastplate)    |
| 2    | DoorDash Cyclist     | e-bike battery (slow)          | clip-in cycling shoes (boots)  |
| 2    | The Transit Cop      |                                | transit police badge (amulet)  |
| 2    | Crossfit Power Mom   |                                | fitness tracker ring (ring)    |
| 2    | either boss          |                                | championship ring (rare ring)  |
| 2    | any enemy            |                                | NJT ticket stub (second charm) |

- **Giant Penn Station Sewer Rat is renamed Penn Station Megarat** (operator,
  2026-12-26; "Megarat" at first): the old name wraps in the fight view on a phone,
  and this one fits. Zone 2's Aggressive Pigeon becomes Hudson River Seagull ("hudson seagull" in the narrow header strip), because it
  was too close to The Pigeon King, and Drunken Passenger becomes Drunken Hockey Fan.
- **Salmon shorts replace the slim-fit chinos**, and the **transit police badge** the switched-off
  body cam (operator, 2026-12-28), with new drawings. The badge is the classic shield shape.
  Its owner stays The Transit Cop. All 15 of zone 2's descriptions are his.
- The North Face vest is saved for zone 3, because the hockey jersey is zone 2's
  breastplate.
- In the game these names are lowercase ([0016](0016-capitalization.md) rule 5); the
  inbox has them that way.
- **Zone 1 is built** (2026-12-26). Each item keeps its save id, slot and numbers, and
  only its dropper, name and description change, so owned items carry over with no
  migration. An enemy fights with what it drops, so four of them fight differently:
  the rat is light, the Influencer heavy with no shield, the Jogger has a shield and
  the Commuter an off-hand weapon.
- **That slows the first run** (`npm run sim -- arrivals`, 8 seeds, before → after;
  no strengths were retuned):

  | Player  | Area 5 opens | Zone boss   | First retreat |
  | ------- | ------------ | ----------- | ------------- |
  | active  | 4.0 → 4.7 h  | 5.1 → 5.8 h | 6.1 → 6.8 h   |
  | passive | 5.1 → 6.1 h  | 6.0 → 7.3 h | 7.1 → 8.2 h   |

  Area 1 is about the same (good after 33 → 36 min active). Runs 2 and 3 barely move.

- The umbrella's off-hand slot and the either-hand slot for the salami are
  staffy-boi's reading: they keep the zone's five hand kinds.

**Jewelry's growth is called "affinity"** (operator, 2026-12-25). "Item mastery"
suits gear, because you get better at using it. Jewelry grows with each drop, as
if the piece favors you more. The level itself doesn't change (§5).

### 7. More interesting expertise and set bonuses (operator's ideas, 2027-01-01, not designed)

- **Expertise bonuses should be more consequential.** Most are a few percent of another stat, which isn't interesting. His examples: a
  percentage to all stats, or something else. It may belong with a change to the attack mechanics.
- **Partial set bonuses**: 4 of 5 pieces give half, all 5 give the full bonus. In the late game, with many bonuses around, perhaps 3 of 5
  already gives a big one.

Today a set is all or nothing, and its lowest level sizes it: +5% to every stat at level 100, so +1% at level 20. A zone 1 piece's expertise
bonus is also +5% of one stat at 100. Zone 1's balance stays as it is during his playtest.

## Alternatives considered

| Option                                     | Pros                 | Cons                                  | Why not                      |
| ------------------------------------------ | -------------------- | ------------------------------------- | ---------------------------- |
| 0006 §5: drops set a ceiling, EXP fills it | One level number     | EXP and drops do the same job         | Replaced by the operator     |
| NGU merge with copies in inventory         | Familiar to NGU fans | Inventory management 0006 §6 rejected | One copy per item, refine +N |
| Lead + share mastery EXP                   | A choice to make     | Penalises filling every slot          | Every equipped item gets all |

## Rollout & verification

Zone 1's items have their real names (§6). Names are data only. Item ids don't depend on names.

1. **Drops, refining and mastery** (released in v0.42.0). The 10 zone 1 items
   from regular enemies: 3% per kill and one chest item per won run, refine
   per item, mastery EXP from kills, specials filled by mastery up to the
   refine. The journey log names what a run found.
2. **Arsenal page** (released in v0.42.0): the approved
   [mockup](../mockups/arsenal/) (paper doll, one grid row per zone, item
   details), the rename and the nav move.
3. **Jewelry and charms** (§5): boss drops, amulet, ring and charm slots.
   The operator approved the [item kit](../drafts/0024-item-kit.md)'s drop
   chances and slots as starting values, with the roaming boss included
   (2026-12-24). Released in v0.44.0.
4. **Balance pass**: drops, refine and mastery over time in the progression
   sim, the slot bonus (§4, built), then zone 2's
   own set and opening zone 2 (opened 2026-12-29:
   [numbers](../drafts/0024-zone-2-levels.md#opening-the-zone-2026-12-29)).
5. **With the retreat build** (0012): locked items, half the mastery kept and
   the ×3 catch-up (§2), Homecoming, Keepsake, auto-refine, training slots.

**Rules set while building slice 1:**

- **Loot is rolled from the run's saved seed when the run ends**, so a reload
  can neither reroll nor double it, and nothing pending is saved. A defeat
  forfeits it; a voluntary return keeps the drops but not the chest (0017).
- **The chest skips bosses** until jewelry exists: they have no items yet.
- **A copy past +100 pays its mastery EXP when it drops**, with no click.
- **Mastery EXP goes to what is equipped when the kill lands.** Combat still
  uses the loadout the run started with.

**Rules set while building slice 3** (data in `src/lib/config/jewelry.yaml`):

- **A boss's first-kill pickup is its jewelry**, claimed in the bestiary like
  gear: the amulet from the zone boss, the ring from the roaming boss. A save
  that already beat the zone boss can claim its amulet at once.
- **Each charm rolls 0.5% on its own**, the same as 1% for a charm and then one
  of the two.
- **The drop chance special counts as worn when the run starts**, like combat, so
  a charm found on the way doesn't pay for that run. Mastery EXP follows what is worn
  when the kill lands.
- **On the arsenal page**: the amulet hangs beside the neck, with rings in a row
  under the feet. Zone rows hold 15.
  Jewelry has no bar on its tile, because one would give away the level cap; the
  mockup's segmented bar is dropped for that. Its details say "levels up each
  time it drops.". Below 851px each group of five gets its own row.
- **Checked in the sim on the shipping code** (`npm run sim -- gear-progression`,
  12 seeds): the zone 1 boss still falls at 3.3–3.5 h, and all stats reach 25
  within 5% of the kit's hours. Rings level about twice as fast as amulets in run
  1 (22 against 11 at the way into zone 2): the roaming boss follows the player
  into every area, and the kit had only counted area 5.

**How slice 2 differs from the mockup:**

- **Only what exists is shown.** Jewelry came with slice 3 (above); training
  comes with slice 5.
- **Zone rows come from `zones.yaml`**, so there are two today. Zone 2 is a row
  of "?" until it opens.
- **The slot bonus** (§4) has its own card under combat totals, laid out as in
  §3. Every found item's details count the bonus it has worn, or would have once equipped (§4), so
  worn and unworn items compare.
- **Combat totals keep each stat's gear share**, as the old page did, because
  the Stats page links here for it.
- **Item details** sit beside the doll on desktop. On phones, and once that
  panel has scrolled away, tapping an item opens them floating above the nav.
- Tiles show each item's `short` name from `gear.yaml`.
- **Item details and tiles follow §3's "Simpler item details"**, not the first
  mockup. An item's specials share one EXP bar, because mastery is per item (§1).
  A tile's bar fills toward what the item can reach at its current level.

**No save format change in slices 1 and 2.** Save 2.7 already holds each item's
`drops`, `level` and `itemExp` (reserved in 2.4), and all shipped items are at
level 1 with one copy and no EXP. `level` is now the refine, `itemExp` the
banked mastery EXP, and held duplicates are `drops − level`. Slice 5 needs new
fields (best mastery, locked items, training slots), and so a migration.

**Verified** with `npm run sim -- gear`, 2,000 paired runs on the live code at
zone 2 area 1, all stats 25: the 7-piece set clears 10.25% at +20 / mastery 20
and 0.55% fresh, against the 10% / 1% target. Opening fights with one fresh
piece stay within 4 points of the old first-kill rates. The hours in the
draft's §4 are still derived, not simulated (slice 4).

## Open questions

- **Zone 1's pace** (§6): keep the slower first run, or retune the enemies? After the
  playtest (operator).
- Names: "item level" / "refine +N" and "item mastery" are the working
  terms (operator, 2026-12-21).
- Training slot sources and their upgrades (§4); gamey-boi proposes
  slots from retreat milestones, first boss defeats and a KP node, and a
  "Drills" upgrade from 50% to 100% of kill EXP (draft §8).
- The small levelling bonus (§4): gamey-boi proposes +0.25% mastery EXP
  per refine level (draft §9).
- The 15-item list for zones 3 and up, including the other charm's name in zones 3
  and 4 (operator).
- Placeholder names (Homecoming, Keepsake, Drills) are the operator's to
  choose.
- Which abilities the other charm carries in zones 3 and 4, now that zone 1's has
  both drop chance and mastery EXP (gamey-boi).
