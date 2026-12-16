# NGU Idle

Prior art for adventure mode, items and the inventory. Source: the NGU Idle
wiki (`ngu-idle.fandom.com`), pages Adventure Mode, Skills, Inventory, Boost,
Infinity Cube, Bestiary, Titans, ITOPOD, Questing and Item Daycare. Read
via the MediaWiki API on 2026-12-12 (the Bestiary section below on
2026-12-16). Numbers are the wiki's, quoted as
written there. Nothing here has been checked against the game itself.

## Adventure mode: the loop

- A mini-game unlocked by the 4th boss of the main game. It has **47
  zones**, each with its own monsters, boss and loot.
- **Enemies respawn every 4 s.** The respawn time can be shortened by set
  bonuses, gear and perks.
- **Two adventure stats, Power and Toughness**, plus HP and regen. Power
  also adds max HP, and Toughness adds regen.
- **Zones are gated by the stats they need.** The wiki lists a "Manual
  P/T" and an "Idle P/T" for each zone. For example, the Tutorial Zone
  needs 10/10 manually and 13/13 idle, and Forest needs 35/35 and 53/53.
  There's no unlock flag beyond the main game's boss progress.
- **Safe Zone** (Awakening Site): no enemies, and 5× HP regen. Death
  sends the player back there.
- **AutoKill**: once stats exceed a zone's or Titan's threshold, kills
  happen automatically, offline too.

## Combat: idle vs manual

- **Idle Mode** attacks every 1 s (×1.2 damage) with +20% regen, but no
  other moves.
- **Manual**: moves with cooldowns:
  - Regular (1 s, ×1.5)
  - Strong (4 s, ×2)
  - Piercing (8 s, ignores 33% defense)
  - Ultimate (15 s)
  - Parry and Block (halve incoming damage)
  - Heal
  - Offensive, Defensive and Ultimate buffs (+20–30% for 15 s)
  - Charge (doubles the next move)
  - Paralyze, Hyper Regen, Beast Mode (+40% Power, 3× damage taken)
- **Set completions upgrade moves.** For example, the Slimy set triples
  Parry, and the JRPG set doubles Ultimate.
- Manual play lets the player farm zones above their idle threshold.

## Loot

- **Bosses drop equipment. Normal mobs drop boosts** (one, rarely two).
- Each zone drops its own **set**: helmet, chest, legs, boots, weapon,
  plus a ring, amulet and other accessories. Some items are zone-only, or
  rare drops.
- Drop chance rises with "drop chance" specials. In later zones it is
  modeled as `dropchance = cbrt(dropbonus / 100) × F`: diminishing
  returns.

## Items: levels by merging duplicates

- Items level **0 → 100**. **Merging two copies** of the same item gives
  `level = a + b + 1`, so maxing one from scratch takes 101 level-0
  copies. Items also drop at higher levels in later zones.
- **Level 100 doubles the item's level-0 stats.** Each level raises the
  stat cap by 1%.
- A merged item keeps **the best roll of each stat** from the two.
- **Set completion bonus**: max every item in a zone's set to 100 for a
  permanent reward, such as EXP, AP, respawn time, drop chance, or new
  features. Maxed items show "MAXXED" in their tooltip, and completed sets
  show "COMPLETE".
- **Ascension**: a few items (the Forest Pendant) become a new level-0
  item at 100, up to 9 times, each stronger. A very long-tail sink.
- **Item List**: a collection log. Once discovered, an item stays marked,
  even if thrown away.

## Boosts: filling items to their potential

- Three types:
  - Power (orange, also adds max HP)
  - Toughness (blue, also adds regen)
  - Special (yellow: drop chance, speed, and so on)

  Each comes in tiers from 1 up to 10k.

- An item has an actual stat and a maximum potential, for example
  "Power: 198,900/200,600". **Boosts fill the gap.** Leveling an item
  raises its potential, which then needs more boosts.
- **Infinity Cube**: an endless sink for spare boosts. It gains 1% of a
  boost's value. Past a **softcap** (the player's equipment plus base
  stats), the excess only counts as its square root.

## Inventory and automation

- **24 slots to start**, up to 384 from many sources. Loot stops dropping
  when the inventory is full.
- **Loot filters** discard unwanted drops.
- **AutoMerge and AutoBoost** merge and boost on a timer, 60 min at base.
  They're unlocked by EXP purchases and challenges.
- **Item Daycare** levels a parked item over time without duplicates.
  It's useful for rare or purchase-only items.
