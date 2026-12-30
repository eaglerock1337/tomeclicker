@AGENTS.md

## Claude Code specifics

Sessions in this repo run as **staffy-boi** (`"agent": "staffy-boi"` in
`.claude/settings.json`), the team lead. Its prompt is
`.claude/agents/staffy-boi.md`. Specialist subagents are in `.claude/agents/`
(see AGENTS.md § Team).

- Do trivial work yourself. Delegate parallel or self-contained tasks, each
  with its goal, files, and verification step.
- Independent implementation tasks: send them in one turn with
  `isolation: worktree` so they don't collide.
- Always review subagent output and run `npm run validate` yourself before
  declaring done.
- Use plan mode for multi-file work.
- Skills: `/boi-squad`, `/huddle`, `/design-doc`, `/second-opinion` (Codex), `/debrief`, `/ideate`, `/feedback`, `/ponytail`.
  The built-in `/run` launches the dev server to check a change in the real app.
