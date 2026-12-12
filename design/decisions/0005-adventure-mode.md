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
  multiplier ("speeds up everything"). Gamey-boi's proposal for the
  formula, its scope and rank-scaled thresholds is in §5. It needs operator
  approval.
- **Persistence**: bestiary records survive retreats. Otherwise the
  100-kill grind repeats every run.
- The voice is the operator's snark notes. Story-boi drafted three snark
  registers (dry, wry, long-form with a field-note kicker) for him to
  calibrate against.
- **Data**: enemies and their text live in YAML next to zone definitions
  (hard rule 3), so the operator can write entries without touching code.
- **Save**: per-enemy defeat counts are new persisted state. That needs
  the migration machinery (hard rule 2, ROADMAP item 8).

### 5. Pacing

Proposal from gamey-boi (2026-12-12), **not yet approved**. Every time
below is a design target, not a simulation result: AP and combat formulas
don't exist yet.

**Facts from code**: the stat cap is 5 × level. The run-1 level cap is 4
(still open in 0002), so the run-1 stat cap is 20, which matches OUTLINE's
"max zone needs 20 each". A retreat adds +1 level and +5 stat cap, so stat
100 needs 16 retreats. Stat EXP to reach level n is 200·(1.5ⁿ − 1)
(`STAT_BASE_COST` 100, `STAT_COST_MULTIPLIER` 1.5). Going 0→20 costs about
504× going 0→5. At Act I training rates a single stat would take about 38 h
to reach 20, so **AP must earn stat EXP at roughly 20–50× the training
rate**, or run 1 stalls.

**Zone span: option B (recommended).** The Cave is a zone, but the golem is
a quest. Zones 1–5 fall in run 1, and zones 6–10 are gated by retreats.
Zone 10's fodder and elites drop Tome glimpses. The golem's door shows as
"???" in the bestiary until Quest 20, "Confront the Golem", which needs
stat 100. This keeps both OUTLINE's quest route and the "cave guards the
Tomes" framing. Under option A, the Cave is a full zone and killing the
golem reveals the Tomes. Quest 20 then becomes redundant.

| Zone         | Stat req (A / B) | Retreat (A / B) | Active | Mixed  | Idle    |
| ------------ | ---------------- | --------------- | ------ | ------ | ------- |
| 1 Subway     | 5                | 0               | 0:36   | 1:21   | 2:00    |
| 2 NJ Transit | 8                | 0               | 0:55   | 2:00   | 3:15    |
| 3 Rest stop  | 12               | 0               | 1:20   | 2:50   | 4:45    |
| 4 State park | 16               | 0               | 2:00   | 4:00   | 7:00    |
| 5 Mountains  | 20               | 0               | 3:00   | 6:00   | 10:00   |
| 6            | 30 / 28          | 2               | ~6 h   | ~12 h  | ~1 d    |
| 7            | 40 / 35          | 4 / 3           | ~12 h  | ~1.5 d | ~3 d    |
| 8            | 55 / 42          | 7 / 5           | ~1.5 d | ~3 d   | ~6 d    |
| 9            | 75 / 50          | 11 / 6          | ~3 d   | ~6 d   | ~12 d   |
| 10 Cave      | 100 / 60         | 16 / 8          | ~6 d   | ~12 d  | ~3–4 wk |

How to read the table:

- Times are h:mm from a fresh save, then days. They show cumulative time
  to first reach each zone.
- Zone 1 matches 0002's adventure unlock.
- The idle-to-active ratio is held at about 3×, as in Act I.
- The later rows assume knowledge points speed up each run (OUTLINE).

**Bestiary.** These estimates assume each zone has 4 fodder, 1 elite and
1 boss, for 60 records in total. An adventure is 10 fights, about 60 s at
the zone's level and about 10 s once the player has outgrown it.

- **Thresholds by enemy rank**:
  - fodder: 1 / 10 / 100, as the operator proposed
  - elite: 1 / 10 / 50
  - boss: 1 / 5 / 25

  With a flat 100, each boss would need 100 adventures. The slowest record
  in a zone would then take about 100 minutes of grinding at that zone's
  level.

- **Formula**:
  `adventureMult = (1 + 0.02 × completedRecords) × 1.10^completedZones`.
  This adapts AD's achievement-row bonus. At the cap it is about 5.7×. It
  applies to adventure speed and to stat EXP from AP.
- **Scope**: keep the bestiary on the adventure axis. Leave the global
  multiplier to achievements (OUTLINE). If "speeds up everything" should be
  literal, add a small global term, at most +0.5% per record, capped at
  1.3×.
- **Why not global**: a global, persistent bestiary multiplier stacks
  with achievements. Zone completions are probably achievements too, so the
  same kills would pay three times, and the bonus would compound through AP
  → KP across prestiges. It would also keep early zones the best farms,
  which works against mechanical obsolescence.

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
  Gamey-boi recommends option B (§5): the cave is a zone, the golem is
  Quest 20. Does the map lead to zone 10?
- **Bestiary numbers**: rank-scaled thresholds (fodder 1/10/100, elite
  1/10/50, boss 1/5/25) and a bonus scoped to adventure rather than global.
  Both change what the operator proposed and need his approval.
- **"Several retreats" vs. 16.** At +5 stat cap per retreat, Quest 20 at
  stat 100 takes 16 retreats. Raise the cap step after some retreat, or
  lower the quest's bar?
- **Inherited open items**: the first-run level cap of 4 (0002). With a cap
  of 5, run 1 reaches zone 6. Which stats count toward zone requirements:
  STR/AGI/WIL/END as the adventure gate uses today, or all six?
- **Retreat signal.** Retreat unlocks around zone 3, but run 1 tops out at
  zone 5. Players need an AD-style before/after preview to know when
  retreating beats pushing on.
- **Big numbers.** Level 20 costs about 1e60. Doubles hold that, but
  integer precision breaks past about 9e15, around L6. ROADMAP item 9
  needs a decision before run 3.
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
