import { test, expect } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import {
  ANALYTICS_ROUTES as routes,
  KEPT_WITHOUT_ANALYTICS,
  analyticsPortal,
  analyticsScenario,
  declaredScripts,
  isLocalScript,
  servedScriptPath,
} from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL } from "../../../utils/serve.ts";

/**
 * Stage 3: the analytics scenario generated with `--no-analytics`. The Google
 * tag and the analytics and marketing scripts are left out of the page; the
 * necessary and functional ones stay but get no events. IDs are
 * the manual QA run's (N-xx, CM-06).
 *
 * Not tested: whether a kept widget should still be told the page changed —
 * an open product question.
 */

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL(), permissions: ["clipboard-read", "clipboard-write"] });

analyticsPortal(
  "Analytics — --no-analytics @analytics",
  analyticsScenario(),
  (portal) => {
    test("N-01..06, CM-06: only necessary and functional scripts load, nothing is sent, the consent default stays", async ({
      page,
    }) => {
      const probe = await AnalyticsProbe.attach(page);
      const docs = new DocsPage(page);
      await docs.open(routes.guideCodeFences);
      await probe.waitForListedScripts();

      // N-03: the API is still there for the scripts that stay.
      expect(await probe.subscribeApi()).toEqual({ subscribe: "function", returns: "function" });

      // Things that would send an event if analytics were on.
      await docs.copyPageMarkdown();
      await docs.openTab("Guides");
      await page.waitForLoadState("networkidle");

      // N-01/02: kept categories requested once, dropped ones never.
      const local = declaredScripts(portal().config()).filter(isLocalScript);
      const requests = Object.fromEntries(local.map((s) => [s.src, probe.requestCount(servedScriptPath(s.src))]));
      const expected = Object.fromEntries(
        local.map((s) => [s.src, KEPT_WITHOUT_ANALYTICS.includes(s.category) ? 1 : 0]),
      );
      expect(requests, "requests per listed script").toEqual(expected);
      expect(await probe.loadOrder()).not.toContain("analytics-probe");
      expect(await probe.loadOrder()).not.toContain("marketing-probe");

      // N-04: the kept recorder heard nothing.
      expect(await probe.events(), "events delivered to listed scripts").toEqual([]);

      // N-05/06: no tag, no portal events in dataLayer…
      expect(probe.googleTagRequests(), "Google tag requests").toEqual([]);
      expect(await probe.dataLayerDocsEvents(), "docs_* events in dataLayer").toEqual([]);
      // …but CM-06: the consent default is still queued, for the consent tool.
      const consent = (await probe.dataLayer()).filter(
        (e) => Array.isArray(e) && e[0] === "consent" && e[1] === "default",
      );
      expect(consent, "consent default in dataLayer").toHaveLength(1);
    });
  },
  { flags: ["--no-analytics"] },
);
