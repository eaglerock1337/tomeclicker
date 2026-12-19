# 0018: AP upgrades, the adventure grid

- **Status**: Draft
- **Date**: 2026-12-16
- **Scope**: a new AP upgrades page (after Upgrades in the nav), AP upgrade
  data in YAML, the adventure manager (entry cost, rewards), the save
  (purchases), retreat (0012)

## Context

Kills pay adventure points (AP), and nothing spends them: 0006 §8 left what AP
buys open. Round 6 found that without an AP sink no player reaches stats 25, so
zone 2 waits on it (0006 §16). The operator set the shape on 2026-12-16 (0006
§8): a page of its own, styled after Antimatter Dimensions' upgrade grids,
before gear (0017).

## Goals / Non-goals

- Goal: variety: many upgrades with few levels each.
- Goal: a few permanent scalers for the long term, with diminishing returns and
  rising cost and no hard cap.
- Goal: free features can move behind AP unlocks.
- Goal: every number in YAML (hard rule 3).
- Non-goal: autobuyers (KP territory: total-retreat milestones or KP unlocks),
  permanent AP unlocks (later, from KP), zone 2 access.

## Prior art

Antimatter Dimensions' Infinity upgrades: a grid of one-time upgrades plus
rebuyables ([antimatter-dimensions.md](../reference/antimatter-dimensions.md),
being extended by gamey-boi with sourced detail).

## Decision

Settled with the operator (2026-12-16):

- **Its own page, after Upgrades**, an AD-style grid. It opens when the first
  AP is earned, with a journal entry shared with the Bestiary tab's opening
  (0007).
- **Many upgrades, few levels each**, plus **permanent scalers**: diminishing
  returns, rising cost, no cap. Which scalers exist comes from scaling tests
  and need.
- **Everything AP resets at retreat**, purchases and unspent AP; KP persists.
  Ways to keep AP upgrades permanently come later through KP. **Victories reset
  at retreat.**
- **Free features may become AP unlocks** (auto-retry and the like).
- **Entry cost scales with each area's victories** (0006 §16, 0017), so EXP
  gain stays important; difficulty scales with stats and gear. **Discipline
  stays in the entry cost**, scaled so the entry's growth keeps in line with
  Discipline's.
- **Adventure is the slog**, the meat and potatoes of the game: **several hours
  per zone**, hard, with gear farming necessary and more so the further the
  player goes. 0006 §11's 1 h and 2–3 h anchors no longer bind; the 10 wins per
  area stay. **Zone 1 takes 1–2 hours** (the draft's zone-1 numbers, boss at
  about 2 h, fit, so the build starts with them); each later zone is
  progressively harder and leans more on levelled gear.
- **Auto-retry is the first cell (10 AP)**, re-bought each journey (tentative;
  see round 4 for its current price). **Auto-resume when the bank refills is
  not in the AP grid**: a later QoL unlock from total retreats or KP.
- **Active and passive are a choice**: rows 3–4 exclusive. That the choice
  barely matters in the first journey is intended: later upgrades are expensive
  and weak at first and become valuable later.
- **Discipline's echo** may approach its 25% share without reaching it.
- **The retreat's AP gate counts AP as earned**, after the AP multiplier (S3).
- **The whole grid shows from the start.** **AP shows only on the AP page** for
  now, not in the global header. **Icon: sparkles.** Whether the page shares
  Upgrades' "tap to buy" and "show owned" toggles is fronty-boi's call.
- **Round 3** (operator, 2026-12-16, after review of the build): existing
  players buy auto-retry (cell A1, 10 AP) like everyone else, so the 2.5
  migration grants no cells. **Victories from before 2.5 are kept**, so a
  farmed area's entry cost rises on load until the retreat resets it
  ([../SAVE-MIGRATIONS.md](../SAVE-MIGRATIONS.md) § Version 2.5). **The four
  PRs merge together as one stack**, since the logic gates auto-retry behind a
  page only the top PR adds.
