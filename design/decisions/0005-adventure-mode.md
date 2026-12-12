# 0005: Adventure and the first quest: world, tone and bestiary

- **Status**: Draft
- **Date**: 2026-12-12
- **Scope**: adventure and quest zone/enemy data (YAML + zod loader),
  adventure and quest managers, a new Bestiary view, save format (defeat
  counts, map pieces, zone mastery), `design/STORY.md` Chapters 2–4
  (operator), `design/OUTLINE.md` adventure and quest sections

## Context

OUTLINE describes adventure mechanically (zones, AP, combat, equipment) but
not what the world is. The operator worked out the world on 2026-12-12 with
story-boi and gamey-boi. This doc records the structure he chose, so the
creative flow is settled before implementation.

**Sequencing (operator, 2026-12-12):** adventure needs a save migration
(defeat counts, zone progress, map pieces), so the save-migration machinery
(ROADMAP item 8) lands first. This doc is design only. Implementation waits
for that, and possibly for the Svelte 5 runes decision (ROADMAP item 6).

## Goals / Non-goals

- Goal: a world that starts funny and specific and becomes real high
  fantasy, without a jarring break.
- Goal: the Tomes' magic appears in the world before the player can use it,
  so the Tome reveal pays off things they have already seen.
- Goal: mastery of earlier zones matters. It pays permanent bonuses and
  pushes the player to build the passive side of their character.
- Goal: a bestiary that rewards repeat play with both flavor and a lasting
  bonus.
- Non-goal: combat math, equipment stats, and AP/EXP rates. Those get their
  own doc.
- Non-goal: quests after the first. This doc fixes only their shape.
- Non-goal: final story or bestiary text. The operator writes it; agents
  draft options.

## Prior art

- **Tone arc**: Earthbound (a mundane modern setting hiding cosmic stakes)
  and Discworld (the mundane and the magical share one texture). Kingdom of
  Loathing and Paper Mario for the parody register of the early zones.
- **Bestiary as progression**: AD's achievement multiplier
  ([reference](../reference/antimatter-dimensions.md)) is the model for
  "completion count → permanent bonus". OUTLINE already plans one for
  achievements, so the two must not double-dip (§6).
- **Map pieces gating a new layer**: the collect-N-to-unlock pattern, as in
  AD's challenge-gated unlocks. Here the pieces come from zone mastery
  rather than from a single clear.

## Decision

### 1. Structure: an adventure, then quests

| Layer        | Zones | Register                         | Gear                                | Ends with                                |
| ------------ | ----- | -------------------------------- | ----------------------------------- | ---------------------------------------- |
| Adventure    | 10    | City satire → edge of the mythic | Junk: a Yankees cap, a baseball bat | Four map pieces (zones 7–10)             |
| Quest 1      | 10    | Real adventure → mythical        | Serious: proper adventuring armor   | The Cave, the Light Golem, **the Tomes** |
| Later quests | 10?   | Increasingly magical and strange | Beyond                              | Pursuing the remaining Tomes             |

- Each quest is a whole chapter, with its own zones and its own bestiary
  section, and the operator's snark carries through.
- **Completing Quest 1 is how the player reaches the Tomes.** It replaces
  OUTLINE's "Level 20 quest reveals the Tomes" and STORY.md's "cryptic map"
  gate. The map is now the four pieces from adventure zones 7–10.

### 2. Opening: you live in the city

The adventure unlock happens inside the player's apartment. They step out
the door expecting a village from an adventure game and find a city
street. The only way to adventure is to leave the city, and the first leg
is the subway. Operator's framing: "I thought this was going to be this
epic thing, but I literally just am in the city."

STORY.md's "I head out, ready to fight with nothing but my bare hands"
blurb is the one to revise. The operator owns the text.

### 3. Adventure zone ladder

