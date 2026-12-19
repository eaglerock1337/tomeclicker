# 0005: World and progression structure

- **Status**: Accepted (operator, 2026-12-14) for what is settled: the
  structure (zones, map, bosses including the Yeti and Hydra). Zone and
  area names are the operator's
- **Date**: 2026-12-12
- **Scope**: the shape of adventure and quests, their tone, and how the
  player reaches the Tomes. The mechanics live in
  [0006](0006-combat-ap-equipment.md) (combat, AP, equipment),
  [0007](0007-bestiary-and-mastery.md) (bestiary and mastery) and
  [0008](0008-quests.md) (quests).

## Context

OUTLINE and STORY.md are the operator's rough sketch of adventure through
to the Tomes. This doc and its siblings turn it into buildable points
(operator with story-boi and gamey-boi, 2026-12-12).

**Sequencing (operator, 2026-12-12):** adventure needs a save migration
(defeat counts, item counts, zone progress, map pieces), so the
save-migration machinery ([0009](0009-save-migrations.md)) lands first.
Implementation waits for that, and possibly for the Svelte 5 runes decision
([0011](0011-svelte-5-runes.md)).

## Goals / Non-goals

- Goal: a world that starts funny and specific and becomes real high
  fantasy, without a jarring break.
- Goal: the Tomes' magic appears in the world before the player can use it,
  so the Tome reveal pays off things they have already seen.
- Goal: completionism is a real path forward. Mastering zones and gear
  makes the player strong enough to finish adventure mode (0007).
- Non-goal: numbers (0006–0008).
- Non-goal: final story or bestiary text. The operator writes it; agents
  draft options.

## Prior art

- **Tone arc**: Earthbound (mundane modern setting hiding cosmic stakes) and
  Discworld (mundane and magical share one texture). Kingdom of Loathing and
  Paper Mario for the parody register of the early zones.
- **Assembling a map to unlock a new layer**: collect-N-to-unlock, as in AD's
  challenge-gated unlocks ([reference](../reference/antimatter-dimensions.md)).

## Decision

### 1. Structure: an adventure, then quests

| Layer        | Zones | Register                         | Gear                                | Ends with                                |
| ------------ | ----- | -------------------------------- | ----------------------------------- | ---------------------------------------- |
| Adventure    | 10    | City satire → edge of the mythic | Junk: a Yankees cap, a baseball bat | The completed map → quest mode unlocks   |
| Quest 1      | 10    | Real adventure → mythical        | Serious: proper adventuring armor   | The Cave, the Light Golem, **the Tomes** |
| Later quests | ~10   | Increasingly magical and strange | Beyond                              | Pursuing the remaining Tomes             |

In one line: **adventure → master zones and gear → beat zone 10's boss → the
map is complete → Quest 1 → the Tomes.**

### 2. Opening: you live in the city

The adventure unlock happens inside the player's apartment. They step out
expecting a village from an adventure game and find a city street. The only
way to adventure is to leave the city, and the first leg is the subway.
Operator's framing: "I thought this was going to be this epic thing, but I
literally just am in the city."

STORY.md is archival (operator, 2026-12-14), so its "bare hands" blurb stays
as is. The in-game text is written fresh, and the operator owns it.

### 3. Adventure zone ladder

| #   | Zone                 | Register                 | Notes                                                               |
| --- | -------------------- | ------------------------ | ------------------------------------------------------------------- |
| 1   | The Subway           | Satire                   | Pair 1. Boss: giant Penn Station sewer rat                          |
| 2   | NJ Transit           | Satire                   | Pair 1                                                              |
| 3   | Interstate rest stop | Satire, first glimpses   | Pair 2. Glimpses begin in zone 3 or 4                               |
| 4   | State park           | Satire, glimpses         | Pair 2                                                              |
| 5   | The Mountains        | Turning point            | Special zone; first clear: map piece 1. Boss pencilled in: the Yeti |
| 6–7 | _open_               | Serious, magical, snarky | Pair 3                                                              |
| 8–9 | _open_               | Serious, magical, snarky | Pair 4                                                              |
| 10  | _open_               | Mythic edge              | Special zone; first clear: map piece 2. Boss: the Hydra             |

**Zone layout: pairs and special zones** (operator, 2026-12-13):

- Zones 1–4 are two pairs, zone 5 is a special zone (the turning point),
  zones 6–9 are two more pairs, zone 10 is the final special zone.
- Both zones of a pair share one tone. Every zone is one gear set with a zone
  boss and a roaming boss ([0006](0006-combat-ap-equipment.md) §8a).
- The tone turns at zone 5: pairs 1–2 are satire, pairs 3–4 are more serious,
  magical and snarky.
- Special zones have 5 areas like the others. Their area-5 boss is a big
  one: the adventure's midpoint boss in zone 5, its final boss in zone 10.
  They also have a roaming boss (0006 §8a).

**Real place names** (operator): start with real names (Penn Station, NJ
Transit), falling back to obvious near-names if needed. The world drifts away
from real geography as it turns mythical.

**Zones have areas** (operator, 2026-12-12): each zone is split into areas
with their own enemies (for example Secaucus Junction inside NJ Transit).
Later areas unlock as the player progresses. The run and focus structure
inside an area is in 0006 §8a.

### 4. The map (STORY.md's "cryptic map")

- **Two pieces** (operator, 2026-12-13): one for beating zone 5 the first
  time, one for beating zone 10 the first time. Zone 10's piece "puts it all
  together". Completing the map unlocks quest mode.
