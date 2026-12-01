import { test, expect, type Page } from "@playwright/test";
import { AnalyticsProbe } from "../../../pages/AnalyticsProbe.ts";
import { ApiReferencePage } from "../../../pages/ApiReferencePage.ts";
import { DocsPage } from "../../../pages/DocsPage.ts";
import { ANALYTICS_ROUTES as routes, analyticsPortal, analyticsScenario, bareUrl } from "../../../utils/analytics.ts";
import { cliAtLeast } from "../../../utils/scenario.ts";
import { scenarioBaseURL } from "../../../utils/serve.ts";

/**
 * Stage 3: the `docs_*` events the portal sends, read through qa-recorder.js
 * (`window.__qaEvents`), and what reaches dataLayer and GA4. IDs are
 * the manual QA run's (C-xx, S-04, G-xx, #6).
 *
 * 2.3.0-beta.1 sent `language` and `result`; they were renamed, so each case
 * also checks the old key is gone.
 *
 * Remember `__qaEvents` starts again on every full page load: read what a
 * page sent before leaving it.
 */

/** The only word on the search-target page, and on no other. */
const SEARCH_WORD = "quokkazephyr";
/** A different term for "typed, then closed": the portal doesn't report a term twice in a row. */
const SEARCH_ABANDONED = "webhooks";

/** Answer the playground's call to the petstore API with 200, preflight included. */
async function answerPetstore(page: Page): Promise<void> {
  await page.route("https://petstore3.swagger.io/**", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "*",
      },
      contentType: "application/json",
      body: route.request().method() === "OPTIONS" ? "" : "[]",
    }),
  );
}

test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");
test.use({ baseURL: scenarioBaseURL(), permissions: ["clipboard-read", "clipboard-write"] });

