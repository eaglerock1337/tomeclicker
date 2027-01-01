# 0018: AP upgrades, the adventure grid

- **Status**: Draft. Grid shipped in 0.22.0, auto-farm (training row 4) in 0.50.0 and the fresh perspective scaler in 0.62.0. Prices and gates remain in playtest.
- **Date**: 2026-12-16

## Decision

AP gives small, steady gains. KP is reserved for larger changes. The first
AP payout opens a separate [Antimatter Dimensions](../reference/antimatter-dimensions.md)-style
grid after Upgrades. A safe stop can open the Bestiary earlier. The header
shows AP when the full formatted amount fits.

### Grid and scalers

- [AP configuration](../../src/lib/config/ap-upgrades.yaml) defines the costs,
  effects and gates. Show prices before unlock. Buying one level opens the
  next cell down. Active and passive rows 1–2 mix freely. A purchase in
  rows 3–4 locks the opposite side's exclusive rows for the journey.
- Auto-retry costs 600 AP in supplies row 3. Its intended window is 25–50
  wins. Shortcuts follows it. Autobuyers are a future prestige option.
  Auto-resume after refilling the EXP bank moves to training row 4 (below).
- The note after a won run names auto-retry only once it is bought. Before that it says just that the run is done,
  and after a retreat that auto-retry isn't bought yet (operator, 2026-12-31).
