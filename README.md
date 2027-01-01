# v4 Test Automation

Test automation for **APIMatic v4 portals** — the static documentation portals
produced by `apimatic portal generate`.

The repo is structured around the order things happen: portals are generated
from a build and checked against what the build declared, and only then is the
portal served and tested in a browser.

## The pipeline

```
test-builds/petstore/src/         the build: apimatic.json, content/, spec/, static/
        │
        ├──▶ 1. ARTIFACTS   per scenario: copy src/ to a temp folder, change it,
        │                   generate, compare produced vs declared
        │                   filesystem only — no browser, no server
        │
        │  apimatic portal generate --input test-builds/petstore
        ▼
test-builds/petstore/portal/      the generated portal (gitignored)
        │
        │  http-server -c-1 --cors
        ▼
   http://127.0.0.1:8080
        │
        ├──▶ 2. VISUAL      how it looks, against committed baselines
        └──▶ 3. FUNCTIONAL  what it does — runs against the auth build, whose
                            playground calls the API Tester on :3000
```

Each stage catches something the next one can't. Artifacts catch a portal built
wrong — an SDK missing, a declared version that never reached the manifest.
Visual catches one that renders wrong. Functional catches one that renders fine
and behaves wrong.

## Setup

Needs the **APIMatic CLI** and **http-server** on your PATH, plus Node and pnpm.

```bash
npm install -g @apimatic/cli http-server
pnpm install
pnpm exec playwright install chromium
```

Everything else resolves inside this repo — there is nothing to clone, pin or
configure.

`.env` — all optional:

| Variable | What it does |
|---|---|
| `PORTAL` | Which build to test — a key in `config/portals.ts`. Defaults to `petstore`. |
| `PORTAL_PORT` | Port for http-server. Defaults to `8080`. |
| `PORTAL_BASE_URL` | Test a portal that's already hosted. Skips generate and serve entirely. |

## Running

```bash
pnpm portal:generate     # apimatic portal generate, nothing else
pnpm portal:serve        # generate, then serve on :8080

pnpm test                # all three projects
pnpm test:artifacts      # stage 1 — generates its own portals, no server
pnpm test:visual         # stage 2
PORTAL=auth pnpm test:functional   # stage 3 — also starts the API Tester
pnpm test:analytics      # analytics + custom scripts (CLI 2.3.0+); any PORTAL

# Portal Artifacts API — needs APIMATIC_AUTH_KEY, skipped without it
pnpm test:sdk-docs              # petstore SDK docs vs baselines
pnpm test:code-samples          # codegen-v2 code samples: the 3.0, 3.1 and request-scenario builds
pnpm test:portal-artifacts-api  # both, in one run (what CI runs)

# nav.json (copies of petstore) — kept out of test:visual, ~5 min on its own
pnpm test:nav:visual         # one generation per layout, 3 at a time
pnpm test:nav:visual:update  # accept the current rendering as the nav baselines

pnpm test:visual:update  # accept the current rendering as the new baselines
pnpm report playwright-report/visual   # open a stage's HTML report
```

Each stage writes to its own `test-results/<stage>/` and
`playwright-report/<stage>/` (a run of several stages writes to `all`; functional
adds the build, e.g. `functional-auth`), so one
stage's run can't wipe another's failures.

`webServer` uses `reuseExistingServer` locally, so if a portal is already up on
`PORTAL_PORT` the tests attach to it. To drive the two commands yourself:

```bash
cd test-builds/petstore
apimatic portal generate --force
cd portal
http-server -c-1 --cors
```

`-c-1` disables caching, so a regenerated portal is served immediately rather
than from a stale cache — which otherwise shows up as a snapshot that
mysteriously refuses to change.

## Stage 1 — artifacts

`tests/artifacts/` compares a generated bundle to the `apimatic.json` it was
built from.

The config is a set of promises: `languages` promises a downloadable archive, a
portal page and a package manifest carrying the identity you asked for;
`plugin` promises a context-plugin page; `brand` and `navigation` promise assets
and links. The artifact suite is where those promises get checked.

Each scenario generates its own portal. `generateScenario()` in
`utils/scenario.ts` copies the build's `src/` to a temp folder, applies the
scenario's changes, runs `apimatic portal generate` on the copy and hands back
the output. The committed build is never edited:

