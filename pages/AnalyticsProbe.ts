import { type Locator, type Page, expect } from "@playwright/test";
import { BasePage } from "./BasePage.ts";
import { parseGaHit, type GaEvent } from "../utils/analytics.ts";

/** One portal event as `window.apimatic.analytics.subscribe()` delivers it. */
export type PortalEvent = {
  name: string;
  params: Record<string, unknown>;
  time: number;
  version: number;
};

/**
 * What the analytics fixture scripts and Google's tag leave behind on a page,
 * plus the elements those scripts draw.
 *
 * The fixtures live in fixtures/analytics/static/js/ and are added to a copy
 * of petstore by `analyticsScenario()` (utils/analytics.ts):
 *   qa-recorder.js      pushes every event to `window.__qaEvents`, counts its
 *                       own runs (`__qaRecorderRuns`), logs `__qaLoadOrder`
 *   consent-banner.js   the Accept/Reject banner; stores the answer in
 *                       localStorage `qa_consent` and re-reports it on load
 *   version-switcher.js a <select> in the top bar
 *   feedback-widget.js  "Was this page helpful?" under the article
 *   *-probe.js          only log themselves to `__qaLoadOrder`
 *
 * Create it with `AnalyticsProbe.attach(page)` before the first navigation:
 * that's what keeps test traffic out of the real Google Analytics and
 * Mixpanel, and starts recording requests.
 *
 * Note `__qaEvents` lives on the page, so a full navigation (`page.goto`,
 * reload) starts it again from empty. Read it before navigating away.
 */
export class AnalyticsProbe extends BasePage {
  /** Every GA4 event that reached the mocked `/g/collect`, in arrival order. */
  readonly gaEvents: GaEvent[] = [];
  /** Every URL the page requested, in order. */
  readonly requests: string[] = [];
  /** Uncaught page errors, e.g. React's hydration error #418. */
  readonly pageErrors: string[] = [];
  /** `console.error` messages — the portal logs a throwing subscriber here. */
  readonly consoleErrors: string[] = [];

  /** consent-banner.js's banner, appended to <body> on a first visit. */
  readonly consentBanner: Locator;
  readonly consentAcceptButton: Locator;
  /** version-switcher.js's <select>, appended to the top bar. */
  readonly versionSelect: Locator;
  /** feedback-widget.js's box, appended to the article. `data-page` says which page it was drawn for. */
  readonly feedbackWidget: Locator;

