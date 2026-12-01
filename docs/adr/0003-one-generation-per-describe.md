# 0003. One generation per describe, not a shared portal

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Under [0001](0001-one-src-scenarios-derive.md) a browser suite generates its
own portal. The analytics suite has six spec files; five use the same base
scenario and three need a variant each.

Generating once per describe means 8 generations per run (~35s each locally,
slower on a cold Windows runner) — about 5–6 minutes for the suite. A
worker-scoped Playwright fixture could generate the base once per worker
instead.

## Decision

Each `test.describe` that needs a portal generates, serves and stops its own,
in `beforeAll`/`afterAll` — the nav.json suite's `scenario()` and
`analyticsPortal()` both work this way. Tests inside one describe share its
portal. The `beforeAll` sets its own timeout (300s), since a hook shares the
test timeout and a cold generation can exceed 120s.

## Alternatives considered

- **Worker-scoped fixture for the shared base** — about 4 fewer generations
  now, but a new pattern, couples files to one shared portal, and needs a
  second port per worker: `serveDir()` gives a worker one port, and a variant
  couldn't be served while the base stays up.

## Consequences

- Spec files are independent: raising `workers` or sharding across runners
  splits them with no code change.
- Slower on one worker than sharing would be.
- **Revisit** if runtime hurts before parallelising: first merge files that use
  the same scenario into fewer describes, which keeps this pattern.
