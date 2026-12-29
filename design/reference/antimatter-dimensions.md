# Antimatter Dimensions

- **Source**: https://github.com/IvarK/AntimatterDimensionsSourceCode. MIT
  License, "Copyright (c) 2017 IvarK" (read 2026-12-10).
- **Stack**: Vue 2 + JavaScript, Vue CLI/webpack. Numbers use
  `break_infinity.js`; formatting uses `@antimatter-dimensions/notations`.
- **Layout**: game logic in `src/core/` (achievements, autobuyers, automator,
  celestials, dimensions, glyphs, time-studies, `secret-formula/`). Upgrades
  sit in `src/core/*-upgrades.js`. UI is in `src/components/`.

## Time Studies (read from source, 2026-12-12)

Files read:

- `src/core/time-theorems.js`
- `src/core/time-studies/time-study-tree.js`
- `src/core/secret-formula/eternity/time-studies/normal-time-studies.js`

Findings:

- **Study costs are fixed numbers of Time Theorems (TT)**:
  - 11 costs 1
  - the early tree (21–171) costs 2–15
  - the late tree (181–234) costs 120–900
  - 58 priced studies total 12,517 TT
- **TT are bought in three currencies**. Each type's price is
  `costBase × costIncrement^amountBought`:
  - antimatter: base and increment both 1e20000
  - Infinity Points: base 1, increment 1e100
  - Eternity Points: base 1, increment 2
- **Exclusive branches**:
  - dimension-path studies use `TS_REQUIREMENT_TYPE.DIMENSION_PATH`
  - 121, 122 and 123 each list the other two in `requiresST`, so a second
    one needs Space Theorems
- Takeaway: modest fixed node prices, with growth carried by the currency
  that buys them.

## How players use the study tree (from the wiki and Steam, 2026-12-29)

