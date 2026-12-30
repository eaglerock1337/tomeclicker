# 0032: One release per merged PR

- **Status**: Accepted (operator, 2026-12-30). Built and used on the first stack (0.73.0 to 0.76.0)
- **Date**: 2026-12-30
- **Scope**: `scripts/release.mjs`, the release, production and Pages workflows, `vite.config.js`

## Context

The operator wants to merge a whole GitHub stack at once and still get a version for each PR.
[GitHub lands a stack as one atomic operation](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests), and semantic-release makes one version per
run. It also refuses to run on a commit that `main` has moved past, so it can't be pointed at the PRs in between.

## Goals / Non-goals

- Goal: every merged PR with a releasable commit gets its own tag and GitHub release, on its own last commit.
- Goal: production deploys once, with the newest.
- Non-goal: changing which commit types release, or the numbers they give.

## Decision

**A script releases the PRs one by one, with semantic-release's own commit analyzer and release notes.**

- **Finding where a PR ends.** GitHub links a landed commit to its PR only for the last commit of a stacked PR (seen on #184), and
  a rebase changes every SHA. The script matches each merged PR's last commit by author date and title, which a rebase keeps. A
  squash merge is matched by GitHub's link.
- **A PR that releases nothing** (docs, CI) gets no version. Its commits belong to the next one.
- **All tags are pushed together or not at all**, so a failed run can be run again.
- **The GitHub releases are written from the tags**, for any recent tag without one, with a few tries. A run that fails there is made
  good by running it again, or by the next merge.
- **No release commits.** They can't be put between PRs that have already landed. So the git tag is the version, the notes are in
  GitHub Releases, and `CHANGELOG.md` and `package.json` stop at 0.72.1. It also means a release no longer leaves open PRs behind `main`.
- **Production** no longer starts from a pushed tag. The release job starts it for the newest one.

`npm run release:plan -- <branch>` prints what a branch would release, counting open PRs as if they had merged.

## Alternatives considered

- **A workflow that merges a stack one PR at a time**: keeps semantic-release as it was, but takes about 6 minutes per PR and can stop halfway.
- **semantic-release itself against a scratch copy of the repo**: gives the right versions (tried), but its links and its GitHub plugin
  need the real repo.

## Verification

- Dry runs: the open stack (#185, #186, #187, #189) gives 0.73.0 to 0.76.0. #182 and #184 give the versions they really got.
- Live, on that stack: four tags on the right commits, and only 0.76.0 sent to production. GitHub's API failed on the last
  release (HTTP 500), and a re-run would have left it missing, so the releases now come from the tags.
- To go back, revert the PR. The tags stay valid for semantic-release.
