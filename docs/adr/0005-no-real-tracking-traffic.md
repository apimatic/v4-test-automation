# 0005. Browser tests send no real analytics traffic

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

The analytics tests trigger GA4 hits and could trigger Mixpanel events. During
manual testing, a Mixpanel token in a fixture belonged to the live "APIMATIC
ANALYTICS" project, and 100+ test events reached it before anyone noticed.

The tests still need GA's side: the hits' consent state (`gcs`), event names
and parameters, and the `_ga` cookies the real Google tag sets.

## Decision

`AnalyticsProbe.attach(page)` (`pages/AnalyticsProbe.ts`) answers GA4's
`/g/collect` and `*.mixpanel.com` locally before the first navigation, and
records the GA hits for assertions. The Google tag itself
(`googletagmanager.com/gtag/js`) loads for real, since it's what applies
consent and sets cookies. The measurement ID is fake (`G-TEST000000`), and no
fixture carries a real token.

GA4's own side (DebugView) is checked by hand once per release.

## Alternatives considered

- **A dedicated test GA property and Mixpanel project** — exercises the real
  pipeline, but needs credentials in CI, and a misconfigured run still sends
  data somewhere real.
- **Block the Google tag too** — fully offline, but loses cookies and consent
  behaviour, which are what the consent tests check.

## Consequences

- No test run can pollute production analytics.
- The tests need internet access, for the Google tag.
- A change on Google's side (hit format, batching) can break hit parsing
  without any portal change; `parseGaHit()` documents what it relies on.
