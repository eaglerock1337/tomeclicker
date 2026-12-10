---
name: second-opinion
description: Ask a different LLM (Codex CLI) for an independent read-only review of the current diff or a given file such as a design doc, then compare it with your own view. Use when the operator says "second opinion", "ask codex", or before high-risk changes (save format, balance overhauls, prestige math).
argument-hint: '[path | --base <branch>]'
disable-model-invocation: true
---

# Second opinion (Codex)

Target: `$ARGUMENTS` (default: uncommitted changes plus the current branch vs `main`).

If you _are_ Codex, skip this skill and tell the operator to run it from Claude.

Codex reads `AGENTS.md` on its own, so do not restate the repo rules.

1. **Diff review**:
   - uncommitted changes: `codex exec review --uncommitted`
   - branch: `codex exec review --base main`
2. **File review** (design doc, balance YAML):
   `codex exec --sandbox read-only "Review <path> critically as a senior game designer and engineer. Check it against AGENTS.md and design/OUTLINE.md. List risks, wrong assumptions, missing alternatives and simpler options, most severe first, one line each."`

Run the command with a generous timeout (up to 10 min). Codex is `~/.local/bin/codex`.

Then report back to the operator:

- **Agree**: points where Codex matches your view.
- **New**: valid points Codex raised that you had missed. Verify each against the code before you repeat it.
- **Disagree**: points you think are wrong, each with your reason.
- **Action**: what you recommend changing, if anything.

Never apply Codex's suggestions without the operator's go-ahead.
