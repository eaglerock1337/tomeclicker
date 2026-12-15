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
to the Tomes. This doc and its siblings turn that sketch into concrete,
buildable points. The operator worked it out on 2026-12-12 with story-boi
and gamey-boi.

**Sequencing (operator, 2026-12-12):** adventure needs a save migration
(defeat counts, item counts, zone progress, map pieces), so the
save-migration machinery ([0009](0009-save-migrations.md)) lands first. These docs are design
only. Implementation waits for that, and possibly for the Svelte 5 runes
decision ([0011](0011-svelte-5-runes.md)).

## Goals / Non-goals

- Goal: a world that starts funny and specific and becomes real high
  fantasy, without a jarring break.
- Goal: the Tomes' magic appears in the world before the player can use it,
  so the Tome reveal pays off things they have already seen.
- Goal: completionism is a real path forward. Mastering zones and gear
  makes the player strong enough to finish adventure mode (0007).
- Non-goal: numbers. Those belong to 0006–0008.
- Non-goal: final story or bestiary text. The operator writes it; agents
  draft options.

## Prior art

- **Tone arc**: Earthbound (a mundane modern setting hiding cosmic stakes)
  and Discworld (the mundane and the magical share one texture). Kingdom of
  Loathing and Paper Mario for the parody register of the early zones.
- **Assembling a map to unlock a new layer**: the collect-N-to-unlock
  pattern, as in AD's challenge-gated unlocks
  ([reference](../reference/antimatter-dimensions.md)).

## Decision

### 1. Structure: an adventure, then quests

| Layer        | Zones | Register                         | Gear                                | Ends with                                |
| ------------ | ----- | -------------------------------- | ----------------------------------- | ---------------------------------------- |
| Adventure    | 10    | City satire → edge of the mythic | Junk: a Yankees cap, a baseball bat | The completed map → quest mode unlocks   |
| Quest 1      | 10    | Real adventure → mythical        | Serious: proper adventuring armor   | The Cave, the Light Golem, **the Tomes** |
| Later quests | ~10   | Increasingly magical and strange | Beyond                              | Pursuing the remaining Tomes             |

The progression in one line: **adventure → master zones and gear → beat
zone 10's boss → the map is complete → Quest 1 → the Tomes.**

### 2. Opening: you live in the city

The adventure unlock happens inside the player's apartment. They step out
the door expecting a village from an adventure game and find a city
street. The only way to adventure is to leave the city, and the first leg
is the subway. Operator's framing: "I thought this was going to be this
epic thing, but I literally just am in the city."

STORY.md is archival (operator, 2026-12-14), so its "bare hands" blurb
stays as it is. The in-game text is written fresh, and the operator owns
it.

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

- **Zones 1–4 are two pairs**, then **zone 5 is a special zone**, the
  turning point. **Zones 6–9 are two more pairs**, then **zone 10 is the
  final special zone**.
- **Both zones of a pair share one tone.** Every zone, paired or
  special, is one gear set with a zone boss and a roaming boss
  ([0006](0006-combat-ap-equipment.md) §8a).
- **The tone turns at zone 5** (operator, 2026-12-13): pairs 1–2 (zones
  1–4) are satire, and pairs 3–4 (zones 6–9) are more serious, magical
  and snarky. The register column above follows this (operator,
  2026-12-13, replacing the earlier "zone 6 transitional" sketch).
- **Special zones have 5 areas like the others**, and their area-5 boss
  is a big one: the adventure's midpoint boss in zone 5 and its final
  boss in zone 10 (operator, 2026-12-13). Like every zone, they also have
  a roaming boss (0006 §8a).

**Real place names** (operator): start with the real names (Penn Station,
NJ Transit), falling back to obvious near-names if needed. The world drifts
away from real geography as it turns mythical.

**Zones have areas** (operator, 2026-12-12): each zone is split into
areas, each with its own enemies, for example Secaucus Junction inside NJ
Transit. Later areas unlock as the player progresses. The run and focus
structure inside an area is in 0006 §8a.

### 4. The map (STORY.md's "cryptic map")

- **The map has two pieces** (operator, 2026-12-13, replacing pieces
  from zones 7–9): one for **beating zone 5 for the first time** and one
  for **beating zone 10 for the first time**. Zone 10's is the piece that
  "puts it all together". Completing the map unlocks quest mode.
- **Quests are a new chapter within Act II** (operator, 2026-12-14): zone
  10's final boss, **the Hydra** (operator, 2026-12-14; §5), opens it. Act III begins only with the Light Golem (0008 §1a).
- Zone 10 is deliberately hard. It needs **max character level** (OUTLINE's
  "level 20"), which needs several prestiges, and gear well into its
  mastery (0006, 0007). The player doesn't need every item mastered, but
  needs to have gone far.

### 5. Glimpses of magic

From zone 3 or 4, the player sees things nobody else does, such as a Fire
Orb flying past. They dismiss these as seeing things. **Each glimpse is a
real spell, construct or creature from the Tomes** that the player can
later learn and use in their loadout.

- Fire Orb is Tome 1, chapter 6.
- The **Light Golem** is Tome 43 (Tome of Spectral Magic), chapter 10. It
  guards the Tomes at the end of Quest 1, and the player can later create
  one.
- Other golems, such as Shock and Rainbow, are candidates for glimpses or
  quest elites.
