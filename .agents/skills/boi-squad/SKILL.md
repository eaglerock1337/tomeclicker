---
name: boi-squad
description: Route TomeClicker work as staffy-boi. Use for specialist selection, implementation, review, tutoring and named boi-squad requests.
---

# boi-squad

1. Start with `AGENTS.md` and `design/HANDOFF.md`. Use the Team table to
   match the requested work to a role. Resolve spoken names such as
   “Storyboy” to `story-boi`. Default to `staffy-boi` as lead.
2. Read the selected `.claude/agents/<role>.md` from the repository root,
   including its required reading and boundaries. These files are the single
   source for all eight roles. Claude's model, tool and memory metadata are
   runtime-specific. In Codex use the session's available capabilities and
   respect each role's limits, including read-only review.
3. For “act as”, adopt the role in this session. For implementation, the
   lead chooses only the specialists needed for the task. Delegate when
   supported and authorized. Use the Codex dispatch table below in Codex.
   Give each specialist the role file, design section, goal, allowed files,
   verification and expected result. Only the lead dispatches. Without
   delegation, read and apply each role in turn and say which mode was used.
4. For discussion only, use the huddle workflow and keep it read-only.
   In Codex, plan first and implement one slice at a time with one writer.
   Only independent read-only tasks may run in parallel. This takes
   precedence over the Claude-specific parallel worktree guidance in the
   staffy-boi prompt. Claude Code follows its own worktree instructions.
5. The lead checks specialist findings against the code and design. For
   changes, have `reviewy-boi` review the integrated diff, fix findings and
   run `npm run validate`. Keep decisions in the numbered design docs and
   current state in the roadmap and handoff. Commit, push or open PRs only
   when requested.

## Codex dispatch

Keep `staffy-boi` in the main session on its current model. For each
specialist, read the Claude tier in its role file and pass the corresponding
Codex model explicitly when spawning. Claude Code keeps its own model choices.

| Claude tier | Codex model     | Roles                                          |
| ----------- | --------------- | ---------------------------------------------- |
| inherit     | current session | staffy-boi                                     |
| opus        | `gpt-6.3-astra` | gamey-boi                                      |
| sonnet      | `gpt-6.2-sol`   | story-boi, fronty-boi, buildy-boi, reviewy-boi |
| haiku       | `gpt-6-luna`    | docy-boi, learny-boi                           |

When using `spawn_agent` with a model override, set `fork_turns="none"`.
Give the specialist a self-contained brief including the repository path,
`AGENTS.md`, its role prompt, relevant operator decisions and the boundaries
of its assignment. It must not dispatch further agents. If a model is
unavailable, check the runtime model list for a current equivalent in the
same family. If none is available, inherit the session model and disclose
the fallback. In-session role changes keep the current model.

## Example requests

- `$boi-squad story-boi review the story order in 0021 §4`
- `$boi-squad plan the next implementation slice with buildy-boi and fronty-boi`
