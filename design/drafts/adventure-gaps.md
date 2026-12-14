# Adventure: what's left to decide

A short list to think over before an `/ideate` session. Rebuilt 2026-12-14
from gamey-boi's ADV-01..30 list (draft PR #53) against the docs merged in
PR #56: [0005](../decisions/0005-adventure-mode.md),
[0006](../decisions/0006-combat-ap-equipment.md),
[0007](../decisions/0007-bestiary-and-mastery.md),
[0008](../decisions/0008-quests.md) and
[0012](../decisions/0012-retreat-and-knowledge.md) §26–29. "Lean" is
gamey-boi's earlier recommendation, not a decision. The full old list, with
derivations, is on branch `claude/keen-allen-922ftk-adventure-ideate`.

## Your calls

### Stat EXP and the stretch to retreat

1. **Where does adventure's stat EXP come from?** Kills give stat EXP
   directly, kills give AP that you convert (OUTLINE), or both.
   _Lean: directly, split across the four stats; AP only buys the tree._
   (ADV-01)

   Answer: Directly from kills. It should be a split of maybe one or
   two skills per zone for variety with boss zones helping all four.

2. **Does stat EXP per kill grow with area?** Cost and character EXP grow
   ×1.6 per area. If stat EXP does too, depth alone overshoots "a few
   hours". _Lean: no, flat; the AP tree does the growing._ (ADV-02)

   Stat exp per kill grows with enemy number, so naturally the zone
   makes a big difference.

3. **Which bonuses apply to adventure's stat EXP?** Second Wind does. Do
   the "from studying" upgrades too? _Lean: no, so studying fades._
   (ADV-03)

   So far, Second Wind as as well as future KP upgrades you can buy.

4. **When does the "few hours" clock start:** at L5, or when adventure
   unlocks (about 10–60 min earlier in the sim)? _Lean: L5._ (ADV-04)

   I'd say from the start of adventure mode unlocked.

5. **Do runs repeat while you're away?** Without it, a 10-minute check-in
   player needs about 37 h for run 1. The unapproved milestone ladder has
   auto-repeat at retreat 6. _Lean: yes, from the start._ (ADV-05)

   Repeat runs work unless you die, after which you go back to practice.
   Main and roaming bosses are also idle friendly but have a cooldown
   in order to get the rewards.

### Character EXP economy

6. **How much should idle adventure earn compared with Research?**
   Adventure takes the only idle slot. _Lean: about half of Research._
   (ADV-06)

   The first area of the first zone should at first be around on par
   with Research, but it eventuallyh levels up and does way more. It
   should be pretty steep curves.

7. **Entry price: keep ×1.6 per area, or tie it to your current income?**
   Gamey-boi's math says ×1.6 can't keep up with ×10 income per level. The
   last area of run 1 would cost about 26 h of income, and costs become
   trivial by run 3. This questions your 0006 §8b call. (ADV-07)

   I want the feel of large numbers, so maybe we need more upgrades
   or something to keep the scaling right, but either way, glad to
   ideate on the proper scaling.

8. **On death, are the run's AP and stat EXP kept?** The docs say you lose
   the loot, character EXP and entry cost, but don't say for AP or stat
   EXP. Also: back to the previous _zone_ or the previous _area_?
   (left from ADV-08)

   You keep your stat EXP for every creature you've beaten, but lose your
   AP. I think you should go back to Research if you die.

### Combat

9. **How does a stat level turn into power?** OUTLINE says the value is
   the level, but 0006 says stat 70 should be far stronger than 60.
   _Lean: level × 1.072^level, about ×2 per 10 levels._ (ADV-11)

   I think there should be some scaling eventually where a higher number
   starts exponential growth (maybe by KP upgrades, etc).

10. **HP: does it carry across a run's 12 fights,** or refill every fight?
    _Lean: across the run, refilled between runs._ (ADV-13)

HP carries across the whole run, hence the importance of balancing
progression vs. safe combat.

11. **Range posture: how does your side choose short or long range?** For
    example by gear, by stats or by a setting. (0006 §9)

You can choose one of three stances: forward, center, rear
forward keeps the gap close and rear keeps distance. Different enemies
will have different preferences, so actively watching the gameplay
will give an advantage to start. Eventually, you can unlock a skill
that auto-stances ideally. For full idle, it's best to pick Neutral.