- **Zone 5's boss is a glimpse you fight** (operator, 2026-12-13, a
  direction, not final): a mythical creature that casts a basic spell.
  The player never learns what it is; it is their first real look at
  magic. A wizard boss was considered and set aside.
  - **Pencilled in: the Yeti** (operator, 2026-12-13). It fits the
    mountains, is just funny enough to close out the satire, and starts
    the turn by throwing ice shards, a basic ice spell.
  - **The Yeti's moveset is the five attack spells of the Tome of Frost
    Magic, Tome 10** (operator, 2026-12-13), as `tomes-2.0.yaml` lists
    them:

    | Ch. | Spell          | Form       | Range       |
    | --- | -------------- | ---------- | ----------- |
    | 3   | Freezing Touch | touch      | melee       |
    | 4   | Ice Ball       | object     | short-range |
    | 5   | Ice Blast      | projectile | short-range |
    | 6   | Ice Shards     | projectile | long-range  |
    | 7   | Freeze Spray   | object     | area        |

    They are its attacks in the range combat of 0006 §9.

  - **How casting works** (operator, 2026-12-13, context for the Tomes):
    every spell starts as an **orb** of raw mana of its element, for
    example a Frost Orb (Tome 1 ch. 7, Tome 10 ch. 2). The attack spells
    transform the orb: **Ice Ball** throws it whole, and **Ice Blast**
    bursts it like a grenade into short-range shrapnel. So **multipliers
    on an orb also multiply every spell made from it**, one more way for
    multipliers to compound. A glimpse of the Yeti can show it forming
    the orb before it throws.
- **Zone 10's final boss: the Hydra** (operator, 2026-12-14). It is
  Tome 36 (Great Fire Magic, tier 9), chapter 9, an `animate` spell, and
  the fire twin of the Yeti, which is Tome 37 (Great Frost Magic)
  chapter 9. So both map pieces come from a matched pair of Great-tome
  creatures, and the golems stay for the quests.
  - **Its moveset follows the Yeti's rule: the five attack spells of the
    Tome of Fire Magic, Tome 9** (ch. 3–7: Fire Hand, Fire Ball, Fire
    Burst, Fire Schrapnel, Blaze), covering melee, short, long and area
    range.
- Glimpses grow more frequent along the way: from a rare background event
  in adventure, to a bestiary entry ("Unidentified. Possibly a
  hallucination."), to open magic in Quest 1.

## Alternatives considered

| Option                              | Pros                      | Cons                                                               | Why not                                                          |
| ----------------------------------- | ------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| The Cave as adventure zone 10       | One layer, simpler        | Junk gear all the way to the Tomes; no room for a serious register | The operator wants a distinct quest chapter with real gear       |
| The golem as a single quest fight   | Keeps quests small        | Quests become single fights, not chapters                          | Quests are 10-zone chapters                                      |
| Hard tonal break at the cave        | Simplest to write         | Whiplash, and the Tome reveal has no setup                         | Glimpses give the same payoff without the break                  |
| Traditional fantasy start (village) | Genre-standard            | Loses the joke and the city → wilderness journey                   | The operator wants the "I'm just in the city" subversion         |
| Parody place names from the start   | No real-world naming risk | Less funny                                                         | The operator prefers real names, with parody names as a fallback |

## Rollout & verification

1. **Prerequisite**: save migration machinery ([0009](0009-save-migrations.md)).
2. **Accept 0006 and 0007**: combat, equipment, bestiary and mastery
   numbers.
3. **Data**: a zone/enemy/item YAML schema and zod loader, with tests.
   Placeholder text until the operator writes it.
4. **Adventure v1**: zones 1–2 end to end, playtested on a Pages preview.
   **Testing**: an adventure-era save fixture per zone as zones land
   (`tests/fixtures/saves/`, with migration tests), and perf baselines for
   them ([0011](0011-svelte-5-runes.md) §5). Moved here from 0011 (operator,
   2026-12-13).
   **Scope (operator, 2026-12-14):** zones 1 and 2, for balancing. Left
   out of v1: Concentration, and anything not needed for the basic loop
   (gear and drops, the AP tree, focus runs, the roaming boss, stances,
   offline, the bestiary, boss KP until retreats exist). Numbers are
   placeholders from the scaling draft.
   **Revised (operator, 2026-12-15):** gear comes into v1. Zone 2 needs
   zone-1 gear levelled somewhat with AP (0006 §14), so the playtest
   starts with zone 1 and opens zone 2 once gear lands.
5. **Bestiary tab and mastery.**
6. **Glimpses**, from zone 3 or 4, tied to Tome data.
7. **The map and Quest 1** (0008), once retreats exist (their own doc).

## Open questions

- **Zone and area themes**: adventure zones 6–10, and the 5 areas inside
  each of the 10 zones (for example the Subway's 5 areas, all in its
  theme). The operator will name them in a later session (2026-12-13).
- Resolved (operator, 2026-12-14): **the apartment is home.** "Retreat
  home" means returning to the apartment.
- Resolved (operator, 2026-12-14): **STORY.md is archival**, so it isn't
  brought in line with these docs.
- Resolved (operator, 2026-12-14): **text drafting**. Zones 1–2 ship with
  placeholders that are easy for the operator to fill in.
