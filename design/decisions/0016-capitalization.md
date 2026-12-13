# 0016: Capitalization standard

- **Status**: Draft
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
- Non-goal: code identifiers, commit messages and design docs.

## Decision

**Pending the operator.** The rows below are the lead's strawman, built
from `b806186` (lowercase headings) and what most of the UI already does.
Every row is a question for `/ideate`.

| Kind                                                               | Strawman                                          | Why                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------- | -------------------------------------------------------------------- |
| Headings: cards, sections, modals                                  | lowercase                                         | The one rule known to be the operator's (`b806186`); most already do |
| Nav labels                                                         | lowercase                                         | Already true; matches headings                                       |
| Buttons                                                            | ?                                                 | The biggest split today; see open questions                          |
| Field labels, body, toasts, tooltips                               | Sentence case                                     | Already true almost everywhere                                       |
| In-world names: upgrades, stats, tomes, zones, items, story titles | Title Case                                        | They are proper names in the fiction, and read as such in body text  |
| The game's name                                                    | `TomeClicker`, everywhere, About heading included | A proper name, like the in-world names                               |
| Screen-reader titles                                               | Follow the visible heading rule                   | Not seen, but read aloud; keeps one rule                             |

## Alternatives considered

| Option                                 | Pros                        | Cons                                                                                              | Why not                               |
| -------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Title Case everywhere                  | Conventional for game UI    | Undoes `b806186`; heavy on small cards                                                            | Contradicts the operator's known rule |
| Sentence case everywhere               | Common web/app guidance     | Loses the lowercase look; proper names still need Title Case                                      | Same                                  |
| CSS `text-transform` instead of source | One switch, no string sweep | Hides the real text from search and screen readers; can't express exceptions such as proper names | Brittle                               |

## Rollout & verification

1. The operator settles the table (an `/ideate` round).
2. Add a one-line pointer in AGENTS.md § Conventions.
3. One sweep PR: views, components, YAML names and titles, Notes, modals.
   Verify with Playwright screenshots of every page at 390px and 1440px,
   and `npm run validate`. Tests that assert on visible text change with it.
4. Optional: a small lint check for `<h2>`/`<h3>` text with capitals, if
   regressions recur.

## Open questions

- Buttons: Title Case (`Export Save`), sentence case (`Export save`), or
  lowercase (`export save`, like the headings)?
- Modal titles: lowercase like card headings, or Title Case as dialogs?
- Stat names and abbreviations in UI text: `Strength` / `STR` in labels,
  `strength` in running text?
- Does the rule cover Notes and story text written in the character's voice,
  or only UI chrome?
- Was anything else in the lost standard (punctuation such as trailing `!`
  in toasts, or `…` vs `...`) worth restoring?
