# Auto-farm and slot mastery (gamey-boi draft)

- **Status**: Ruled on by the operator and built, 2026-12-25. The rulings are in 0018 (training
  row 4) and 0024 §4, and win over this draft: higher AP prices (decision 3), "expertise" instead
  of slot mastery (10), a straight +0.1% per level instead of the square root (§2.3), and zone 2
  left alone until zone 1 is settled (9). Every number is provisional.
- **Date**: 2026-12-25
- **For**: [0018](../decisions/0018-ap-upgrades.md) (training row 4) and
  [0024](../decisions/0024-arsenal-and-item-mastery.md) §4 (the slot bonus).
- **Labels**: **(S)** simulated in a throwaway copy of the repo, on the game's own combat, gear and
  AP code. **(D)** derived by formula. **(J)** judgment. How it was run is in §3.

## Decisions for the operator

| #   | Question                                                                                     | Recommendation                                                                                          |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | Adventure to research **already happens free** when an entry can't be paid. What is level 1? | **Research fills every gap**: also after a defeat, a finished run and a stop. Take nothing away (§1.2)  |
| 2   | Is auto-farm AP, when 0018 says auto-resume is for prestige?                                 | **Yes, AP each journey.** A later KP node or milestone keeps it. This replaces a line in 0018           |
| 3   | AP prices                                                                                    | **300, then 900**                                                                                       |
| 4   | When does level 2 set out?                                                                   | **At 3 entries' worth of EXP**, checked when a research cycle pays                                      |
| 5   | After a defeat                                                                               | **Keep going, and stop after 3 defeats in a row**                                                       |
| 6   | Does slot mastery **replace the slot bonus** already agreed in 0006 §3 and 0024 §4?          | **Yes.** They are the same idea, so build one                                                           |
| 7   | What does it raise?                                                                          | **The worn item's main stats**                                                                          |
| 8   | "Curves up": speeding up, or rising and flattening?                                          | **Rising and flattening**: +25% at 100 levels, +50% at 400                                              |
| 9   | It makes the zone 2 gate easier                                                              | **Accept, and raise zone 2's first enemy about 4%** when that zone opens                                |
| 10  | Names                                                                                        | Row 4: "auto-farm", "standing plan", "regular route". Slots: "slot bonus", "slot level", "slot mastery" |

"Slot mastery" may confuse: it counts item **levels**, while "mastery" on that page is the EXP track.

## 1. Auto-farm (training row 4)

### 1.1 What the game does today

Read from `Game.onAdventureStopped`, `Game.startIdleAction` and `AdventureManager.complete`.

| What happens                                    | The idle slot then                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| Won, auto-retry on, next entry affordable       | The same area starts again                                               |
| Won, auto-retry on, next entry **unaffordable** | **Research takes over, free.** It never goes back to adventure by itself |
| Won, auto-retry off or not bought               | Empty. The orange cue asks the player to pick                            |
| Defeat                                          | Held until recovery ends, then empty, even with auto-retry on            |
| The player stops a run                          | Empty once home                                                          |
| The player starts research during a run         | Refused until home. After that it runs until they change it              |
| Stat training can't be paid                     | Research takes over, free                                                |

So **the "adventure to research" half exists, for the case that matters most.** The missing half is
research back to adventure, plus research after a defeat, a finished run or a stop.

### 1.2 Options for level 1

| Option                                        | For                             | Against                                                                           |
| --------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------- |
| **A. Research fills every gap** (recommended) | Adds something, takes nothing   | Small on its own (§1.5)                                                           |
| B. Put today's free handover behind level 1   | Matches your words most closely | Players lose a feature. Stat training would still hand over free, so it looks odd |

0006 §8 does allow free features to move behind AP, so B is open to you. A changes your 2026-12-14
ruling that an empty slot waits for the player, but only for players who buy it.

### 1.3 Level 2 rules

One switch on the adventure page, like auto-retry's, and one marked area.

