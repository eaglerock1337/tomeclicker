---
name: debrief
description: Capture decisions and status changes from the current session into the repo's durable docs (ROADMAP, design docs, reference notes) and agent memory. Use at the end of a working session or after a huddle/design decision, or when the operator says "debrief" or "wrap up".
disable-model-invocation: true
---

# Debrief

Make sure nothing decided in this session lives only in the chat.

1. **Harvest.** List concrete outcomes from this session:
   - decisions made, with their reasons
   - status changes, e.g. done, blocked or deferred
   - balance targets or numbers the operator approved
   - new gotchas
   - changes to the workflow, agents, or skills

   Ignore discussion that didn't settle anything.

2. **Confirm.** Show the list to the operator in a few lines and fix anything they correct.
3. **Write.** Delegate the edits to `docy-boi` in Claude Code. In other tools, make them yourself.
   - `design/ROADMAP.md`: update status, add next steps. Keep the two
     section shapes (operator, 2026-12-13):
     - **Unfinished sections** are a checklist of the tasks left
       (`- [ ]`). Work already shipped in that section is summarized above
       the checklist, as below, instead of ticked boxes.
     - **Finished sections** become a short summary, like section 1: a
       heading with ✅ Done and only the release that finished it (one
       version, not a list), then one bold line per feature or change, each
       linking its design doc. No checkboxes, and keep it light: the detail
       lives in the design docs.
     - Group by milestone (e.g. everything Act I needs is one section), not
       by PR, and renumber the sections after merging or splitting them.
   - `design/decisions/*.md`: update `Status:` and the decision sections.
   - `design/reference/*.md`: add prior-art notes the session produced.
   - `AGENTS.md`: only when the workflow, agents, skills, or rules changed.
   - Agent or auto memory: only durable, non-obvious facts such as gotchas and preferences, never status.
4. **Report.** List the files changed. Suggest a Conventional Commit message, but do not commit unless asked.

Never put session state into `.claude/agents/*.md`. Agent definitions are stateless roles.
