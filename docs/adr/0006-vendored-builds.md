# 0006. Builds are vendored into this repo, and nothing resolves outside it

- **Status:** Accepted
- **Date:** 2026-09-09 (recorded 2026-12-01)

## Context

The builds the suites generate portals from started as copies of builds kept
in the portal repo (`apps/docs/test-specs/customer-build/`). Pointing at those
directly would mean a failing test could be caused by someone on the portal
team editing a build, not by the generator changing.

The earlier V2 setup also needed a checkout of the portal app (`.portal/`,
`pnpm setup:portal`) to run anything. v4 portals are a static bundle, so
`apimatic portal generate` plus `http-server` is the whole toolchain.

## Decision

Every build lives under `test-builds/<name>/src/`, committed here. The tests
own their inputs: generated output, baselines and fixtures all resolve inside
the repo, and no path to anything outside it is required. Refreshing a build
from upstream is a deliberate change, committed together with the baselines it
moves.

## Alternatives considered

- **Read builds from the portal repo** — always current, but a failure no
  longer says which side changed, and the suite can't run on its own.
- **A git submodule pinned to a commit** — reproducible, but adds a second repo
  to clone and update for every run and every contributor.

## Consequences

- A failure means the generator or the CLI changed, never the input.
- The suite runs from a fresh clone with only the CLI and http-server
  installed.
- Builds are duplicated from upstream and refreshed by hand; watch their size.
- See [0001](0001-one-src-scenarios-derive.md) for how variations of a build
  are made without vendoring more of them.
