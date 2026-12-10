# Antimatter Dimensions

- **Source**: https://github.com/IvarK/AntimatterDimensionsSourceCode. MIT
  License, "Copyright (c) 2017 IvarK" (read 2026-12-10).
- **Stack**: Vue 2 + JavaScript, Vue CLI/webpack. Numbers use
  `break_infinity.js`; formatting uses `@antimatter-dimensions/notations`.
- **Layout**: game logic in `src/core/` (achievements, autobuyers, automator,
  celestials, dimensions, glyphs, time-studies, `secret-formula/`). Upgrades
  sit in `src/core/*-upgrades.js`. UI is in `src/components/`.

## Patterns relevant to TomeClicker

_To be filled from a source read (gamey-boi). Candidates, all still
unverified against the code:_

- Achievement count → global multiplier (OUTLINE achievements page).
- Previewable milestones / upcoming unlocks (OUTLINE leveling section).
- Autobuyers unlocked by progress, which automate early layers ("mechanical obsolescence").
- Data-driven definitions (`secret-formula/`) separate from logic. Compare with our YAML.
- Big-number handling and notation settings.
- Offline progress and save import/export.
