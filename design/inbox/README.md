# Inbox: the operator's inputs

What only the operator can write or decide, in his own words and at his own pace.

## The inbox page

**[Open the inbox](https://claude.ai/artifact/8vsph3fuaEMdr6cu3Bb47m)** (private to him). It works on a phone and saves as he types.

- **Roadmap** is a short copy of [ROADMAP.md](../ROADMAP.md): what is left, whose turn it is, and boxes to mark what matters most.
- **Pink stops** are what he owes before 0.100.0: five help pages, and his playtest notes.
- **The 0.100 stop** is the last check before the release, the judgment calls to make as it goes out, and a debrief afterwards.
- **Blue stops** come after it: more help pages, names and lines, decisions, journal moments, zone 3 and loose ideas.

**For agents**

- Read the answers from the page's database: collection `answers`, one document a field, with `text`, and `done` once he ticks "finished".
  A blank name or line means he keeps the current text.
- Roadmap marks are the documents whose id starts with `road-`. `text` is his note. `done` means "done" on his own items before 0.100.0,
  and "matters to me" on everything after it. A mark is a wish, not an approval: ask before changing the plan.
- The final checklist's ticks are the documents whose id starts with `gate-`. `gate-go` means "ready to share". He still merges the release.
- When the roadmap changes, update the page's copy too. When an answer is in the game, take its field off the page.
  Never reuse a field id for something else: his old text would show up in it.

## The files

The same requests, for a computer. **Nothing in the game reads them**: no tests, no loader, no linter or formatter, so editing them can
never break `npm run validate`. Staffy-boi copies what he writes into the real data files (`src/lib/config/*.yaml`,
`src/lib/data/*.yaml`) and design docs, and asks before treating anything as final (AGENTS.md hard rule 4).

| File                                   | For                                                        | Status                            |
| -------------------------------------- | ---------------------------------------------------------- | --------------------------------- |
| [0004-notes.yaml](0004-notes.yaml)     | Help pages to write, in a suggested order, with fact lists | Waiting, the first five before 0.100.0 |
| [0024-arsenal.yaml](0024-arsenal.yaml) | Items per zone and the open 0024 values                    | Zones 1 and 2 done, the rest later |

Zone 2's stories are finished and in `zones.yaml`. Their file is in the [archive](../archive/0007-zone-2-stories.md).

Leave a field blank or write `?` if you are unsure. A comment (`# ...`) is fine anywhere. In an item's description, `*word*` shows in
italics. Free text is fine too; it does not have to be valid YAML.
