# Portal builds

The inputs the suites generate portals from. Each folder is one build: a `src/`
directory that `apimatic portal generate` turns into a static portal in
`portal/` beside it (gitignored, rebuilt every run). Every build is registered
in `config/portals.ts`.

| Build | What it's for |
|---|---|
| `petstore/` | The main build: visual, nav.json, artifacts, and the scenarios other suites derive from (analytics, for one) |
| `auth/` | One operation per auth type, called on the API Tester in `api-tester/` — see `auth/README.md` |
| `apimatic/` | APIMatic's own Portal Artifacts API, whose playground calls the real API |
| `codegen-oas30/`, `codegen-oas31/`, `codegen-requests/` | Code-sample cases, uploaded to the Portal Artifacts API, never served — see below |

## Why they're vendored

The builds are committed here and the tests own them, so a failure means the
generator or the CLI changed, never that someone edited a build underneath the
suite — and the repo runs from a fresh clone with only the CLI and http-server.
See [ADR 0006](../docs/adr/0006-vendored-builds.md).

## What a build contains

| Path | What it drives |
|---|---|
| `src/apimatic.json` | Site name, brand (logo, colours, colour mode), navigation links, AI page actions, analytics and scripts, the SDK languages and their publishing details, the context plugin |
| `src/content/nav.json` | The tabs and the sidebar order; each folder can have its own `nav.json` |
| `src/content/**/*.md`, `*.mdx` | Authored pages |
| `src/spec/` | The OpenAPI spec(s) — the API reference, the code samples and the SDKs. `APIMATIC-META.json` beside them holds settings, not a spec |
| `src/static/` | Files served from the portal's root: images, favicon, scripts |

Editing a build is editing a test fixture: generated pages, artifacts and
visual baselines can all move.

## Changing a build, or adding one

**Prefer a scenario to an edit.** A change only one suite needs goes through
`generateScenario()`, which applies it to a temp copy — the committed build
stays as it is for everyone else. Add a new build only when you need a
different API or spec, not different settings. See
[ADR 0001](../docs/adr/0001-one-src-scenarios-derive.md).

To change a build itself:

```bash
# 1. Edit test-builds/<name>/src/
# 2. Generate and serve it, and look at what changed
PORTAL=<name> pnpm portal:serve
# 3. Re-baseline, then LOOK at the new PNGs before committing
pnpm test:visual:update
```

Commit the build change and the new baselines together, so the diff shows why
the pixels moved.

To add one: create `test-builds/<name>/src/`, register it in
`config/portals.ts`, and serve it once to find the real routes before naming
them — don't guess slugs.

## Codegen builds

`codegen-oas30/`, `codegen-oas31/` and `codegen-requests/` are never served.
They're uploaded to the Portal Artifacts API by `tests/artifacts/codegen/`, which
compares the code samples codegen-v2 generates for them. Each operation is one
request-example case, and its description says what the sample should show.

`codegen-requests/` covers how codegen-v2 builds a sample from a request's
examples: field types, parameters, named examples, unions, media types.
Scenarios with an open codegen defect are left out of its spec until the fix
lands — the spec's `info.description` names each one and its issue.

They hold only the build input: `apimatic.json`, `content/` and `spec/`. Don't
copy generated output (`portal-artifacts/`, `*.zip`) in beside them, because it
would be zipped and uploaded with the build. Editing a spec moves the code
sample baselines, so re-baseline with `pnpm test:code-samples:update` and review
the diff.
