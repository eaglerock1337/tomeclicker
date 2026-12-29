# 0021: Adventure playtest, Bestiary intel and defeat recovery

- **Status**: Implemented (closed by the operator 2026-12-25). Playtest changes shipped in 0.29.0–0.37.0. [0022](0022-ui-and-fight-speed.md) updates timing and presentation.
- **Date**: 2026-12-19
- **Scope**: Adventure, story triggers, Bestiary, AP, Retreat teaser, Settings, header, shared formatting and the Adventure simulator.

## Context

The [Adventure outline](../OUTLINE.md#adventure-page) ties exploration to
training and AP. In the phase 2 build (PR #91, b558c9e), the first interlude
could reveal its destination behind the story, a stopped run could announce an
unearned chest, and locked prices were hidden. Defeat ended immediately.
Bestiary kills increased bonuses but revealed little
about how to prepare for a rematch.

## Goals / Non-goals

- Protect story order, show actual progress and payouts, make the AP choice
  legible and let players plan their first purchases. Make defeat cost time
  while letting players gradually reduce that cost.
- Complete both feedback waves before Gear. Keep zone 2 locked. No Gear
  drops, actual retreat, KP awards, combat stat rebalance or offline redesign.
  Keep the zone 1 target of 1–2 hours under review.

## Prior art

[Antimatter Dimensions](../reference/antimatter-dimensions.md#infinity-upgrades-grid-read-from-source-2026-12-16)
uses column prerequisites. Keep that readable structure while distinguishing
our exclusive rows. [NGU Idle](../reference/ngu-idle.md) pairs locked Bestiary
entries with flavour text. The intel thresholds here are TomeClicker’s own.

## Decision

The two playtest rounds separated discovery from safe returns and added
timed recovery after defeat. Section 6 records the prices used for the trial.

### 1. Story timing and unlocks

- **Adventure spoilers (0019).** Keep the locked view through the last line
  and dismissal of the Act II interlude. No zone, area or enemy names visible
  behind the modal or in the header. Then reveal the playable page without
  another unlock click. Test the first unlock, leaving and returning, and
  loading a save that already saw the interlude.
- **First chest (0018, 0007).** Trigger `ch2-journal-ap-bestiary` once on
  the first win that pays out. Preserve already-read entries.

- **Bestiary introduction (operator, 2026-12-19).** On the first safe
  return that opens the Bestiary, queue its own journal entry. When the
  first win opens both pages, show this before the chest story. On a stop
  with kills, show only the Bestiary entry. A later win gives the chest.
  No duplicate unlocks on reload. Keep the existing chest entry ID.
  The operator supplied this text on 2026-12-19. It does not grant an item.

  > I managed to defeat an enemy and grab some of their gear. The more intel I collect, the better prepared I’ll be.

- **Locked Adventure.** Frame the opening prose in a panel above the
  checklist. Keep the unlock button visible. Preserve the identity step
  and indicate what still blocks the action.
- **Mystery Retreat (0020 §9).** Retain the level 5 entry point, teaser
  and three initial requirements. Hide the name, use a question-mark icon
  and show `???` on the button. Cover the page title, nav label and accessible
  name without leaking the answer. At five won journeys and 75 enemies
  defeated, reveal the house icon, retreat label, longer intro and four
  stat rows. Keep completed goals visible. The action button stays disabled in both stages, labelled `???` then `retreat`. The tab remains selectable.
  KP explanation comes with the mechanic.

### 2. Adventure logs and fight display

- Keep the three existing logs (0020 §8). Make each heading an independent,
  keyboard-operable disclosure with a chevron and expanded state. Remove the
  separate show/hide control. Keep the player's choice through combat ticks.
- Clean up the live stats and combat log. Use aligned player
  and enemy columns, one hit per row in actual order, with attacker, target
  and damage clear even on phones. Preserve consecutive hits and fractional
  damage. Keep the kill summary distinct.
- Journey log shows each recent outcome and AP actually earned. Session log
  adds gross AP earned since opening the window alongside existing counts.
  Include bonuses, show zero on stops and defeats, and keep purchases from
  reducing earned totals. No projected AP as payout. Leave room for later
  rewards. Session data remains in memory.
- **Outcome language.** Use “defeat” and “defeated” across player-facing
  messages, logs and counters. Keep internal save keys and authored stories
  intact. A won run says “returning” throughout its trip home. Distinguish
  voluntary returns with the existing no-AP hint. A lost run enters a longer
  “recovering” phase that occupies the idle slot. Count the defeat once
  at the final blow, freeze the log and retain earned kills and stat EXP.
  No victory, chest, AP, entry refund, safe-return unlock or automatic retry.
  Release the slot at recovery end. No second defeat event or payout.
  Voluntary stops still follow the existing safe-return path.
- Use “enemy” in the compact fight header. Check both HP values fit at 375px.

**Finds in the journey log** (operator, 2026-12-27): each item a run brought home gets its own
indented line under the run, with "+" instead of "found". They are in the theme's blue
(staffy-boi's pick), because green and red already mark won and defeated. Several of one item
share a line, as in "+ deli salami ×2".

### 3. Status line, currencies and Settings

- Gate the running-action line and controls on Adventure being unlocked.
  Keep the EXP header. Offer the same switches on Adventure and in Settings,
  backed by one config. Changing either location updates the other.
  The switches are show status line, hide on active page and show when
  idle. Store them under a new config key and ignore the old
  `statusLine` value: it is config, not the save, so no migration
  (operator, 2026-12-19).
- With active-page hiding enabled, training or research hides the line on
  Library and shows it on Adventure. A run hides it on Adventure and shows
  it on Library. Other pages show the active action. Show idle only if
  enabled and no action is running. Test switching actions without navigation.
- Training shows the stat, level and cap, EXP toward the next level and
  cycle progress. Drop the study action name on narrow screens. Research
  shows the last completed payout including bonuses. Omit the amount until
  a cycle pays out after loading.
- Add available AP to the header after AP unlock where space permits.
  Keep EXP, level and HP readable. Check large numbers at phone and desktop
  widths. Currency selection belongs to a later round.
- **Settings follow-up.** The four grouped cards shipped in the phase 2
  branch. Make each heading independently expandable. Give cards consistent
  widths, padding and aligned controls on desktop and mobile. Keep import
  errors visible and preserve destructive-action confirmations.

### 4. Bestiary and formatting

- On wide screens keep a story pane open alongside the main Bestiary list,
  roughly half the usable width each. Preserve the compact layout on phones.
  Never expose locked prose. Default to the first available story, with
  first unread as a possible refinement. Follow explicit selection after that.
  Only the “mark as read” button clears unread status. Neither automatic
  display nor selecting a creature clears it.

#### Bestiary discovery and intel (operator, 2026-12-19)

Bestiary discovery, story availability, reading and combat intel are separate.
[0007](0007-bestiary-and-mastery.md) defines rank bonuses. Intel instead
uses lifetime kills of each enemy, including kills on lost runs. Once the
tab opens, reveal intel immediately. Gear v1 opens the tab on the first
kill even on defeat. Safe returns still gate bonuses.

| Kills | What the player sees                                                                                                                                    |
| ----: | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     0 | Seeing an enemy alone does not reveal its name or number in the Bestiary. Keep its entry hidden.                                                        |
|     1 | Reveal its number and name. Offer its one complete story if earlier stories are unlocked. Otherwise show the prerequisite in place of the story action. |
|    10 | Show HP, attack, defense, speed and expected damage in both directions.                                                                                 |
|   100 | Add the full combat and reward sheet. Item odds wait for Gear.                                                                                          |

**Story order.** Use the canonical numbered catalog, including undiscovered
enemies, rather than the filtered list on screen. An earlier story need only
be unlocked. The player never has to mark it read to progress. If #004 falls
first, show its identity, and in place of the story a greyed-out, disabled
“unlock previous enemies” button (operator, 2026-12-19). Its tooltip points to
the earliest missing number without spoiling its name. Once #001–#003 fall,
#004’s story opens automatically without another kill. Filling a gap can open
multiple stories at once. The 10- and 100-kill intel still appears if the
story is blocked. Count every available, unread story in the badge, safe return or not (operator, 2026-12-25). Do not
show blocked prose in the desktop pane, mobile sheet or accessibility tree.

**Unwritten stories** (2026-12-29). A story still holding its `TODO(operator):` placeholder is
never shown or counted as unread. The entry says "no story yet." and later stories don't wait
for it. Once written, it arrives unread.

**Roaming bosses are side stories** (operator and story-boi, 2026-12-19).
Carry the main sequence across zones. Skip every roaming boss when checking
main story prerequisites, even after roaming encounters start spawning.
Zone access still follows the existing combat rules, independently of
Bestiary progress. In New York the platform boss leads into the train
journey. The Pigeon King is a detour.

- #008 needs its own kill and main stories through #006. Missing #007
  never blocks the zone, #008 or any later main story.
- #007 needs its own kill and #006’s story unlock. An earlier #007 kill
  counts when #006 opens. A missing roaming story never appears as the
  next required enemy for the main sequence.

**Roaming bosses bridge the zones** (operator, 2026-12-29). He wants each roaming boss's story to lead
from its zone to the next, as its number already does. The Pigeon King (#007) gets the run
from Penn Station to the PATH. The unlock rules above still hold, so a player can
read #008 without #007.

**The transition run between zones** (operator, 2026-12-29; not built). It makes sure that players meet the
roaming boss before the next zone:

1. Beat the zone boss, then win its area 10 times in all, like every other area. Today one win opens the next zone.
2. A new run appears in the zone's list, for now "leave penn station". It is a **marathon** through the zone's
   enemies that ends with the roaming boss, [50 fights](#marathon-numbers). Until it is won, areas 1 to 4 are greyed out, with a line such as "leave penn
   station to run these again." Penn Station itself stays open, so the player is stuck there until the marathon is won.
3. Winning it opens the next zone and its first area, and areas 1 to 4 come back. The first of the zone's runs
   against one chosen enemy takes the transition run's place in the list (the focus runs,
   [0006 §8a](0006-combat-ap-equipment.md), not built). Those open in place of the 50 wins there.
4. The other enemies follow, the 5 regular ones and then the 2 bosses. A finished zone lists 12 runs: 5 areas
   and 7 enemies.

Before building (staffy-boi):

- **It returns after every retreat** (operator, 2026-12-29). A later quality of life upgrade could skip it. Its
  place is open; the knowledge tree is proposed. The roaming boss's KP is paid once ever, so a skip loses none.
- Proposed: upgrades that need fewer area wins count for its 10 wins too.
- The roaming boss should start roaming only after it, and #007 becomes a main story that #008 waits for.
- Zone 2 is already open to players with one boss win. They should keep it on that journey.
- A run's fight count is one global value (`run.fights`), and the resolver rejects any other length. The marathon
  needs its own.

Preserve previously read stories and stable numbers on upgrade. No
grandfathering for unread entries: an old save may see some of them lock
until the gap fills. The operator expects players to reset before release
(operator, 2026-12-19), so this needs no save change.

**Data and mechanics.** Start with 1/10/100 for all ranks, independently of
bonus thresholds. Derive intel from the existing defeat map, including old
saves. Use the combat resolver for stats and any damage estimate. Refresh
estimates when the player changes. Current enemies have only four resolved
combat values. Add authored base attributes before displaying strength,
agility, willpower or endurance. Never infer fictional attributes from
template multipliers. Until [Gear v1](0017-gear-v1.md) provides real loot
rules, omit unavailable fields. Then show eligible item names at 10 and
actual per-item odds at 100, separating normal kill drops, the one-time
Bestiary pickup and the win chest. A spawn rate is not an item drop rate.

#### Titles and number formatting

- Trial bold creature names and other titles for hierarchy. Explore lowercase
  labels, enemy names, zone names and possibly EXP separately (0016).
  Preserve authored prose and source names. No global case change decided.
- Keep whole values below 10,000 in ordinary digits in every notation,
  including scientific and engineering. Check 999, 1,000, 1,500, 9,999 and
  10,000 across Practice, click feedback, header, costs and rates. Preserve
  fractional damage and the chosen notation above the threshold where
  condensation applies. Use commas, e.g. `1,500`.

### Marathon numbers

A throwaway sim, 2026-12-29: 6 simulated first journeys, each with its stats and gear at the 10th Penn Station win,
60 marathons each. "Climbing" spends a fifth of the run in each area, in order. Minutes are fighting time only.

| Fights | All at area 5's level | Climbing | Climbing, full HP at each new area | Minutes |
| ------ | --------------------- | -------- | ---------------------------------- | ------- |
| 12     | 100%                  | 100%     | 100%                               | 2       |
| 25     | 0%                    | 100%     | 100%                               | 4       |
| 50     | 0%                    | 63%      | 100%                               | 8       |
| 75     | 0%                    | 0%       | 100%                               | 12      |
| 100    | 0%                    | 0%       | 88%                                | 16      |

HP carries from fight to fight, so without rests the length alone decides it: at area 5's level the player falls at
about fight 22.

**50 fights** (operator, 2026-12-29), proposed as 10 in each area in order, with the roaming boss last.

**Regen from the zone boss's drop carries the player through** (operator's idea, 2026-12-29), in place of the full
heals. The megarat's metrocard would restore some HP every round, more as it levels, so beating the boss enough
times to level it is how a player gets ready. The resolver already takes a heal per round (`RoundBuff.heal`), which nothing uses.

**Settled** (operator, 2026-12-29): the regen is **a small chance to fire each round**, and it works in every run. A
longer run has more rounds for it to fire in, so it could become marathon gear once loadouts matter. Zone 2 keeps its
strength.

The same sim, climbing with no other heals. A heal is a share of max HP:

| Boss wins | Regen each round          | 50 fights | Zone 2's first area | The same, enemies 3% stronger |
| --------- | ------------------------- | --------- | ------------------- | ----------------------------- |
| 10        | none                      | 65%       | 3%                  | 0%                            |
| 10        | **10% chance to heal 1%** | 99%       | 13%                 | 2%                            |
| 10        | 0.1%, always              | 100%      | 13%                 | 2%                            |
| 10        | 10% chance to heal 2.5%   | 100%      | 42%                 | 10%                           |
| 15        | none                      | 100%      | 38%                 | 18%                           |
| 15        | **10% chance to heal 1%** | 100%      | 61%                 | 27%                           |

- **Start at a 10% chance to heal 1%**, at the metrocard's usual level by the 10th win, 2 to 6. Lower at level 1 and
  growing slowly. The zone 2 gate targets about 10% ([0023](0023-damage-and-offhands.md)).
- **A chance heals the same on average as a smaller steady heal**, so chance alone doesn't favour marathons. If it
  should, let it fire only after fight 12: that wins the marathon and changes nothing in a normal run.
- Open: whether regen comes on top of the metrocard's all-stats bonus or replaces part of it, and whether later zones'
  amulets have it too.
- The sim's player farms gear steadily, so a real player may arrive weaker: check it in play.

#### Each marathon is its own challenge (operator's idea, 2026-12-29, not settled)

Every zone's marathon tests something different, and that zone's boss jewelry helps with it. It is a way to gate
progress and to make players specialize in a stat or not.

| Marathon           | The challenge                         | What helps                     |
| ------------------ | ------------------------------------- | ------------------------------ |
| Zone 1             | Lasting 50 fights                     | The metrocard's regen          |
| Zone 2, an example | Enemies get faster as the run goes on | High Agility, the police badge |

To work out (staffy-boi):

- The help has to come from the zone boss's drop, the amulet. The roaming boss's ring only drops at the marathon's end. Zone 2's
  speed bonus is on that ring today, and the police badge gives all stats.
- Stats have a cap at each level. Once all four reach it nobody is specialized, so the test falls on gear unless the
  marathon comes before that.
- The marathon's page should name its challenge up front, so that a loss tells the player what to work on.

**All 10 zones get a marathon**, to a scheme still to be worked out with him, and questing may get something like it later
(operator, 2026-12-29). Zone 2's comes first: the [end of content notice](../ROADMAP.md#3-ready-to-share) follows it.

#### Challenge mode (operator's idea, 2026-12-29, not designed)

Marathons should perhaps be rare, yet players may want more of them. A challenge mode could offer longer runs for bonuses:
more enemies with a number of bosses among them, or bosses only.

Open: whether a zone's marathon still returns after every retreat, as ruled above, or is won once and lives on in
challenge mode.

### The per-enemy ladder (operator, 2026-12-29; not built)

It replaces [0006 §8a](0006-combat-ap-equipment.md)'s 25 focus runs for each enemy. Reaching a count opens the next.

| Enemy | 1   | 2   | 3   | 4   | 5   | Zone boss | Roaming boss          |
| ----- | --- | --- | --- | --- | --- | --------- | --------------------- |
| Count | 25  | 50  | 75  | 100 | 150 | 200       | 250, a special reward |

- **It counts full runs** (operator): the boss runs should be earned over time. That is 850 runs of about 12 fights,
  about 60 hours for a zone at the strength players have when it opens, and faster as they grow.
- **What is earned is kept for good** (operator). Counts add up across retreats. On a later journey the earned runs
  open again once the boss area has its 10 wins (fewer with an upgrade) and the marathon is won.

Open:

- What the special reward is. He wants a mastery buff for completionists: it makes things a little easier for a
  persistent player, isn't overpowered, and is never needed to beat the game. It should fit with
  achievements (operator, 2026-12-29).

### 5. AP upgrade grid and permanent scalers (0018)

- Keep the AP balance visible, in the bottom bar rather than the page body:
  the bar reads "AP upgrades · **51 AP**", the balance in bold, on this page
  only (operator, 2026-12-25). Show the next AP price even while a
  cell or scaler is locked, alongside its unlock condition. A new player
  should see auto-retry costs 600 AP before buying prerequisites. Preserve
  disabled, excluded and maxed states. Read prices from data.
- Tint **every** column across its full height. Proposed palette uses blue
  for supplies, gold for training, red for active and green for passive,
  derived from theme tokens. Deepen the active and passive backgrounds only
  in rows 3–4. Frame those rows with lines and a “choose one” subheading
  at the boundary. Mark the chosen and excluded sides with text and icons.
  Buying rows 1–2 never commits a side. Check contrast and choice grouping
  on phones and across themes without relying on colour.
- On desktop, supplies, training, active and passive are four equal columns
  with one gap between them, so active and passive sit as close as the other
  pairs. Only the choice rows open up in the middle for the divider and badge,
  taking that room from their own cards, whose outer edges stay on the columns
  above (operator, 2026-12-25). The stacked phone layout is unchanged.
- Use “per level” throughout AP descriptions, including scaler formulas.
- Show scaler cards together below the grid, four across when space permits,
  then two or one. Display price, prerequisite and next effect from the start.
  “Permanent” retains 0018 semantics. Levels are uncapped during a journey
  and reset at retreat with other AP purchases.

### 6. Balance trial

The next level costs `round(baseCost × costGrowth^n)` with n levels owned.
[AP configuration](../../src/lib/config/ap-upgrades.yaml) sets each gate.
Owned scalers stay open on older saves. Bounty needs no exclusive choice.

| Scaler            | First AP | Growth | Opens after AP unlock          |
| ----------------- | -------: | -----: | ------------------------------ |
| Supply lines      |      100 |    1.5 | Buy Light pack                 |
| Discipline’s echo |      125 |    1.6 | Buy Hard lessons               |
| Bounty            |      100 |    1.6 | Buy any active or passive cell |
| Defeat recovery   |       25 |    1.5 | Lose a run at least once       |

The original sizing used a greedy policy before the speed change. Its
130-minute estimate is historical. Use the [paired comparison](0022-ui-and-fight-speed.md#ap-spending-trial)
for the current curve. The original price rationale follows.

- Supply lines 100 at 1.5: level 1 (÷1.1, -9.1%) matches packed lunch level 3
  (-10% for 100 AP), so the two stay at parity.
- Echo 125 at 1.6: at Discipline 7, level 1 is ×1.20 stat EXP (hard lessons
  level 2), and levels 1-3 cost 645 AP for ×1.60, near seasoned (600 for ×1.5).
- Bounty 100 at 1.6: early income is about 600 AP/h, so +10% pays back in about
  1.7 h, one zone 1 length. Bounty-first costs about 13 min and crowds out nothing.
- Defeat recovery 25 at 1.5: level 1 saves 0.15 R, about 3.3 s per defeat, and
  players see 0.3-1.5 defeats/h once AP opens, so it is a cheap teaching buy.
  Five levels total 330 AP.

**Defeat recovery.** For normal return duration R after speed and Light
pack, a defeat takes `R × (1 + 0.85^n)`. Each level removes 15% of the
remaining extra time. Quick march and Long haul never shorten it.

| Level | Cumulative AP | R = 30 s | R = 15 s |
| ----: | ------------: | -------: | -------: |
|     0 |             0 |   60.0 s |   30.0 s |
|     1 |            25 |   55.5 s |   27.8 s |
|     3 |           119 |   48.4 s |   24.2 s |
|     5 |           330 |   43.3 s |   21.7 s |

## Alternatives considered

| Choice                               | Benefit              | Trade-off                                                          |
| ------------------------------------ | -------------------- | ------------------------------------------------------------------ |
| Immediate end on loss                | Fast re-entry        | Rejected by operator. No recovery to improve.                      |
| Same duration as a win               | Less early downtime  | Misses the longer defeat penalty.                                  |
| 1.5× normal duration (first draft)   | Less early downtime  | Operator chose 2× for a stronger incentive to invest.              |
| Full-column gates at current prices  | Preserves late sinks | Delays the first investment beyond the intended early choice.      |
| Open all scalers with AP             | Simplest access      | Loses the requested unlock milestones.                             |
| Use mastery thresholds for intel     | Faster boss profiles | Conflates information with bonuses. Trial 10/100 first.            |
| Gate the entire entry by story order | Simple sequence      | Hides earned identity and combat intel after an out-of-order kill. |

## Replay and verification

The fatal blow counts the defeat once. The idle slot remains occupied
through recovery. Starting a run, switching to a Library action or stopping
cannot skip it. Buying a scaler level mid-recovery shortens the remainder
immediately. Replay uses seed, elapsed time and AP levels, plus the round
duration snapshot since save 2.6.

Check one large tick against many small ones and reload mid-recovery.
Verify the 4/5 win and 74/75 kill boundaries, out-of-order stories and
earned AP across purchases. Gear drop information waits for [0017](0017-gear-v1.md).