  constructor(page: Page) {
    super(page);
    this.consentBanner = page.locator("#qa-consent-banner");
    this.consentAcceptButton = page.locator("#qa-consent-accept");
    this.versionSelect = page.locator("#qa-version-select");
    this.feedbackWidget = page.locator("#qa-feedback");

    page.on("request", (request) => this.requests.push(request.url()));
    page.on("pageerror", (error) => this.pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") this.consoleErrors.push(message.text());
    });
  }

  /** A probe whose tracker mocks are in place. Call before the first `goto`. */
  static async attach(page: Page): Promise<AnalyticsProbe> {
    const probe = new AnalyticsProbe(page);
    await probe.mockTrackers();
    return probe;
  }

  /**
   * Answers GA4's collect endpoint and Mixpanel locally, recording the GA
   * events. The Google tag itself (googletagmanager.com/gtag/js) still loads
   * for real: it's what sets the cookies and applies consent.
   *
   * A regex rather than a glob: gtag may send to a regional host
   * (region1.google-analytics.com), which `**\/google-analytics.com` misses.
   */
  async mockTrackers(): Promise<void> {
    const context = this.page.context();
    await context.route(/google-analytics\.com\/g\/collect/, (route) => {
      this.gaEvents.push(...parseGaHit(route.request()));
      return route.fulfill({ status: 204 });
    });
    await context.route(/\.mixpanel\.com\//, (route) => route.fulfill({ status: 200, body: "1" }));
  }

  /** Resolves once qa-recorder.js has run. Listed scripts run after the page's `load`. */
  async waitForListedScripts(): Promise<void> {
    await this.page.waitForFunction(() => (window as any).__qaRecorderRuns >= 1, null, {
      timeout: 30_000,
    });
  }

  /** What qa-recorder.js has received so far on this page. */
  async events(): Promise<PortalEvent[]> {
    return this.page.evaluate(() => (window as any).__qaEvents ?? []);
  }

  async eventsNamed(name: string): Promise<PortalEvent[]> {
    return (await this.events()).filter((e) => e.name === name);
  }

  /** Waits until at least `count` events called `name` have arrived, and returns them all. */
  async waitForEvents(name: string, count = 1): Promise<PortalEvent[]> {
    await expect
      .poll(async () => (await this.eventsNamed(name)).length, {
        message: `waiting for ${count} "${name}" event(s)`,
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(count);
    return this.eventsNamed(name);
  }

  /**
   * The shape of the first recorded event: its own keys, and whether the
   * event and its params are frozen (scripts mustn't be able to edit what
   * the next subscriber receives).
   */
  async firstEventShape(): Promise<{ keys: string[]; frozen: boolean; paramsFrozen: boolean }> {
    return this.page.evaluate(() => {
      const event = (window as any).__qaEvents[0];
      return {
        keys: Object.keys(event).sort(),
        frozen: Object.isFrozen(event),
        paramsFrozen: Object.isFrozen(event.params),
      };
    });
  }

  /**
   * Subscribes now, as a script loaded late would, and reports what it got:
   * how many events arrived before `subscribe()` returned, and every event
   * delivered within `waitMs`, next to what qa-recorder.js holds.
   */
  async subscribeLate(waitMs = 500): Promise<{
    deliveredSynchronously: number;
    delivered: Array<{ name: string; time: number }>;
    recorded: Array<{ name: string; time: number }>;
  }> {
    return this.page.evaluate(async (waitMs) => {
      const delivered: Array<{ name: string; time: number }> = [];
      const w = window as any;
      w.apimatic.analytics.subscribe((e: any) => delivered.push({ name: e.name, time: e.time }));
      const deliveredSynchronously = delivered.length;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      const recorded = w.__qaEvents.map((e: any) => ({ name: e.name, time: e.time }));
      return { deliveredSynchronously, delivered, recorded };
    }, waitMs);
  }

  /**
   * Sets up three subscribers to check the subscribe() contract, then waits
   * for the replay to land:
   *   - `a` unsubscribes straight after, twice
   *   - one that throws on every event
   *   - `b`, subscribed after the thrower
   * and tries `subscribe("x")`. Trigger an event, then read the result with
   * `subscribeContractResult()`.
   */
  async startSubscribeContract(): Promise<void> {
    await this.page.evaluate(async () => {
      const w = window as any;
      const t = (w.__qaContract = {
        a: [] as string[],
        b: [] as string[],
        aAfterUnsubscribe: 0,
        secondUnsubscribeError: null as string | null,
        badArgumentError: null as string | null,
      });
      const subscribe = w.apimatic.analytics.subscribe;
      const unsubscribeA = subscribe((e: any) => t.a.push(e.name));
      subscribe(() => {
        throw new Error("qa-subscriber-throws");
      });
      subscribe((e: any) => t.b.push(e.name));
      try {
        subscribe("x");
        t.badArgumentError = "(nothing thrown)";
      } catch (error) {
        t.badArgumentError = error instanceof TypeError ? "TypeError" : String(error);
      }
      // Let the replay of earlier events reach `a` before it unsubscribes.
      await new Promise((resolve) => setTimeout(resolve, 300));
      unsubscribeA();
      try {
        unsubscribeA();
      } catch (error) {
        t.secondUnsubscribeError = String(error);
      }
      t.aAfterUnsubscribe = t.a.length;
    });
  }

  async subscribeContractResult(): Promise<{
    a: string[];
    b: string[];
    aAfterUnsubscribe: number;
    secondUnsubscribeError: string | null;
    badArgumentError: string | null;
  }> {
    return this.page.evaluate(() => (window as any).__qaContract);
  }

  /** `typeof window.apimatic.analytics.subscribe`, and what calling it returns. */
  async subscribeApi(): Promise<{ subscribe: string; returns: string }> {
    return this.page.evaluate(() => {
      const subscribe = (window as any).apimatic?.analytics?.subscribe;
      if (typeof subscribe !== "function") return { subscribe: typeof subscribe, returns: "n/a" };
      return { subscribe: "function", returns: typeof subscribe(() => {}) };
    });
  }

  /** The order the logging fixtures ran in. Not every fixture logs itself. */
  async loadOrder(): Promise<string[]> {
    return this.page.evaluate(() => (window as any).__qaLoadOrder ?? []);
  }

  /** How many times qa-recorder.js has run on this page load. */
  async recorderRuns(): Promise<number> {
    return this.page.evaluate(() => (window as any).__qaRecorderRuns ?? 0);
  }

  /** `window.dataLayer`, with gtag's `arguments` objects turned into arrays. */
  async dataLayer(): Promise<unknown[]> {
    return this.page.evaluate(() =>
      ((window as any).dataLayer ?? []).map((entry: unknown) =>
        Object.prototype.toString.call(entry) === "[object Arguments]"
          ? Array.from(entry as ArrayLike<unknown>)
          : entry,
      ),
    );
  }

  /** The `docs_*` events the portal pushed to `dataLayer` as `{ event, docs }`. */
  async dataLayerDocsEvents(): Promise<Array<{ event: string; docs: Record<string, unknown> }>> {
    return (await this.dataLayer()).filter(
      (e): e is { event: string; docs: Record<string, unknown> } =>
        typeof e === "object" && e !== null && String((e as any).event ?? "").startsWith("docs_"),
    );
  }

  /**
   * The `src` of every script in <head>, in document order. Same-origin ones
   * as a path (`/js/a.js`), the rest as the full URL.
   */
  async headScriptSources(): Promise<string[]> {
    return this.page.evaluate(() =>
      Array.from(document.head.querySelectorAll<HTMLScriptElement>("script[src]")).map((s) => {
        const url = new URL(s.src);
        return url.origin === location.origin ? url.pathname : url.href;
      }),
    );
  }

  /** The `type` attribute of every script in <head>, keyed by its src. Empty means classic. */
  async headScriptTypes(): Promise<Record<string, string>> {
    return this.page.evaluate(() =>
      Object.fromEntries(
        Array.from(document.head.querySelectorAll<HTMLScriptElement>("script[src]")).map((s) => [
          s.getAttribute("src"),
          s.getAttribute("type") ?? "",
        ]),
      ),
    );
  }

  /** How many times `path` (e.g. "/js/a.js") was requested from the portal. */
  requestCount(path: string): number {
    const origin = new URL(this.page.url()).origin;
    return this.requests.filter((url) => {
      const u = new URL(url);
      return u.origin === origin && u.pathname === path;
    }).length;
  }

  /** Requests for the Google tag (gtag.js / gtm.js). */
  googleTagRequests(): string[] {
    return this.requests.filter((url) => /googletagmanager\.com\/(gtag\/js|gtm\.js)/.test(url));
  }

  /** The names of the cookies set so far, e.g. `_ga`, `_ga_TEST000000`. */
  async cookieNames(): Promise<string[]> {
    return (await this.page.context().cookies()).map((c) => c.name);
  }

  /**
   * Accept on the consent banner. The fixture then sends
   * `gtag('consent','update', … 'granted')` and stores the answer.
   */
  async acceptConsent(): Promise<void> {
    await this.consentAcceptButton.click();
    await this.consentBanner.waitFor({ state: "detached" });
  }

  /** The `gtag('consent','update')` calls consent-banner.js made on this page load. */
  async consentUpdates(): Promise<Array<{ value: string; atMs: number }>> {
    return this.page.evaluate(() => (window as any).__qaConsentUpdates ?? []);
  }

  /**
   * This page load's id as GA sends it (`_p`): the time of the tag's
   * `gtag('js', new Date())` call, in ms. Hits from the page before a reload
   * can still arrive after it (GA flushes its batch on unload), so filter on
   * this rather than on arrival order.
   */
  async gaPageId(): Promise<string> {
    const entry = (await this.dataLayer()).find(
      (e): e is [string, string] => Array.isArray(e) && e[0] === "js",
    );
    if (!entry) throw new Error("No gtag('js') entry in dataLayer — the Google tag isn't on this page");
    return String(new Date(entry[1]).getTime());
  }

  /** Waits for GA events sent by the current page load and matching `match`. */
  async waitForGaEventsOfThisPage(match: (e: GaEvent) => boolean = () => true): Promise<GaEvent[]> {
    const pageId = await this.gaPageId();
    return this.waitForGaEvents(0, (e) => e.params._p === pageId && match(e));
  }

  /**
   * Waits for GA events after index `from` (a `gaEvents.length` read earlier)
   * and returns them. GA batches and holds hits for a few seconds, so this
   * polls rather than reading once.
   */
  async waitForGaEvents(
    from: number,
    match: (e: GaEvent) => boolean = () => true,
  ): Promise<GaEvent[]> {
    await expect
      .poll(() => this.gaEvents.slice(from).filter(match).length, {
        message: "waiting for a GA4 hit",
        timeout: 30_000,
      })
      .toBeGreaterThan(0);
    return this.gaEvents.slice(from).filter(match);
  }
}