- **Loadouts** save gear sets.
- **The inventory survives rebirth** (NGU's prestige).

## Long-tail adventure content

- **Bestiary**: every enemy, paged in groups of 48 (384 entries).
- **Titans**: big bosses with their own zone, a respawn timer of at least
  60 min, and an AutoKill threshold. Losing costs nothing, and the player
  just goes back to the Safe Zone. They drop EXP, gear, AP and perk points.
- **ITOPOD**, an infinite tower:
  - each floor's enemies are 1.05× stronger than the last
  - 10 kills advance one floor, and dying returns the player to the
    start floor
  - it pays perk points, EXP, boosts and AP
  - a player farms at the floor where they one-shot enemies
- **Questing**:
  - collect 50–59 quest items from a zone, offered only once that zone's
    set is fully maxed
  - an idle mode slowly fills progress instead
  - rewards are quirk points and AP

## Bestiary and the boss story (read 2026-12-16)

Prior art for 0007's "second story". Read through the wiki's MediaWiki API
(`action=parse`) on 2026-12-16, pages Bestiary, Boss Fights, Adventure Mode,
Build History and several enemy pages (A Small Piece of Fluff, Slow Zombie,
Gorgonzola, Icarus Proudbottom, A Cute Kitten, Chocolate Mouse). Nothing here
was checked in the game itself.

What the wiki says:

- **The Bestiary is the in-game enemy list.** The Bestiary page: "This is the
  list of enemies (either Boss Fights, Adventure Mode enemies or both) as
  presented in-game, accessible from a button in the top-right corner of
  Adventure Mode." The Adventure Mode page also says the adventure screen
  "enables access to the Bestiary, the ITOPOD and to Perks".
- **Numbered and paged**: eight pages of 48, "Enemy 1-48" to "Enemy 337-384",
  each shown on the wiki as a grid of portraits, 12 to a row.
- **Each enemy page is a stat block plus one prose passage.** The `Enemy`
  infobox gives the adventure zone, a type (normal, exploder…), attack rate,
  Power, Toughness, HP regen and HP. For enemies that are also main-game bosses
  it adds the boss number (`bf_number`), the boss's stats, its EXP reward (for
  example "1 (3 first time beaten)" on Slow Zombie) and what it unlocks
  (Gorgonzola: Milk Infusion).
- **The prose is the boss fight's story text**, quoted on the enemy page. The
  Boss Fights page lists a "Story" row under every boss, and mentions "the
  story box" on the boss screen. It is second-person narration, one passage per
  boss, read in boss order: boss 1 opens "You shakily get to your feet, leaning
  against the wall for support... From the corner of your eye you spot a small
  piece of fluff." Passages run from one line (Icarus Proudbottom) to several
  paragraphs (Gorgonzola, Chocolate Mouse), and the voice is self-aware and
  snarky ("You really are an arsehole in this story, you know that?",
  boss 130).
- **The story continues across difficulties.** Boss 150's text ends "This is
  the end of the story for Normal Difficulty. Unlock more of the story by
  passing this boss on Evil Difficulty!", and Evil's ends at boss 200 with
  "Reach boss 201 on Sadistic Difficulty to see the conclusion". A wiki editor
  notes that bosses 271–289 have no story text and the same "Intermission"
  title.
- **Bestiary entries can be locked, and the bestiary has flavour text**, per
  the patch notes on Build History: "Added more Flavour Text in the Bestiary,
  woo!" (January 31 2020, Build 1.101) and "Fixed Bestiary entries being
  incorrectly locked for some players" (May 15 2020, Build 1.130).

Not documented on the pages read, so **unverified**:

- what unlocks an entry (seen, first kill or a kill count), and whether
  unmet entries show as silhouettes or blanks;
- what an entry shows in game, and in particular whether the bestiary shows
  the boss story text or its own separate flavour text (the patch note
  suggests separate text, but doesn't say);
- whether kill counts are tracked, or the bestiary pays any bonus. The pages
  read mention no bestiary bonus.

What TomeClicker adapts (0007, operator 2026-12-16): NGU tells its story one
numbered passage per boss, in a story box you meet as you progress, in a
snarky second-person voice. TomeClicker moves that into the bestiary: one
self-narrated passage per enemy, in Pokédex order, unlocked by the first
defeat, opt-in to read. NGU ties the story to the boss ladder's order;
TomeClicker allows entries to unlock out of order and fill in.

## Patterns relevant to TomeClicker

Proposals for the operator, not decisions.

| NGU pattern                               | TomeClicker fit                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Zones gated by Power/Toughness thresholds | Already decided: zones are gated only by difficulty (0012 §1). The two thresholds (manual and idle) are a good UI to show |
| Duplicates merge to level 100, 2× stats   | **Matches 0006 §3 gear mastery** ("collect ~100 copies"). Merging gives it a concrete mechanic                            |
| Set completion bonus                      | Zone mastery: maxing a zone's set, alongside or instead of bestiary completion (0007)                                     |
| Bosses drop gear, mobs drop boosts        | Gives fodder kills a purpose beyond the bestiary                                                                          |
| Idle Mode vs manual moves                 | An active/idle choice in combat. Moves could later become Tome spells (0005 §5 glimpses)                                  |
| Safe Zone with regen                      | A simple death and recovery loop. The city apartment could be TomeClicker's safe zone                                     |
| Infinity Cube with a sqrt softcap         | A sink for surplus boosts. Its softcap fits the overflow-to-KP idea (0012 §3)                                             |
| AutoMerge / AutoBoost / loot filter       | Automation rewards for retreat-count milestones (0012 §5)                                                                 |
| Inventory survives prestige               | Differs from 0012: TomeClicker re-finds items at their kept mastery                                                       |
| Titans (timed bosses)                     | Zone bosses or quest bosses on a cooldown                                                                                 |
| ITOPOD (an infinite tower)                | Endless post-cap content in a run, e.g. where overflow and KP come from                                                   |
| Quests unlocked by a maxed set            | Echoes 0005 §4: map pieces from mastered zones                                                                            |
