import fs from "node:fs";
import path from "node:path";
import { test, type Request } from "@playwright/test";
import { getPortal } from "../config/portals.ts";
import { buildDirOf } from "./env.ts";
import type { AnalyticsBlock, ApimaticConfig, GeneratedPortal, ScriptCategory } from "./artifacts.ts";
import { cliAtLeast, generateScenario, type ScenarioChanges, type ScenarioOptions } from "./scenario.ts";
import { serveGenerated, type ServedPortal } from "./serve.ts";

/**
 * Helpers for the `portal.insights.analytics` / `portal.scripts` suites
 * (tests/artifacts/analytics, tests/functional/analytics).
 *
 * There's no analytics build: every case is petstore plus `analyticsScenario()`,
 * which adds the fixture scripts and pages in fixtures/analytics/ and the
 * `portal.insights.analytics` / `portal.scripts` blocks that list them.
 */

/** The build the suites copy. */
export const ANALYTICS_BUILD = "petstore";

/** fixtures/analytics/ mirrors src/: each file in it lands at the same path in the copy. */
const FIXTURES_DIR = path.resolve(import.meta.dirname, "..", "fixtures", "analytics");

/**
 * The routes the suites visit: petstore's own, plus the pages
 * `analyticsScenario()` adds and two petstore has but doesn't register.
 */
export const ANALYTICS_ROUTES = {
  home: getPortal(ANALYTICS_BUILD).routes.home,
  sdkCsharp: getPortal(ANALYTICS_BUILD).routes.sdkCsharp,
  contextPlugin: getPortal(ANALYTICS_BUILD).routes.contextPlugin,
  // fixtures/analytics/content/analytics/: four code fences, one per
  // code_language class, and a page holding the one word the search tests use.
  guideCodeFences: "/analytics/code-fences/",
  guideSearchTarget: "/analytics/search-target/",
  // GET /pet/findByStatus: sample tabs, a response example, a playground.
  apiFindPetsByStatus: "/api/petstore/pet/findPetsByStatus/",
  // The OAuth return page. It loads no listed script and no tag.
  oauthCallback: "/oauth/callback",
  // Deliberately missing, for the docs_not_found event.
  missingPage: "/no-such-page/",
};

/**
 * Petstore turned into the analytics portal, plus a case's own `changes`:
 *
 *   - the fixture files (fixtures/analytics/), and an "analytics" tab for
 *     their pages in content/nav.json
 *   - `portal.insights.analytics`: a fake GA4 id (the tests answer GA's endpoint
 *     themselves) and consent mode defaulting to denied
 *   - `portal.scripts`: the six fixtures, one or more per category
 *
 * `changes.files` are added after the fixtures, and `changes.config` runs
 * after the analytics blocks are set, so a case can extend or undo them.
 */
export function analyticsScenario(changes: ScenarioChanges = {}): ScenarioChanges {
  return {
    remove: changes.remove,
    files: { ...fixtureFiles(), ...navWithAnalyticsTab(), ...changes.files },
    config: (config) => {
      const analytics: AnalyticsBlock = {
        googleAnalytics: { measurementId: "G-TEST000000" },
        googleConsentMode: { default: "denied" },
      };
      config.portal = {
        ...config.portal,
        // CLI 2.8.0 moved portal.analytics to portal.insights.analytics. Each
        // CLI refuses the other's key, so only one can be set.
        ...(cliAtLeast("2.8.0-beta.1") ? { insights: { analytics } } : { analytics }),
        scripts: [
          { src: "static/js/consent-banner.js", category: "necessary" },
          { src: "static/js/qa-recorder.js", category: "functional" },
          { src: "static/js/version-switcher.js", category: "functional" },
          { src: "static/js/feedback-widget.js", category: "functional" },
          { src: "static/js/analytics-probe.js", category: "analytics" },
          { src: "static/js/marketing-probe.js", category: "marketing" },
        ],
      };
      changes.config?.(config);
    },
  };
}

/** Every file under fixtures/analytics/, keyed by its path relative to src/. */
function fixtureFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files[path.relative(FIXTURES_DIR, full).split(path.sep).join("/")] = fs.readFileSync(full, "utf-8");
    }
  };
  walk(FIXTURES_DIR);
  return files;
}

