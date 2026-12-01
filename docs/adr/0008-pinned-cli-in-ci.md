# 0008. CI pins the APIMatic CLI version

- **Status:** Accepted
- **Date:** 2026-09-30 (recorded 2026-12-01)

## Context

Every suite runs on output the CLI generates. A new CLI release can change
that output — markup, generated pages, file layout — and move every visual
baseline at once, on a push that changed nothing in this repo.

## Decision

The workflow installs a fixed version, `APIMATIC_CLI_VERSION` in
`.github/workflows/portal-tests.yml`. (Since 2026-12-01 it is the
`cli-version` default in that file's call to `portal-stages.yml`; see
[0010](0010-parallel-ci-jobs.md).) Moving it is a deliberate change: try
the new version first through the `cli_version` input on a manual run, then
bump the pin and re-baseline in one commit, so the diff shows why pixels
moved.

## Alternatives considered

- **Always install the latest** — catches CLI regressions on the day they
  ship, but any release can turn every run red at once with no change here to
  explain it.

## Consequences

- A red run on push is caused by a change in this repo, not by a release.
- CLI regressions surface only when someone bumps the pin; until then, new
  CLI features can't be tested in CI
  (see [0004](0004-skip-on-older-cli.md)).
- The pin needs an owner and a habit of bumping it, or it falls far behind.