| Case                          | Rule                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| Which area                    | The last area started. The player can also mark another open area without starting it                  |
| Set out                       | When a research cycle pays **and** EXP is at least 3 × the next entry                                  |
| Keep going                    | After each win, while the next entry can be paid. Then back to research                                |
| No flapping                   | It starts at 3 entries and stops below 1, and checks only between research cycles, so no cycle is lost |
| Defeat                        | Recover, research, set out again. After 3 defeats in a row the switch turns off and says why           |
| Manual start elsewhere        | That area becomes the farm area                                                                        |
| The player presses stop       | The switch turns off, so it never overrules them                                                       |
| The player starts research    | It still sets out at 3 entries. To stay in research, turn the switch off                               |
| Stat training                 | Never interrupted. When training hands over to research, the farm carries on                           |
| Level or stats at the cap     | Keeps going: AP, items and jewelry still pay                                                           |
| Saving for a level or upgrade | It spends EXP like auto-retry does. Turn it off to save up. A reserve setting can come later           |
| Hidden tab, game closed       | Works in a hidden tab (a tick plays up to 90 s). Closed, nothing happens, as today                     |

**The threshold costs no time on average (D).** Total research time is the EXP shortfall divided by
the research rate, however it is split. A bigger threshold only means fewer, longer trips.

**With other upgrades:**

- **Auto-retry**: the farm repeats its own area, so level 2 includes it. Auto-retry comes over an
  hour earlier in run 1 (S), so it has its time first.
- **Long haul**: a farm repeat should count as an auto-retry repeat. The trip home before a
  research break isn't shortened, as today.
- **Muscle memory**: its refund lands before the check, so breaks come less often.
- **Active or passive**: open to both, being in training, but worth little to an active player, who
  is there to press start. Quick march doesn't change.

### 1.4 Price

- Row 4 opens after at least 725 AP in the column: 25, 100 and 600.
- **300 + 900 = 1,200**, the same total as each row 4 path beside it (0018).
- Late in run 1 a player earns about 1,850 AP an hour (D: 1,000 to 5,250 AP between 5.4 and 7.7 h,
  passive), so both levels cost about 40 minutes of AP.
- In run 1 level 2 arrives at 5.4 / 7.6 h, active / passive, just before the retreat at 5.6 / 7.8 h.
  In run 2 it arrives at 1.9 / 2.3 h of 3.4 / 4.3 h, so it is there for about half the run (S).

### 1.5 What it does to pacing

**It barely changes the time to a retreat, and it more than doubles a night of farming.**

Hours for runs 1 / 2 / 3, KP set C (S):

| Player                                                      | Today           | Buys auto-farm  |
| ----------------------------------------------------------- | --------------- | --------------- |
| Active, always there                                        | 5.5 / 3.3 / 4.5 | 5.6 / 3.4 / 4.6 |
| Passive, always there                                       | 7.7 / 4.2 / 5.3 | 7.8 / 4.3 / 5.5 |
| Passive, there until auto-retry, then looks in every 30 min | 8.1 / 4.8 / 6.3 | 8.1 / 4.9 / 6.4 |
| Same, but every 2 h                                         | 8.5 / 6.5 / 9.5 | 8.6 / 6.6 / 9.1 |

- A player who is always there pays 0.1–0.2 h for the AP and gets nothing back, because EXP rarely
  runs out before a retreat: 0.1–0.2 h of research in a whole run.
- **Level 1 alone** moves the 30-minute player by 0.1 h or less.

Left alone in area 5 once run 1's retreat is ready (S):

| Away for      | Wins | Hours adventuring | AP     | Weapon and armor copies |
| ------------- | ---- | ----------------- | ------ | ----------------------- |
| 8 h, today    | 60   | 1.1               | 3,900  | 80                      |
| 8 h, level 2  | 141  | 2.5               | 8,400  | 197                     |
| 24 h, today   | 60   | 1.1               | 3,900  | 80                      |
| 24 h, level 2 | 241  | 4.2               | 14,300 | 339                     |

- **It limits itself.** Entry grows with every win, so hours 8–24 add only 100 wins. It took about 18
  breaks of roughly 18 minutes in the first 8 hours.
- The trade: today that player comes back to about 7 h of banked research EXP. The farm spends it.

**A larger finding:** the wait is before auto-retry, not after it. A player who looks in every 30
minutes from the start takes 29.8 h for run 1, 21.6 h of it with an empty slot, because auto-retry
costs 600 AP (S). Auto-farm sits further down and can't fix that. If you want run 1 to suit that
player, auto-retry's price is the number to change.

