# 0019: Act interludes, the journal's cutscenes

- **Status**: Draft
- **Date**: 2026-12-16
- **Scope**: `story-content.yaml` (a new interlude shape), the story
  loader and manager, `StoryModal`, the journal view's chapter carousel

## Context

The journal is a carousel of chapters, each a list of short entries that
unlock on triggers and pop up one at a time in `StoryModal`. Vital
milestones (starting adventure, finding the Tomes) get the same one-line
treatment as any level-up. The operator wants them to land harder
(2026-12-16): a short cutscene of several blurbs in a row, kept in the
journal as one monologue.

## Goals / Non-goals

- Goal: a milestone plays as a sequence of short blurbs, then reads in the
  journal as one continuous text.
- Goal: interludes are rare. They open major story arcs only: Act II
  (adventure) now, Act III (the Tomes) later.
- Goal: the operator writes the lines; the data ships with placeholders.
- Non-goal: art, animation beyond the reveal, skippable voice, or
  branching.
- Non-goal: changing ordinary chapters or their entries.

## Prior art

No reference covers this yet. Text reveals line by line are common in
idle games' story beats; this takes only the shape (a sequence, then a
log) and borrows no specific game's presentation.

## Decision

Settled with the operator (2026-12-16) unless marked proposed.

- **An interlude is its own page in the journal's chapter carousel**,
  between two chapters, titled "act II interlude" (lowercase UI per
  0016). It reads as one monologue: the lines run together as
  paragraphs under that title.
- **Act II's interlude replaces `ch2-adventure-unlock`** and opens
  before chapter 2, on the same trigger (`adventureUnlocked`).
- **Proposed data shape** (one entry with several lines, so the save
  needs nothing new: story state is already saved per entry id):

  ```yaml
  interludes:
    - id: act-2
      title: 'act II interlude'
      before: 2 # sits in the carousel before chapter 2
      entry:
        id: act2-interlude
        lines:
          - 'TODO(operator): first line.'
          - 'TODO(operator): second line.'
          - 'TODO(operator): third line.'
        trigger:
          type: adventureUnlocked
  ```

- **Proposed popup**: `StoryModal` shows the lines one at a time; a tap
  or click shows the next, and the last one carries the dismiss button.
  Reduced motion, or a tap on "show all", shows every line at once. The
  game keeps running underneath, as with entries today.
- **Proposed chapter count**: the carousel's "chapter N/M" counts
  chapters only; an interlude page shows its title instead of a number.
- **Old saves**: `ch2-adventure-unlock` leaves the YAML. Existing players
  get `act2-interlude` as a new unread entry the next time they load,
  since its trigger already holds; they see the cutscene once. The old
  id's saved state must round-trip or drop cleanly (a loader test), with
  no migration.

## Alternatives considered

| Option                                  | Pros                         | Cons                                  | Why not                                |
| --------------------------------------- | ---------------------------- | ------------------------------------- | -------------------------------------- |
| Several ordinary entries in a row       | No new shape                 | Pops up as separate cards; no "scene" | Doesn't read as one monologue          |
| A scene entry opening its chapter       | No new carousel page         | Buried inside chapter 2               | Operator wants it as its own page      |
| Keep the old id for the interlude entry | Existing players skip replay | They never see the new scene          | The scene is new content; worth seeing |

## Rollout & verification

1. Loader: zod schema for `interludes`, ordering into the carousel, and
   tests (placeholder lines are allowed but flagged in a test so they
   can't ship to production unnoticed: operator to decide).
2. Manager and modal: line-by-line reveal, reduced motion, a component
   test for the sequence.
3. Journal: the interlude page in the carousel, the count rule, unread
   arrows treating it like a chapter.
4. A test that loads a 2.4 save with `ch2-adventure-unlock` read.

- **Reveal** (operator, 2026-12-16): the lines appear slowly, one after
  another. Where the whole scene fits on one page it builds up there;
  on mobile, if it can't fit, how it pages is the implementer's choice.
- **Look** (operator, 2026-12-16): exactly like the story popups, with
  several lines fading in over time; the popup shows them in the fixed-
  width font as story popups do, and the journal page in the script
  font as the journal does.
- **Placeholder lines don't block a release** for now (operator,
  2026-12-16).

## Open questions

- Act III's interlude: its trigger waits for the Tomes (0008).
