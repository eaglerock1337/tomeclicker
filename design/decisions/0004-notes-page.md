# 0004: Notes, the in-character help page

- **Status**: Implemented (0.12.0; the operator approved the topic list and layout 2026-12-12)
- **Date**: 2026-12-12
- **Scope**: Notes view and nav button, `src/lib/data/notes.yaml` + zod loader, `game.ts`
  unlock checks. No save change.

## Context

The ROADMAP planned a help page, and [0003](0003-ui-cue-vocabulary.md) keeps plain how-to text
out of the story and points it here (press-and-hold first of all). Operator direction
(2026-12-12): call it **Notes**; it reads like a journal, in the character's voice, in the spirit
of Grimoire's help page. The character can be snarky, but the notes must stay useful. The
operator writes the text himself; this doc fixes the structure: topics, when each unlocks, and
what each must cover. The Journal tells the story and only hints; Notes explains how things work.

## Goals / Non-goals

- Goal: a stuck player can find out how a system works and what to do next in under a minute.
- Goal: topics unlock with their system, so Notes never spoil what's ahead (Grimoire,
  [reference](../reference/grimoire.md) batch 3).
- Goal: the voice is the operator's. Agents may draft facts checklists, never final text.
- Goal (2026-12-13): an unread "new note" badge, like the Journal's.
- Non-goal: tutorials, popups or forced reading.

## Prior art

**Grimoire Help**: a list of topic buttons, each opening a page of plain explanation. Topics are
concepts, not screens, and only unlocked systems are listed. Take the unlock gating and concept
topics; change the voice.

## Decision

### Journal vs Notes

|         | Journal                  | Notes                               |
| ------- | ------------------------ | ----------------------------------- |
| Answers | What happened to me?     | How does this work? What do I do?   |
| Tone    | Story, hints only (0003) | Snarky, but facts come first        |
| Unlocks | Story triggers           | When the system it explains unlocks |
| Numbers | None                     | Live values from config             |

### Voice and framing (operator, 2026-12-12)

- **Notes to yourself.** The amnesiac writes them to his future self. This ties Notes to the
  amnesia arc and is why they survive a retreat.
- **Dry and wry.** Enough wit to stay interesting, never full sarcasm, always clear. The humour
  is the reason to read every topic, but facts come first.
- **Mechanics only, no story.** The Journal handles the story. Notes covers every aspect of the
  game that would need a help page, one topic per system, Grimoire style.