analyticsPortal("Analytics — portal events @analytics", analyticsScenario(), () => {
  test("C-01: one docs_page_view per page; a hash change adds none", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForEvents("docs_page_view");
    await docs.openTab("Guides");
    await docs.openTab("API Reference");

    const views = await probe.waitForEvents("docs_page_view", 3);
    expect(views.length).toBe(3);
    expect(bareUrl(String(views[2].params.page_location))).toBe(bareUrl(page.url()));
    // The portal's own page_view commands — GA can add its own on history
    // changes, so count what the portal pushed, not what GA received.
    const pageViewCommands = (await probe.dataLayer()).filter(
      (e) => Array.isArray(e) && e[0] === "event" && e[1] === "page_view",
    );
    expect(pageViewCommands.length, "gtag('event','page_view') in dataLayer").toBe(3);

    await page.evaluate(() => (location.hash = "qa-hash"));
    // Nothing to wait for if it works: give a wrong event time to arrive.
    await page.waitForTimeout(1_000);
    expect((await probe.eventsNamed("docs_page_view")).length, "after a hash change").toBe(3);
  });

  test("C-02/03/04, S-04: docs_search for a pick, an abandoned search, an empty one and a long term", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForEvents("docs_page_view");

    // C-02: pick a result with the keyboard.
    await docs.searchAndPickWithKeyboard(SEARCH_WORD);
    const landedOn = page.url().split("#")[0];
    const [picked] = await probe.waitForEvents("docs_search", 1);

    // C-03: type, wait for results, close.
    await docs.openSearch();
    await docs.typeSearch(SEARCH_ABANDONED);
    await docs.searchResultsMatching(SEARCH_ABANDONED).first().waitFor();
    await docs.closeSearch();
    const [, abandoned] = await probe.waitForEvents("docs_search", 2);

    // C-04: open and close without typing — no event.
    await docs.openSearch();
    await docs.closeSearch();

    // S-04: a 130-character term.
    await docs.openSearch();
    await docs.typeSearch("q".repeat(130));
    await docs.closeSearch();
    const searches = await probe.waitForEvents("docs_search", 3);

    expect(Object.keys(picked.params).sort()).toEqual([
      "page_location",
      "picked_result",
      "result_count",
      "search_term",
    ]);
    expect(picked.params.search_term).toBe(SEARCH_WORD);
    expect(picked.params.picked_result, "picked_result is the page opened, without #").toBe(
      landedOn,
    );
    expect(typeof picked.params.result_count).toBe("number");
    expect(picked.params, "renamed from beta.1").not.toHaveProperty("result");

    expect(abandoned.params.search_term).toBe(SEARCH_ABANDONED);
    expect(abandoned.params.picked_result).toBe("");

    expect(searches.length, "an empty search sends nothing").toBe(3);
    expect(String(searches[2].params.search_term).length, "search_term is capped").toBe(100);
  });

  test("C-05, C-13, G-01/03: code_language per fence class, and the dataLayer and GA side", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.guideCodeFences);
    await probe.waitForEvents("docs_page_view");

    // The page's four fences, in order: ts, sh, python, no language.
    await expect(docs.codeBlocks).toHaveCount(4);
    for (let i = 0; i < 4; i++) await docs.copyCodeBlock(docs.codeBlocks.nth(i));

    const copies = await probe.waitForEvents("docs_code_copy", 4);
    expect(copies.map((e) => e.params.code_language)).toEqual([
      "typescript",
      "shellscript",
      "python",
      "plaintext",
    ]);
    for (const copy of copies) expect(copy.params, "renamed from beta.1").not.toHaveProperty("language");

    // C-13: each event goes to dataLayer as { docs: null } (clearing the last
    // one's params), then { event, docs: params }.
    const layer = await probe.dataLayer();
    const recorded = await probe.events();
    const problems: string[] = [];
    for (const event of recorded) {
      const at = layer.findIndex(
        (e: any) => e?.event === event.name && JSON.stringify(e.docs) === JSON.stringify(event.params),
      );
      if (at === -1) problems.push(`${event.name}: not in dataLayer`);
      else if (JSON.stringify(layer[at - 1]) !== JSON.stringify({ docs: null }))
        problems.push(`${event.name}: not preceded by { docs: null }`);
    }
    expect(problems).toEqual([]);

    // G-01/03: GA4 gets the events without the docs_ prefix, params as ep.*.
    const gaCopies = await probe.waitForGaEvents(0, (e) => e.name === "code_copy");
    expect(gaCopies[0].params["ep.code_language"]).toBeTruthy();
    const prefixed = probe.gaEvents.filter((e) => e.name.startsWith("docs_")).map((e) => e.name);
    expect(prefixed, "GA4 event names with the docs_ prefix").toEqual([]);
  });

  test("#6: code_language outside Markdown — sample tabs, response example, playground, SDK page", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const api = new ApiReferencePage(page);
    await api.open(routes.apiFindPetsByStatus);
    await probe.waitForEvents("docs_page_view");

    await api.copyCodeSample("cURL"); // the default tab
    await api.selectCodeSample("Python"); // proves the active tab is the one reported
    await api.copyCodeSample("Python");
    await api.responseExampleCopyButton.click();
    await api.openPlayground();
    await api.copyCodeBlock(api.playgroundRequestSnippet);

    const apiCopies = await probe.waitForEvents("docs_code_copy", 4);
    expect(apiCopies.map((e) => e.params.code_language)).toEqual([
      "shellscript",
      "python",
      "json",
      "shellscript",
    ]);

    await api.open(routes.sdkCsharp);
    await probe.waitForEvents("docs_page_view");
    await api.copyCodeBlock(api.titledCodeBlock("C#").first());
    const [sdkCopy] = await probe.waitForEvents("docs_code_copy", 1);
    expect(sdkCopy.params.code_language).toBe("csharp");
  });

  test("C-06: docs_sdk_download names the SDK's language", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.sdkCsharp);
    await probe.waitForEvents("docs_page_view");

    await Promise.all([page.waitForEvent("download"), docs.downloadSdkLink().click()]);

    const [download] = await probe.waitForEvents("docs_sdk_download");
    expect(download.params.sdk_language).toBe("csharp");
    expect(download.params, "renamed from beta.1").not.toHaveProperty("language");
  });

  test("C-07: docs_api_request for a playground call that answers and one that fails", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const api = new ApiReferencePage(page);
    // Answered here rather than by the real petstore server: what's under test
    // is the event the portal sends, not the API.
    await answerPetstore(page);
    await api.open(routes.apiFindPetsByStatus);
    await api.openPlayground();
    await api.sendRequest();
    const [answered] = await probe.waitForEvents("docs_api_request", 1);

    await page.unroute("https://petstore3.swagger.io/**");
    await page.route("https://petstore3.swagger.io/**", (route) => route.abort());
    await api.sendButton.click();
    const [, failed] = await probe.waitForEvents("docs_api_request", 2);

    // Only these four: no URL, headers or body leave the page.
    expect(Object.keys(answered.params).sort()).toEqual([
      "duration_ms",
      "endpoint",
      "page_location",
      "status",
    ]);
    expect(answered.params.endpoint).toBe("GET /pet/findByStatus");
    expect(answered.params.status).toBe("200");
    expect(typeof answered.params.duration_ms).toBe("number");
    expect(failed.params.status).toBe("client_error");
  });

  test("C-08/09: docs_markdown_copy and docs_plugin_install", async ({ page }) => {
    const probe = await AnalyticsProbe.attach(page);
    const docs = new DocsPage(page);
    await docs.open(routes.contextPlugin);
    await probe.waitForEvents("docs_page_view");

    await docs.copyPageMarkdown();
    await docs.copyCodeBlock(docs.titledCodeBlock("Terminal"));

    expect(await probe.waitForEvents("docs_markdown_copy")).toHaveLength(1);
    expect(await probe.waitForEvents("docs_plugin_install")).toHaveLength(1);
  });

  test("C-10: a missing page sends docs_not_found, with the referrer's query left off, and a page view", async ({
    page,
    baseURL,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    const referrer = `${baseURL}${routes.guideCodeFences}?utm_source=qa&secret=1`;
    await page.goto(routes.missingPage, { referer: referrer });
    await probe.waitForListedScripts();

    const [notFound] = await probe.waitForEvents("docs_not_found");
    expect(await probe.waitForEvents("docs_page_view")).toHaveLength(1);
    expect(notFound.params.page_referrer).toBe(referrer.split("?")[0]);
  });

  test("C-11: page_location keeps utm_ and click-id parameters, drops the rest and the hash", async ({
    page,
  }) => {
    const probe = await AnalyticsProbe.attach(page);
    await page.goto(`${routes.guideCodeFences}?utm_source=qa&gclid=g1&foo=z#frag`);
    const [view] = await probe.waitForEvents("docs_page_view");

    const location = new URL(String(view.params.page_location));
    expect(Object.fromEntries(location.searchParams)).toEqual({ utm_source: "qa", gclid: "g1" });
    expect(location.hash).toBe("");
  });
});
