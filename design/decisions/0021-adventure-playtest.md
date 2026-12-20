# 0021: Adventure playtest, Bestiary intel and defeat recovery

- **Status**: Draft, parts shipped. Operator confirmed scope, both feedback waves and the open questions on 2026-12-19; gamey-boi's sim set the trial prices (§6). Slice 1 shipped in 0.29.0, 2a in 0.30.0, 2b in 0.31.0, 2c in 0.32.0, 4a in 0.33.0, 3 in 0.34.0. Slices 4b, 5 and the locked-story button shipped in 0.35.0–0.37.0 from stack [#99](https://github.com/eaglerock1337/tomeclicker/pull/99).
- **Date**: 2026-12-19
- **Scope**: Adventure, story triggers, Bestiary, AP, Retreat teaser, Settings, header, shared formatting and the Adventure simulator.

## Context

The [Adventure outline](../OUTLINE.md#adventure-page) ties exploration to
training and AP. In the phase 2 build (PR #91, b558c9e), the first interlude
can reveal its destination behind the story, a stopped run can announce an
unearned chest, and the player cannot plan purchases from locked prices.
Defeat ends immediately. Bestiary kills increase bonuses but reveal little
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

Sections 1–5 consolidate the operator’s two playtest waves. Section 6
proposes tuning. This draft revises [0006](0006-combat-ap-equipment.md) §14
(immediate end on defeat), extends [0007](0007-bestiary-and-mastery.md)
without changing mastery bonuses, and refines [0018](0018-ap-upgrades.md),
[0019](0019-act-interludes.md) and [0020](0020-ui-consistency-pass.md).
The shipped behavior remains the baseline until these changes land.

### 1. Story timing and unlocks

- **Adventure spoilers (0019).** Keep the locked view through the last line
  and dismissal of the Act II interlude. No zone, area or enemy names visible
  behind the modal or in the header. Then reveal the playable page without
  another unlock click. Test the first unlock, leaving and returning, and
  loading a save that already saw the interlude. The current view switches
  as soon as `adventureModeUnlocked` becomes true.
- **First chest (0018, 0007).** Trigger `ch2-journal-ap-bestiary` once on
  the first win that pays out. Test stopping after kills, dying, then winning.
  The current `adventureRecordsOpen` trigger also fires when a stopped run
  opens the Bestiary. Keep that early access. Preserve already-read entries.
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
- Clean up the live stats and combat log. Proposed layout uses aligned player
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

### 3. Status line, currencies and Settings

- Gate the running-action line and controls on Adventure being unlocked.
  Keep the EXP header. Offer the same switches on Adventure and in Settings,
  backed by one config. Changing either location updates the other.
  Proposed switches are show status line, hide on active page and show when
  idle. Store them under a new config key and ignore the old
  `statusLine` value: it is config, not the save, so no migration
  (operator, 2026-12-19).
- With active-page hiding enabled, training or research hides the line on
  Library and shows it on Adventure. A run hides it on Adventure and shows
  it on Library. Other pages show the active action. Show idle only if
  enabled and no action is running. Test switching actions without navigation.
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
This revises [0007](0007-bestiary-and-mastery.md) §1 on first sight and
out-of-order stories. Keep its rank-based bonus tiers unchanged. The three
milestones below use **lifetime kills of that specific enemy**. A kill on a
lost run counts. The first safe return still opens the Bestiary tab and its
journal introduction (§1). Once the tab is open, apply earned intel without
waiting for another return. Leave the existing safe-return bonus gate alone.

| Kills | What the player sees                                                                                                                                                                               |
| ----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     0 | Seeing an enemy alone does not reveal its name or number in the Bestiary. Keep its entry hidden.                                                                                                   |
|     1 | Reveal its number and name. Offer its one complete story if earlier stories are unlocked. Otherwise show the prerequisite in place of the story action.                                            |
|    10 | Add max HP, attack, defense and speed. Show which weapons and other items it can drop once Gear supplies that information. Consider expected damage against the current player in both directions. |
|   100 | Add the complete character stat sheet and each item's drop probability. Retain all earlier intel.                                                                                                  |

**Story order.** Use the canonical numbered catalog, including undiscovered
enemies, rather than the filtered list on screen. An earlier story need only
be unlocked. The player never has to mark it read to progress. If #004 falls
first, show its identity, and in place of the story a greyed-out, disabled
“unlock previous enemies” button (operator, 2026-12-19). Its tooltip points to
the earliest missing number without spoiling its name. Once #001–#003 fall,
#004’s story opens automatically without another kill. Filling a gap can open
multiple stories at once. The 10- and 100-kill intel still appears if the
story is blocked. Count only available, unread stories in the badge. Do not
show blocked prose in the desktop pane, mobile sheet or accessibility tree.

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
actual per-item odds at 100, separating normal kill drops, the first-kill
guarantee and the win chest. A spawn rate is not an item drop rate.

#### Titles and number formatting

- Trial bold creature names and other titles for hierarchy. Explore lowercase
  labels, enemy names, zone names and possibly EXP separately (0016).
  Preserve authored prose and source names. No global case change decided.
- Keep whole values below 10,000 in ordinary digits in every notation,
  including scientific and engineering. Check 999, 1,000, 1,500, 9,999 and
  10,000 across Practice, click feedback, header, costs and rates. Preserve
  fractional damage and the chosen notation above the threshold where
  condensation applies. The formatter currently defaults to 1,000 while
  Practice click feedback requests exact counts. Use commas, e.g. `1,500`.

### 5. AP upgrade grid and permanent scalers (0018)

- Keep the existing AP balance visible. Show the next AP price even while a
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
- Use “per level” throughout AP descriptions, including scaler formulas.
- Show scaler cards together below the grid, four across when space permits,
  then two or one. Display price, prerequisite and next effect from the start.
  “Permanent” retains 0018 semantics. Levels are uncapped during a journey
  and reset at retreat with other AP purchases.

### 6. Proposed balance trial

**Operator direction:** earlier gated access, roughly 100 AP to start,
uncapped scaling and an AP upgrade for the longer defeat recovery.
The 100 AP figure is a baseline, not a fixed price: gamey-boi sets each
scaler's first price and growth, higher or lower, from the sim
(operator, 2026-12-19). The table below is the starting point.
**Proposal:** four scalers. Preserve existing effects and cost growth.
For level n already owned, next cost is `round(100 × growth^n)`.

| Scaler                         | Current first AP | First AP | Growth | Opens when (once AP opens)                        |
| ------------------------------ | ---------------: | -------: | -----: | ------------------------------------------------- |
| Supply lines                   |              200 |      100 |    1.5 | Light pack bought once                            |
| Discipline’s echo              |              300 |      125 |    1.6 | Hard lessons bought once                          |
| Bounty                         |              500 |      100 |    1.6 | Any level in an active or passive cell, row 1 too |
| Defeat recovery (working name) |                — |       25 |    1.5 | Lifetime defeats of 1 or more (slice 5)           |

**Chosen numbers (gamey-boi, 2026-12-19)**, from its sim (12 seeds, greedy
policy). They give a zone 1 boss at about 130 min against 258 with no AP spending.

- Supply lines 100 at 1.5: level 1 (÷1.1, -9.1%) matches packed lunch level 3
  (-10% for 100 AP), so the two stay at parity.
- Echo 125 at 1.6: at Discipline 7, level 1 is ×1.20 stat EXP (hard lessons
  level 2), and levels 1-3 cost 645 AP for ×1.60, near seasoned (600 for ×1.5).
- Bounty 100 at 1.6: early income is about 600 AP/h, so +10% pays back in about
  1.7 h, one zone 1 length. Bounty-first costs about 13 min and crowds out nothing.
- Defeat recovery 25 at 1.5: level 1 saves 0.15 R, about 3.3 s per defeat, and
  players see 0.3-1.5 defeats/h once AP opens, so it is a cheap teaching buy.
  Five levels total 330 AP.

The gates are `opens` in `ap-upgrades.yaml` (`cell`, `anyColumn` or `defeats`),
and an owned scaler stays open on any save. Slice 4b ships the first three; slice
5 adds the fourth with its `defeats` gate.

Bounty opens without committing to a side. The fourth gate uses the existing
lifetime defeat count. Do not relock an owned scaler on an existing save.
Auto-retry stays at 600 AP. Track whether early Bounty crowds out the others.

**Recovery.** Let R be normal return duration after speed and light pack,
before long haul. At recovery scaler level n, trial
`R × (1 + 1.0 × 0.85^n)`. This starts at twice a normal return
(operator chose 2× over the drafted 1.5×, 2026-12-19). Each purchase
removes 15% of the remaining penalty, so a loss never beats an ordinary
return. Long haul stays exclusive to affordable repeating wins. Quick march
applies to preparation and travel only, never recovery, so it cannot erase
defeat cost (operator, 2026-12-19). Cumulative AP below assumes the earlier 100 AP
baseline at 1.5 growth; the chosen 25 AP start makes each row cheaper.

| Scaler level | Cumulative AP | Recovery for R = 30 s | Recovery for R = 15 s |
| -----------: | ------------: | --------------------: | --------------------: |
|            0 |             0 |                60.0 s |                30.0 s |
|            1 |           100 |                55.5 s |                27.8 s |
|            3 |           475 |                48.4 s |                24.2 s |
|            5 |         1,319 |                43.3 s |                21.7 s |

**Pacing check.** Baseline from `npm run sim -- tests/sim/adventure.sim.ts`,
seed 1, Flatbush Avenue. Fixed all-15 stats give 100% wins, 92.48 s/run
and 583.61 AP/h (14.99 AP/win). Fixed all-5 stats give 0.25% wins.
These are snapshots, not a leveling player. The baseline progression
from unlock first clears area 1 at 685 s and area 5 at 15,211 s.
The simulator does not buy AP upgrades yet. Recheck that gap against the
zone target before committing to prices.

Illustrative all-15 player with enough EXP, no bonuses, no manual phase
cuts. Budget 15 AP per win. Time = wins × 92.48 s plus gaps between
restarts. First purchase includes its prerequisite. Columns are independent
routes, not sequential purchases.

| Restart model               | Supply lines (115 AP, 8 wins) | Echo or Bounty (125 or 130 AP, 9 wins) | Recovery (100 AP, 7 wins after a prior loss) |
| --------------------------- | ----------------------------: | -------------------------------------: | -------------------------------------------: |
| Active, restart immediately |                      12.3 min |                               13.9 min |                                     10.8 min |
| Mixed, 30 s between runs    |                      15.8 min |                               17.9 min |                                     13.8 min |
| Idle, check every 5 min     |                      36.5 min |                               41.5 min |                                     31.5 min |

Pure unattended play cannot chain runs before auto-retry. At the same
active rate, a 60% spawn in 12 fights averages 7.2 kills/run, about 2.1
and 21.4 minutes for 10 and 100 kills by mean rate. A single guaranteed
boss per run requires 10 and 100 wins for intel. Its bonus tiers still
advance at 1, 5 and 25 wins.
Measure actual boss timing separately. Level-zero recovery adds 15–30 s
per defeat **over the 1× return alternative**, and 30–60 s over today's
instant end before light pack.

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

## Rollout & verification

1. **Story and mystery tab.** Update triggers, story YAML and view gating.
   Verify stop, defeat, win, simultaneous unlock order, dismissal and reload.
   Check the actual text reaches the screen without pinning its wording.
2. **HUD, Settings and logs.** Ship shared formatting and controls, then
   disclosures, combat alignment and earned AP accounting. Verify gross AP
   through purchases, reload resets session totals and settings stay synced.
3. **Bestiary.** Add intel thresholds to `adventure.yaml` and its schema,
   derive reveals from existing counters and resolved zone data. Test
   0/1, 9/10 and 99/100, including #004 before #001–#003, closing multiple
   gaps, unread counts, old saves and explicit read only. Verify #008 opens
   without #007 whether roaming is enabled or disabled, and an early #007
   kill counts after #006. Test Gear fields against the drop calculator.
4. **AP grid.** Land column treatments and locked price previews first.
   Add early prerequisites and cost curves to `ap-upgrades.yaml` and zod.
   Test both paths, exact affordability, older purchases and exclusion.
5. **Recovery and fourth scaler together.** Configure the penalty in
   `adventure.yaml` and decay in the scaler effect. Update manager, phase
   display and simulation together. Test one large tick versus many, reload
   mid-recovery, manual stop, no bypass via Library, zero duplicate rewards
   and no retry after defeat. Measure time to first win, first scaler,
   auto-retry and area 5 with both AP paths before Gear.

**Slice 5 as built (2026-12-19).** A lost run keeps its fights' timeline and
ends one defeat recovery after its last fight, `R × (1 + extraShare ×
decay^n)`, read live from the AP level. The defeat counts when the fatal
fight ends. Stop does nothing during recovery, as in a won run's return. The
Game refuses to start an area or a Library action until the slot is released.
Quick march and long haul skip it. Nothing new is saved: seed, elapsed
seconds and the AP map replay it, and a reload never recounts the defeat. A
scaler level bought mid-recovery shortens what is left at once. A run saved
mid-fight under the old rule now recovers instead of ending, which is the
only visible difference for an old save. The sim models recovery through
`runSeconds` at level 0: zone 1 area 1 clears at 14.1 min and area 5 at
258.4 min, against 11.4 and 253.5 min before (seed 1, `unlock`, no AP spending).

**Save contract.** Prefer existing run seed, elapsed time, defeat counters,
story IDs and AP level map. Derive recovery on replay and ensure old finished
runs stay finished. If exact replay or once-only settlement needs new saved
state, stop for save-format approval, version the migration and test old saves
under [0009](0009-save-migrations.md). No silent save changes.

**Release check.** Validate and run coverage per slice. Playtest the top
Pages preview in an isolated profile with a fresh game and exported fixtures
at 375px and 1280–1700px. Check both states at four/five wins and 74/75
kills. Keep original saves separate because Pages shares an origin across
builds. Roll back independent UI slices in reverse order. Restore prior
prices and gates via config. Preserve purchased IDs and finish in-flight
recovery safely before reverting timing behavior.

## Open questions

Both answered by the operator on 2026-12-19:

1. Recovery starts at 2× (§6), the fourth scaler stays, and quick march
   never shortens recovery. Scaler prices are gamey-boi's call from the sim.
2. The 100-kill sheet uses the existing combat and reward data. Authored
   physical attributes come later, when he writes them.

Later: Statistics ideation, configurable header currencies, further reward
breakdowns, lowercase display trial and KP explanations. Gear design remains
in [0017](0017-gear-v1.md).