Pages read: [Time Studies](https://antimatter-dimensions.fandom.com/wiki/Time_Studies),
[Guide](https://antimatter-dimensions.fandom.com/wiki/Guide),
[BubbaCow's Guide](https://antimatter-dimensions.fandom.com/wiki/BubbaCow's_Antimatter_Dimensions_Guide) and a
[Steam thread](https://steamcommunity.com/app/1399720/discussions/0/4514380459604306718/).

- **One parent is enough.** Study 51 needs "41/42". The wiki lists each study's own cost beside its "min total
  cost", the cheapest path to it: 111 costs 12 (45 in all), 171 costs 15 (93), 181 costs 200 (293).
- **Weak side studies are filler.** BubbaCow on 21, 31 and 41: "very weak... Only purchase if nothing
  else is available."
- **Stretching by respec is standard advice.** "Buy enough TTs by buying TSs 21-41, and then when you have two
  more TTs, respec your Time Studies, and purchase TS 111." On 213: "You will often want to turn this off to
  afford the next major Time Study worth 900, 500, or 730 TTs."
- **After a stretch, players refill**: "Get back to being able to afford all the cheaper ones again."
- **Big studies change how the game plays.** 181 gives "1% of your IP gained on crunch each second", so
  the player no longer has to crunch.
- **There are exclusive splits too**: "You can only have one path from each split at a time" (Steam).

## Infinity upgrades grid (read from source, 2026-12-16)

Prior art for the AP upgrades page ([0018](../decisions/0018-ap-upgrades.md)).
Files read, all on `master` on 2026-12-16:

- `src/core/secret-formula/infinity/infinity-upgrades.js` (definitions)
- `src/core/infinity-upgrades.js` (purchase logic, the IP multiplier's cost)
- `src/components/tabs/infinity-upgrades/InfinityUpgradesTab.vue` (layout)
- `src/game.js` (`playerInfinityUpgradesOnReset`), `src/core/eternity.js`,
  `src/core/secret-formula/eternity/eternity-milestones.js` (what Eternity resets)
- `src/core/secret-formula/achievements/normal-achievements.js` (achievement 41)

**Layout.** The tab's `grid()` returns 4 columns of 4 upgrades, drawn as
columns. Above them the tab says "Within each column, the upgrades must be
purchased from top to bottom." Each column has its own colour class, and a
background gradient fills in behind each bought upgrade, so a column visibly
fills from the top.

| Column | Theme (from the descriptions)                                    | Costs in IP, top to bottom |
| ------ | ---------------------------------------------------------------- | -------------------------- |
| 1      | time played; Dimensions 1&8, 3&6; reset boost (−9)               | 1, 1, 1, 1                 |
| 2      | buy-10 multiplier; Dimensions 2&7, 4&5; galaxies ×2              | 1, 1, 1, 2                 |
| 3      | time this Infinity; unspent IP; Dimension Boost ×2.5; passive IP | 3, 5, 7, 10                |
| 4      | start each reset with 1/2/3/4 Dimension Boosts (QoL)             | 20, 40, 80, 300            |

- **Prerequisites are per upgrade, not per row.** Each upgrade's
  `checkRequirement` names the one above it in its column (for example
  `dim18mult` requires `totalTimeMult`, `galaxyBoost` requires `dim45mult`,
  `skipReset2` requires `skipReset1`). The top of each column has none. There
  are no cross-column prerequisites, so columns can be worked in parallel.
- **Every grid upgrade is one-time** (bought or not, a `Set` of ids). The whole
  grid costs 474 IP. The QoL column (4) costs about 100× the first column.
- **Some one-time effects keep growing**: `totalTimeMult` is
  (minutes played / 2)^0.15, `thisInfinityTimeMult` is max((minutes this
  Infinity / 4)^0.25, 1), `unspentIPMult` is (IP / 2)^1.5 + 1. Bought once,
  they scale with play.
- **A bottom row appears once the grid is full.** It shows when achievement 41
  ("No DLC required": "Buy 16 Infinity Upgrades") is unlocked. It holds
  `ipOffline` (one-time, 1,000 IP: offline only, 50% of the best IP/min) and
  `ipMult`, the rebuyable below.
- **`ipMult`, the forever-scaler**: ×2 IP per purchase (`DC.D2.pow(purchases)`).
  Cost is 10^(n+1) for the n-th purchase (from 0), so ×10 per purchase, up to
  1e3,000,000 IP (`costIncreaseThreshold`). Past it each purchase costs ×1e10
  more, and it can't be bought past 1e6,000,000 IP (`costCap`). A code comment
  calls this "a shallow exponential (step *10) up to e3M, at which point it
  follows a steeper one (step *1e10)". The effect is a constant ratio per
  purchase; the diminishing return comes only from the rising cost.
- **Later layers modify the grid**: Ra's "charged" versions change effects much
  later (`charged` blocks). Not relevant here.

## Break Infinity upgrades (read from source, 2026-12-16)

Files read: `src/core/secret-formula/infinity/break-infinity-upgrades.js`,
`src/components/tabs/break-infinity/BreakInfinityTab.vue`.

- **Unlock**: the tab's upgrades show once the Big Crunch autobuyer's interval
  is maxed (`Autobuyer.bigCrunch.hasMaxedInterval`; the text says 0.1 s).
- **Layout**: 12 upgrades in 4 arrays of 3. The template renders each array
  with the class `l-break-infinity-upgrade-grid__row`. I didn't read the CSS,
  so whether they appear as rows or columns on screen is unverified.
- **No prerequisites**: none of the 12 has a `checkRequirement`, so any can be
  bought in any order.
- **9 one-time upgrades**, costs in IP: total antimatter multiplier 1e4,
  current antimatter multiplier 5e4, infinities multiplier 1e5, achievements
  multiplier 1e6, slowest challenge multiplier 1e7 (capped at ×3e4), passive
  Infinities 2e7, the max Dimension Boost autobuyer mode 5e9, galaxies +50%
  5e11, autobuyers ×2 speed 1e15. Several are multipliers that grow with
  progress, for example `achievementMult` = max((achievements − 30)^3 / 40, 1).
- **3 "rebuyables", each capped**: cost = `initialCost × costIncrease^bought`.

  | Rebuyable                         | Initial cost | Cost × per buy | Max buys | Effect                                                     |
  | --------------------------------- | ------------ | -------------- | -------- | ---------------------------------------------------------- |
  | Tickspeed cost multiplier scaling | 1e6          | 5              | 8        | lowers the post-Infinity multiplier, shown as ×(10 − buys) |
  | Dimension cost multiplier scaling | 1e7          | 5,000          | 7        | same shape, for Antimatter Dimensions                      |
  | Passive IP generation             | 1e7          | 10             | 10       | 5% of best IP/min per buy                                  |

  So AD's Break "rebuyables" are few-level upgrades with geometric costs,
  not forever-scalers.

## Forever-scalers elsewhere (read from source, 2026-12-16)

`src/core/secret-formula/eternity/dilation-upgrades.js`:

- Dilation rebuyables use the same `initialCost × increment^bought` cost.
- `dtGain`: initial cost 1e4, ×10 a purchase, effect 2^bought (the base 2 is
  raised by later content), `purchaseCap: Number.MAX_VALUE`, so effectively
  uncapped.
- `galaxyThreshold`: 1e6, ×100 a purchase, effect 0.8^bought, capped at 38
  purchases.
- The pattern across AD: a constant-ratio effect with a geometric cost. Returns
  diminish against the currency, not per purchase.
- I couldn't fetch the Eternity Point multiplier's cost code: the path I tried,
  `src/core/eternity-upgrades.js`, returned 404, so it is unverified here.

## What the next prestige resets (read from source, 2026-12-16)

The precedent for "AP resets at retreat, KP persists, permanence comes later"
(0006 §8):

- **Eternity clears the Infinity grid and the Break upgrades.**
  `playerInfinityUpgradesOnReset` (`src/game.js`) clears `infinityUpgrades` and
  sets `infinityRebuyables` to `[0, 0, 0]`, unless a milestone keeps them.
  `initializeResourcesAfterEternity` (`src/core/eternity.js`) always sets
  `IPMultPurchases = 0`, so the ×2 IP forever-scaler always resets.
- **Eternity milestones make them permanent, by count of Eternities**
  (`eternity-milestones.js`):
  - 1 Eternity: the IP multiplier autobuyer (`autobuyerIPMult`)
  - 2: start with all normal autobuyers and Infinity broken (`keepAutobuyers`)
  - 4: start each Eternity with all Infinity upgrades (`keepInfinityUpgrades`)
  - 8: start with all Break Infinity upgrades (`keepBreakUpgrades`), with the
    three rebuyables at their maximum, `[8, 7, 10]`
- So the one-time grid becomes permanent at a milestone, while the
  forever-scaler keeps resetting and gets an autobuyer instead, which is
  exactly 0006 §8's split (AP resets, KP and milestones make things permanent,
  autobuyers belong to the next layer).

## Patterns relevant to TomeClicker

Verified against the source (2026-12-16, sections above):

- A grid of one-time upgrades bought top to bottom per column, with a
  forever-scaler that opens once the grid is full: the shape of the AP page
  (0018, [draft](../drafts/ap-upgrades-and-bestiary.md)).
- The next prestige resets the grid, and milestones make it permanent while
  the scaler gets an autobuyer: AP resets at retreat, KP and retreat
  milestones keep things (0006 §8).

_Candidates, still unverified against the code:_

- Achievement count → global multiplier (OUTLINE achievements page).
- Previewable milestones / upcoming unlocks (OUTLINE leveling section).
- Autobuyers unlocked by progress, which automate early layers ("mechanical obsolescence").
- Data-driven definitions (`secret-formula/`) separate from logic. Compare with our YAML.
- Big-number handling and notation settings.
- Offline progress and save import/export.