/** Petstore's content/nav.json with an "analytics" tab after "guides", for the fixture pages. */
function navWithAnalyticsTab(): Record<string, string> {
  const file = path.join(buildDirOf(ANALYTICS_BUILD), "src", "content", "nav.json");
  const nav = JSON.parse(fs.readFileSync(file, "utf-8")) as { tabs: string[] };
  nav.tabs.splice(nav.tabs.indexOf("guides") + 1, 0, "analytics");
  return { "content/nav.json": JSON.stringify(nav, null, 2) };
}

/**
 * One scenario for the browser suites: generate petstore with `changes` (pass
 * them through `analyticsScenario()`), serve it on the scenario port, and run
 * `body`'s tests against it. Each call is one real generation, shared by the
 * tests inside, like the nav.json suite's `scenario()`.
 *
 * Point the tests at it with `test.use({ baseURL: scenarioBaseURL() })`.
 */
export function analyticsPortal(
  title: string,
  changes: ScenarioChanges,
  body: (portal: () => GeneratedPortal) => void,
  options: Omit<ScenarioOptions, "build"> = {},
): void {
  test.describe(title, () => {
    let portal: GeneratedPortal;
    let server: ServedPortal | undefined;

    test.beforeAll(async () => {
      // A hook shares the test timeout (120s in functional), and a cold
      // generation on a CI runner can take longer.
      test.setTimeout(300_000);
      portal = await generateScenario(title, changes, { ...options, build: ANALYTICS_BUILD });
      server = await serveGenerated(portal);
    });
    test.afterAll(async () => {
      await server?.stop();
      portal?.cleanup();
    });

    body(() => portal);
  });
}

/** The analytics block as declared, from whichever place the installed CLI takes it. */
export function declaredAnalytics(config: ApimaticConfig): AnalyticsBlock | undefined {
  return config.portal?.insights?.analytics ?? config.portal?.analytics;
}

export type DeclaredScript = { src: string; category: ScriptCategory };

/** `portal.scripts` as declared, in order. Empty when the block is absent. */
export function declaredScripts(config: ApimaticConfig): DeclaredScript[] {
  return config.portal?.scripts ?? [];
}

/** True for a script the build ships itself, as opposed to an https URL. */
export function isLocalScript(script: DeclaredScript): boolean {
  return !/^https:\/\//i.test(script.src);
}

/**
 * The categories `--no-analytics` keeps. The other two, `analytics` and
 * `marketing`, are left out of the page (but still copied into the build).
 */
export const KEPT_WITHOUT_ANALYTICS: ScriptCategory[] = ["necessary", "functional"];

/**
 * Where a local script ends up: `static/` is the portal's root, so
 * `static/js/a.js` is served at `/js/a.js`, or `/docs/js/a.js` when
 * `portal.site.url` has the path `/docs`. Also the path inside the generated
 * folder, minus the leading slash.
 */
export function servedScriptPath(src: string, basePath = ""): string {
  const relative = src.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^static\//, "");
  return `${basePath}/${relative}`;
}

/** One GA4 event as it reached `/g/collect`. */
export type GaEvent = {
  /** `en` — the event name, e.g. "page_view", "code_copy". */
  name: string;
  /** Consent state: G100 = analytics storage denied, G111 = granted. */
  gcs: string | null;
  /** Every parameter of the event, shared ones included (`dl`, `ep.code_language`, …). */
  params: Record<string, string>;
};

/**
 * Splits one `/g/collect` request into its events.
 *
 * GA batches: the shared parameters (`gcs`, `dl`, …) are in the query string,
 * and each batched event is one line of the POST body with its own `en`. A
 * request with no such lines carries one event, named in the query. Only a
 * body line that has its own `en` is an event — falling back to the query's
 * `en` for the others would count events twice.
 */
export function parseGaHit(request: Request): GaEvent[] {
  const query = Object.fromEntries(new URL(request.url()).searchParams);
  const lines = (request.postData() ?? "")
    .split(/\r?\n/)
    .map((line) => Object.fromEntries(new URLSearchParams(line)))
    .filter((line) => line.en);

  const events = lines.length > 0 ? lines.map((line) => ({ ...query, ...line })) : query.en ? [query] : [];
  return events.map((params) => ({ name: params.en, gcs: params.gcs ?? null, params }));
}

/** A page URL without its hash, query and trailing slash, for comparing addresses. */
export function bareUrl(url: string): string {
  const u = new URL(url);
  return `${u.origin}${u.pathname.replace(/\/$/, "")}`;
}
