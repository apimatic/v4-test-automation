# Architecture Decision Records

Why this repo is built the way it is. Each record captures one decision: the
situation, what was chosen, what was turned down, and what it costs.

The README says how things work and CLAUDE.md says how to write tests. These
records say **why**, so a later change can keep the reason or overturn it on
purpose.

## Rules

- **One decision per file**, numbered in order: `0006-short-title.md`. Start
  from [template.md](template.md).
- **Write one when a choice has a real alternative** that someone might later
  pick without knowing it was already considered. Don't write one for how-to
  steps or test cases.
- **Don't rewrite an accepted record.** To change a decision, add a new record
  that supersedes it, and set the old one's status to
  `Superseded by [0007](0007-….md)`. Fixing a typo or a broken link is fine.
- **Keep it short** — a page at most. Link to code, issues and docs rather
  than repeating them.

## Index

| # | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-one-src-scenarios-derive.md) | One `src` per build; tests derive what they need through scenarios | Accepted | 2026-12-01 |
| [0002](0002-scenario-fixtures-folder.md) | Scenario fixtures live in `fixtures/<feature>/`, laid out like `src/` | Accepted | 2026-12-01 |
| [0003](0003-one-generation-per-describe.md) | One generation per describe, not a shared portal | Accepted | 2026-12-01 |
| [0004](0004-skip-on-older-cli.md) | Tests for a new CLI feature skip on older CLIs | Accepted | 2026-12-01 |
| [0005](0005-no-real-tracking-traffic.md) | Browser tests send no real analytics traffic | Accepted | 2026-12-01 |
| [0006](0006-vendored-builds.md) | Builds are vendored into this repo, and nothing resolves outside it | Accepted | 2026-09-09 |
| [0007](0007-no-retries.md) | No retries, in any project or environment | Accepted | 2026-09-10 |
| [0008](0008-pinned-cli-in-ci.md) | CI pins the APIMatic CLI version | Accepted | 2026-09-30 |
| [0009](0009-known-defects-test-fail.md) | Known defects were marked `test.fail()` | No longer in use | 2026-09-30 |
| [0010](0010-parallel-ci-jobs.md) | CI runs each stage as its own parallel job, with the CLI cached by exact version | Accepted | 2026-12-01 |
| [0011](0011-retry-flaky-generation-once.md) | A portal generation that hits the CLI's known flaky crash is retried once | Accepted | 2026-12-02 |

Records 0006–0009 were written after the fact, from commit messages and code
comments; their date is when the decision was made.
