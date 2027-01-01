# 0019: Act interludes, the journal's cutscenes

- **Status**: Draft. Act II shipped in 0.22.0. Act III waits for the Tomes.
- **Date**: 2026-12-16
- **Scope**: `story-content.yaml` (a new interlude shape), the story loader and
  manager, `StoryModal`, the journal view's chapter carousel

## Decision

Major act transitions get a single Journal page between chapters, so the
operator can write a monologue without splitting it into separate entries.
Ordinary entries keep their existing presentation.

- [Story data](../../src/lib/data/story-content.yaml) places `act2-interlude`
  before chapter 2. It replaces `ch2-adventure-unlock` with a separate ID.
  The new entry can play on older saves without changing the save format.
- The modal fades in lines in sequence. A tap advances the reveal and
  reduced motion shows all lines immediately. Keep the game running.
- The button waits out the last line's reading time, like any line before it, so the last line keeps its weight
  (operator, 2027-01-01). A `...` line is a beat: it holds for the shortest line time.
- [0021](0021-adventure-playtest.md) keeps Adventure hidden until dismissal.
  Check the header as well as the page for spoilers. A reload after
  acknowledgement should preserve access.
- The journal heads the page like a chapter: `act ii` large, with `interlude` under it in the small
  fixed-width font (operator, 2026-12-29).
- The operator supplies all lines. Placeholders are allowed during development.

## Alternatives considered

| Option                                  | Why not                                                         |
| --------------------------------------- | --------------------------------------------------------------- |
| Several ordinary entries in a row       | Pops up as separate cards; doesn't read as one monologue        |
| A scene entry opening its chapter       | Buried inside chapter 2; operator wants its own page            |
| Keep the old id for the interlude entry | Existing players never see the new scene, which is worth seeing |

The Journal retains the scene for rereading after dismissal.

## Open questions

- Act III's interlude: its trigger waits for the Tomes (0008).
