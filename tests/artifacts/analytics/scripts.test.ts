import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import type { GeneratedPortal } from "../../../utils/artifacts.ts";
import {
  ANALYTICS_BUILD,
  analyticsScenario,
  declaredScripts,
  isLocalScript,
  servedScriptPath,
} from "../../../utils/analytics.ts";
import { cliAtLeast, generateScenario } from "../../../utils/scenario.ts";

/**
 * Stage 1: the `portal.scripts` files. A local script (`static/js/a.js`) must
 * be copied to the path the page loads it from (`js/a.js`), unchanged — with
 * or without `--no-analytics`, which only leaves the dropped categories out of
 * the page, not out of the build.
 *
 * Which scripts end up in the page, and in what order, is checked at runtime
 * (tests/functional/analytics/), not read out of the minified bundle here.
 * The CLI's refusals of a bad `portal.scripts` entry are covered by the
 * test-v4-cli skill, as for portal.site and portal.brand.
 */

const scenarios: Array<{ title: string; flags: string[] }> = [
  { title: "as listed", flags: [] },
  { title: "with --no-analytics", flags: ["--no-analytics"] },
];

test.describe("Analytics — portal.scripts files @artifacts", () => {
  // portal.scripts and --no-analytics arrived in CLI 2.3.0; older CLIs refuse the build.
  test.skip(!cliAtLeast("2.3.0"), "portal.scripts needs CLI 2.3.0 or newer");

  for (const { title, flags } of scenarios) {
    test.describe(title, () => {
      let portal: GeneratedPortal;

      test.beforeAll(async () => {
        portal = await generateScenario(`scripts ${title}`, analyticsScenario(), {
          build: ANALYTICS_BUILD,
          flags,
        });
      });
      test.afterAll(() => portal?.cleanup());

      test("every local script is copied to its served path, unchanged", () => {
        const local = declaredScripts(portal.config()).filter(isLocalScript);
        // Guard: a build with no local scripts would pass this vacuously.
        expect(local.length, "local scripts declared in portal.scripts").toBeGreaterThan(0);

        const problems: string[] = [];
        for (const script of local) {
          const served = servedScriptPath(script.src).slice(1);
          if (!portal.exists(served)) {
            problems.push(`${script.src} (${script.category}): ${served} is missing from the output`);
            continue;
          }
          const declared = fs.readFileSync(path.join(portal.srcDir, script.src));
          const produced = fs.readFileSync(portal.path(served));
          if (!declared.equals(produced)) {
            problems.push(`${script.src} (${script.category}): ${served} differs from the source file`);
          }
        }
        expect(problems).toEqual([]);
      });
    });
  }
});
