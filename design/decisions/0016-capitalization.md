# 0016: Capitalization standard

- **Status**: Implemented (0.15.0; punctuation rule added 2026-12-14;
  proper names restored 2026-12-14; game names lowercase, 2026-12-26)
- **Date**: 2026-12-13
- **Scope**: every player-facing string: Svelte views and components,
  `upgrades.yaml`, `story-content.yaml`, Notes, toasts and modals. No code
  behaviour or save changes.

## Context

The operator had a UI capitalization standard that was lost when the repo's
agent tooling moved off the old spec-kit setup (operator, 2026-12-13). The only
trace was commit `b806186` ("fix: lowercase headings", 2025-11-04). New UI
since then followed whatever the author picked, so the game mixed three styles
(Title Case modals, buttons and upgrade names; lowercase headings and nav;
sentence-case body text).

## Goals / Non-goals

- Goal: one written rule per kind of string, referenced from AGENTS.md
  Conventions so it can't get lost again, plus one sweep bringing existing
  strings in line.
- Non-goal: rewording. This is case only; story and tome text stay the operator's.
- Non-goal: code identifiers, commit messages, PR text and design docs. They
  keep normal capitalization for a readable history (operator, 2026-12-13).
  commitlint's `subject-case` rule still wants the first word of a commit
  subject lowercase (`feat(ui): show …`).

## Decision

**Accepted (operator, 2026-12-13).**

Everything player-facing is lowercase: page and card headings, modal titles,
nav labels, buttons, field labels, toasts, tooltips, aria-labels and visually
hidden `ViewLayout` titles, the loading screen, upgrade names and
descriptions, stat names in UI text, empty and locked-state messages, and
error messages (developer-facing ones included). Sentences in UI chrome are
lowercase too.

Exceptions that keep their capitalization:

1. Story text: the journal entry bodies in `story-content.yaml` and the story
   modal body. Chapter and entry titles are headings, so they are lowercase.
2. Notes prose (the topic text, in the character's voice). Act and topic
   titles are headings, so they are lowercase.
3. Abbreviations stay uppercase (so does an enemy's level, `L.2`): EXP, STR, AGI, WIL, END, AP, KP, HP, RPG,
   and the number suffixes (K, M, B, ...) from the number formatter.
   Roman numerals count too (`act I`), except in the journal's act headings, where capitals look odd in the
   handwriting font: `act ii` (operator, 2026-12-29).
4. The player's own name is data, shown exactly as typed.
5. **Names in the game world are lowercase as labels** (operator, 2026-12-26,
   replacing 2026-12-14's rule for them): zones, areas, enemies, bosses and items,
   wherever the name stands on its own, such as a heading, tile, HP bar, log line or
   button. So `penn station`, `the pigeon king` and `yankees cap`. Abbreviations keep
   rule 3 (`NJ transit`). In a sentence that follows rule 1, 2 or 6, names keep
   their capitals ("I'm facing the Pigeon King").
   **Other proper names keep their capitals for now** (2026-12-14): GitHub, GitHub
   Pages, EagleRock, theme names (Prussian Blue, Van Dyke Brown: Bob Ross paint
   colours) and the Tomes. The game's own name is `tomeclicker`, lowercase
   everywhere. The About page's credits paragraphs keep normal capitalization.
6. Character-voice and narrative lines outside the journal and Notes keep
   normal capitalization: the Adventure and Retreat flavour text, and
   first-person upgrade descriptions such as "Ideas sink in when I stop
   pushing them." (operator, 2026-12-13). **Item descriptions** count as the
   character talking, so they are normal sentences too (operator, 2026-12-26).
7. **The pizza slices are the joke exception** (operator, 2026-12-26): their
   descriptions are all lowercase, names included ("arguably better than new york
   pizza. fight me.").

The statistics page doesn't change (operator, 2026-12-26): it shows no zone, enemy
or item names.

### Research and study (operator, 2026-12-27)

UI text says **research** for the free Library action and **study** for the stat ones, never the
old "ruminate", "thought" or "training". Item EXP ("trained") and the AP column "training" are
different things and keep their words. Story and Notes keep whatever the operator writes.

### Punctuation (operator, 2026-12-14)

Same scope as the capitalization rule: UI text, not story, Notes or
character-voice lines, which keep whatever punctuation the operator writes.

- **No exclamation marks.** The UI speaks calmly, even for a success:
  "name changed successfully.", "this action cannot be undone."
- **Ellipsis is three dots**, `...`, never the single `…` character:
  "loading...", "paste your save data here...".
- **Messages end with a period**: toasts, status and error messages, and
  body sentences. Labels, headings, buttons, list items, placeholders and the
  one-line description under a title or on a card don't.

Applied in the source, never with CSS `text-transform` (it hides the real text
from search and screen readers and can't express exceptions). Code identifiers,
ids, CSS and console or log text players never see are untouched. Messages
from libraries (zod's validation text) are left as they are.

Rejected: Title Case or sentence case everywhere (both contradict the
operator's known lowercase rule).

## Rollout & verification

Done: rule settled (2026-12-13); one-line pointer in AGENTS.md § Conventions;
one sweep PR over views, components, YAML names and titles, Notes and modals
(verified with Playwright screenshots at 390px and 1440px plus
`npm run validate`; tests asserting visible text changed with it); punctuation
sweep (2026-12-14: Settings toasts and the reset warning lost their `!` and
gained periods; every UI ellipsis was already three dots).

Optional: a small lint check for `<h2>`/`<h3>` text with capitals, if
regressions recur.

The 2026-12-26 change is in the data (`zones.yaml`, `jewelry.yaml`), and
`zones.test.ts` checks that names stay lowercase. The
[mockup](../mockups/capitalization/capitalization-mockup.html) shows the chosen style
(number 2, lowercase pizza on) beside the two he passed over.

## Open questions

- Should GitHub, the theme names and the Tomes go lowercase too? They keep their
  capitals until the operator says.
