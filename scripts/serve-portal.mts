/**
 * Generates a portal with the APIMatic CLI and serves the static output, so
 * Playwright has something to point a browser at.
 *
 * Two stages, the same two commands you'd run by hand:
 *
 *   1. apimatic portal generate --input test-builds/<name>   -> <build>/portal
 *   2. http-server -c-1 --cors                               (inside portal/)
 *
 * `-c-1` disables caching, so a regenerated portal is served immediately rather
 * than from a stale cache — which would otherwise show up as a snapshot that
 * mysteriously refuses to change.
 *
 * Playwright's `webServer` runs this with no arguments (see playwright.config.ts).
 * Run it directly to keep a portal up across several test runs:
 *
 *   pnpm portal:serve                  # generate, then serve
 *   pnpm portal:serve --no-generate    # serve what's already generated
 *   pnpm portal:generate               # generate only, don't serve
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import dotenv from "dotenv";
import { noteRetry, retryableFailure } from "../utils/generate-retry.ts";
import {
  buildDir,
  generatedDir,
  portalConfig,
  portalName,
  portalPort,
  requireGeneratedDir,
} from "../utils/env.ts";

dotenv.config({ quiet: true });

const has = (flag: string) => process.argv.includes(flag);

const skipGenerate = has("--no-generate");
const generateOnly = has("--generate-only");

const portal = portalConfig();
const input = buildDir();
const output = generatedDir();
const port = portalPort();

/**
 * Runs a command and resolves when it exits 0.
 *
 * `shell: true` on Windows because both `apimatic` and `http-server` are .cmd
 * shims, and Node refuses to spawn a .cmd without a shell.
 */
function run(cmd: string, args: string[], cwd?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`)),
    );
  });
}

/**
 * Runs a command with its output shown as usual and also captured, so a
 * failure can be checked for the CLI's known flaky crash.
 */
function runTeed(cmd: string, args: string[]): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ["inherit", "pipe", "pipe"],
      shell: process.platform === "win32",
    });
    let captured = "";
    child.stdout.on("data", (chunk) => {
      captured += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk) => {
      captured += chunk;
      process.stderr.write(chunk);
    });
    child.on("error", reject);
    child.on("exit", (code) => resolve({ code, output: captured }));
  });
}

console.log(`[serve-portal] portal    : ${portalName()} (${portal.label})`);
console.log(`[serve-portal] build in  : ${input}`);
console.log(`[serve-portal] output    : ${output}`);
console.log(`[serve-portal] port      : ${port}`);

// ---- 1. generate
if (skipGenerate) {
  console.log("[serve-portal] --no-generate: serving the existing portal/ output");
} else {
  // --force so a regenerate doesn't stop to ask about overwriting, which would
  // hang CI. The destination defaults to <input>/portal, which is what
  // generatedDir() resolves to — keep the two in step.
  //
  // One retry, and only for the CLI's known flaky failures (utils/generate-retry.ts).
  // The failed attempt's build log is copied to test-results/ first, because
  // the retry's --force replaces it.
  const generate = ["portal", "generate", "--input", input, "--force"];
  for (let attempt = 1; ; attempt++) {
    const { code, output } = await runTeed("apimatic", generate);
    if (code === 0) break;
    const reason = retryableFailure(output, false);
    if (!reason || attempt > 1) {
      throw new Error(`apimatic ${generate.join(" ")} exited with code ${code}`);
    }
    keepFailedLog(attempt);
    noteRetry(`the ${portalName()} build`, reason);
  }
}

/** Copies the CLI's build log aside before a retry overwrites it. */
function keepFailedLog(attempt: number): void {
  const log = path.join(output, "apimatic-debug", "build.log");
  if (!fs.existsSync(log)) return;
  const kept = path.resolve("test-results", "generate", `${portalName()}-attempt-${attempt}-build.log`);
  fs.mkdirSync(path.dirname(kept), { recursive: true });
  fs.copyFileSync(log, kept);
  console.log(`[serve-portal] kept the failed attempt's build log at ${kept}`);
}

if (generateOnly) {
  console.log("[serve-portal] --generate-only: stopping after generate");
  process.exit(0);
}

// ---- 2. serve
// Fails with a clear message if generation was skipped and there's nothing there.
const root = requireGeneratedDir();

// `-a 127.0.0.1` to match the baseURL: binding all interfaces isn't needed, and
// pinning IPv4 avoids the localhost/::1 mismatch that reads as connection refused.
await run("http-server", [root, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--cors", "--silent"]);
