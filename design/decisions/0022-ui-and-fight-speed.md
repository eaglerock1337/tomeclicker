# 0022 Settings, Adventure and Bestiary cleanup

- **Status**: Implemented (closed by the operator 2026-12-25). UI and approved timing trial shipped in 0.38.0 with save 2.6.
- **Date**: 2026-12-20

## Decision

- Keep EXP and level in the header. Show unlocked AP in the space between them
  only when the whole amount fits. Leave the status line alone. Slot selection is deferred.
- Keep the three status switches independent. Wrap compact controls on narrow screens.
  Try two independent Settings columns and split number formatting from Display.
  Adventure access also permits renaming when older saves lack the separate flag.
- Keep one blow per row under its attacker's name, with damage units. Keep the
  Bestiary story pane and phone sheet, with the multiplier above the two columns.
- Restore the Journal to 66rem, retain the mono story font and hide the repeated
  heading visually. Join the two AP frames with one desktop choice label.
- Start at 5 seconds per round through speed 5 (Agility 5 at the current conversion).
  Interpolate to 2.5 at speed 25 and hold there. With two to four blows,
  early spacing is 1–1.67 seconds. Travel, recovery and combat outcomes stay unchanged.
  Use the same curve in estimates and the simulator. Check the zone 1 boss against
  the 1–2 hour target on both AP paths before Gear.
- Save 2.6 snapshots seconds per round at entry. Earlier runs keep the old 2.5
  seconds so already paid fights stay settled on reload.

## Gear playtest follow-up

Show the estimated chance of completing the area beside Start. Use the
displayed percentage for both the color and the label. The initial bands
are red for very unlikely (0–24%), orange for risky (25–49%), yellow for
fair (50–74%) and green for good (75–100%). They only guide the player.
Even a failed run can unlock a first-kill reward.

Keep the wins, entry cost, expected AP and unlock hint in smaller helper
text. Use the same monospace heading for combat, journey and session logs.

## Trial baseline

The seed 1 unlock simulation without AP purchases cleared area 1 in 23.2 minutes
and area 5 in 351.9 minutes, up from 14.1 and 258.4. The paired trial below includes spending.

## AP spending trial

[PR #108](https://github.com/eaglerock1337/tomeclicker/pull/108) adds the spending model.
Run `ADVENTURE_SEEDS=12 npm run sim -- adventure` for paired progression
runs from unlock. The default is one seed. The purchase orders live in
`tests/sim/adventure-scenarios.yaml`. The report in `sim-report/adventure.json`
includes purchase times, AP balances and time saved by recovery upgrades.

| Zone 1 boss, minutes | Seed 1 | Median, seeds 1–12 | Range       |
| -------------------- | -----: | -----------------: | ----------- |
| No spending          |  351.9 |              351.7 | 343.7–425.9 |
| Active               |  246.5 |              250.1 | 243.8–280.4 |
| Passive              |  252.0 |              255.6 | 249.0–288.9 |

The matched queues prioritize three defeat recovery levels once available
and take Hard Lessons to level 2 before saving for the exclusive upgrades.
Both paths reached row 4 and auto-retry before the boss in all 12 seeds.
This tests the travel effects. It does not optimize time to the boss.

The model assumes ample entry EXP, immediate restarts, fixed character level
and no Bestiary bonuses. Active play approximates continuous Practice during
travel. Long Haul applies on wins that auto-repeat within a farming batch.
The player banks AP during repeats and can buy recovery at the fatal blow.
Compare against playtests before changing the 0022 curve.