```ts
test.describe("the plugin block removed from apimatic.json", () => {
  let portal: GeneratedPortal;

  test.beforeAll(async () => {
    portal = await generateScenario("without plugin", {
      config: (config) => { delete config.plugin; },  // edit apimatic.json
      // files:  { "content/guides/new.md": "# New" }, // add or overwrite files
      // remove: ["spec/APIMATIC-META.json"],          // delete files or folders
    });
  });
  test.afterAll(() => portal?.cleanup());

  test("no context-plugin page is generated", () => {
    expect(portal.exists("context-plugin", "index.html")).toBe(false);
  });
});
```

One `describe` is one scenario and one generation (~35s, ~13 MB), shared by
every test inside it — so group related checks under one scenario. Temp folders
are deleted afterwards; set `KEEP_SCENARIOS=1` to keep them for a look. A
scenario whose generation fails reports the tail of the CLI's output.

A generation still running after 60s is stopped and fails the same way: our
builds take about 30s, so past a minute it's stuck, and the CLI's last line
says where ("Generating artifacts" is APIMatic's server, "Building the portal"
the local build). Set `SCENARIO_TIMEOUT` (seconds) to allow longer. Each
scenario's generation time is on the report as a `generation` annotation.

A generation that hangs, or hits the CLI's known prerender crash (`ECONNRESET`,
apimatic-io#2276), is retried once. The `pnpm portal:generate` step does the
same. Each retry shows as a warning on the CI run's summary page and the first
attempt's build log is kept. Tests themselves never retry. See
[ADR 0011](docs/adr/0011-retry-flaky-generation-once.md).

Because the suite generates for itself, a run of only `--project=artifacts`
doesn't start the web server.

`utils/artifacts.ts` has the reading side: `GeneratedPortal` (the declared
config of the copy, and the generated tree), and reading a package manifest out
of an SDK archive without extracting it (`package.json`, `pyproject.toml` or
`.csproj`, normalised so a test doesn't have to know which language spells its
package id how).

## Stage 2 — visual

`tests/visual/` compares screenshots against baselines in `portal-snapshots/`.

14 tests, chosen to cover each distinct render path the build exercises rather
than to cover many pages:

| Area | Cases |
|---|---|
| Shell | landing page, landing page dark, top bar, sidebar tree |
| Authored content | a guide page, accordions, tabs, GFM tables |
| Generated from `apimatic.json` | SDKs index, the TypeScript SDK page, the context plugin page |
| Generated from the spec | an API endpoint page |
| Interaction and layout | search overlay with results, mobile viewport |

Two are element-scoped — the top bar and the sidebar — so a change in page
content doesn't fail them. The rest are full viewport.

Snapshots are platform-specific: these were captured on win32/Chromium at a
pinned 1920×1080, so CI runs `windows-latest` to match.

## nav.json

