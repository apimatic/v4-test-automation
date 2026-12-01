# 0004. Tests for a new CLI feature skip on older CLIs

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

CI pins the CLI (`APIMATIC_CLI_VERSION`, `2.0.0-beta.8` at the time) so a new
release can't silently move every baseline. `portal.analytics` and
`portal.scripts` need 2.3.0; on the pinned CLI the build is refused, so the
new suites would fail every push and PR run until the pin is bumped. Bumping
the pin is its own decision, since it can move visual baselines.

The CLI isn't always the pinned one, though: a manual run of
`portal-tests.yml` can pass any released version as `cli_version`, and
`portal-tests-cli-dev.yml` builds the CLI from source, which reports
`0.0.0-semantically-released` rather than a real version.

## Decision

A suite for a feature newer than some CLIs skips, with the reason, when the
installed CLI is older: `test.skip(!cliAtLeast("2.3.0"), "…")`.
`cliAtLeast()` (`utils/scenario.ts`) reads `apimatic --version` once. A
prerelease of the version (`2.3.0-beta.2`) counts as older, as semver orders
it. A source build (`0.0.0-semantically-released`) counts as newer than every
release, since it's the unreleased CLI.

## Alternatives considered

- **Let them fail until the pin moves** — keeps CI red for a known reason and
  hides real failures behind it.
- **Bump the pin with the feature** — couples a test addition to re-baselining
  every visual snapshot.
- **Gate on an environment variable** — needs remembering to set, and says
  nothing about why.

## Consequences

- Push and PR runs stay green and report the suites as skipped, with the
  reason.
- The suites already run in CI where the CLI is new enough: a manual run with
  `cli_version` set to 2.3.0 or later, and every unreleased-CLI run.
- On push and PR they don't run until the pin is bumped — a skip is easy to
  stop noticing. Bump the pin deliberately and check the skips disappear.
