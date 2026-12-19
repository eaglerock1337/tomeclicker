# 0001: Agent workflow and docs layout

- **Status**: Implemented (2026-12-10)
- **Date**: 2026-12-10
- **Scope**: `.claude/`, `.agents/`, `AGENTS.md`, `CLAUDE.md`, `design/`

## Context

The 2025 setup had 11 agents, 6 long ceremony commands (~2.2k lines), and ~9k
lines of session write-ups under `design/`. Project status was copied into
agent prompts and `CLAUDE.md`, and it drifted: `CLAUDE.md` still said story
mode was deferred after it shipped in 0.3.0. The same fix was applied in
nix-config in 2026 (AGENTS.md canonical, lean roster, skills, design docs).

## Goals / Non-goals

- Goal: one canonical context file any agent reads (`AGENTS.md`); status in
  exactly one place (`design/ROADMAP.md`).
- Goal: a small roster with clear routing descriptions, least-privilege tools,
  and models matched to each role.
- Goal: decisions recorded as short design docs, not session transcripts.
- Non-goal: changing game code or CI.

## Decision

- `AGENTS.md` is canonical. `CLAUDE.md` imports it and adds Claude-specific notes.
- The `.claude/settings.json` `agent` setting makes **staffy-boi** the main thread.
- Codex starts the main session as staffy-boi through `AGENTS.md`.
  The lead inherits the session model and selects specialists by task.
  The [dispatch table](../../.agents/skills/boi-squad/SKILL.md#codex-dispatch)
  maps Opus to Astra, Sonnet to Sol and Haiku to Luna. Exact Codex IDs
  live in that table so a model refresh requires one edit.
- Roster and Claude model tiers:
  - staffy-boi `inherit`: the lead uses the session's model.
  - gamey-boi `opus`: balance is multi-step math where mistakes are expensive.
  - story-boi, fronty-boi, buildy-boi, reviewy-boi `sonnet`: scoped implementation and review.
  - docy-boi, learny-boi `haiku`: recording decisions and tutoring.
- Retired to `design/archive/agents/`:
  - designy-boi and sre-boi → staffy-boi.
  - testy-boi → buildy-boi writes tests, reviewy-boi checks coverage.
  - secury-boi → reviewy-boi's light security pass.
  - backy-boi → paused until a cloud-save design doc is accepted.
- Agent definitions follow the Claude Code subagent guidance: focused
  responsibility, a description that singles out one agent, and only the tools
  the role needs. Subagents get no `Agent` tool, so all dispatch goes through
  the lead. Agent prompts hold no project state.
- **boi-squad (2026-12-19).** Codex and Claude Code share a
  [role selection skill](../../.agents/skills/boi-squad/SKILL.md). Reuse the
  same role prompts for specialist agents and for sequential work in a
  single session. This keeps the roster and its boundaries in one place.
- Commands become skills in `.agents/skills/` (symlinked to `.claude/skills/`
  so Codex and Claude share them): `huddle` (absorbs `/scrum` and `/1:1`),
  `design-doc`, `debrief`, `second-opinion`. Plan mode replaces `/thinky-time`,
  and the built-in `/run` replaces `/demo`.
- Docs layout. `docs/` is GitHub Pages output, so documentation lives in `design/`:
  - `OUTLINE.md` (vision) and `STORY.md` stay where they are.
  - `ROADMAP.md` is the status doc.
  - `decisions/` holds design docs; `reference/` prior-art notes; `archive/` everything superseded.
  - The tome and tier YAML stays in place (the operator was editing it on a branch).

Rejected: keeping the 11-agent roster (overlapping roles and stale prompt state
caused the drift); a single agent (loses parallelism and model tiering); moving
docs to `docs/` (collides with the Pages build output).

## Open questions

- None.
