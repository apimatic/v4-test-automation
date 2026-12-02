/**
 * When a failed portal generation is worth one more try.
 *
 * Tests themselves never retry: a test that passes on its second go hides a
 * real problem. Generation is different — it's the setup every test stands
 * on, and the CLI has one known flaky failure that has nothing to do with the
 * build under test: its local prerender loses a connection to its own
 * preview server and the whole build dies (`fetch failed` / `ECONNRESET`,
 * apimatic-io#2276). A generation can also hang. Either one gets one retry.
 *
 * Anything else — the CLI refusing the build, a validation error — fails the
 * same way every time, so it's never retried.
 *
 * Every retry is loud (see `noteRetry`), so the crash rate stays visible in
 * CI rather than being quietly absorbed.
 */

/** Why this failure is worth a retry, or undefined when it isn't. */
export function retryableFailure(output: string, timedOut: boolean): string | undefined {
  if (timedOut) return "it hung past the time limit";
  if (/ECONNRESET|fetch failed/.test(output)) {
    return "its prerender lost a connection (ECONNRESET, apimatic-io#2276)";
  }
  return undefined;
}

/**
 * Says a generation is being retried — in the log, and in CI as a warning on
 * the run's summary page, so a green run that needed a retry still shows it.
 */
export function noteRetry(what: string, reason: string): void {
  const message = `Portal generation for ${what} failed because ${reason}. Retrying once.`;
  console.log(`[generate] ${message}`);
  if (process.env.GITHUB_ACTIONS) {
    console.log(`::warning title=Portal generation retried::${message}`);
  }
}
