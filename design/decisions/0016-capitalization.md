# 0016: Capitalization standard

- **Status**: Implemented (0.15.0; punctuation rule added 2026-12-14;
  proper names restored 2026-12-14)
- **Date**: 2026-12-13
- **Scope**: every player-facing string: Svelte views and components,
  `upgrades.yaml`, `story-content.yaml`, Notes, toasts and modals. No code
  behaviour or save changes.

## Context

The operator had a capitalization standard for the UI. It was lost when the
repo's agent tooling moved off the old spec-kit setup (operator,
2026-12-13). The only trace left is commit `b806186` ("fix: lowercase
headings", 2025-11-04), which lowercased the view headings (`Adventure` →
`adventure`, `Statistics` → `statistics`, and so on). Since then, new UI has
followed whatever the author picked, so the game mixes three styles.

What the UI does today (survey, 2026-12-13):

| Kind                        | Today                                            | Examples                                                                                                 |
| --------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Card and section headings   | Mostly lowercase                                 | `color theme`, `export save`, `save details`, `danger zone`, `credits`                                   |
| …exceptions                 | Title Case                                       | Retreat's `Requirements`, `Rewards`; Meditation's `Completed Meditations`; `Level Up`                    |
| Modal titles                | Title Case                                       | `Confirm Hard Reset`, `Confirm Reset Settings`, `TomeClicker Demo Complete!`                             |
| Error headings              | Lowercase sentence                               | `your save could not be loaded`                                                                          |
| Nav page labels             | Lowercase                                        | `practice`, `settings`                                                                                   |
| Screen-reader page titles   | Title Case (visually hidden, `ViewLayout title`) | `Settings`, `Statistics`                                                                                 |
| Buttons                     | Mixed: Title Case and sentence case              | `Export Save`, `Select Save File`, `Hard Reset`, `Import from Text`; `Show tips again`, `Reset settings` |
| Field labels                | Sentence case with a colon                       | `Save version:`, `Storage key:`                                                                          |
| Upgrade names (YAML)        | Title Case                                       | `Click Power`, `Research Speed`, `Focus Flow`                                                            |
| Story chapter titles (YAML) | Title Case                                       | `Awakening`, `Adventure`                                                                                 |
| Body text, toasts, tooltips | Sentence case                                    | `Save exported and copied to clipboard!`                                                                 |
| The game's name             | Both                                             | `TomeClicker` (loading screen, modals); `tomeclicker` (About card heading)                               |

## Goals / Non-goals

- Goal: one written rule per kind of string, so new UI and agents get it
  right first time, and a single sweep that brings existing strings in line.
- Goal: the rule lives in this doc and is referenced from AGENTS.md
  Conventions, so it can't get lost with tooling again.
- Non-goal: rewording. This is case only; the story and tome text stay the
  operator's.
- Non-goal: code identifiers, commit messages, PR text and design docs.
  They keep normal capitalization, for a readable history (operator,
  2026-12-13). commitlint's `subject-case` rule still wants the first word
  of a commit subject lowercase (`feat(ui): show …`).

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
   Transit ("giant Penn Station sewer rat"), theme names (Prussian Blue)
   and the Tomes. The game's own name is the exception: `tomeclicker`,
   lowercase everywhere. The lowercase rule is mainly
   for headings and UI chrome. The About page's credits paragraphs keep
   normal capitalization throughout.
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

Applied in the source, never with CSS `text-transform`. Code identifiers,
ids, CSS and console or log text players never see are untouched. Messages
that come from libraries (zod's validation text) are left as they are.

## Alternatives considered

| Option                                 | Pros                        | Cons                                                                                              | Why not                               |
| -------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Title Case everywhere                  | Conventional for game UI    | Undoes `b806186`; heavy on small cards                                                            | Contradicts the operator's known rule |
| Sentence case everywhere               | Common web/app guidance     | Loses the lowercase look; proper names still need Title Case                                      | Same                                  |
| CSS `text-transform` instead of source | One switch, no string sweep | Hides the real text from search and screen readers; can't express exceptions such as proper names | Brittle                               |

## Rollout & verification

1. Done: the operator settled the rule (2026-12-13).
2. Done: one-line pointer in AGENTS.md § Conventions.
3. Done: one sweep PR: views, components, YAML names and titles, Notes, modals.
   Verify with Playwright screenshots of every page at 390px and 1440px,
   and `npm run validate`. Tests that assert on visible text change with it.
4. Done: punctuation sweep (2026-12-14): the Settings toasts and the reset
   warning lost their `!` and gained periods. Every UI ellipsis was already
   three dots.
5. Optional: a small lint check for `<h2>`/`<h3>` text with capitals, if
   regressions recur.

## Open questions

- Buttons, modal titles, stat names and abbreviations, Notes and story text
  are covered by the rule, and punctuation by its section above.
- Resolved (operator, 2026-12-14), the edges of the proper-names rule:
  - **the game's own name stays lowercase** everywhere: `tomeclicker`
  - **theme names are capitalized**: they are Bob Ross paint colours
    (Prussian Blue, Van Dyke Brown)
  - **the Tomes stay capitalized**
  - a proper name inside a heading is decided case by case, if it ever
    comes up