- **Quests are a new chapter within Act II** (operator, 2026-12-14): zone
  10's final boss, **the Hydra** (§5), opens it. Act III begins only with the
  Light Golem (0008 §1a).
- Zone 10 is deliberately hard. It needs **max character level** (OUTLINE's
  "level 20"), which needs several prestiges, and gear well into its mastery
  (0006, 0007). Not every item needs mastering, but the player must have gone
  far.

### 5. Glimpses of magic

From zone 3 or 4, the player sees things nobody else does, such as a Fire
Orb flying past, and dismisses them as seeing things. **Each glimpse is a
real spell, construct or creature from the Tomes** that the player can later
learn and use in their loadout.

- Fire Orb is Tome 1, chapter 6.
- The **Light Golem** is Tome 43 (Tome of Spectral Magic), chapter 10. It
  guards the Tomes at the end of Quest 1, and the player can later create
  one.
- Other golems (Shock, Rainbow) are candidates for glimpses or quest elites.
- **Zone 5's boss is a glimpse you fight** (operator, 2026-12-13, a
  direction, not final): a mythical creature casting a basic spell. The
  player never learns what it is; it is their first real look at magic. A
  wizard boss was considered and set aside.
  - **Pencilled in: the Yeti** (operator, 2026-12-13). It fits the
    mountains, is just funny enough to close out the satire, and starts the
    turn by throwing ice shards.
  - **Its moveset is the five attack spells of the Tome of Frost Magic,
    Tome 10** (operator, 2026-12-13), per `tomes-2.0.yaml`:

    | Ch. | Spell          | Form       | Range       |
    | --- | -------------- | ---------- | ----------- |
    | 3   | Freezing Touch | touch      | melee       |
    | 4   | Ice Ball       | object     | short-range |
    | 5   | Ice Blast      | projectile | short-range |
    | 6   | Ice Shards     | projectile | long-range  |
    | 7   | Freeze Spray   | object     | area        |

    They are its attacks in the range combat of 0006 §9.

  - **How casting works** (operator, 2026-12-13, context for the Tomes):
    every spell starts as an **orb** of raw mana of its element (for example
    a Frost Orb, Tome 1 ch. 7, Tome 10 ch. 2). Attack spells transform the
    orb: **Ice Ball** throws it whole, **Ice Blast** bursts it like a
    grenade into short-range shrapnel. So **multipliers on an orb also
    multiply every spell made from it**, one more way for multipliers to
    compound. A glimpse of the Yeti can show it forming the orb.
- **Zone 10's final boss: the Hydra** (operator, 2026-12-14). It is Tome 36
  (Great Fire Magic, tier 9), chapter 9, an `animate` spell, and the fire
  twin of the Yeti (Tome 37, Great Frost Magic, chapter 9). Both map pieces
  come from a matched pair of Great-tome creatures; the golems stay for the
  quests.
  - **Its moveset follows the Yeti's rule: the five attack spells of the Tome
    of Fire Magic, Tome 9** (ch. 3–7: Fire Hand, Fire Ball, Fire Burst, Fire
    Schrapnel, Blaze), covering melee, short, long and area range.
- Glimpses grow more frequent: from a rare background event in adventure, to
  a bestiary entry ("Unidentified. Possibly a hallucination."), to open magic
  in Quest 1.

## Alternatives considered

| Option                              | Why not                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| The Cave as adventure zone 10       | Junk gear all the way to the Tomes; the operator wants a distinct quest chapter with real gear |
| The golem as a single quest fight   | Quests are 10-zone chapters, not single fights                                                 |
| Hard tonal break at the cave        | Whiplash, and the Tome reveal has no setup; glimpses give the same payoff                      |
| Traditional fantasy start (village) | Loses the joke and the city → wilderness journey                                               |
| Parody place names from the start   | Less funny; kept as a fallback only                                                            |

## Rollout & verification

1. **Prerequisite**: save migration machinery ([0009](0009-save-migrations.md)).
2. **Accept 0006 and 0007**: combat, equipment, bestiary and mastery numbers.
3. **Data**: a zone/enemy/item YAML schema and zod loader, with tests.
   Placeholder text until the operator writes it.
4. **Adventure v1**: zones 1–2 end to end, playtested on a Pages preview.
   - **Testing**: an adventure-era save fixture per zone as zones land
     (`tests/fixtures/saves/`, with migration tests), and perf baselines
     ([0011](0011-svelte-5-runes.md) §5). Moved here from 0011 (operator,
     2026-12-13).
   - **Scope (operator, 2026-12-14):** zones 1 and 2, for balancing. Left out
     of v1: Concentration, and anything not needed for the basic loop (gear
     and drops, the AP tree, focus runs, the roaming boss, stances, offline,
     the bestiary, boss KP until retreats exist). Numbers are placeholders
     from the scaling draft.
   - **Revised (operator, 2026-12-15):** gear comes into v1. Zone 2 needs
     zone-1 gear levelled somewhat with AP (0006 §14), so the playtest starts
     with zone 1 and opens zone 2 once gear lands.
5. **Bestiary tab and mastery.**
6. **Glimpses**, from zone 3 or 4, tied to Tome data.
7. **The map and Quest 1** (0008), once retreats exist (their own doc).

## Open questions

- **Zone and area themes**: adventure zones 6–10, and the 5 areas inside each
  of the 10 zones. The operator will name them in a later session
  (2026-12-13).
- Resolved (operator, 2026-12-14): the apartment is home ("Retreat home"
  returns there); STORY.md is archival and isn't brought in line; zones 1–2
  ship with placeholder text that is easy to fill in.
