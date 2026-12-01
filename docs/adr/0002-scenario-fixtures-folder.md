# 0002. Scenario fixtures live in `fixtures/<feature>/`, laid out like `src/`

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Following [0001](0001-one-src-scenarios-derive.md), the analytics scenario adds
files to a copy of petstore: six fixture scripts, `versions.json` and two
Markdown pages. They need a home in the repo — vendored, so nothing points
outside it — and both the artifacts and the functional suites use them.

Small text, like the nav.json suite's pages, is already written inline in
`utils/nav.ts`. Scripts of 20–50 lines aren't readable that way.

## Decision

Files a scenario adds go in `fixtures/<feature>/`, mirroring `src/`: a file at
`fixtures/analytics/static/js/qa-recorder.js` lands at
`src/static/js/qa-recorder.js` in the copy. The scenario function reads the
folder and adds every file as-is. Short generated content (a one-line page, a
nav.json) can stay inline.

`fixtures/**` is pinned to LF in `.gitattributes`, as `test-builds/**` is,
because it becomes build input.

## Alternatives considered

- **Under `tests/functional/<feature>/fixtures/`** — puts them beside their
  main user, but the artifacts suite would import from the functional folder.
- **Inline strings in TypeScript** — no separate files, but unreadable and
  uneditable for real scripts.
- **Inside the build's `src/`** — they'd be part of every portal generated
  from it, and the build would no longer be the plain base.

## Consequences

- Where a file lands is obvious from where it sits; no mapping to maintain.
- Adding a fixture is dropping a file in the folder — it's picked up without a
  code change, so a stray file is picked up too.
