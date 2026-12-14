# 0004: Notes, the in-character help page

- **Status**: Implemented (0.12.0; the operator approved the topic list and layout 2026-12-12)
- **Date**: 2026-12-12
- **Scope**: new Notes view and nav button, a notes YAML file + zod loader, `game.ts`
  unlock checks. No save change in v1.

## Context

The ROADMAP planned a help page, and [0003](0003-ui-cue-vocabulary.md) keeps
plain how-to text out of the story and points it here (press-and-hold first
of all). A `help` menu view already exists in `types/index.ts`, with its
nav button commented out.

Operator direction (2026-12-12): call it **Notes**. It reads like a
journal, in the character's voice, in the spirit of Grimoire's help page.
The character can be snarky, but the notes must stay useful. The operator
writes the text himself; this doc fixes the structure: the topics, when
each unlocks, and what each must cover.

This changes the ROADMAP's "plain second-person how-to" to first person,
in character. 0003's rule still holds: the **Journal** tells the story and
only hints, while **Notes** explains how things work.

## Goals / Non-goals

- Goal: a player who is stuck can find out how a system works and what to do
  next, in under a minute.
- Goal: topics unlock along with their system, so the Notes never spoil
  what's ahead (Grimoire, [reference](../reference/grimoire.md) batch 3).
- Goal: the voice belongs to the operator. Agents may draft facts checklists,
  never final text (hard rule 4 applies in spirit).
- Non-goal: tutorials, popups or forced reading. Notes is a reference that
  the player opens when they want it.
- Goal (added 2026-12-13): an unread "new note" badge, like the Journal's
  (see Rollout).

## Prior art

- **Grimoire Help**: a list of topic buttons, each opening a page of plain
  explanation. Topics are **concepts, not screens** (Tapping, Idling,
  Multipliers, Retiring…), and only unlocked systems are listed. Take: the
  unlock gating and the concept topics. Change: the voice.

## Decision

### Journal vs Notes

|         | Journal                  | Notes                               |
| ------- | ------------------------ | ----------------------------------- |
| Answers | What happened to me?     | How does this work? What do I do?   |
| Tone    | Story, hints only (0003) | Snarky, but facts come first        |
| Unlocks | Story triggers           | When the system it explains unlocks |
| Numbers | None                     | Live values from config (see below) |

### Voice and framing (operator, 2026-12-12)

- **Notes to yourself.** The amnesiac writes them to his future self, to help
  him remember. This ties Notes to the amnesia arc, and is why they survive a
  retreat.
- **Dry and wry.** Enough wit to stay interesting, never full sarcasm, and
  always clear about what's going on.
- **Mechanics only, no story** (operator, 2026-12-12, revising an earlier
  idea of a story recap section). The Journal handles the story. Notes
  covers every aspect of the game that would need a help page, one topic per
  system (the list below), Grimoire style.
- **Rewarding to read.** The humour is the reason to read every topic,
  but the facts still come first.
- **Retired notes get a line in his voice.** Along the lines of "thank God I
  don't have to do that anymore" or "I figured out a shortcut", naming what
  replaced the system.

### When Notes appears

The Notes nav button appears at **level 2**, together with the Library
(operator, 2026-12-12). By then the player has practised, bought upgrades
and levelled up once, so there is something to look up, and the clicker
stays uncluttered before that. Topics then unlock one by one at the
milestones below. Topics whose milestone has already passed (1–3) are
there when Notes first opens.

### Topics (in unlock order)

Grimoire-style: mostly one topic per concept. Two cross-cutting topics
(**How the numbers stack** and **Reading the signs**) answer the questions
that page-based help misses.

Each topic gets a "must cover" checklist. The operator writes it in his voice
and adds jokes freely, as long as every item on its list is still there.

