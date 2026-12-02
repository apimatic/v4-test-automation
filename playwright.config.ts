import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import { baseURL, portalName, portalPort, usingExternalPortal } from "./utils/env.ts";

dotenv.config({ quiet: true });

/** The projects named with --project on this run. Empty means all of them. */
const requestedProjects = (() => {
  const args = process.argv;
  return args.flatMap((arg, i) =>
    arg.startsWith("--project=") ? [arg.slice("--project=".length)]
    : arg === "--project" ? [args[i + 1]]
    : [],
  );
})();

/**
 * True when this run is only the artifacts project. Those tests generate their
 * own portals into temp folders, so starting the web server — which generates
 * and serves the committed build — would be a wasted generation.
 */
const artifactsOnly =
  requestedProjects.length > 0 && requestedProjects.every((p) => p === "artifacts");

/** The --grep patterns of this run. */
const grepPatterns = (() => {
  const args = process.argv;
  return args.flatMap((arg, i) =>
    arg.startsWith("--grep=") ? [arg.slice("--grep=".length)]
    : arg === "--grep" || arg === "-g" ? [args[i + 1]]
    : [],
  );
})();
const grepOnly = (tag: string) => grepPatterns.length > 0 && grepPatterns.every((g) => g === tag);

/**
 * True when this run is only the nav.json tests (`--grep @nav`). Each of their
 * scenarios generates and serves its own portal (utils/serve.ts), so the
 * committed build's server would be a wasted generation here too.
 */
const navOnly = grepOnly("@nav");

/**
 * True when this run is only the analytics suites (`--grep @analytics`). Like
 * the nav.json tests, every scenario generates and serves its own copy of
 * petstore, and none calls the API Tester.
 */
const analyticsOnly = grepOnly("@analytics");

/**
 * True when this run includes the functional project. Its playground calls go
 * to the API Tester, so it's started only then.
 */
const runsFunctional =
  !analyticsOnly && (requestedProjects.length === 0 || requestedProjects.includes("functional"));

/**
 * Where this run writes its failure output and HTML report: one folder per
 * stage, e.g. test-results/artifacts and playwright-report/artifacts.
 *
 * CI runs each stage as its own `playwright test`, and every run empties its
 * output folder and rewrites its report. With one shared folder, the visual and
 * functional runs deleted the artifacts stage's failures before CI uploaded
 * them. A run of several projects, or all of them, writes to "all".
 *
 * Functional also carries the build, e.g. functional-auth: CI runs it once per
 * build, and the second run would otherwise wipe the first one's report.
 * A nav.json run (`--grep @nav`) is marked the same way, e.g. visual-nav, since
 * CI runs it right after the main visual run. An analytics run
 * (`--grep @analytics`) writes to functional-analytics: it doesn't depend on
 * PORTAL, so it's its own run rather than one per build.
 */
const runName =
  requestedProjects.length !== 1 ? (navOnly ? "all-nav" : "all")
  : analyticsOnly ? `${requestedProjects[0]}-analytics`
  : requestedProjects[0] === "functional" ? `functional-${portalName()}`
  : navOnly ? `${requestedProjects[0]}-nav`
  : requestedProjects[0];

/**
 * v4 test automation — three suites over a portal produced by
 * `apimatic portal generate`.
 *
 *   artifacts   what the CLI PRODUCED vs what src/apimatic.json DECLARED.
 *               Filesystem only, no browser, no server.
 *   visual      how the served portal LOOKS, against committed baselines.
 *   functional  what the served portal DOES — navigation, search, downloads.
 *
 * The split matters: artifacts catch a portal built wrong (an SDK missing, a
 * version that didn't take), visual catches one that renders wrong, functional
 * catches one that renders fine and behaves wrong. None substitutes for another.
 *
 * https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: "./tests",

  /* Fail the build if a test.only was left in the source. */
  forbidOnly: !!process.env.CI,

  /**
   * (Portal generation is setup, not a test: its one known flaky crash gets
   * one retry in utils/generate-retry.ts — docs/adr/0011.)
   *
   * No retries, anywhere. A test that only passes on a second attempt is
   * telling you it's unstable, and retrying hides the signal these suites
   * exist to surface.
   */
  retries: 0,

  /* The browser suites share one server; serially keeps snapshots stable. */
  workers: 1,

  outputDir: `test-results/${runName}`,

  reporter: process.env.CI
    ? [["html", { outputFolder: `playwright-report/${runName}` }], ["github"]]
    : [["html", { outputFolder: `playwright-report/${runName}` }]],

  /* Baselines live in the repo, grouped by project and by build (the test's own
     folder), e.g. portal-snapshots/visual/petstore/home-light.png */
  snapshotPathTemplate: "portal-snapshots/{projectName}/{testFileDir}/{arg}{ext}",

  timeout: 120_000,
  expect: { timeout: 30_000 },

  use: {
    baseURL: baseURL(),
    trace: "retain-on-failure",
  },

  projects: [
    {
      /**
       * Each scenario copies the build to a temp folder, edits it, runs
       * `apimatic portal generate` and reads the output off disk. No server,
       * no browser.
       */
      name: "artifacts",
      testDir: "./tests/artifacts",
      /* The scenario's beforeAll runs a real generation (~35s locally, slower
         on a cold CI runner), and the hook shares the test timeout. */
      timeout: 300_000,
    },
    {
      name: "visual",
      testDir: "./tests/visual",
      use: {
        ...devices["Desktop Chrome"],
        /* Pinned so snapshots don't shift with whatever window the runner has. */
        viewport: { width: 1920, height: 1080 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: "functional",
      testDir: "./tests/functional",
      use: {
        ...devices["Desktop Chrome"],
        /* Same viewport as the visual project. Desktop Chrome's default 1280
           pushes the theme control off-canvas, so a behaviour test would fail
           on layout rather than on behaviour. */
        viewport: { width: 1920, height: 1080 },
      },
    },
  ],

  /**
   * Generate the portal and serve it, unless PORTAL_BASE_URL points at one
   * that's already hosted. For functional runs, also start the API Tester
   * (api-tester/) on localhost:3000, which the auth build's playground calls.
   *
   * Playwright owns both server processes on purpose: a server started in its
   * own CI step doesn't survive, because the Windows runner tears down a step's
   * process tree when the step ends.
   *
   * PORTAL_PREBUILT is for CI, where generation is its own step so its log and
   * timing stand alone; this then only has to serve.
   */
  webServer: [
    ...(usingExternalPortal() || artifactsOnly || navOnly || analyticsOnly
      ? []
      : [
          {
            command: process.env.PORTAL_PREBUILT
              ? "node scripts/serve-portal.mts --no-generate"
              : "node scripts/serve-portal.mts",
            url: `http://127.0.0.1:${portalPort()}/`,
            /* CLI generation plus http-server coming up, from cold. */
            timeout: 300_000,
            reuseExistingServer: !process.env.CI,
            stdout: "pipe" as const,
            stderr: "pipe" as const,
          },
        ]),
    ...(runsFunctional
      ? [
          {
            command: "node api-tester/bin/www",
            url: "http://localhost:3000/auth/skipAuthentication",
            timeout: 30_000,
            reuseExistingServer: !process.env.CI,
            stdout: "pipe" as const,
            stderr: "pipe" as const,
          },
        ]
      : []),
  ],
});
