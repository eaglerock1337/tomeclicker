# Inbox: the operator's inputs

Files here are for the operator to fill in, in his own words and at his own
pace. **Nothing in the game reads them**: no tests, no loader, no linter or
formatter, so editing them can never break `npm run validate`. Staffy-boi
copies what he writes into the real data files (`src/lib/config/*.yaml`)
and design docs, and asks before treating anything as final (AGENTS.md hard
rule 4).

**The story inbox page** (2026-12-29) gathers these requests, and others from the design docs, in one
form he can fill in on any device: [story inbox](https://claude.ai/artifact/8vsph3fuaEMdr6cu3Bb47m), private to him.
Agents read his answers from its database (collection `answers`, one document a field:
`text`, and `done` once he ticks "finished"). Check there as well as in the files below.
A blank name or line means he keeps the current text.

| File                                   | For                                     | Status       |
| -------------------------------------- | --------------------------------------- | ------------ |
| [0004-notes.yaml](0004-notes.yaml)     | Help pages to write, with fact lists    | Waiting      |
| [0007-zone-2-stories.md](0007-zone-2-stories.md) | Zone 2's 7 enemy stories, with Zone 1's for length | Done, in `zones.yaml` |
| [0024-arsenal.yaml](0024-arsenal.yaml) | Items per zone and the open 0024 values | Waiting      |

Leave a field blank or write `?` if you are unsure. A comment (`# ...`) is
fine anywhere. In an item's description, `*word*` shows in italics. Free text is fine too; it does not have to be valid YAML.
