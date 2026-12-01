# 0009. Known defects were marked `test.fail()`

- **Status:** No longer in use (since 2026-09-30) — no superseding record yet
- **Date:** 2026-09-30 (recorded 2026-12-01)

## Context

The artifacts suite found that declared SDK versions didn't reach the package
manifests: `apimatic.json` declared 2.4.0, 1.0.3 and 3.1.2, and the archives
shipped 1.0.26, 1.0.26 and no `<Version>` at all. The check was right to fail,
but a red CI for one known defect would hide every other failure.

## Decision (as made)

Mark the check `test.fail()` rather than delete or loosen it. It keeps
reporting the mismatch, CI stays green, and Playwright flags the test the
moment it starts passing, so the marker can't outlive the fix unnoticed.

## What happened

The check was removed the same day as invalid ("chore: remove invalid test",
60ae830), so `test.fail()` has no users. The README's "Known issues" section
kept describing it until 2026-12-01.

A later known failure, the "View source points at the declared branch" check,
was switched off with `test.skip` instead ("chore: skip failing test",
2026-11-18). Unlike `test.fail()`, a skipped test doesn't report when the
defect is fixed. That choice isn't recorded; if it's the practice now, write it
as a new record that supersedes this one, with its reason.
