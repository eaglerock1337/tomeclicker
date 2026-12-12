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

## Patterns relevant to TomeClicker

_To be filled from a source read (gamey-boi). Candidates, all still
unverified against the code:_

- Achievement count → global multiplier (OUTLINE achievements page).
- Previewable milestones / upcoming unlocks (OUTLINE leveling section).
- Autobuyers unlocked by progress, which automate early layers ("mechanical obsolescence").
- Data-driven definitions (`secret-formula/`) separate from logic. Compare with our YAML.
- Big-number handling and notation settings.
- Offline progress and save import/export.
