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
2. **Does stat EXP per kill grow with area?** Cost and character EXP grow
   ×1.6 per area. If stat EXP does too, depth alone overshoots "a few
   hours". _Lean: no, flat; the AP tree does the growing._ (ADV-02)
3. **Which bonuses apply to adventure's stat EXP?** Second Wind does. Do
   the "from studying" upgrades too? _Lean: no, so studying fades._
   (ADV-03)
4. **When does the "few hours" clock start:** at L5, or when adventure
   unlocks (about 10–60 min earlier in the sim)? _Lean: L5._ (ADV-04)
5. **Do runs repeat while you're away?** Without it, a 10-minute check-in
   player needs about 37 h for run 1. The unapproved milestone ladder has
   auto-repeat at retreat 6. _Lean: yes, from the start._ (ADV-05)

### Character EXP economy

6. **How much should idle adventure earn compared with Research?**
   Adventure takes the only idle slot. _Lean: about half of Research._
   (ADV-06)
7. **Entry price: keep ×1.6 per area, or tie it to your current income?**
   Gamey-boi's math says ×1.6 can't keep up with ×10 income per level. The
   last area of run 1 would cost about 26 h of income, and costs become
   trivial by run 3. This questions your 0006 §8b call. (ADV-07)
8. **On death, are the run's AP and stat EXP kept?** The docs say you lose
   the loot, character EXP and entry cost, but don't say for AP or stat
   EXP. Also: back to the previous _zone_ or the previous _area_?
   (left from ADV-08)

### Combat

9. **How does a stat level turn into power?** OUTLINE says the value is
   the level, but 0006 says stat 70 should be far stronger than 60.
   _Lean: level × 1.072^level, about ×2 per 10 levels._ (ADV-11)
10. **HP: does it carry across a run's 12 fights,** or refill every fight?
    _Lean: across the run, refilled between runs._ (ADV-13)
11. **Range posture: how does your side choose short or long range?** For
    example by gear, by stats or by a setting. (0006 §9)
12. **What does the AP tree's "active" branch speed up,** now that fights
    auto-resolve? (from ADV-09, 0012 §24)

### Retreats, progress and multipliers

13. **What reopens areas after a retreat?** Zone progress resets, and
    10 completions per area again is about 2 h of replay every run.
    _Lean: an area cleared in an earlier run needs only 1._ (ADV-15)
14. **How do the big multipliers combine?** Bestiary, gear mastery,
    achievements and lifetime KP: one rule for all. _Lean: separate
    terms multiplied, with the bestiary on adventure only._ (ADV-25)

### UI, quests and content

15. **Adventure nav colours while adventure runs:** when is it green, when
    yellow, and does a death get a cue? _Lean: green when the idle slot is
    free, yellow on a stall or 3 deaths in a row, nothing for one death._
    (ADV-28)
16. **Do quests reuse the adventure engine and AP?** This decides whether
    the first zone YAML carries a "layer" field. _Lean: yes._ (ADV-29)
17. **Zones 1–2 text for the first playtest:** placeholders, with
    story-boi drafts for you to rewrite, or wait for yours? (ADV-30)

Also yours, and not blocking the numbers: names for zones 6–10 and for
every zone's 5 areas, and whether the apartment is "home" (0005).

## Numbers (gamey-boi and the sim propose, you approve)

- **Damage formula.** _Lean: atk²/(atk + def), smooth across ×10 gear._
  (ADV-10)
- **Agility → attack speed.** _Lean: 1 s ÷ (1 + 0.04 × Agility), 0.1 s
  floor._ (ADV-12)
- **How strong a maxed item is:** ×2 to ×10 over level 0. _Lean: ×10._
  Also the size of the per-item slot bonus. (ADV-18, 0006 §5)
- **Drop chances:** per kill, extra chest items, boss jewelry, the rare
  third piece, and how often the roaming boss appears. (rest of ADV-17)
- **Spawn weights per area.** (0006 §8a)
- **The AP tree:** AP per kill, what the first tree holds, and the
  Discipline share (exponent or linear; the lead recommends the exponent).
  (ADV-21, ADV-22)
- **Bestiary rank thresholds** (1/10/100 and so on). (0007 §3)
- **KP:** 0012 §3 says the first retreat pays about 2 KP. Zone bosses now
  pay 1 each, and every creature pays 1 on its first defeat, so the first
  retreat may bring dozens. The KP budget and tree costs need re-sizing.
  (ADV-27, 0012 §29)
- **Journey EXP and AP gates for each retreat.** (ADV-26)

## Settled since the old list

ADV-08 (mostly), 09, 14, 16, 17 (the shape), 19, 20, 23 and 24 are
answered in 0006, 0007 and 0012.
