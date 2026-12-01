import { test, expect, type Page } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import { ANALYTICS_ROUTES as routes, analyticsPortal, analyticsScenario, bareUrl } from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL } from "../../../utils/serve.ts";

/**
 * Stage 3, regression for a bug fixed after 2.3.0-beta.2 (#2 in
 * the manual QA run): listed scripts ran before React
 * hydrated, so anything they added to the portal's own elements was wiped
 * and React logged "Minified React error #418".
 *
 * version-switcher.js adds a <select> to the top bar, feedback-widget.js a
 * box under the article (redrawn on every docs_page_view), and
 * consent-banner.js a banner on <body> — the case that always worked.
 */

async function expectScriptElementsIntact(page: Page, probe: AnalyticsProbe): Promise<void> {
  await expect(probe.versionSelect, "version switcher in the top bar").toHaveCount(1);
  await expect(probe.feedbackWidget, "feedback widget under the article").toHaveCount(1);
  // The widget is drawn for the page you're on, not the one before.
  await expect
    .poll(async () => bareUrl((await probe.feedbackWidget.getAttribute("data-page")) ?? "about:blank"))
    .toBe(bareUrl(page.url()));
  const hydration = [...probe.pageErrors, ...probe.consoleErrors].filter((m) => m.includes("#418"));
  expect(hydration, "React hydration errors").toEqual([]);
}

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL() });

analyticsPortal("Analytics — scripts that change the page @analytics", analyticsScenario(), () => {
  test("#2: direct load of an API page keeps the scripts' elements", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    await new DocsPage(page).open(routes.apiFindPetsByStatus);
    await probe.waitForListedScripts();
    await probe.waitForEvents("docs_page_view");

    await expectScriptElementsIntact(page, probe);
    await expect(probe.consentBanner, "consent banner on <body>").toBeVisible();
  });

  test("#2: a guide, then the API reference (another layout), keeps the scripts' elements", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForListedScripts();
    await docs.openTab("API Reference");
    await probe.waitForEvents("docs_page_view", 2);

    await expectScriptElementsIntact(page, probe);
  });
});
