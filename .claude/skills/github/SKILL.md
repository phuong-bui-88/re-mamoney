---
name: github
description: >-
  Fix the review recommendations on a GitHub pull request. Fetches reviews,
  inline comments, issue comments, and failing CI checks for a PR URL, checks
  out the PR head branch, applies the recommended fixes in the working tree,
  verifies, and reports — leaving changes uncommitted.
argument-hint: "<pr-url>"
license: MIT
compatibility: claude, devin, opencode
metadata:
  category: workflow
allowed-tools:
  - read
  - grep
  - glob
  - exec
  - edit
  - write
---

# GitHub PR review fixer

Usage: `/github <pr-url>` — e.g. `/github https://github.com/phuong-bui-88/re-mamoney/pull/5`

Also accept `owner/repo#N` or a bare PR number (resolve the repo with
`gh repo view --json nameWithOwner`).

**Scope: code fixes only. Do NOT commit, push, or reply to GitHub comments.**
Leave all changes uncommitted in the working tree for the user to review.

## Step 1 — Resolve the PR and check out its branch

```bash
gh pr view <pr-url> --json number,headRefName,headRepositoryOwner,state,isCrossRepository,url
```

- If the PR is merged/closed, say so and stop unless the user says otherwise.
- `git status` first: if the working tree has uncommitted changes that would be
  overwritten by the checkout, stop and ask the user.
- `git fetch origin <headRefName>` then `git checkout <headRefName>`
  (create a local tracking branch if needed: `git checkout -b <headRefName> origin/<headRefName>`
  or `git checkout --track origin/<headRefName>`).
- For cross-repository PRs (`isCrossRepository: true`), fetch the head repo
  instead: `git fetch https://github.com/<headRepositoryOwner.login>/<headRepoName>.git <headRefName>`
  and check out `FETCH_HEAD` into a local branch.

## Step 2 — Collect every recommendation

All read-only `gh` calls. Combine results into one list:

```bash
# Formal reviews (CHANGES_REQUESTED / COMMENTED bodies)
gh api repos/{owner}/{repo}/pulls/{n}/reviews \
  --jq '.[] | {user: .user.login, state, body, submitted_at}'

# Inline review comments (path + line + diff hunk)
gh api repos/{owner}/{repo}/pulls/{n}/comments \
  --jq '.[] | {user: .user.login, path, line, original_line, body, in_reply_to_id}'

# Issue-level comments (Codecov, CodeRabbit, humans)
gh pr view {n} --repo {owner}/{repo} --json comments \
  --jq '.comments[] | {author: .author.login, body}'

# Failing CI checks
gh pr checks {n} --repo {owner}/{repo}
```

Triage guidance:

- **Actionable**: human review bodies, inline comments with a concrete ask,
  Codecov "missing coverage" file lists, CodeRabbit findings, failing checks.
- **Noise — skip but note**: Vercel/deploy bot tables, CodeRabbit "trigger
  review"/tips boilerplate, emoji/status comments, comments already addressed
  by later commits (check `git log` on the file before fixing).
- Inline comments may point at stale diff lines — map `path` + `line` to the
  *current* file content; if the referenced code no longer exists, mark it
  "already addressed" instead of guessing.

## Step 3 — Triage table, then fix

Present a table before editing:

| # | Source | Location | Recommendation | Plan |
|---|--------|----------|----------------|------|
| 1 | review @user | src/foo.ts:42 | "extract this helper" | extract + update callers |
| 2 | codecov | src/bar.ts | 2 uncovered lines | add tests |

Ask the user before skipping anything ambiguous (conflicting reviewers,
product decisions, comments that contradict the code's intent).

Apply fixes following repo conventions (AGENTS.md: `@/` path aliases, theme
tokens in `src/theme/`, shared styles in `src/styles/`, existing test
patterns). For test gaps, write real Jest tests — don't game coverage.

## Step 4 — Verify

```bash
npm run type-check && npm test -- --no-coverage && npm run lint && npm run format:check
```

- Fix any failures your changes introduced (pre-existing failures: note them,
  don't fix unrelated breakage unless asked).
- If the change touches UI or behavior, also run `./scripts/reload-app.sh` and
  follow the repo's `verify` + `drawing-and-test` rituals per AGENTS.md.

## Step 5 — Report

End with a table: recommendation → file → what changed (or why skipped), the
verification results, and an explicit note that **all changes are
uncommitted** — the user will commit/push/reply themselves.
