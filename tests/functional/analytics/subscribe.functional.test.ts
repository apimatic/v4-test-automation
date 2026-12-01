import { test, expect } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import { ANALYTICS_ROUTES as routes, analyticsPortal, analyticsScenario } from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL } from "../../../utils/serve.ts";

/**
 * Stage 3: the contract of `window.apimatic.analytics.subscribe()`, the API
 * listed scripts get portal events from. IDs are
 * the manual QA run's (E-xx).
 */

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL(), permissions: ["clipboard-read", "clipboard-write"] });

analyticsPortal("Analytics — subscribe() @analytics", analyticsScenario(), () => {
  test("E-02/03: an event is { name, params, time, version: 1 }, frozen", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    await new DocsPage(page).open(routes.guideCodeFences);
    const [view] = await probe.waitForEvents("docs_page_view");

    const shape = await probe.firstEventShape();
    expect(shape.keys).toEqual(["name", "params", "time", "version"]);
    expect(view.version).toBe(1);
    expect(typeof view.time).toBe("number");
    expect(typeof view.params.page_location).toBe("string");
    expect(shape.frozen, "event frozen").toBe(true);
    expect(shape.paramsFrozen, "params frozen").toBe(true);
  });

  test("E-04/05: a late subscriber gets every earlier event, in order, after subscribe() returns", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForEvents("docs_page_view");
    // A second kind of event, so "in order" means something.
    await docs.copyPageMarkdown();
    await probe.waitForEvents("docs_markdown_copy");

    const late = await probe.subscribeLate();
    expect(late.deliveredSynchronously, "events delivered before subscribe() returned").toBe(0);
    expect(late.delivered).toEqual(late.recorded);
  });

  test("E-06/07/08: unsubscribe, a throwing callback, and a bad argument", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForEvents("docs_page_view");

    await probe.startSubscribeContract();
    await docs.copyPageMarkdown();
    await expect
      .poll(async () => (await probe.subscribeContractResult()).b, { timeout: 15_000 })
      .toContain("docs_markdown_copy");
    const result = await probe.subscribeContractResult();

    // E-06: the returned function stops delivery, and calling it twice is safe.
    expect(result.a.length, "events `a` got after unsubscribing").toBe(result.aAfterUnsubscribe);
    expect(result.secondUnsubscribeError, "second unsubscribe threw").toBeNull();
    // E-07: a callback that throws is logged, and the one after it still gets events.
    const logged = [...probe.consoleErrors, ...probe.pageErrors].join("\n");
    expect(logged, "the throwing callback's error was logged").toContain("qa-subscriber-throws");
    // E-08: anything but a function is refused.
    expect(result.badArgumentError, 'subscribe("x")').toBe("TypeError");
  });
});
