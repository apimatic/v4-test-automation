import { test, expect } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import {
  ANALYTICS_ROUTES as routes,
  analyticsPortal,
  analyticsScenario,
  declaredAnalytics,
} from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL } from "../../../utils/serve.ts";

/**
 * Stage 3: Google Consent Mode. These test the portal's side — queuing the
 * declared default before anything else, and not getting in the way of the
 * consent tool (here consent-banner.js). The banner's own Reject logic is the
 * fixture's, so it isn't tested. IDs are the manual QA run's (CM-xx, 5x).
 *
 * In GA hits, `gcs=G100` means analytics storage denied and `G111` granted.
 * GA holds hits for a few seconds and batches them, so the waits poll.
 */

const DENIED = "G100";
const GRANTED = "G111";

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL() });

analyticsPortal("Analytics — consent mode @analytics", analyticsScenario(), (portal) => {
  const analytics = () => declaredAnalytics(portal().config());

  test("CM-01, 5a: first visit — the default is queued first, hits are denied, no cookie", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    await new DocsPage(page).open(routes.home);
    await probe.waitForListedScripts();

    const layer = await probe.dataLayer();
    expect(layer[0], "dataLayer[0]").toEqual([
      "consent",
      "default",
      {
        ad_storage: analytics()?.googleConsentMode?.default,
        ad_user_data: analytics()?.googleConsentMode?.default,
        ad_personalization: analytics()?.googleConsentMode?.default,
        analytics_storage: analytics()?.googleConsentMode?.default,
        wait_for_update: 500,
      },
    ]);
    const firstOf = (command: string) => layer.findIndex((e) => Array.isArray(e) && e[0] === command);
    expect(firstOf("js"), "gtag('js') after the default").toBeGreaterThan(0);
    expect(firstOf("config"), "gtag('config') after the default").toBeGreaterThan(0);

    await expect(probe.consentBanner).toBeVisible();

    const hits = await probe.waitForGaEventsOfThisPage();
    expect(hits.map((h) => h.gcs)).toEqual(hits.map(() => DENIED));
    expect((await probe.cookieNames()).filter((n) => n.startsWith("_ga"))).toEqual([]);
  });

  test("5b: Accept — later hits are granted and the GA cookies are set", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForListedScripts();
    await probe.acceptConsent();

    // On the update, gtag sends one ping for the current page, still denied
    // (Google's behaviour). Let it go, then cause a fresh hit.
    await page.waitForTimeout(1_000);
    const from = probe.gaEvents.length;
    await docs.openTab("Guides");

    const hits = await probe.waitForGaEvents(from);
    expect(hits.map((h) => h.gcs)).toEqual(hits.map(() => GRANTED));
    const measurementId = analytics()?.googleAnalytics?.measurementId ?? "";
    await expect
      .poll(() => probe.cookieNames(), { timeout: 15_000 })
      .toEqual(expect.arrayContaining(["_ga", `_ga_${measurementId.replace(/^G-/, "")}`]));
  });

  test("5c: return visit — no banner, the answer re-sent once, the first page_view granted", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.home);
    await probe.waitForListedScripts();
    await probe.acceptConsent();

    await page.reload();
    await docs.waitUntilReady();
    await probe.waitForListedScripts();

    await expect(probe.consentBanner).toHaveCount(0);
    expect((await probe.consentUpdates()).map((u) => u.value)).toEqual(["granted"]);
    // The update lands inside wait_for_update, so even the first hit counts.
    const [firstView] = await probe.waitForGaEventsOfThisPage((e) => e.name === "page_view");
    expect(firstView.gcs).toBe(GRANTED);
  });

  test("5g: the consent tool's own default wins over the portal's", async ({ page }) => {
    // consent-banner.js sends its own gtag('consent','default') when this is set.
    // Only "granted" is tested: "denied" would look exactly like the portal's own.
    await page.addInitScript(() => localStorage.setItem("qa_consent_own_default", "granted"));
    const probe = await AnalyticsProbe.attach(page);
    await new DocsPage(page).open(routes.home);
    await probe.waitForListedScripts();

    const [firstView] = await probe.waitForGaEventsOfThisPage((e) => e.name === "page_view");
    expect(firstView.gcs).toBe(GRANTED);
  });
});

analyticsPortal(
  "Analytics — without googleConsentMode @analytics",
  analyticsScenario({ config: (c) => void delete declaredAnalytics(c)!.googleConsentMode }),
  (portal) => {
    test("CM-05: no consent default is queued, and _ga is set straight away", async ({ page }) => {
      expect(declaredAnalytics(portal().config())?.googleConsentMode, "scenario guard").toBeUndefined();

      const probe = await AnalyticsProbe.attach(page);
      await new DocsPage(page).open(routes.home);
      await probe.waitForListedScripts();

      const consent = (await probe.dataLayer()).filter(
        (e) => Array.isArray(e) && e[0] === "consent" && e[1] === "default",
      );
      expect(consent, "consent defaults in dataLayer").toEqual([]);
      await expect.poll(() => probe.cookieNames(), { timeout: 15_000 }).toContain("_ga");
    });
  },
);
