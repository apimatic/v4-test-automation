import path from "node:path";
import { test, expect } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import {
  ANALYTICS_ROUTES as routes,
  analyticsPortal,
  analyticsScenario,
  declaredAnalytics,
  declaredScripts,
  isLocalScript,
  servedScriptPath,
} from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL, sitePath } from "../../../utils/serve.ts";

/**
 * Stage 3: how `portal.scripts` and the Google tag get into the page.
 * IDs are the manual QA run's (L-xx).
 */

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL() });

/** "static/js/qa-recorder.js" → "qa-recorder", the name a fixture logs itself under. */
const fixtureName = (src: string) => path.basename(src, ".js");

analyticsPortal("Analytics — script loading @analytics", analyticsScenario(), (portal) => {
  /** The listed local scripts, and the paths the page loads them from. */
  const listed = () => declaredScripts(portal().config()).filter(isLocalScript);
  const listedPaths = () => listed().map((s) => servedScriptPath(s.src));

  test("L-01/02/03, CM-07: the tag, then every listed script in list order, injected at runtime", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    await new DocsPage(page).open(routes.home);
    await probe.waitForListedScripts();

    // In <head>: the Google tag first, then the listed scripts as declared.
    const measurementId = declaredAnalytics(portal().config())?.googleAnalytics?.measurementId;
    const tag = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    const head = (await probe.headScriptSources()).filter(
      (src) => src === tag || listedPaths().includes(src),
    );
    expect(head, "<head> scripts, tag and listed only").toEqual([tag, ...listedPaths()]);

    // They ran in that order too. Only some fixtures log themselves, so check
    // the ones that did are in declared order. The probes are analytics and
    // marketing scripts, and consent is denied here: running at all shows
    // categories don't wait for consent (CM-07).
    const ran = await probe.loadOrder();
    expect(ran).toEqual(expect.arrayContaining(["analytics-probe", "marketing-probe"]));
    const positions = ran.map((name) => listed().findIndex((s) => fixtureName(s.src) === name));
    expect(positions, `run order ${ran.join(", ")}`).toEqual([...positions].sort((a, b) => a - b));

    // Classic scripts, not modules.
    const types = await probe.headScriptTypes();
    for (const src of listedPaths()) expect(types[src], `type of ${src}`).toBe("");

    // Injected by the portal at runtime — not in the HTML the server sends.
    const html = await (await page.request.get(routes.home)).text();
    for (const src of listedPaths()) expect(html, `raw HTML mentions ${src}`).not.toContain(src);
  });

  test("L-04: in-portal navigation doesn't run or fetch the scripts again", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.home);
    await probe.waitForListedScripts();

    await docs.openTab("Guides");
    await docs.openTab("Analytics QA");
    await docs.openTab("API Reference");

    expect(await probe.recorderRuns(), "qa-recorder.js runs").toBe(1);
    const fetches = Object.fromEntries(listedPaths().map((p) => [p, probe.requestCount(p)]));
    expect(fetches).toEqual(Object.fromEntries(listedPaths().map((p) => [p, 1])));
  });

  test("L-08: the OAuth callback page loads no listed script and no tag", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    await page.goto(routes.oauthCallback);
    // Nothing to wait for on success — listed scripts would have been
    // requested by the time the network goes quiet.
    await page.waitForLoadState("networkidle");

    const requested = listedPaths().filter((p) => probe.requestCount(p) > 0);
    expect(requested, "listed scripts requested").toEqual([]);
    expect(probe.googleTagRequests(), "Google tag requests").toEqual([]);
    // dataLayer may still hold the queued consent/js/config commands — gtag.js
    // never loads to send them. No portal events, though.
    expect(await probe.dataLayerDocsEvents(), "docs_* events in dataLayer").toEqual([]);
  });
});

/**
 * One generation covers two variants: three scripts appended (one that
 * throws at top level, then a script listed twice) and the portal built for
 * https://example.com/docs, so it's served under /docs/.
 */
analyticsPortal(
  "Analytics — robustness, under a /docs sub-path @analytics",
  analyticsScenario({
    files: {
      "static/js/throws.js":
        "(function () { window.__qaLoadOrder = window.__qaLoadOrder || []; window.__qaLoadOrder.push('throws'); })();\n" +
        "throw new Error('qa-top-level-throw');\n",
      "static/js/after-throw.js":
        "(function () { window.__qaLoadOrder = window.__qaLoadOrder || []; window.__qaLoadOrder.push('after-throw'); window.__qaAfterThrowRuns = (window.__qaAfterThrowRuns || 0) + 1; })();\n",
    },
    config: (c) => {
      c.portal!.site = { ...c.portal!.site, url: "https://example.com/docs" };
      c.portal!.scripts!.push(
        { src: "static/js/throws.js", category: "necessary" },
        { src: "static/js/after-throw.js", category: "functional" },
        { src: "static/js/after-throw.js", category: "functional" },
      );
    },
  }),
  (portal) => {
    test("L-06, L-12: a throwing script doesn't stop the next, and a duplicate loads once", async ({
      page,
    }) => {
      const probe = await AnalyticsProbe.attach(page);
      const base = sitePath(portal().config());
      await new DocsPage(page).open(`${base}/`);
      await page.waitForFunction(() => (window as any).__qaAfterThrowRuns >= 1);

      expect(probe.pageErrors.join("\n"), "the throw reached the page").toContain("qa-top-level-throw");
      const ran = await probe.loadOrder();
      expect(ran.filter((n) => n === "throws" || n === "after-throw")).toEqual(["throws", "after-throw"]);
      expect(probe.requestCount(servedScriptPath("static/js/after-throw.js", base))).toBe(1);
    });

    test("L-09: scripts are served under the sub-path, and page_location keeps it", async ({ page }) => {
      const probe = await AnalyticsProbe.attach(page);
      const base = sitePath(portal().config());
      await new DocsPage(page).open(`${base}/`);
      await probe.waitForListedScripts();

      const local = declaredScripts(portal().config()).filter(isLocalScript);
      const expected = [...new Set(local.map((s) => servedScriptPath(s.src, base)))];
      expect(await probe.headScriptSources()).toEqual(expect.arrayContaining(expected));
      for (const src of expected) {
        expect((await page.request.get(src)).status(), `GET ${src}`).toBe(200);
      }

      const [view] = await probe.waitForEvents("docs_page_view");
      expect(new URL(String(view.params.page_location)).pathname).toMatch(new RegExp(`^${base}/`));
    });
  },
);