- **Round 4** (operator, 2026-12-17, after playtesting; see
  [../drafts/ap-rebalance-playtest-1.md](../drafts/ap-rebalance-playtest-1.md)):
  - **AP upgrades are evolutionary, KP upgrades revolutionary**: AP gives small
    steady gains, KP the big jumps. Size every AP cell to that.
  - **Auto-retry stays an AP cell**, priced to arrive after about 25–50 won
    runs (the draft's ~600 AP). It may move to a QoL unlock, such as an
    achievement, later.
  - **Shortcuts much later**, about 500 AP or more (draft Q2).
  - **The retreat's stats-25 gate stays.** Ease area 5's victory scaling
    instead (draft Q5).
  - **Early AP cells trim prepare and recover in small steps.** Field guide
    (draft Q6) is on hold: training row 4 stays empty.
  - **Library action names stay**; they allude to their stat.
- **Applied, round 4** (2026-12-17, `ap-upgrades.yaml`, `zones.yaml`; not yet
  re-run through the sim). Costs are per level; effects stack as the YAML header
  says.

  | Column   | Row | Cell         | Costs (AP)              | Effect a level                        |
  | -------- | --- | ------------ | ----------------------- | ------------------------------------- |
  | supplies | 1   | light pack   | 15, 30, 60, 120, 240    | prepare and recover ×0.95 (×0.77 max) |
  | supplies | 2   | packed lunch | 25, 50, 100             | entry ×0.9                            |
  | supplies | 3   | auto-retry   | 600                     | unlocks auto-retry                    |
  | supplies | 4   | shortcuts    | 500, 1,500              | −2 wins to open the next area         |
  | training | 1   | hard lessons | 25, 50, 100, 200        | +25% adventure stat EXP (×2 max)      |
  | training | 2   | well rounded | 100, 200                | favoured share −10%                   |
  | training | 3   | seasoned     | 600                     | adventure stat EXP ×1.5               |
  | training | 4   | (empty)      |                         |                                       |
  | active   | 1–3 | as the draft | 30/60/120, 100/200, 600 | unchanged effects                     |
  | passive  | 1   | quiet study  | 30, 60, 120             | +25% research EXP                     |
  | passive  | 2   | haggling     | 100, 200                | 25% chance to refund half the entry   |
  | passive  | 3   | as the draft | 600                     | unchanged effects                     |

  Scalers: supply lines 200 × 1.5^n, discipline's echo 300 × 1.6^n (decay
  0.85), bounty 500 × 1.6^n. Zone 1's kill stat EXP is ×1.5 (draft §3's
  numbers; its λ changes wait for gear). Zone 1's area 5 grows entry by
  `perVictory: 0.05` (an area-level `entryScaling` override, new in the
  schema); the rule stays 0.1 elsewhere. Columns total 3,240 / 1,275 / 2,110 /
  2,110 AP; one side's grid is 7,135.

  Departures from the draft: supplies had five cells for four rows, so haggling
  moved to passive row 2 (not exclusive). Auto-retry sits above shortcuts, so
  the first shortcut needs about 1,140 AP of supplies, against the draft's 925.
  Without field guide, training costs 1,275, not 2,075, so the echo opens
  earlier than the draft modelled. The draft's pacing table assumed a 25-run
  auto-retry unlock and the old light pack, so re-check with the sim once it can
  buy AP upgrades. Saves keep every id; a pre-rebalance save loads with its
  levels.

The grid, scaler formulas and entry formula are filled (round 4 above; data in
`src/lib/config/ap-upgrades.yaml`, derivation in
[../drafts/ap-upgrades-and-bestiary.md](../drafts/ap-upgrades-and-bestiary.md)).
Still open: a zone-1 pacing table, once the sim can buy AP upgrades.

- **Save**: purchases need a new field (`adventure.apUpgrades`, id → level), in
  format 2.5 with the bestiary's defeat counts (0007): an additive migration and
  an old-save test (hard rule 2). Unknown ids round-trip.

### Row 4 pacing (operator, 2026-12-19)

Both paths take ten levels. Trial prices per path are 30 to 210 AP in
steps of 20 (1,200 total). Existing owners keep level one without a refund.

- Quick march trims 0.1 seconds per level per Practice click from preparation
  or recovery, bounded by the phase. At five clicks/s a 6 s phase takes
  about 4 s at level one and 1 s at ten (duration / (1 + clicks/s × cut)).
- Long haul removes 5% per level from recovery after an affordable auto-retry
  win. A 6 s recovery takes 5.7 s at level one and 3 s at ten. The next
  entry still costs EXP. Reserve full passive removal for higher prestige.

## Alternatives considered

| Option                         | Why not                                                  |
| ------------------------------ | -------------------------------------------------------- |
| A section of the Upgrades page | Mixes EXP and AP currencies; operator: own page          |
| AP purchases survive retreat   | Leaves KP nothing to make permanent; operator: AP resets |

## Rollout & verification

1. YAML and zod loader for the grid, with tests.
2. Save 2.5 (with 0007's defeat counts), migration and old-save test.
3. Manager: buying, prerequisites, effects wired into combat, rewards and
   entry; unit tests per effect.
4. The page (fronty-boi's layout), nav cue, journal entry.
5. Sim: the zone-1 pacing table holds; a Pages preview playtest.

## Open questions

- Which free features move behind AP (auto-retry today).
- How retreat previews AP loss (0012's AD-style now → after).