12. **What does the AP tree's "active" branch speed up,** now that fights
    auto-resolve? (from ADV-09, 0012 §24)

    "active" speeds up click growth in game, "passive" research.
    There will be upgrades for the skill growth too.

### Retreats, progress and multipliers

13. **What reopens areas after a retreat?** Zone progress resets, and
    10 completions per area again is about 2 h of replay every run.
    _Lean: an area cleared in an earlier run needs only 1._ (ADV-15)

I'm thinking either 1 or 10 for normal zones (or maybe that
decreases with an upgrade), then 25 of the previous one for the
targetted-per-enemy zones.

14. **How do the big multipliers combine?** Bestiary, gear mastery,
    achievements and lifetime KP: one rule for all. _Lean: separate
    terms multiplied, with the bestiary on adventure only._ (ADV-25)

I think the point is that they are supposed to combine and compound
and help make for huge growth that overcomes that 1000x-per-level gap.

### UI, quests and content

15. **Adventure nav colours while adventure runs:** when is it green, when
    yellow, and does a death get a cue? _Lean: green when the idle slot is
    free, yellow on a stall or 3 deaths in a row, nothing for one death._
    (ADV-28)

I think just a X/12 enemies per zone plus your HP as a status bar.

16. **Do quests reuse the adventure engine and AP?** This decides whether
    the first zone YAML carries a "layer" field. _Lean: yes._ (ADV-29)

Yes. Quests are just new areas to look into. First quest is 5 levels,
First main boss defeat triggers Act III and the finding of the Tomes.

17. **Zones 1–2 text for the first playtest:** placeholders, with
    story-boi drafts for you to rewrite, or wait for yours? (ADV-30)

Put in placeholders for now that I can easily fill in and make nice.

Also yours, and not blocking the numbers: names for zones 6–10 and for
every zone's 5 areas, and whether the apartment is "home" (0005).

I'll brainstorm this later.

## Numbers (gamey-boi and the sim propose, you approve)

- **Damage formula.** _Lean: atk²/(atk + def), smooth across ×10 gear._
  (ADV-10)

  Open to Gamey Boi's interpretation and gametesting later.

- **Agility → attack speed.** _Lean: 1 s ÷ (1 + 0.04 × Agility), 0.1 s
  floor._ (ADV-12)

  Same as above.

- **How strong a maxed item is:** ×2 to ×10 over level 0. _Lean: ×10._
  Also the size of the per-item slot bonus. (ADV-18, 0006 §5)

  I like the idea of "charging up an item". Also, the plan down the line
  is that you can upgrade to get higher level items, which would speed
  up retreat recovery in future runs.

- **Drop chances:** per kill, extra chest items, boss jewelry, the rare
  third piece, and how often the roaming boss appears. (rest of ADV-17)

  I'm thinking pretty rare to start but improvable over time.

- **Spawn weights per area.** (0006 §8a)

  This we can work on together as I figure out the enemies in each zone.

- **The AP tree:** AP per kill, what the first tree holds, and the
  Discipline share (exponent or linear; the lead recommends the exponent).
  (ADV-21, ADV-22)

  I'm thinking AP per kill starts in the single digits but eventually
  scales big time like everything else in the game.

- **Bestiary rank thresholds** (1/10/100 and so on). (0007 §3)

  Sounds like a good starting amount.

- **KP:** 0012 §3 says the first retreat pays about 2 KP. Zone bosses now
  pay 1 each, and every creature pays 1 on its first defeat, so the first
  retreat may bring dozens. The KP budget and tree costs need re-sizing.
  (ADV-27, 0012 §29)

  KPs are not going to unlock heavily until multiple retreats in. Each
  zone provides 1KP once its main boss is defeated the first time. This
  means that you are going to get 1, maybe 2 KP from defeating the boss
  of zones 1 and 2. That should not nearly be the game-breaking it sounds like.

- **Journey EXP and AP gates for each retreat.** (ADV-26)

  This is all due to pacing. Should feel like an accomplishment but not hold
  the player up unnecessarily.

## Settled since the old list

ADV-08 (mostly), 09, 14, 16, 17 (the shape), 19, 20, 23 and 24 are
answered in 0006, 0007 and 0012.