### 1.6 Saving, and conflicts

- **No new save field.** The level goes in `adventure.apUpgrades`, the area in
  `adventure.selectedArea` (both saved today) and the switch in the browser settings beside
  auto-retry's. The defeat count stays in memory.
- **Resets at retreat** with the other AP upgrades. The marked area may be locked in the new run, so
  the farm waits until it opens.
- **0018** lists "auto-resume after refilling the EXP bank" as a prestige option, and 0012 §23 and
  0013 give a fallback and a smart switcher to retreat milestones. This moves the simple version to
  AP. The milestones keep the rest: picking the best area or action, and keeping auto-farm through
  retreats. Antimatter Dimensions makes grid upgrades permanent by milestone in the same way
  ([reference](../reference/antimatter-dimensions.md)).
- **For buildy-boi**: `computeEffects` reads auto-retry as "any cell with an `unlock` effect". A
  second unlock cell would switch auto-retry on by accident.

## 2. Slot mastery

### 2.1 What counts

**Slot total = the sum of item levels over every item found that fits the slot**, worn or not.

| Case                         | Rule                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------- |
| Either-hand weapon           | Counts in full for **both** hands, because it fits both                                     |
| Amulet, rings, charms        | Level = copies found (up to 1,000). Both rings add up, and every ring slot shares one total |
| Items from other zones       | Count the same                                                                              |
| Copies not yet used          | Don't count until the player levels the item up                                             |
| Items locked after a retreat | **Count.** The bonus belongs to the slot, and still needs something worn there              |

**No save change (confirmed in the code):** item levels and jewelry copies are saved, and a run
already stores the player's stats at its start.

Hands fill faster than armor: zone 1 has 3 items for each hand and 1 for each armor slot. The
flattening curve keeps that in check. **In zone 1 alone, an armor slot's total is just that item's
level**, so the "every item you own" idea only shows there once zone 2 opens.

### 2.2 What it raises

| Option                                 | Zone 2 gate reached sooner (S) | Verdict                                                                     |
| -------------------------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| **The worn item's main stats** at +25% | 0.2 h of 6.1 / 6.6             | **Recommended.** Every item has them, jewelry too, and a retreat keeps them |
| Its mastery bonus, at +100%            | 0.1 h or less                  | Too small to feel: that bonus is about 1% at mastery 20. Jewelry has none   |
| Its mastery cap, +10 points            | 0.1 h                          | Blurs "mastery stops at the item's level", your ruling of 2026-12-25        |

It multiplies main stats together with the item's own level.

### 2.3 The curve

**bonus = 25% × √(slot total ÷ the top level of one item)**, so one maxed item gives +25%. The top
level is 100 for weapons and armor and 1,000 for jewelry, whose own bonus already uses a square root.

- **Speeding up** (25% × (total ÷ 100)²) gives +1% at 20 levels, nothing a new player notices, then
  +2,500% at the 1,000 armor levels ten zones hold (D). It would also tie each new zone to maxing
  the old ones.
- **A straight line** gives a third to a half as much at 10–20 levels, and +250% at 1,000 (D).
- **The square root** pays from the first level and never stops. NGU Idle's Infinity Cube uses one
  past its soft cap ([reference](../reference/ngu-idle.md)).

Totals are medians across passive runs (S). The maxed rows are counted from the item lists (D).

| When                       | Hand total | Hand bonus | Armor total | Armor bonus | Jewelry total | Jewelry bonus |
| -------------------------- | ---------- | ---------- | ----------- | ----------- | ------------- | ------------- |
| New item, nothing else     | 1          | +2.5%      | 1           | +2.5%       | 1             | +0.8%         |
| First boss                 | 15–19      | +10–11%    | 3–8         | +4–7%       | 0–6           | 0–2%          |
| First retreat              | 28–32      | +13–14%    | 7–20        | +7–11%      | 8–10          | +2–3%         |
| Second retreat             | 81–89      | +23–24%    | 23–36       | +12–15%     | 13–30         | +3–4%         |
| Third retreat              | 136–161    | +29–32%    | 27–100      | +13–25%     | 46–67         | +5–6%         |
| Run 1, then 24 h in area 5 | 117–170    | +27–33%    | 24–69       | +12–21%     | 9–58          | +2–6%         |
| Zone 1 maxed               | 300        | +43%       | 100         | +25%        | 1,000–2,000   | +25–35%       |
| Zones 1 and 2 maxed        | 600        | +61%       | 200         | +35%        | 2,000–4,000   | +35–50%       |

