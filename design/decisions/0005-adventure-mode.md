# 0005: World and progression structure

- **Status**: Draft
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

The STORY.md blurb "I head out, ready to fight with nothing but my bare
hands" gets revised to fit. The operator owns the text.

### 3. Adventure zone ladder

| #   | Zone                 | Register               | Notes                                      |
| --- | -------------------- | ---------------------- | ------------------------------------------ |
| 1   | The Subway           | Satire                 | Boss: giant Penn Station sewer rat         |
| 2   | NJ Transit           | Satire                 |                                            |
| 3   | Interstate rest stop | Satire, first glimpses | Glimpses begin in zone 3 or 4              |
| 4   | State park           | Satire, glimpses       |                                            |
| 5   | The Mountains        | Turning point          |                                            |
| 6   | _open_               | Transitional           |                                            |
| 7–9 | _open_               | Mythic edge            | Map pieces                                 |
| 10  | _open_               | Mythic edge            | Final boss: holds the key piece of the map |

**Real place names** (operator): start with the real names (Penn Station,
NJ Transit), falling back to obvious near-names if needed. The world drifts
away from real geography as it turns mythical.

**Zones have areas** (operator, 2026-12-12): each zone is split into
areas, each with its own enemies, for example Secaucus Junction inside NJ
Transit. Later areas unlock as the player progresses. The run and focus
structure inside an area is in 0006 §8a.

### 4. The map (STORY.md's "cryptic map")

- The map is assembled piece by piece from the late adventure zones.
- Zone 10's final boss holds the **most important piece**, the one that
  "puts it all together". Completing the map unlocks quest mode.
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
5. **Bestiary tab and mastery.**
6. **Glimpses**, from zone 3 or 4, tied to Tome data.
7. **The map and Quest 1** (0008), once retreats exist (their own doc).

## Open questions

- **Which zones give map pieces**: 7–9 plus the key piece from zone 10, or
  one from every zone?
- **Zone themes**: adventure zones 6–10.
- **Is the apartment home?** This decides what "retreat home" means, and its
  tie to the amnesia arc.
- **STORY.md text** to bring in line (the operator's): the "bare hands"
  opening and "the cave riddled with magical creatures".
- **Text drafting.** Should story-boi draft candidate snark notes for the
  operator to rewrite, or provide structure only?
