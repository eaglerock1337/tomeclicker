---
name: ideate
description: Refine a draft (design doc, spec section, gap list) through rounds of quick multiple-choice questions to the operator, folding each round's answers back into the draft. Use when the operator says "ideate", "quiz me", "ask me questions about this draft", or wants to firm up decisions in short idle moments.
argument-hint: '<path to draft | topic> [--count N]'
disable-model-invocation: true
---

# Ideate

Firm up the decisions in `$ARGUMENTS` with rounds of easy questions. The
operator answers in spare moments; you do the reading and the writing.

1. **Load the draft.** Open the named file (a design doc in
   `design/decisions/`, a section of one, or a gap list such as one written
   by `gamey-boi`). If only a topic is given, find the doc it belongs to and
   confirm it in one line. Read what the draft depends on (ROADMAP, related
   design docs, the code it describes) so the questions are grounded.
2. **Pick the questions.** List the open decisions: vague wording, missing
   numbers, TODOs, contradictions with other docs, and choices the draft
   assumes without saying so. Take the 5–10 (or `--count N`) that most block
   the next step. A gap list with ids (e.g. `ADV-01`) is asked in its own
   order, skipping ones already answered.
3. **Ask.** Use the AskUserQuestion tool, at most 4 questions per call (the
   tool's limit), so a round is 2–3 calls. AGENTS.md § Workflow says when a
   fill-in page or a file replaces it. Each question:
   - stands on its own: a short context clause with a doc § citation, since
     the dialog may hide earlier text;
   - has 2–4 concrete options, the recommended one first and marked
     "(Recommended)", each with a one-line consequence;
   - leaves fill-in to the built-in "Other" choice (don't add your own).
     Balance options give their numbers and the derivation in the description.
     Story, tome and tier questions offer directions, never final text (hard
     rule 4). Without that tool (e.g. Codex), ask them as a numbered list in
     chat with lettered options.
4. **Fold in the answers.** Edit the draft: write each decision in place,
   marked "(operator, YYYY-MM-DD)", and drop or rewrite text it supersedes.
   An "Other" answer that is unclear gets a follow-up question next round,
   not a guess. Record skipped questions as still open.
5. **Report the round** in a few lines: decisions recorded, questions left,
   and anything an answer contradicted elsewhere (name the doc §; don't edit
   other docs unasked).
6. **Next?** Ask one question: another round, commit and stop, or stop
   without committing. Commit only the draft (and its ROADMAP or index line
   if a status changed), as `docs(<area>): …`, after `npm run validate`.

The operator's answers are decisions on the questions asked, not approval
for anything else. Keep rounds short: fewer, sharper questions beat
exhaustive ones.
