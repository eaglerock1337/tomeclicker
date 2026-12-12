# 0005: Adventure mode: zones, tone arc and bestiary

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: new adventure zone and enemy data (YAML + zod loader), adventure
  manager, a new Bestiary view, save format (defeat counts), `design/STORY.md`
  Chapter 2 (operator), `design/OUTLINE.md` adventure section

## Context

OUTLINE describes adventure mechanically (zones, AP, combat, equipment) but
not what the world is. The operator brainstormed the world on 2026-12-12
with story-boi. This doc records his decisions so the creative flow is
settled before implementation.

**Sequencing (operator, 2026-12-12):** adventure needs a save migration
(defeat counts, zone progress), so the save-migration machinery (ROADMAP
item 8) lands first. This doc is ideation and design only. Implementation
waits for the migration machinery, and possibly for the Svelte 5 runes
decision (ROADMAP item 6).

## Goals / Non-goals

- Goal: a world that is funny and specific at the start and becomes real
  high fantasy by the end, without a jarring break.
- Goal: the Tomes' magic appears in the world before the player can use it,
  so the Tome reveal pays off things they have already seen.
- Goal: a bestiary that rewards repeat play with both flavor and a lasting
  bonus.
- Non-goal: combat math, equipment tiers, and AP/EXP rates. Those get
  their own doc (see Open questions), informed by the pacing section below.
- Non-goal: final story or bestiary text. The operator writes it; agents
  draft options.

## Prior art

- **Tone arc**: Earthbound (a mundane modern setting hiding cosmic stakes)
  and Discworld (the mundane and the magical share one texture). Kingdom of
  Loathing and Paper Mario for the parody register of the early zones.
- **Bestiary as progression**: AD's achievement multiplier
  ([reference](../reference/antimatter-dimensions.md)) is the model for
  "completion count → permanent global bonus". OUTLINE already plans one for
  achievements, so the two must not double-dip (see Decision §4).

## Decision

### 1. Opening: you live in the city

The adventure unlock happens inside the player's apartment. They step out
the door expecting a village from an adventure game and find a city street.
The only way to adventure is to leave the city, and the first leg is the
subway. Operator's framing: "I thought this was going to be this epic thing,
but I literally just am in the city."

Draft hooks are in story-boi's brainstorm (not committed). STORY.md's
"I head out, ready to fight with nothing but my bare hands" blurb is the
one to revise. The operator owns the text.

### 2. Zone ladder (10 zones)

| #   | Zone                 | Register               | Notes                                                  |
| --- | -------------------- | ---------------------- | ------------------------------------------------------ |
| 1   | The Subway           | Satire                 | Boss: giant Penn Station sewer rat                     |
| 2   | NJ Transit           | Satire                 |                                                        |
| 3   | Interstate rest stop | Satire, first glimpses | Glimpses of magic begin here or in zone 4              |
| 4   | State park           | Satire, glimpses       |                                                        |
| 5   | The Mountains        | Turning point          |                                                        |
| 6   | _open_               | Transitional           | Candidates: haunted mining pass, frozen lake, old road |
| 7–9 | _open_               | Mythical               | Candidates: old forest, fey wilds, ruins               |
| 10  | The Cave             | Mythical               | Final boss: the library golem, guarding the Tomes      |

**Real place names** (operator, 2026-12-12): start with the real names
(Penn Station, NJ Transit). Fall back to obvious near-names if needed. The
world drifts away from real geography as it turns mythical, which covers
the later zones either way.

### 3. Glimpses of magic

From zone 3 or 4, the player sees things nobody else does, such as a Fire Orb
flying past. They dismiss these as seeing things. **Each glimpse is a real
spell, construct or creature from the Tomes** that the player can later
learn and use in their loadout. The library golem is the model: the last
boss before the Tomes is something the player will one day be able to make.

- The glimpses come from the Tome data. For example, Fire Orb is Tome 1,
  chapter 6, in `design/tomes.yaml` and `tomes-2.0.yaml`.
- No golem or construct appears in the tome data yet. Whether one belongs
  there is the operator's call.
- The density increases by zone, from a rare background event to a
  bestiary entry ("Unidentified. Possibly a hallucination.").

### 4. Bestiary

The bestiary is its own tab. Each enemy's record unlocks in tiers by defeat
count:

| Defeats | Unlocks                                       |
| ------- | --------------------------------------------- |
| 1       | Name, short description                       |
| 10      | Basic stats, the mid-level snark note         |
| 100     | Full stats, full info (a **complete** record) |

- **Completion bonus**: the number of complete records gives a permanent
  multiplier ("speeds up everything"). The formula, its scope, and whether
  the thresholds scale per zone or per boss are pending gamey-boi's
  analysis, below.
- The voice is the operator's snark notes. Story-boi drafted three snark
  registers (dry, wry, long-form with a field-note kicker) for him to
  calibrate against.
- **Data**: enemies and their text live in YAML next to zone definitions
  (hard rule 3), so the operator can write entries without touching code.
- **Save**: per-enemy defeat counts are new persisted state. That needs
  the migration machinery (hard rule 2, ROADMAP item 8).

### 5. Pacing

_Pending gamey-boi (in progress): zone span across runs and retreats,
the bestiary bonus formula, enemy counts per zone, and a time-to-zone table._

## Alternatives considered

| Option                                                   | Pros                      | Cons                                                           | Why not                                                              |
| -------------------------------------------------------- | ------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| Hard tonal break at the cave (all satire, then all epic) | Simplest to write         | Whiplash, and the Tome reveal has no setup                     | Glimpses give the same payoff without the break                      |
| Traditional fantasy start (a village)                    | Genre-standard            | Loses the joke and the city → wilderness journey               | The operator wants the "I'm just in the city" subversion             |
| Bestiary as part of the Notes page (0004)                | No new tab                | Notes is in-character help; the bestiary is a progression goal | It's something players will check for its own sake, so it gets a tab |
| Parody place names from the start                        | No real-world naming risk | Less funny                                                     | The operator prefers real names, with parody names as a fallback     |

## Rollout & verification

1. **Prerequisite**: save migration machinery (ROADMAP item 8).
2. **Combat and equipment doc**: AP/EXP rates, combat resolution, drops.
3. **Data**: a zone/enemy YAML schema and zod loader, with tests. Placeholder
   text until the operator writes it.
4. **Adventure v1**: zones 1–2 end to end, playtested on a Pages preview.
5. **Bestiary tab**: defeat tiers, then the completion bonus.
6. **Glimpses**: from zone 3 or 4, tied to Tome data.

## Open questions

- **Cave vs. quest route.** OUTLINE has the Tomes revealed by a level-20
  quest after several retreats, and STORY.md Chapter 3 has the cave found
  through a "cryptic map" quest. This doc makes the cave adventure zone 10.
  Which gate wins? Does the map lead to zone 10?
- **STORY.md conflicts** to resolve, all the operator's text:
  - "I head out… with nothing but my bare hands" (the opening).
  - "fly headfirst into the most dangerous lands" (Chapter 3), which
    assumes zones beyond the gear cap.
  - "the cave riddled with magical creatures": under §3, the cave
    culminates the glimpses rather than introducing magic.
- **Zone 6 and zones 7–9** names and themes.
- **Is the apartment home?** Is it the player's real home, or just where
  they woke up? This decides what "retreat home" means, and its tie to the
  amnesia arc in ROADMAP.
- **Constructs in the Tomes.** If the golem is a future loadout option,
  which Tome teaches it?
- **Text drafting.** Should story-boi draft candidate snark notes for the
  operator to rewrite, or provide structure only?