**Shipped (operator, 2026-12-13):** Act I's intro plus Practice, Upgrades,
Special upgrades, Leveling up, Library, Stats and training, Adventure, and
Max level and retreating (new). The live list is `src/lib/data/notes.yaml`.
The operator cut **How the numbers stack**, **Reading the signs** (he wants
the visual cues to speak for themselves) and **Your name and the Journal**.
**Saving** waits for save management ([0010](0010-profiles-and-backups.md)).
Combat and AP topics come with adventure. The list below is the original
plan, kept for its must-cover items.

1. **Practice** (there when Notes opens)
   - A press earns EXP. EXP shows in the header, and lifetime EXP unlocks things.
   - Crits: a chance to hit for extra (crit chance, crit damage).
   - **Press-and-hold** auto-presses at {holdRate}/s (0003 points here).
2. **Upgrades** (there when Notes opens)
   - Upgrades spend EXP, and costs grow per level.
   - Categories, the "· N" affordable count, and level caps (Lv x/50).
   - The Tap to buy and Show owned toggles.
3. **Levelling up** (there when Notes opens)
   - Level Up multiplies all EXP and is the gate for new pages (Library at
     L2, Stats at L3, Adventure at L4).
   - It is the main "what next" lever: save up for it.
4. **How the numbers stack** (once a second multiplier is owned, e.g. Discipline)
   - Which bonuses add (per-click +N) and which multiply (Discipline,
     Level Up, the "total" line on cards).
   - Rule of thumb for which to buy next. Have gamey-boi check the claim
     before it is written.
5. **Reading the signs** (the first time any nav cue shows)
   - Green: you can act. Blue: something new to read. Yellow: progress has
     stalled. Accent ring: where to head next. Pulse: it just changed. All
     from 0003's table, so this topic must change whenever 0003 does.
6. **Library: research and studying** (L2)
   - Idle actions run on their own, and what they cost.
   - Why studying blocks (yellow "!"), and how to unblock it.
   - The Studying upgrades: speed, cost, crit.
7. **Stats and training** (L3, or the first stat training)
   - What each stat does _today_. Only implemented effects, not OUTLINE plans.
   - How to raise each stat.
8. **Adventure** (L4)
   - Requirement: every stat ≥ {adventureStat}. What unlocking it does.
   - Expands as combat v1 lands.
9. **Your name and the Journal** (name change unlocks)
   - Why the name matters (it blocks the story once adventure unlocks).
10. **Saving** (working title; the operator dislikes "Not losing
    everything" and will name it). Unlocks with Settings (operator,
    2026-12-12).
    - Autosave, export/import, the theme picker. Hard reset is permanent.
    - Easy to forget, and the most valuable topic for an idle game. A backup
      nudge comes later ([0010](0010-profiles-and-backups.md)).

Later systems (equipment, retreat/knowledge, tomes) each add a topic with
their own design doc.

### Acts (operator, 2026-12-13)

Topics are grouped by act. Each act opens with a one-paragraph introduction,
shown as its own topic at the top of the act: what this part of the game is
about, so a player gets the gist without reading the whole story. It is the
one place Notes touches the story, and it stays a summary.