The nav.json sheet of the QA RTM (issue #7) is covered by the visual stage, for
the layouts that build. Each case edits its own copy of the petstore build, as the artifact scenarios do,
adding the pages the sheet places that petstore lacks (`authentication.md` at
the root and `tutorials/`, see `SHEET_PAGES` in `utils/nav.ts`) and its own
`content/nav.json`.

| Sheet outcome | Where | How |
|---|---|---|
| Build succeeds | `tests/visual/petstore/nav.visual.test.ts` | `generateScenario()` builds the copy (~25s) and `serveDir()` (`utils/serve.ts`) serves it on its worker's port, `SCENARIO_PORT` plus the worker's index (`8090`–`8092` by default). Scenarios run on 3 workers, each scenario's tests together on one. Tests check the `▲` warnings from that run, assert the tab bar and sidebar labels, snapshot both (`portal-snapshots/visual/petstore/tc-*.png`), and load the addresses the sheet names. |

Petstore holds more than the sheet's portal — its home page is "TT Status
Codes", and its `components/` and `gfm/` folders land wherever `"..."` puts
them — so sidebar checks hold the entries nav.json names to an exact order and
only require the rest to be present. The snapshots record the full layout.

The layouts the CLI refuses (the sheet's "Build refused" rows) aren't automated
here: they're validation errors with no portal generated, and are covered by
the Testing Skill instead. So are TC-02, TC-03 and TC-03b, which build TC-01's
layout and differ only in the warning printed, and TC-18b, which checks only a
warning.

Expected messages are the sheet's, except that the CLI calls the file
`content/nav.json` (relative to `src/`) where the sheet writes
`src/content/nav.json`.

Not automated: TC-14b and the `portal serve` half of TC-G1 need `portal serve`
in watch mode; TC-G2 is covered by every visual scenario, which fails if
generation doesn't exit 0.

## Stage 3 — functional

`tests/functional/` checks what the portal *does*, which a screenshot can't
judge: a playground call sending the right credentials, navigation landing
where it should, search actually matching, downloads being served. The portal
is a client-routed SPA, so a broken route shows as a blank shell rather than a
server error — exactly the failure a visual test absorbs and a functional test
catches.

The suite runs against the **auth build** (`test-builds/auth`), which has one
operation per auth type. Each operation points at a route of APIMatic's **API
Tester** — the trimmed copy in `api-tester/`, which checks credentials against
hardcoded values. `test-builds/auth/README.md` maps every operation to its
route and credentials.

A functional run needs two servers, and Playwright starts both (`webServer` in
`playwright.config.ts`):

| Server | Port | Started by |
|---|---|---|
| the generated auth portal | `8080` | `scripts/serve-portal.mts` |
| the API Tester | `3000` | `node api-tester/bin/www` |

The API Tester's dependencies are in the root `package.json`, so `pnpm install`
covers it. Locally both servers are reused if already up, so you can also start
them yourself:

```bash
PORTAL=auth pnpm portal:serve   # the portal, on 8080
node api-tester/bin/www         # the API it calls, on 3000
```

Tests that only make sense on the auth build skip themselves unless
`PORTAL=auth`. Where the response panel's look matters, a test pairs its
wire-level assertions (headers sent, status returned) with an element-scoped
screenshot of the playground.

When adding cases, use the page objects in `pages/` and the named routes in
`config/portals.ts`; don't put raw locators in test files. A case for another
build goes in its own folder under `tests/functional/`.

## Layout

```
config/portals.ts          which builds we test + their named routes
test-builds/<name>/src/    the build input (apimatic.json, content, spec, static)
test-builds/<name>/portal/ generated output — gitignored, rebuilt every run
utils/env.ts               resolves build dir, generated dir, port, baseURL
utils/scenario.ts          copy src/ to a temp folder, change it, generate
utils/artifacts.ts         declared-vs-produced helpers, zip manifest reading
utils/visual.ts            snapshot stability helpers
utils/serve.ts             serves a scenario's generated portal (nav visual)
utils/nav.ts               nav.json case helpers
utils/analytics.ts         analytics scenario, served script paths, GA4 hit parsing
pages/                     page objects — locators live here, never in tests
tests/artifacts/<build>/   stage 1
tests/visual/<build>/      stage 2
tests/functional/          stage 3
api-tester/                trimmed API Tester the auth build's playground calls
scripts/serve-portal.mts   generate + serve
portal-snapshots/          committed visual baselines
docs/adr/                  decision records — why the repo is built this way
```

## CI

`.github/workflows/portal-tests.yml` runs the pipeline on **windows-latest**
(the baselines were captured there) as parallel jobs, so a failing stage goes
red, with its own report, as soon as it finishes:

| Job | Runs |
|---|---|
| Artifacts | `pnpm test:artifacts` |
| Visual | generate, `pnpm test:visual`, then the nav.json layouts (`pnpm test:nav:visual`, reported to `playwright-report/visual-nav`) |
| Functional — auth / petstore / apimatic | one job per build: generate it, `pnpm test:functional` |
| Functional — analytics | `pnpm test:analytics` |

Every job starts with `.github/actions/setup`: Node, pnpm, Chromium, and the
CLI with http-server, logged in for the run's environment. The CLI is cached
by its exact version, resolved from npm on every run, so a newer release
behind a range or tag (`2`, `beta`) is always installed fresh and only a
repeat of the same version is restored. Each job uploads its own
`playwright-report-<job>-…` and, on failure, `test-results-<job>-…`.

When a portal build fails, the CLI writes its full log to
`portal/apimatic-debug/build.log`, which names the real cause where the
console shows only the last lines. A failed scenario's log is copied into
`test-results/` and attached to its test in the report (`generateScenario()`
would otherwise delete it with the temp folder), and a generate step's log is
uploaded with the job's failure output.

[ADR 0010](docs/adr/0010-parallel-ci-jobs.md) has the reasoning.

The jobs live in one reusable workflow, `portal-stages.yml`, which both
entry points call: `portal-tests.yml` passes a published CLI version, and
`portal-tests-cli-dev.yml` first builds the CLI from source in a "Build the
CLI" job, caches the installed build under its commit, and passes that cache
key — every stage restores exactly that build, and fails if it's missing.

### Environments

Generation is subscription-gated, so the runner authenticates with an APIMatic
account. Two are configured, and a manual run picks between them:

| Secret | Used when |
|---|---|
| `APIMATIC_AUTH_KEY_DEV` | default — every push and PR, and manual runs left on `dev` |
| `APIMATIC_AUTH_KEY_PROD` | manual runs with `environment: prod` |

Routine CI stays on dev so it never spends against the production account. The
choice matters beyond billing: the two accounts have their own subscriptions, so
which one runs decides which languages are allowed, and therefore which SDK
artifacts the generator is even able to produce. That's why the workflow prints
`apimatic auth status` — a subscription that doesn't cover a declared language
would explain a missing archive.

Run against prod from the Actions tab, or:

```bash
gh workflow run portal-tests.yml --repo apimatic/v4-test-automation -f environment=prod
```

The key is checked before login, so a missing one fails with a message naming
the exact secret rather than an opaque CLI error several steps later. Reports and
failure output are named per environment, so a dev and a prod run don't collide.

The CLI version is pinned in `portal-tests.yml` (the `cli-version` it passes
when `cli_version` is left blank) so a new
release can't silently change the generated output and move every baseline. The
`workflow_dispatch` inputs let you try another CLI version, or another build,
without committing to either.

## Analytics and custom scripts

`portal.analytics` (GA4, Consent Mode) and `portal.scripts`, added in CLI
2.3.0, have no build of their own. Every case is a copy of petstore with
`analyticsScenario()` (`utils/analytics.ts`) applied: it adds the files in
`fixtures/analytics/` (which mirrors `src/`), an "analytics" tab for their
pages, a fake GA4 id with consent defaulting to `denied`, and six listed
scripts, one or more per category. `qa-recorder.js` subscribes to the portal's
events and keeps them on `window.__qaEvents`, which is what the tests read.
Test titles carry the case IDs (L-01, C-07, …) of the manual QA run of CLI 2.3.0.

| Stage | Where | What |
|---|---|---|
| artifacts | `tests/artifacts/analytics/` | each local script copied to its served path, with and without `--no-analytics` |
| functional | `tests/functional/analytics/` | load order, `subscribe()`, every `docs_*` event, consent mode, `--no-analytics`, scripts that change the page |

Each functional describe is one scenario: `analyticsPortal()` generates it,
serves it on `SCENARIO_PORT` and stops it afterwards, as the nav.json suite
does. A case changes more by passing its own changes through
`analyticsScenario()` — the `--no-analytics`, no-consent-mode and `/docs`
sub-path variants do. That's 8 generations per run; the files don't depend on
each other, so they split across workers or shards as they are.

The suites don't depend on `PORTAL`, so they're tagged `@analytics` and run on
their own: `pnpm test:analytics`, and the "Functional — analytics" step in CI.
`pnpm test:functional`, which CI runs once per build, leaves them out — otherwise
they'd run once per build. They skip on a CLI older than 2.3.0, which refuses the build —
so on push and PR they skip until the pinned CLI version is bumped. They do
run on a manual run with `cli_version` set to 2.3.0 or later, and in the
unreleased-CLI workflow, whose source-built CLI counts as newest.

No real tracking traffic leaves a run: `AnalyticsProbe.attach(page)`
(`pages/AnalyticsProbe.ts`) answers GA4's `/g/collect` and Mixpanel locally and
records the GA hits. The Google tag itself still loads from
googletagmanager.com, since it's what sets the cookies and applies consent — so
these tests need internet access. The CLI's refusals of a bad `portal.scripts`
entry are covered by the test-v4-cli skill, not here.

## Known issues in the petstore build

- **`/components/mermaid/` crashes at runtime.** It serves HTTP 200, but the
  page throws `Expected component 'Mermaid' to be defined` (React error #419)
  and the shell never mounts. Generation reports no error. The route is left
  out of `config/portals.ts` rather than left failing — add it back once the
  component is provided. A CLI that shows the HTML written in a Markdown page
  (apimatic-cli#534) warns of it while generating, and of the `<Mermaid />` in
  `content/index.md`, which a `.md` page reads as an HTML tag left open. Both
  warnings come for every scenario that keeps those pages, so the nav.json
  suite leaves them out of what it compares (`navWarnings()`).
- **"View source points at the declared branch" is skipped.** The artifacts
  check (`tests/artifacts/petstore/artifacts.test.ts`) was switched to
  `test.skip` on 2026-11-18 because it was failing. A skipped test won't report
  when the cause is fixed, so re-enable it by hand and see whether it passes.
  See [ADR 0009](docs/adr/0009-known-defects-test-fail.md).
