# 0001. One `src` per build; tests derive what they need through scenarios

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Testing `portal.analytics` and `portal.scripts` (CLI 2.3.0) needed a portal
with GA4, consent mode and six fixture scripts configured. The QA handoff
for the feature proposed a new committed build,
`test-builds/analytics/`, copied from petstore.

That copy would have duplicated nearly all of petstore — spec, guides,
components, images — to add a handful of files and two `apimatic.json` blocks,
and it would drift as petstore changes.

The v3 suite (ui-test-automation) keeps one prebuilt portal per concern and
changes settings by editing the served `portal.js` at runtime. v4 can't do
that: `apimatic.json` is built into the bundle, so every config change is a
generation (~35s).

## Decision

Each build under `test-builds/` is one `src`. A test that needs something
different applies its changes to a temp copy with `generateScenario()` and
tests that. Coverage for a new feature derives from an existing build; a new
build is added only when it needs a different API or spec (as `auth` does for
the API Tester's operations), not different settings.

The analytics suites are petstore plus `analyticsScenario()`
(`utils/analytics.ts`).

## Alternatives considered

- **A committed build per feature** (`test-builds/analytics/`) — simpler to
  serve and one generation, but duplicates the base build and drifts from it.
- **One prebuilt portal per concern, edited at runtime** (the v3 approach) —
  not possible in v4, where config is fixed at generation.

## Consequences

- One source of truth: a fix to petstore reaches every suite derived from it.
- A change to petstore can break a derived suite — renaming the "Guides" tab
  or removing `findPetsByStatus` fails analytics tests. That's intended, but
  the failure can look unrelated at first.
- More generations per run (see [0003](0003-one-generation-per-describe.md)).
- **Revisit** if e2e on push passes 15 minutes: parallelise first (workers or
  shards), before reconsidering this.