| #    | Zone                 | Register               | Notes                              |
| ---- | -------------------- | ---------------------- | ---------------------------------- |
| 1    | The Subway           | Satire                 | Boss: giant Penn Station sewer rat |
| 2    | NJ Transit           | Satire                 |                                    |
| 3    | Interstate rest stop | Satire, first glimpses | Glimpses begin in zone 3 or 4      |
| 4    | State park           | Satire, glimpses       |                                    |
| 5    | The Mountains        | Turning point          |                                    |
| 6    | _open_               | Transitional           |                                    |
| 7–10 | _open_               | Mythic edge            | Each yields one map piece          |

**Real place names** (operator): start with the real names (Penn Station,
NJ Transit), falling back to obvious near-names if needed. The world drifts
away from real geography as it turns mythical.

### 4. Map pieces and zone mastery

- Zones 7–10 each give one piece of the treasure map. All four unlock
  Quest 1.
- Pieces come from **mastering** a zone, not just clearing it. Mastery also
  gives a permanent bonus, so the gate teaches the player how strong the
  passive, compounding side of the build is.
- "Mastery" still needs a definition. Candidates:
  - the zone's bestiary is fully complete
  - N clears
  - a clear under some constraint

  Tying mastery to bestiary completion would make §6 and this section one
  system rather than two. See Open questions.

### 5. Glimpses of magic

From zone 3 or 4, the player sees things nobody else does, such as a Fire
Orb flying past. They dismiss these as seeing things. **Each glimpse is a
real spell, construct or creature from the Tomes** that the player can
later learn and use in their loadout.

- Fire Orb is Tome 1, chapter 6.
- The **Light Golem** is Tome 43 (Tome of Spectral Magic), chapter 10. It
  is the "library golem": the Cave's guardian of the Tomes, and something
  the player can later create.
- Other golems exist in the Tomes, such as Shock Golem and Rainbow Golem,
  which are candidates for glimpses or quest elites. Both files contain
  them.
- The glimpses grow more frequent toward the cave: from a rare background
  event, to a bestiary entry ("Unidentified. Possibly a hallucination."),
  to open magic in Quest 1.

### 6. Bestiary

The bestiary is its own tab, with a section per zone across adventure and
quests. Each enemy's record unlocks in tiers by defeat count:

| Defeats | Unlocks                                       |
| ------- | --------------------------------------------- |
| 1       | Name, short description                       |
| 10      | Basic stats, the mid-level snark note         |
| 100     | Full stats, full info (a **complete** record) |

- **Completion bonus**: complete records give a permanent multiplier.
- **Persistence**: records survive retreats.
- **Voice**: the operator's snark notes. Story-boi drafted three snark
  registers (dry, wry, long-form) for him to calibrate against.
- **Data**: zones, enemies and their text live in YAML (hard rule 3).
- **Save**: per-enemy defeat counts are new persisted state, which needs the
  migration machinery (hard rule 2).

**Gamey-boi's proposal (2026-12-12), not yet approved:**

- Scale the thresholds by rank:
  - fodder: 1 / 10 / 100
  - elite: 1 / 10 / 50
  - boss: 1 / 5 / 25

  With a flat 100, each boss needs 100 adventures.

- Scope the bonus to adventure:
  `adventureMult = (1 + 0.02 × completedRecords) × 1.10^completedZones`,
  about 5.7× over 60 records. If "speeds up everything" should be literal,
  add a small global term, capped at 1.3×.
- The reason not to make it fully global: it would stack with OUTLINE's
  achievement multiplier and compound through the retreat loop. It would
  also keep early zones the best farms, which works against mechanical
  obsolescence.

### 7. Pacing

The structure in §1 replaces the zone-span options gamey-boi sized earlier
(a cave as adventure zone 10, the golem as Quest 20). Its time-to-zone
table no longer applies and has to be redone for adventure → map →
Quest 1.

These facts from code still hold:

