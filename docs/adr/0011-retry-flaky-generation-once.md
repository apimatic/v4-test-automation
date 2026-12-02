# 0011. A portal generation that hits the CLI's known flaky crash is retried once

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

[0007](0007-no-retries.md) turned retries off for tests: a test that passes
on its second attempt is unstable, and a retry hides it.

Portal generation is not a test. It's the setup every test stands on, and the
CLI has a known crash that has nothing to do with the build under test: its
local prerender loses a connection to its own preview server, and one failed
fetch kills the whole build (`fetch failed` / `ECONNRESET`, apimatic-io#2276).
In December 2026 it hit about one run in two. It happens on a single build
with nothing else running, on CLI 2.3.0 and 2.3.1, and on builds with no
problem pages at all, so nothing on our side avoids it. Each hit failed a whole
job, and a scenario's tests with it, without any of them having run.

Generations also hang now and then, sometimes in several jobs at once. A
generation is stopped after 60s (`SCENARIO_TIMEOUT`); a normal one takes about
30s.

## Decision

A generation that fails with that crash, or hangs past the limit, is retried
once. Anything else the CLI does, such as refusing a build, fails straight
away, because it fails the same way every time. The rule lives in
`utils/generate-retry.ts`, and both `generateScenario()` and
`scripts/serve-portal.mts` (the workflow's generate steps) use it.

Every retry is visible:

- a `::warning` on the run's summary page in CI;
- a `generation retried` annotation on the test in the report;
- the failed attempt's `build.log` kept in `test-results/`.

Tests still never retry.

## Alternatives considered

- **No retry** — keeps 0007's rule absolute, but a CLI bug we've already
  reported fails about half the runs, and the tests behind it never run.
- **Retry any failed generation** — would also retry builds the CLI refuses,
  doubling the time to the same error.
- **Retry the CI job** — reruns every stage, not the one build that crashed,
  and the job is red until then.

## Consequences

- A run fails on a generation only when it crashed twice, or failed in a way
  that isn't the known flake.
- 0007's worry still applies: a green run that needed a retry can go unread.
  The warning on the summary page is the counter to that. If the warnings keep
  appearing, the crash rate is the CLI team's to fix, not ours to absorb.
- A crashed-then-retried generation costs about 30s more; a hang costs up to
  60s more.
- **Remove the retry when apimatic-io#2276 is fixed.** It's there for one bug.
