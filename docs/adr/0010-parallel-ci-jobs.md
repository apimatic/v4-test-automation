# 0010. CI runs each stage as its own parallel job, with the CLI cached by exact version

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

`portal-tests.yml` ran every stage as a step of one job: about 30 minutes
(run 46601740547). The goal is under 15, and above all to see a failure
early — in that run the artifacts stage failed at minute 8, and the job only
went red at minute 30.

Where the time went: installing the CLI (`npm install -g`) took 3m43s; the
analytics suite ran three times, once per functional step (fixed separately,
`pnpm test:analytics`); the remaining stages took 4–5 minutes each, one after
another.

The workflow's purpose includes testing the newest CLI — a beta, or a range
like `2` — so nothing may serve an older CLI than the one asked for.

## Decision

Each stage is a job, and the jobs run side by side: Artifacts; Visual (with
the nav.json layouts); Functional as a matrix over the auth, petstore and
apimatic builds; Functional — analytics. Each uploads its own report and
failure output.

Every job starts with one composite action, `.github/actions/setup`. For a
published CLI it resolves `cli_version` to an exact version with `npm view` on every run, and
caches the installed CLI and http-server under that exact version. A new
release behind a range or tag gets a new key and a fresh install; only a
repeat of the same version is restored. A check after install fails the job
if the CLI on PATH isn't the version resolved. The cache is saved right after
install rather than at job end, because `actions/cache` saves only from a job
that succeeded.

## Alternatives considered

- **Keep one job; cache and dedupe only** — about 17 minutes, still over the
  target, and a failure still only shows at the end.
- **Install the CLI in every job, no cache** — simplest, about 10 minutes,
  but pays ~3.5 minutes of install per job on every run.
- **A setup job that installs once and hands the CLI to the others** —
  exactly one install per run, but every job waits ~4 minutes for it, which
  delays the early signal this is for.
- **More Playwright workers inside one job** — saves a little per stage but
  keeps one red-at-the-end job, and risks visual flakiness.

## Consequences

- Wall clock is the longest job plus setup, estimated 7–10 minutes; each
  stage's result shows as soon as it finishes, with its report downloadable.
- More runner minutes: setup (~1–2 minutes with caches) is paid per job.
- The first run on a new CLI version installs it in every job at once.
- The stage jobs live in one reusable workflow, `portal-stages.yml`, so the
  published-CLI and unreleased-CLI workflows can't drift apart.
- For a CLI built from source (`portal-tests-cli-dev.yml`, and the CLI repo's
  own `portal_tests.yml`), a version key doesn't apply. A "Build the CLI" job
  builds, packs and installs it once, and caches the installed build under its
  commit; the stage jobs need it, restore exactly that build, and fail if it's
  missing. That puts the build (~3 min) before the stages, but the install
  happens once instead of once per job.
- **Revisit** when a single job passes ~10 minutes: shard that stage
  (`--shard`) rather than growing the job.