**What the player sees next:** at a total of 20, one more level adds about 0.3 points. At 100 it
adds 0.12. Three decimals, as elsewhere on that page, keep each level visible.

### 2.4 Pacing and gates

Median hours (S), without → with the bonus:

| Milestone                         | Active      | Passive     |
| --------------------------------- | ----------- | ----------- |
| Zone 1 boss                       | 3.26 → 3.22 | 3.29 → 3.25 |
| 10% chance at zone 2's first area | 6.10 → 5.94 | 6.61 → 6.42 |
| Player moves into zone 2          | 6.76 → 6.59 | 7.42 → 7.23 |
| All stats at 25                   | 6.98 → 6.98 | 7.66 → 7.66 |
| Retreat 1, KP set C               | 5.5 → 5.5   | 7.7 → 7.7   |
| Retreat 2                         | 3.3 → 3.2   | 4.2 → 4.2   |
| Retreat 3                         | 4.5 → 4.4   | 5.3 → 5.3   |

The first four rows are from the adventure unlock, with zone 2 open. The retreat rows are from the
start of each run, zone 1 only. Even at +100%, retreat 3 comes only 0.2–0.3 h sooner.

**The zone 2 gate**: chance to clear its first area, stats 25, a full zone 1 set, 2,000 runs (S):

| Zone 1 set                      | No bonus | +25%  | +50%  | +25%, first enemy 4% stronger |
| ------------------------------- | -------- | ----- | ----- | ----------------------------- |
| New                             | 0.8%     | 1.1%  | 1.3%  | 0.1%                          |
| Level 20, mastery 20 (the gate) | 13.3%    | 27.9% | 41.2% | 12.9%                         |
| Level 40, mastery 20            | 44.0%    | 56.0% | 69.3% | 42.5%                         |

- The gate opens only 0.2 h sooner, but the same set does twice as well there. Raising the first
  enemy from 19.6 to about 20.4 puts it back. Zone 2 is closed, so nobody loses anything.
- That also drops a new set below your 1% target, so check both when zone 2 is tuned.

**Does it force farming zone 1? No (S, kills D).** In zone 2 area 3, stats 30, with a level 20 zone
2 set: 44%. Maxing all of zone 1 first gives 58%, for about 7,000 kills (17.6 a copy, [gear numbers](0024-gear-numbers.md) §2.3). Ten more levels on the zone
2 set gives 59%, for about 900. Moving on is about 8 times better, and staying still helps.

**Across retreats** it is one of the few things a retreat never shrinks, unlike mastery (half kept).
It compounds slowly: +13% at the first retreat, about +30% at the third, on the hands. It doesn't
touch KP. Ten zones maxed would be about +80% on armor and +140% on hands (D). Check that before
zone 5.

### 2.5 In the loadout

One small muted line under each filled slot on the paper doll, for example **"slot 37 · +15.207%"**,
with room for "slot 1,204" at 375px. Tapping it opens the item details, which add "next level:
+15.411%". Never show a maximum, as in 0024 §3.

## 3. How it was measured, and what wasn't

- `npm run sim -- gear-progression` (12 seeds) and `-- retreat` with `RETREAT_VARIANTS=C` (8 seeds),
  in a copy of the branch with both features added. New items start at mastery 0 and mastery EXP
  stops at the item's level. With both features off, it matched the unchanged sim within 0.1 h.
- Differences of 0.1–0.2 h are within the spread between seeds. Read them as "about nothing".
- **Players who look in** were added for this. They change area, buy and restart only on a visit.
  Until auto-retry they react within a minute, unless the text says otherwise.
- **Not simulated**: the 3-defeat stop (defeats are rare in safe areas), checking between research
  cycles, zone 2 with retreats, and slot mastery together with auto-farm.
- Zone 2's items are still candidates, so the zone 2 figures will move.
