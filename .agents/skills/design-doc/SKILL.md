---
name: design-doc
description: Start or continue a design doc in design/decisions/ for a new mechanic, new tech, or an architectural decision. Use when the operator wants to add or rework a game system, adopt a library, change architecture, or says "design doc".
argument-hint: '<slug | NNNN>'
disable-model-invocation: true
---

# Design doc

Target: `$ARGUMENTS`.

1. **Locate or create.** If `design/decisions/NNNN-*.md` matching the argument
   exists, open it and continue. Otherwise take the next free 4-digit number,
   copy `design/decisions/TEMPLATE.md` to `design/decisions/NNNN-<slug>.md`, set
   `Status: Draft` and today's date, and add it to the index in
   `design/decisions/README.md`.
2. **Context first.** Read the relevant code, `design/OUTLINE.md`, the ROADMAP
   entry, and any accepted docs this one touches. Fill Context and
   Goals/Non-goals, then confirm them with the operator before going further.
3. **Prior art.** For game mechanics, check `design/reference/` and say how
   comparable games (Antimatter Dimensions, Grimoire, others) handle it.
4. **Options.** Give 2–4 real alternatives. For a mechanic, have `gamey-boi`
   state each option's pacing (time to milestone under explicit player
   models). For tech, cite upstream docs and weigh fit, cost, and lock-in. Ask
   the operator about genuine trade-offs rather than guessing.
5. **Decision + rollout.** Record the chosen option and why the others lost,
   then the rollout: config/data changes, save migration (if any), tests, and
   how to playtest it on the Pages preview.
6. **Optionally** run `/second-opinion design/decisions/NNNN-<slug>.md` or `/huddle`.
7. When the operator accepts, set `Status: Accepted` and update ROADMAP.

Keep it as short as the decision allows. A design doc records a decision; it
is not a task tracker.