- The uncapped scalers are the [life lessons](#life-lessons-operator-2027-01-01), each with its own gate. Discipline’s echo multiplies adventure stat EXP by
  `DisciplineFactor^share`, where the share approaches 25%.
- A run's AP line says "so far" only until its fights end (operator, 2026-12-31). Heading home after a win it is just the
  amount. After a defeat or an early return, which pay nothing, it says "lost" (chosen while building).
- Save 2.5 stores levels by stable ID and tracks AP earned after multipliers.
  Earlier victories survive migration. No purchases are granted. Retreat
  will reset purchases, unspent AP, journey AP and area wins. Later KP
  unlocks may let the player keep selected AP purchases.
- Training row 4 is auto-farm (below), not Field Guide. Keep the Library
  action names because they hint at the associated stat. The first retreat
  still requires all four physical stats at 25 ([0012](0012-retreat-and-knowledge.md)).

### Choice pair layout (operator, 2026-12-21)

- Rows 3–4 of active and passive are one joined, framed region across both
  columns, with no gap beyond the normal row gap between it and its columns.
- Each half takes a brighter tint of its own column.
- "choose one" sits in the middle: upright stacked letters on desktop, and a
  horizontal pill between the stacked halves on phone. Screen readers get
  the words, not the letters.

### Entry and pacing

Entry scales with level and Discipline, then grows with victories in that
area. [Zone rules](../../src/lib/config/zones.yaml) add 10% of base per
victory, 5% in zone 1 area 5, before discounts. Ten wins normally open
the next area. The [playtest notes](../drafts/ap-rebalance-playtest-1.md)
explain the gentler boss scaling.

Target about 3–5 hours to clear zone 1 (operator, 2026-12-24; was 1–2). Later zones should take several hours
and increasingly depend on levelled gear. Both queues in the
[paired trial](0022-ui-and-fight-speed.md#ap-spending-trial) missed the
first target. Compare with play before repricing.

### Row 4 pacing (operator, 2026-12-19)

Both paths take ten levels. Trial prices per path are 30 to 210 AP in
steps of 20 (1,200 total). Existing owners keep level one without a refund.

- Quick march trims 0.1 seconds per level per Practice click from preparation
  or recovery, bounded by the phase. At five clicks/s a 6 s phase takes
  about 4 s at level one and 1 s at ten (duration / (1 + clicks/s × cut)).
- Long haul removes 5% per level from recovery after an affordable auto-retry
  win. A 6 s recovery takes 5.7 s at level one and 3 s at ten. The next
  entry still costs EXP. Reserve full passive removal for higher prestige.

Quick march and Long haul leave defeat recovery untouched. Its own scaler
cuts the extra time ([0021](0021-adventure-playtest.md)).

### Training row 4: auto-farm (operator, 2026-12-25)

Two levels, built 2026-12-25. The [draft](../drafts/auto-farm-and-slot-mastery.md)
§1 has the earlier detailed rules and the sim.

- **Level 1: research is the default idle action.** The slot goes back to
  research whenever it would sit empty: after a defeat, a finished run or a
  stop. What happens for free today stays free. (Replaced for
  training by [0034 §2](0034-milestones.md), 2026-12-31.)
- **Level 2: a preferred action.** The player sets what to go back to when it
  is available. The first choice is an area to farm: research tops up the EXP,
  then the run starts. Leave room for other actions later.
- **It costs AP, and resets each retreat** at first. Level 1 is "sort of
  expensive" and level 2 "really expensive". Later, retreat progress (a KP node
  or a milestone, 0012 §23) makes it permanent, so a player who has reset many
  times no longer thinks about it.
- Prices to try: **600 and 3,000 AP** (lead's proposal, not simulated). The
  draft simulated 300 and 900, before this ruling.

As built (buildy-boi's choices where the ruling was silent, open to change):

- Level 2 sets out when a research cycle pays and EXP covers 3 entries, and
  repeats the area while the next entry can be paid. 3 defeats in a row there,
  or "return home", pauses it until resumed, re-picked or a run is started by
  hand. Both numbers are in
  [ap-upgrades.yaml](../../src/lib/config/ap-upgrades.yaml).
- Only defeats in the preferred area count, and a win there restarts the count.
- The pick is a browser setting beside auto-retry's, so it survives a retreat
  but not a hard reset. An area not yet open just waits. The pause and the defeat
  count are not saved: a reload tries again.
- Turning research off leaves the slot empty until the next adventure ends, the
  cell is bought or the game is loaded.
- The sim's AP buyers purchase only the cells their lists name, so none buys
  auto-farm and no pacing figure includes it.

### The level wait: fresh perspective (operator, 2026-12-29)

He asked for upgrades to carry the stretches where progress stalls, in whichever currency fits.
Each character level costs ×1,000, so from run 5 players sat waiting for a level.

- **A fifth scaler, "fresh perspective"** (placeholder name): research and practice EXP ×1.5 a level,
  in a run or not. First level 2,500 AP, each ×1.5. It opens like bounty.
- **Why AP and not KP:** KP only comes from retreats and first boss kills, so a player who is stuck
  can't earn it. AP keeps coming in during the wait. It resets at retreat like all AP.
- **It leaves entry costs alone**, unlike Discipline and KP's character EXP, which raise them.
- **In the retreat sim** (zone 2 open with its [draft levels](../drafts/0024-zone-2-levels.md), +1 enemy
  level a retreat, 4 seeds, 48 h limit), median hours to retreat, active / passive:

| Run | Without     | With        |
| --- | ----------- | ----------- |
| 1   | 8.4 / 11.1  | 8.4 / 11.1  |
| 2   | 5.9 / 6.9   | 5.9 / 6.9   |
| 3   | 7.6 / 9.6   | 7.9 / 9.7   |
| 4   | 10.8 / 12.3 | 10.9 / 12.9 |
| 5   | — / 47.8    | 15.8 / 17.3 |

Runs 3 and 4 get a little longer because the sim buys the cheapest scaler first, so this one takes AP
from the others. Run 6 takes about 28 h and run 7 doesn't finish in 36: AP grows about ×3 a run and level
costs ×1,000. KP income is the proposed answer ([draft](../drafts/0012-run-6-level-wait.md)).
With zone 2 closed, run 5 still doesn't finish in 24 h (tried at 5,000 AP and ×1.4), which opening zone 2 answers.

### Life lessons (operator, 2027-01-01)

The uncapped scalers should feel special: they unlock, roughly in order, and each opens only once the player has dealt with
the consequence it helps with. The gate also teaches what is worth buying: defeat recovery isn't, until you have lost a few times.
His name for the section is "life lessons", with sayings for names. Ids in the code and the save are unchanged.

| Name (was)                             | Opens when                                     | After adventure opens, active / passive |
| -------------------------------------- | ---------------------------------------------- | --------------------------------------- |
| get back up (defeat recovery)          | 3 runs are lost, ever                          | 0.1 h / 0.7 h                           |
| waste not, want not (supply lines)     | wins double an area's entry (10 in most areas) | 1.2 h / 1.7 h                           |
| hard work pays off (discipline's echo) | any physical stat reaches 18                   | 2.2 h / 2.9 h                           |
| know your worth (bounty)               | 1,000 AP is spent in a journey                 | 4.1 h / 4.8 h                           |
| sleep on it (fresh perspective)        | 3 hours are played at one character level      | 4.1 h / 3.5 h                           |

- **A mystery until learned** (operator): a locked card shows only its name and "a lesson not learned yet". A tap shows the condition and how
  far along the player is, as "lose 0/3 fights", and another hides it. The effect and price appear once it opens.
- **Independent** (operator): each has its own trigger. The page order is only the expected one.
- **Learned once** (operator): a retreat resets the levels, never the unlock (save 3.5). A second prestige layer probably will.
- He asked for the pain to be felt, and for the amounts to show cause and effect. So entry opens on its own price. He suggested 5 defeats, then picked 3 once he saw that simulated players average about 5 in all of zone 1.
- He approved the other amounts, the lead's guesses, to tune in play. The times are typical first journeys in the retreat sim (`none-zone2`, 8 players a path).
- **No run gets longer**: the median first retreat is 6.9 h active and 9.4 h passive, against 6.9 h and 9.3 h before. Runs 2 and 3 match within 0.1 h.
- A save from before 3.5 keeps every lesson if it has retreated, and any it has bought. Otherwise an unbought one locks again until its gate is met.

## Alternatives considered

| Option                         | Why not                                                  |
| ------------------------------ | -------------------------------------------------------- |
| A section of the Upgrades page | Mixes EXP and AP currencies; operator: own page          |
| AP purchases survive retreat   | Leaves KP nothing to make permanent; operator: AP resets |

## Open questions

- Which free features move behind AP (auto-retry today).
- How retreat previews AP loss (0012's AD-style now → after).
