# 0026: Repeating the story after a retreat

- **Status**: Accepted (operator, 2026-12-29). Built 2026-12-30, except [remembering](#remembering-operator-2026-12-29)'s
  tally marks and later entries. His later idea the same day, [remembering](#remembering-operator-2026-12-29), is a direction with open questions.
- **Date**: 2026-12-29
- **Scope**: `story-manager.ts`, `StoryModal.svelte`, `+page.svelte`, Settings, `balance.yaml`, the save (additive)

## Context

Each story modal shows once per save. A retreat keeps the journal, so later journeys play without
any story. The operator wants a retreat to feel like starting over, only quicker, with the story
coming round again to stress the loop.

## Goals / Non-goals

- Goal: repeat the story as its moments happen again, and make each round easier to get past.
- Goal: a player can turn repeats, or all story modals, off.
- Non-goal: changed text for repeats. They use the same words for now. New text is the retreat scene and the
  chapter 3 entries below.
- Non-goal: the big reset's own story restart ([0012](0012-retreat-and-knowledge.md) §28).

## Decision

### The retreat scene (operator, 2026-12-29)

A new scene plays when the player retreats: he gets home, crashes into bed and falls into a deep
sleep. It fades out, and the story starts over from the awakening. The sleep is what makes waking up with no
memory fit. The words are the operator's.

It uses the interlude's modal and lines ([0019](0019-act-interludes.md)), with a fade to the new
journey at the end. It follows the pace and the setting below like any other story. The journey is reset and
saved before the scene plays, so closing the tab during it loses nothing.

### He really forgets, and his notes bring him back (operator, 2026-12-29)

The character does forget each time, and his own notes and journal are how he moves forward quickly.

- **Faded entries** (his idea): entries from earlier journeys stay in the journal but look faded until their
  moment happens again, as if he is retracing his notes. The ids shown this journey, below, already say
  which. Proposed: they stay readable, and one still brightens when its pop-up is turned off.
- **A new entry after the first retreat** mentions the KP page. It opens
  [chapter 3](#remembering-operator-2026-12-29), once the awakening has repeated, and the scene is an interlude before
  that chapter. Questing becomes chapter 4.
- **The menu should come back at the journey's first 50 EXP**, as he expects. Today it goes by `lifetimeExp`, so it never
  leaves. The KP page also opens with the first KP, from a boss, before any retreat. Open: whether it waits for the retreat.
- **As built**: the header (10 EXP), menu and upgrades page (50 EXP) all go by `journeyExp`. A retreat ends on the practice page
  instead of the KP page, since there is no menu to leave it by. The KP page is there as soon as the menu is.

### Pace

| Journey                  | A repeated story                    |
| ------------------------ | ----------------------------------- |
| After the first retreat  | Button after 1 s (a third of 3 s)   |
| After the second retreat | Button at once                      |
| After the third retreat  | As the setting says, button at once |

- Only for stories already seen. A new one always gets its full delay (operator).
- A repeated interlude shows all its lines at once, as reduced motion does.
- The delays and the retreat that opens the setting go in `balance.yaml`.

### The setting: "story pop-ups"

It appears in Settings after the third retreat, and stays.

| Choice             | New stories                | Repeats   |
| ------------------ | -------------------------- | --------- |
| show all           | Shown                      | Shown     |
| new only (default) | Shown                      | Not shown |
| none               | Wait unread in the journal | Not shown |

It is a preference, so it lives in the config, not the save. "None" must dismiss the act II interlude
too, since the adventure page waits for that ([0021](0021-adventure-playtest.md) §1).

### When a story repeats

**When its moment happens again on that journey** (operator). Triggers on level, stats and upgrades
already work, since a retreat resets those. The rest read values a retreat keeps, so without a change
they would all fire at once at the start:

| Story                     | Repeats when                                                      |
| ------------------------- | ----------------------------------------------------------------- |
| `ch1-awakening`           | The journey's first 50 EXP (`journeyExp`, not `lifetimeExp`)      |
| `ch1-stats-unlocked`      | "unlock adventure" is pressed again                               |
| `ch1-name-set`            | Straight after it, with the name already set (operator)           |
| `act2-interlude`          | Adventure is unlocked again (already resets), after the two above |
| `ch2-first-death`         | The journey's first defeat                                        |
| `ch2-journal-bestiary`    | The journey's first kill, as the first time (0017 moved it there) |
| `ch2-journal-ap-bestiary` | The journey's first AP (`journeyAp` already resets)               |
| `retreat-scene`           | Every retreat, before anything else                               |
| `ch3-intuition`           | Straight after the awakening, on a journey after a retreat        |
| `ch3-waking-up`           | Straight after that one                                           |
| `ch3-item-again`          | The journey's first item found again (0024 §2), not a new one     |

In the journal the scene's page is titled `retreat`, over "interlude", and chapter 3 is `deja vu` (operator, 2026-12-30).

### Journal and save

- A repeat never marks a journal entry unread, or changes its first date.
- The save gains the ids shown this journey, and the defeats and kills counted at its start. These are
  additive fields, approved in advance before 1.0 ([policy](../SAVE-MIGRATIONS.md)). They need a test
  that loads an old save.
- A save already past a retreat starts repeating from its next retreat, not mid-journey.

### Remembering (operator, 2026-12-29)

The second journey isn't only a replay: the character starts to notice that he has done this before.

- **The journal marks repeats.** An entry shows that it has happened before, and maybe how many times: circled,
  a tally, or something like it.
- **Chapter 3 opens after the first retreat's scene.** Its entries are new, and come in between the repeats of
  chapters 1 and 2 as he remembers things.
- **Knowledge points are introduced there.**
- **The first item found again** gets a second message after its usual one: it is just as strong as when he had
  it before.
- More entries can follow as other things unlock again. The words are the operator's.
- **Two more entries are built** (operator's words, 2026-12-30): one first in chapter 3, right after the awakening (his note), and one the
  first time a journey brings back an item from before the retreat. That one counts the locked items when the journey began (save 3.2).

What this means for the build (staffy-boi's reading, not yet confirmed):

- Chapter 3 entries are new stories, so they keep the full delay and show under "new only".
- The save also gains how often each entry has happened, another additive field. Entries on old saves count as once.
- An old save already past a retreat gets chapter 3 as its moments next happen, not all at once.
- An item keeps its level through a retreat but only part of its mastery ([0024](0024-arsenal-and-item-mastery.md) §2),
  so "just as strong" is true of the level.

## Alternatives considered

| Option                                  | Why not                                                     |
| --------------------------------------- | ----------------------------------------------------------- |
| Leave out first defeat, bestiary and AP | Simpler, but the operator wants them when they happen again |
| Reset the journal on a retreat          | Loses what the player has read, and marks it all unread     |
| Offer the setting from the start        | New players could turn off a story they haven't met         |

## Rollout & verification

1. Journey-scoped triggers, repeats, the retreat scene and the save fields. Tests: each story repeats once per journey at
   its moment, none fire at the start of one, the journal is untouched, an old save loads.
2. The button delays, then the setting. Tests: the delay for new and repeated stories by retreat count,
   each choice, and that "none" still opens adventure.
3. The operator plays a retreat on the preview. Reverting is safe: older builds keep unknown fields.

## Open questions

- How does the journal mark a repeat? Recommended: tally marks beside the entry, since they also give the count.
- Which moments get a chapter 3 entry besides knowledge points and the first item found again?
- When the big reset is designed ([0012](0012-retreat-and-knowledge.md) §28), it needs its own
  way to stand apart, since a retreat now restarts the story too.