The acts (operator, 2026-12-13, from story-boi's proposal):

| Act | From                                 | To                                   |
| --- | ------------------------------------ | ------------------------------------ |
| I   | the first click                      | the first retreat                    |
| II  | the first retreat (the retreat loop) | the first level-20 quest (the Tomes) |
| III | the Tomes                            | the second-tier reset                |
| IV  | the second-tier reset (name to come) | open                                 |

An act holds several journal chapters. The journal shows only chapters;
act names appear only in Notes. Chapters can be renumbered freely, since
saves store entry ids, not chapter numbers. The text lives in
`src/lib/data/notes.yaml`.

### Retired topics

When a system is superseded (mechanical obsolescence), its topic moves to a
separate **Retired** section at the bottom of the list instead of
disappearing. It stays readable as a reference, and the move itself tells
the player the game has moved on. Each retired topic gets a short line in
his voice saying he found a shortcut, and what it is (operator,
2026-12-12).

### Entry shape

Every topic answers three questions, in this order, in any voice:

1. **What is this?** (one or two sentences)
2. **How do I get more of it?**
3. **What should I do next?** (one concrete tip)

Suggested length: 60 to 150 words. A snarky aside that delays the answer by
more than a sentence works against the first goal.

### Data and numbers

- The text lives in `src/lib/data/notes.yaml`, with the same trigger types
  as `story-content.yaml` (`level`, `lifetimeExp`, `upgradeOwned`…), so
  unlocks reuse the story trigger logic.
- Numbers in the text are **placeholders filled from config at render
  time** (`{holdRate}`, `{adventureStat}`), never typed in. Balance changes
  constantly (hard rule 3), and a stale number in help is worse than none.
- Unlocks are **derived** from current game state, not saved. That keeps v1
  free of save changes (hard rule 2).

### UI

Grimoire layout (operator screenshots, 2026-12-12):

- **Layout**: act sections in a scrolling list, under the usual resource
  header, each holding full-width topic buttons with one label each. Retired
  topics follow in their own section.
- **Topics are an accordion inside their act** (operator, 2026-12-13,
  replacing the earlier index and topic page): each topic is a full-width
  header button, and tapping it expands its text inline under it in the body
  font; tapping again collapses it. Topics expand independently, so several
  can be open, and all start collapsed.
- **Acts are collapsible too** (operator, 2026-12-13): the act header ("Act I")
  toggles its topic list. By default the latest unlocked act starts expanded
  and earlier acts start collapsed; with one act it is expanded. Open/closed
  state is in memory only (no save change).
- **Fonts** (operator, 2026-12-13): act and topic headings in JetBrains Mono,
  for a reference-manual feel; the note text stays in Lato, which reads
  better in paragraphs and suits the character's own voice.
- Mobile first, inside `ViewLayout`, with the bottom fade.
- **Nav**: placed directly after Journal. Lucide `NotebookTabs` (operator,
  2026-12-12): a ringed notebook from the same pack as Journal's `Book`.

## Alternatives considered

| Option                     | Pros              | Cons                                            | Why not                                     |
| -------------------------- | ----------------- | ----------------------------------------------- | ------------------------------------------- |
| One topic per page         | Obvious mapping   | Misses cross-cutting questions (stacking, cues) | Kept only where a page is one concept       |
| Delete retired topics      | Shorter list      | Loses the reference for players who used it     | Operator: keep them in a Retired section    |
| Plain 2nd-person help      | Clearest          | Flat. Operator wants the voice                  | Operator decision 2026-12-12                |
| Notes merged into Journal  | One place to read | Mixes story with how-to (against 0003)          | Players looking for help wade through story |
| Hard-coded numbers in text | Simpler loader    | Goes stale with every balance pass              | Hard rule 3                                 |

## Rollout & verification

1. **Skeleton**: view, nav button, YAML + zod loader, trigger evaluation,
   placeholder interpolation, with placeholder text. Tests: loader schema,
   unlock per trigger, interpolation (including an unknown key failing in a
   test, not at runtime).
2. **Content**: the operator writes the topics. An agent checks each one
   against its "must cover" list and against current numbers.
3. **"New note" cue** (operator, 2026-12-13): works like the Journal. The
   Notes nav button shows a blue count of unlocked topics not yet opened,
   and an unread topic header has a blue ring until it is opened. Opening a
   topic records it in `seenNotes`, which the 2.0 save already reserved, so
   no save change was needed.

Verify on the Pages preview at phone width. Roll back by reverting the PR;
no save is touched.

## Open questions

- Resolved (operator, 2026-12-12): the saving topic unlocks with Settings;
  the framing is notes to yourself, mechanics only (the Journal keeps the
  story).
- The saving topic's name (the operator's), once save management lands.
