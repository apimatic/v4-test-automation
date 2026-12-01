# 0007. No retries, in any project or environment

- **Status:** Accepted
- **Date:** 2026-09-10 (recorded 2026-12-01)

## Context

Retries were on in CI, as Playwright's templates suggest. They had been
covering cold-compile flakiness from a dev server; once the portal was served
as a prerendered static build, that cause was gone.

A visual test that passes only on a second attempt is a snapshot that's
unstable, which is exactly what the visual suite exists to surface.

## Decision

`retries: 0` in `playwright.config.ts`, for every project, locally and in CI.
A flaky test is fixed at its cause: a missing wait, a churning region added to
`dynamicRegions()` with a comment, or a locator that isn't stable. Tolerances
aren't widened to hide it either.

## Alternatives considered

- **Retries in CI only** — fewer red runs, but the instability is reported as
  a pass, and nobody looks at a "flaky" label for long.
- **Retries with a flaky-test report** — keeps the signal in theory; in
  practice a green build is what gets read.

## Consequences

- A red run always means something failed on its one attempt, and its failure
  output (diff images, trace) is from that attempt.
- More red runs while a new test is being stabilised — which is why the
  checklist in CLAUDE.md asks for a second run before committing.
