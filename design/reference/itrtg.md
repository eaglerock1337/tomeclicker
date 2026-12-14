# Idling to Rule the Gods (ITRTG)

Prior art for adventure combat, alongside [NGU Idle](ngu-idle.md): the
operator named both as the combat inspiration (2026-12-14), fully idle
for now, with active play added later. Source: the ITRTG wiki
(`itrtg.wiki.gg`), pages Monsters, Special Fights, Gods, Might, Ultimate
Beings, Dungeons and Pet Campaigns. Read as raw wikitext on 2026-12-14.
Numbers are the wiki's, quoted as written there. Nothing here has been
checked against the game itself.

## Monsters: the idle ladder

- Clones fight monsters, which raises the god's **Battle** stat and pays
  divinity. Monsters also kill clones.
- **34 monsters to start, each 10× to 200× as strong as the last.** A
  35th (Demon Lord) unlocks from a challenge. **Divinity per kill
  doubles per monster** (1, 2, 4, …), so rewards grow far slower than
  difficulty.
- Each monster's HP is 10× its attack, and its defense is 0.625× its
  attack (Slimy: 10,000 HP, 1,000 attack, 625 defense).
- **Kill-count achievements per monster** at 1,000, 250,000, 2 million
  and 10 million defeats raise Battle and the rebirth multiplier.
- Special fights pay out from your _theoretical_ monster income: every
  monster ever beaten counts as if farmed. Unlocking a monster matters,
  and staying on it doesn't.

## Gods: the progression fight

- The god fights a ladder of gods. **The first defeat of each pays 1 God
  Power** (permanent currency), and each unlocks a new feature
  (creations, monuments, the divinity generator).
- Past the last named god, the P.Baals continue the ladder: each is
  **100× as strong** as the one before, and P.Baal vN pays N Baal Power.
- Most gains from gods reset on rebirth; God Power and pets are kept.
- Gods have HP, attack, defense and a critical chance, with HP = 10 ×
  attack and power level = defense + HP.

## Might: the active layer

- **Unleash Might**: one button on the Gods tab fires six timed buffs at
  once, lasting 30 s down to 5 s, at ×2 to ×3 each. **They multiply,
  for ×30 attack and defense and ×60 HP regen.** Levelling a buff adds
  1 s to its duration.
- Players do a "Might run" before a rebirth: unlock the buffs, unleash,
  and kill the highest god they can.
- Special fights are **turn-based with about 30 hotkeyed skills**. Each
  skill has its own cooldown, and community guides post fixed rotations.
  An **Auto** toggle uses the skills about once a minute. Since a later
  patch, auto-fight after Unleash restarts a lost fight at a higher
  share of the god's HP.
- **Total Might** (levels trained) gives +1% to all stats per 4 levels
  and **survives rebirth**. So the active layer also builds lasting
  power.

## Ultimate Beings: offline bosses on a respawn timer

- Five bosses that **respawn on a timer of 1 h, 2 h, … 5 h**. A defeat
  pays crystal energy, divinity and sometimes God Power.
- The first 10 kills of each multiply the Planet bonus by a decreasing
  factor (×1.10, ×1.09, …), then ×1.01 to ×1.05 for every kill after.
  Steady compounding: the wiki estimates about ×19 every 60 hours.
- **Offline, a winnable fight just resolves**: if enough defender clones
  are assigned, the boss dies with no losses and no simulation.

## Pet dungeons: the closest match to our runs

- A team of up to 6 pets in **two rows of 3**. The front row is
  attacked more, and the back row deals 20% less damage (except mages
  and snipers).
- **The player picks the dungeon, the depth and the length**: 15 minutes
  per room, up to 48 rooms (12 h). **Room 6 is the depth-1 boss**;
  deeper bosses fall on rooms 16, 30 and 60. Each depth has 10
  difficulty settings, and difficulty raises both the stats and the drops.
- Events (permanent rewards) only trigger on runs of 6 or more rooms.
- **A SIM button plays a what-if run instantly**, so the player can test
  a depth or difficulty before spending real time on it.
- Rebirth cancels a dungeon run unless a special item is equipped.

### Combat formula (wiki, Dungeons § Combat)

- Four stats: HP, attack, defense and speed, plus element levels.
- **Rounds**: each round a combatant acts once. Speed adds a (speed/5)%
  chance of a 2nd action up to speed 500, then a ((speed−500)/10)%
  chance of a 3rd, **capped at 3 actions** at speed 1500. Speed also
  sets the turn order.
- **Damage**: (attack − defense/2) × elemental factor × (1 −
  D/(D+200)), where D is the defender's defense, then class factors.
  If the attacker is faster, it adds (speed difference)/2.
- **Elements**: four, in a weakness cycle (fire is weak to water, and
  so on). The elemental factor is (1 + A/100)/(1 + D/100), from the
  attacker's and defender's element levels.
- Pet stats grow linearly with dungeon level (HP 10 + 24·DL, others
  1 + 2.4·DL), multiplied by growth, gear and class modifiers.

## Pet campaigns: timed send-offs

- Send 1–10 pets away for 1–12 hours for a reward type (growth, items,
  divinity, …). One campaign of each type at a time, and rebirth cancels
  them.

## Patterns relevant to TomeClicker

Proposals for the operator, not decisions.

| ITRTG pattern                                                 | TomeClicker fit                                                                                                      |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Dungeon rounds: speed → extra actions (cap 3), damage formula | A concrete, sim-friendly start for 0006 §9's combat formula: Agility → speed, Strength → attack, Willpower → defense |
| Rewards ×2 per monster while difficulty climbs ×10–200        | Same shape as our steep curves (0006 §8b): difficulty outruns pay, so farming a comfortable area wins                |
| Boss at room 6, deeper bosses further in                      | Matches area 5's zone boss (0006 §8a)                                                                                |
| SIM button                                                    | A "will this area kill me?" preview, from the same combat code the sim (0014) uses                                   |
| Unleash Might: one button, stacked timed buffs                | The later active layer: a cooldown that extends or speeds up a run when played actively                              |
| Auto toggle for skills                                        | Keeps the active layer optional: auto-cast at a lower rate for idle players                                          |
| Kill-count achievements per monster                           | Already ours: bestiary defeat tiers (0007)                                                                           |
| Ultimate Beings on 1–5 h respawns, compounding kill bonus     | Roaming boss and focus-boss cooldowns (0006 §8a); the decaying first-10-kills bonus fits jewelry or KP               |
| Offline fights resolve outright when winnable                 | A simple offline rule for adventure: no fight-by-fight replay                                                        |
| Elements in a weakness cycle                                  | The Tomes' five elements (fire, frost, shock, holy, black), once magic arrives                                       |
| Front and back rows                                           | Only if the player ever gets a party; our stance (0006 §10) covers range for a solo fighter                          |