- **Retired notes get a line in his voice** ("thank God I don't have to do that anymore", "I
  figured out a shortcut"), naming what replaced the system.

### When Notes appears

The Notes nav button appears at **level 2**, together with the Library (operator, 2026-12-12).
By then the player has practised, bought upgrades and levelled once, and the clicker stays
uncluttered before that. Topics unlock one by one at their milestones; those already passed are
there when Notes first opens.

### Topics

**Shipped (operator, 2026-12-13):** Act I's intro plus Practice, Upgrades, Special upgrades,
Leveling up, Library, Stats and training, Adventure, and Max level and retreating. The live list
is `src/lib/data/notes.yaml`. The operator cut **How the numbers stack**, **Reading the signs**
(he wants the visual cues to speak for themselves) and **Your name and the Journal**. **Saving**
(unlocks with Settings, operator 2026-12-12) waits for save management
([0010](0010-profiles-and-backups.md)), and its name is the operator's to choose.
The max-level topic now requires `retreatRevealed` ([0021](0021-adventure-playtest.md)).
Stats and training unlocks once all four stats are trained, because it names them all
(operator, 2026-12-27).

**Weapons** (operator, 2027-01-01): a page of its own, because the arsenal page was getting long. It opens once the player has
found something for each hand, and says clearly which types are best for what: a slow weapon and a shield for a hard area, a fast weapon and an offhand one for an easy one ([measured](0031-rebalance.md#which-hands-are-best-2027-01-01)).

**Next topics** (2026-12-27): an act II introduction, combat, AP, the bestiary and the
arsenal, then auto-farm and saving. The operator writes them in the
[inbox](../inbox/0004-notes.yaml), which lists the facts each should cover.

Each topic has a "must cover" checklist; the operator writes it in his voice and adds jokes
freely as long as every item is still there. The must-cover items for the shipped topics:

1. **Practice**: a press earns EXP (shown in the header; lifetime EXP unlocks things); crits
   (chance, damage); **press-and-hold** auto-presses at {holdRate}/s (0003 points here).
2. **Upgrades**: upgrades spend EXP and costs grow per level; categories, the "· N" affordable
   count, level caps; the Tap to buy and Show owned toggles.
3. **Levelling up**: Level Up multiplies all EXP and gates new pages (Library L2, Stats L3,
   Adventure L4); it is the main "what next" lever.
4. **Library: research and studying** (L2): idle actions run on their own and what they cost; why
   studying blocks (yellow "!") and how to unblock it; the Studying upgrades.
5. **Stats and training** (all four stats trained): what each stat does _today_ (implemented
   effects only, not OUTLINE plans); how to raise each.
6. **Adventure** (L4): requirement every stat ≥ {adventureStat}; what unlocking does; expands as
   combat lands.

Cut but kept as reference: _How the numbers stack_ (which bonuses add vs multiply; have
gamey-boi check the claim before writing) and _Reading the signs_ (0003's table; it would have
to change whenever 0003 does).

Must-cover items for the topics not shipped:

- **Saving** (unshipped): autosave, export/import, the theme picker. Hard reset is permanent. Easy
  to forget, and the most valuable topic for an idle game. A backup nudge comes later (0010).
- **Your name and the Journal** (cut): why the name matters (it blocks the story once adventure
  unlocks).

### Acts (operator, 2026-12-13, from story-boi's proposal)

Topics are grouped by act. Each act opens with a one-paragraph introduction, its own topic at the
top of the act: the gist of this part of the game, the one place Notes touches the story.

The live Notes data covers Act I. The [Act II interlude](0019-act-interludes.md)
now marks Adventure, and the Tomes start Act III. The original Notes split
at the first retreat predates that decision. Keep Journal entry IDs stable
as chapters move. Act IV remains a possible second-tier reset.

### Retired topics

When a system is superseded (mechanical obsolescence), its topic moves to a **Retired** section
at the bottom instead of disappearing: still readable as a reference, and the move itself tells
the player the game has moved on. Each gets a short line in his voice saying he found a shortcut,
and what it is (operator, 2026-12-12).

### Entry shape

Every topic answers, in this order and in any voice: **What is this?** (one or two sentences),
**How do I get more of it?**, **What should I do next?** (one concrete tip). Suggested length 60
to 150 words; a snarky aside that delays the answer by more than a sentence works against the goal.

### Data and numbers

- Text lives in `src/lib/data/notes.yaml` with the same trigger types as `story-content.yaml`
  (`level`, `lifetimeExp`, `upgradeOwned`…), reusing the story trigger logic.
- Numbers are **placeholders filled from config at render time** (`{holdRate}`,
  `{adventureStat}`), never typed in (hard rule 3): a stale number in help is worse than none.
- Unlocks are **derived** from current game state, not saved (hard rule 2).

### UI

Grimoire layout (operator screenshots, 2026-12-12):

- **Layout**: act sections in a scrolling list under the usual resource header, each holding
  full-width topic buttons. Retired topics follow in their own section.
- **Topics are an accordion inside their act** (operator, 2026-12-13): tapping a header expands
  its text inline in the body font; tapping again collapses. Topics expand independently; all
  start collapsed.
- **Acts are collapsible too** (operator, 2026-12-13): the act header toggles its topic list. The
  latest unlocked act starts expanded and earlier ones collapsed; with one act it is expanded.
  Open/closed state is in memory only.
- **Fonts** (operator, 2026-12-13): act and topic headings in JetBrains Mono (reference-manual
  feel); note text in Lato (reads better in paragraphs, suits the character's voice).
- Mobile first, inside `ViewLayout`, with the bottom fade.
- **Nav**: directly after Journal. Lucide `NotebookTabs` (operator, 2026-12-12), from the same
  pack as Journal's `Book`.

Rejected: one topic per page (misses cross-cutting questions); deleting retired topics (operator:
keep them); plain second-person help (flat; operator wants the voice); merging into Journal
(mixes story with how-to); hard-coded numbers (rule 3).

## Rollout & verification

1. **Skeleton**: view, nav button, YAML + zod loader, trigger evaluation, placeholder
   interpolation. Tests: loader schema, unlock per trigger, interpolation (an unknown key fails in
   a test, not at runtime).
2. **Content**: the operator writes the topics; an agent checks each against its must-cover list
   and current numbers.
3. **"New note" cue** (operator, 2026-12-13), like the Journal: the Notes nav button shows a blue
   count of unlocked topics not yet opened, and an unread topic header has a blue ring until
   opened. Opening records it in `seenNotes`, which the 2.0 save already reserved, so no save change.

Verify on the Pages preview at phone width. Roll back by reverting the PR.

## Open questions

- The saving topic's name (the operator's), once save management lands.