- The stat cap is 5 × level. The run-1 level cap is 4 (still open in 0002),
  so the run-1 stat cap is 20.
- A retreat adds +1 to the level cap and +5 to the stat cap.
- Stat EXP to reach level n is 200·(1.5ⁿ − 1) (`STAT_BASE_COST` 100,
  `STAT_COST_MULTIPLIER` 1.5). Going 0→20 costs about 504× going 0→5.
- **AP must earn stat EXP at roughly 20–50× the Act I training rate**, or
  run 1 stalls.

Targets to set:

- time to zone 5 in run 1
- the retreat count at which zones 7–10 open
- time to all four map pieces
- time through Quest 1 to the Tomes

The earlier estimate for the Tomes was about 6 days active, or 3–4 weeks
idle.

## Alternatives considered

| Option                                                    | Pros                         | Cons                                                                 | Why not                                                          |
| --------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Cave as adventure zone 10                                 | One layer, simpler           | Joke gear all the way to the Tomes; no room for a "serious" register | The operator wants a distinct quest chapter with real gear       |
| Cave as zone 10, golem as Quest 20 (gamey-boi's option B) | Keeps OUTLINE's quest ladder | Quests become single fights, not chapters                            | Superseded by quests as 10-zone chapters                         |
| Hard tonal break at the cave                              | Simplest to write            | Whiplash, and the Tome reveal has no setup                           | Glimpses give the same payoff without the break                  |
| Traditional fantasy start (a village)                     | Genre-standard               | Loses the joke and the city → wilderness journey                     | The operator wants the "I'm just in the city" subversion         |
| Bestiary inside the Notes page (0004)                     | No new tab                   | Notes is in-character help; the bestiary is a progression goal       | Players will check it for its own sake, so it gets a tab         |
| Parody place names from the start                         | No real-world naming risk    | Less funny                                                           | The operator prefers real names, with parody names as a fallback |

## Rollout & verification

1. **Prerequisite**: save migration machinery (ROADMAP item 8).
2. **Combat, equipment and AP doc**: rates, combat resolution, drops, and
   the junk-to-serious gear tiers.
3. **Data**: a zone/enemy YAML schema and zod loader, with tests.
   Placeholder text until the operator writes it.
4. **Adventure v1**: zones 1–2 end to end, playtested on a Pages preview.
5. **Bestiary tab**: defeat tiers, then the completion bonus.
6. **Glimpses**: from zone 3 or 4, tied to Tome data.
7. **Map pieces and Quest 1**: once retreats exist (a separate doc).

## Open questions

- **Mastery.** What masters a zone (§4)? Does mastery equal bestiary
  completion?
- **Where retreats fall.** Do zones 7–10 need retreats to reach? Does Quest
  1? OUTLINE has quests unlocking after several retreats.
- **OUTLINE's quest page** (levels 1–20, Level 20 reveals the Tomes) needs
  rewriting to match §1. The operator's vision doc, his edit or approval.
- **Bestiary numbers**: rank-scaled thresholds, and a bonus scoped to
  adventure rather than global. Both change what the operator proposed.
- **Inherited**: the first-run level cap of 4 (0002). Which stats count
  toward zone requirements?
- **Retreat signal.** Players need an AD-style before/after preview to know
  when retreating beats pushing on.
- **Big numbers.** Integer precision breaks past about 9e15, around L6.
  ROADMAP item 9 needs a decision before deep runs.
- **STORY.md conflicts** (the operator's text):
  - "I head out… with nothing but my bare hands"
  - "fly headfirst into the most dangerous lands"
  - the "cryptic map", now the four pieces
  - "the cave riddled with magical creatures"
- **Zone themes**: adventure zones 6–10, and Quest 1's ten zones.
- **Is the apartment home?** This decides what "retreat home" means, and its
  tie to the amnesia arc.
- **Text drafting.** Should story-boi draft candidate snark notes for the
  operator to rewrite, or provide structure only?
