# 0016: Capitalization standard

- **Status**: Implemented (0.15.0; punctuation rule added 2026-12-14;
  proper names restored 2026-12-14)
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
3. Abbreviations stay uppercase: EXP, STR, AGI, WIL, END, AP, KP, HP, RPG,
   and the number suffixes (K, M, B, ...) from the number formatter.
   Roman numerals count too (`act I`).
4. The player's own name is data, shown exactly as typed.
5. **Proper names keep their capitals in most cases** (operator,
   2026-12-14, replacing 2026-12-13's "proper names are lowercase too"):
   place, product and people's names in labels, links, body text and game
   content, for example GitHub, GitHub Pages, EagleRock, Penn Station and NJ
   Transit ("giant Penn Station sewer rat"), theme names (Prussian Blue, Van
   Dyke Brown: Bob Ross paint colours) and the Tomes. The game's own name is
   the exception: `tomeclicker`, lowercase everywhere. The lowercase rule is
   mainly for headings and UI chrome. The About page's credits paragraphs keep
   normal capitalization throughout. A proper name inside a heading is decided
   case by case, if it comes up.
6. Character-voice and narrative lines outside the journal and Notes keep
   normal capitalization: the Adventure and Retreat flavour text, and
   first-person upgrade descriptions such as "Ideas sink in when I stop
   pushing them." (operator, 2026-12-13).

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

## Open questions

- **Should names be lowercase too?** (operator, 2026-12-26, trying it out.) He is
  considering lowercase for proper names on screen, even Penn Station and New York,
  with monologue and item descriptions as normal sentences. The pizza slices might
  stay lowercase as a joke. This would replace exception 5. The
  [mockup](../mockups/capitalization/capitalization-mockup.html) compares today's
  rule, lowercase names, and lowercase for everything but story. Until he picks,
  the rule above stands.
