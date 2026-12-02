import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { test, type TestInfo } from "@playwright/test";
import { buildDirOf, portalName } from "./env.ts";
import { GeneratedPortal, type ApimaticConfig } from "./artifacts.ts";
import { noteRetry, retryableFailure } from "./generate-retry.ts";

/**
 * Generates a portal from a modified copy of the build, for the artifact suite.
 *
 *   1. copy test-builds/<name>/src  -> <temp>/src
 *   2. apply the scenario's changes to the copy
 *   3. apimatic portal generate --input <temp>   -> <temp>/portal
 *
 * The vendored build is never touched — every scenario starts from a fresh
 * copy, so one scenario's edits can't leak into the next one, or into the
 * portal the visual suite serves.
 *
 * Each generation is a real CLI run (~35s, ~13 MB), so give a scenario its own
 * `test.describe` with a `beforeAll`, and let every test in it read the same
 * output rather than generating per test.
 */

/** What a scenario changes in its copy of `src/`. All paths are relative to `src/`. */
export type ScenarioChanges = {
  /** Edit apimatic.json. Mutate the object you're given; it's written back for you. */
  config?: (config: ApimaticConfig) => void;
  /** Files to create or overwrite, as `{ "content/guides/new.md": "# New" }`. */
  files?: Record<string, string>;
  /** Files or folders to delete, e.g. `["spec/APIMATIC-META.json"]`. */
  remove?: string[];
};

export type ScenarioOptions = {
  /**
   * Which build under test-builds/ to copy. Defaults to the one PORTAL selects;
   * name it when a suite is tied to one build, like the nav.json suite.
   */
  build?: string;
  /**
   * Extra `apimatic portal generate` flags, e.g. `["--no-analytics"]`. Only
   * bare `--flag` switches: the command runs through a shell, so anything else
   * is refused rather than escaped.
   */
  flags?: string[];
};

/**
 * Copies the build, applies `changes`, and generates a portal from the result.
 * Pass no changes to generate the build exactly as committed. Throws, with
 * the tail of the CLI's output, when the CLI refuses the build.
 *
 * Call `portal.cleanup()` in an `afterAll` when you're done with it. Set
 * KEEP_SCENARIOS=1 to keep the temp folders around for a look after the run.
 */
export async function generateScenario(
  name: string,
  changes: ScenarioChanges = {},
  options: ScenarioOptions = {},
): Promise<GeneratedPortal> {
  const flags = options.flags ?? [];
  const unsafe = flags.filter((flag) => !/^--[a-z][a-z-]*$/.test(flag));
  if (unsafe.length > 0) {
    throw new Error(`Scenario flags must be bare --switches, got ${unsafe.join(", ")}`);
  }
  const root = copyBuild(name, changes, options);

  try {
    const limit = generationLimitMs();
    // One retry, and only for the CLI's known flaky failures — see
    // utils/generate-retry.ts. The first attempt's log is kept either way.
    for (let attempt = 1; ; attempt++) {
      const { command, code, output, seconds, timedOut } = await runGenerate(root, flags, limit);
      recordGenerationTime(attempt === 1 ? name : `${name} (retry)`, seconds);
      if (code === 0 && !timedOut) return new GeneratedPortal(root, cleanOutput(output));

      const log = await keepBuildLog(root, name, attempt);
      const reason = retryableFailure(output, timedOut);
      if (reason && attempt === 1) {
        noteRetry(`scenario "${name}"`, reason);
        recordRetry(name, reason);
        continue;
      }
      const tried = attempt > 1 ? ` (on its retry)` : "";
      throw new Error(
        timedOut
          ? `${command} was still running after ${limit / 1000}s${tried}, so it was stopped. ` +
              `A build normally takes about 30s. Its last line says which stage it was stuck in ` +
              `("Generating artifacts" is APIMatic's server, "Building the portal" is the local build):\n` +
              tail(output, 30) +
              (log ? `\nThe CLI's build log so far is kept at ${log}` : "")
          : `${command} exited with code ${code}${tried}. Last of its output:\n` +
              tail(output, 30) +
              (log ? `\nThe CLI's full build log is kept at ${log}` : ""),
      );
    }
  } catch (error) {
    // The test never gets a portal to clean up, so do it here.
    removeRoot(root);
    throw error;
  }
}

/**
 * When the portal build fails, the CLI writes its full log to
 * `portal/apimatic-debug/build.log` — inside the temp folder that's about to
 * be deleted. This copies it into the test's output folder (test-results/,
 * which CI uploads on failure) and attaches it to the report, so the log that
 * explains the failure survives the run. Returns where the copy went, or
 * undefined when the CLI wrote no log (it refused the build before building).
 *
 * Outside a Playwright test there's no output folder, so the copy goes to the
 * OS temp folder instead.
 */
async function keepBuildLog(
  root: string,
  name: string,
  attempt = 1,
): Promise<string | undefined> {
  const log = path.join(root, "portal", "apimatic-debug", "build.log");
  if (!fs.existsSync(log)) return undefined;

  let info: TestInfo | undefined;
  try {
    info = test.info();
  } catch {
    // Not inside a test or hook.
  }
  const which = attempt === 1 ? "" : `-attempt-${attempt}`;
  const file = `build-${slug(name)}${which}.log`;
  const kept = info ? info.outputPath(file) : path.join(os.tmpdir(), `${Date.now()}-${file}`);
  fs.mkdirSync(path.dirname(kept), { recursive: true });
  fs.copyFileSync(log, kept);
  const label = `CLI build log — ${name}${attempt === 1 ? "" : ` (attempt ${attempt})`}`;
  await info?.attach(label, { path: kept, contentType: "text/plain" });
  return kept;
}

/** Makes the temp scenario folder: a copy of the build's `src/`, with `changes` applied. */
function copyBuild(name: string, changes: ScenarioChanges, options: ScenarioOptions): string {
  const build = options.build ?? portalName();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `v4-${build}-${slug(name)}-`));
  const src = path.join(root, "src");
  try {
    fs.cpSync(path.join(buildDirOf(build), "src"), src, { recursive: true });
    applyChanges(src, changes);
  } catch (error) {
    removeRoot(root);
    throw error;
  }
  return root;
}

function removeRoot(root: string): void {
  if (process.env.KEEP_SCENARIOS) {
    console.log(`[scenario] kept ${root}`);
    return;
  }
  fs.rmSync(root, { recursive: true, force: true });
}

/**
 * Applies a scenario's changes to a copy of `src/`. Exported for tests that
 * upload the edited copy to the API instead of generating it with the CLI.
 */
export function applyChanges(src: string, changes: ScenarioChanges): void {
  // Guards against a typo in a scenario quietly editing nothing (or something
  // outside the copy) — a scenario that changed nothing would still pass.
  const inSrc = (relative: string) => {
    const full = path.resolve(src, relative);
    if (!full.startsWith(src + path.sep)) {
      throw new Error(`Scenario path "${relative}" points outside src/`);
    }
    return full;
  };

  for (const relative of changes.remove ?? []) {
    const full = inSrc(relative);
    if (!fs.existsSync(full)) {
      throw new Error(`Scenario removes "${relative}", but the build has no such file`);
    }
    fs.rmSync(full, { recursive: true });
  }

  for (const [relative, content] of Object.entries(changes.files ?? {})) {
    const full = inSrc(relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }

  // Config last, so a scenario can both add a file and point apimatic.json at it.
  if (changes.config) {
    const configPath = path.join(src, "apimatic.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf-8")) as ApimaticConfig;
    changes.config(config);
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  }
}

/**
 * Runs the CLI with its output captured rather than streamed: its spinner
 * redraws hundreds of times and would bury the test report. On failure the
 * tail of the output goes into the error, which is the part that says why.
 *
 * One command string through a shell, because `apimatic` is a .cmd shim on
 * Windows and Node won't spawn one without a shell — and passing an args array
 * alongside `shell` is deprecated, since the args aren't escaped. The only
 * variable part is our own temp path, quoted.
 */
function runGenerate(
  input: string,
  flags: string[],
  limitMs: number,
): Promise<{ command: string; code: number | null; output: string; seconds: number; timedOut: boolean }> {
  const command = [`apimatic portal generate --input "${input}" --force`, ...flags].join(" ");
  const started = Date.now();
  return new Promise((resolve, reject) => {
    // Its own process group off Windows, so stopping it stops the CLI too,
    // not just the shell that started it.
    const child = spawn(command, { shell: true, detached: process.platform !== "win32" });
    let output = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stopProcessTree(child.pid);
    }, limitMs);
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      const seconds = Math.round((Date.now() - started) / 1000);
      resolve({ command, code, output, seconds, timedOut });
    });
  });
}

/**
 * How long a generation may run before it's stopped: 60s by default. Our
 * builds take about 30s, so anything past a minute is stuck, not slow — and
 * failing then, with the CLI's output, says where it got stuck, which the
 * 5-minute hook timeout never did. Set SCENARIO_TIMEOUT (in seconds) to allow
 * longer, e.g. on a slow machine.
 */
function generationLimitMs(): number {
  const seconds = Number(process.env.SCENARIO_TIMEOUT);
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000;
}

/**
 * Stops the shell and the CLI under it. On Windows, killing the shell alone
 * leaves the CLI running, so taskkill takes the whole tree.
 */
function stopProcessTree(pid: number | undefined): void {
  if (pid === undefined) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"]);
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    // Already gone.
  }
}

/**
 * Notes how long the generation took on the test's report, so a run shows how
 * close builds come to the limit.
 */
function recordGenerationTime(name: string, seconds: number): void {
  annotate("generation", `${name}: ${seconds}s`);
}

/** Notes a retried generation on the report, so a pass that needed one shows it. */
function recordRetry(name: string, reason: string): void {
  annotate("generation retried", `${name}: ${reason}`);
}

function annotate(type: string, description: string): void {
  try {
    test.info().annotations.push({ type, description });
  } catch {
    // Not inside a test or hook.
  }
}

/**
 * CLI output with colour codes stripped, each line trimmed, blank lines
 * dropped. The spinner redraws its line in place (cursor back to column 1,
 * then the next frame), so each line keeps only its last frame — what a
 * terminal would show, e.g. "⠋  Building the portal [48s]".
 */
function cleanOutput(output: string): string {
  return output
    .split(/\r?\n/)
    .map((line) => line.split(/\x1b\[999D|\r/).pop() ?? "")
    .join("\n")
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

/** The last `lines` lines of CLI output, with colour codes and spinner frames stripped. */
function tail(output: string, lines: number): string {
  return cleanOutput(output).split("\n").slice(-lines).join("\n");
}

/**
 * The CLI's output is a column of blocks, each opened by a symbol:
 *
 *   ▲  a warning — the build carries on
 *   ■  the build was refused; the reasons follow as `│  • …` lines
 *   ◇ ● └ …  progress and results
 *
 * A `│` line continues whichever block is open. This splits the output into
 * those blocks so a test can ask for the warnings alone.
 */
function cliBlocks(output: string): Array<{ symbol: string; lines: string[] }> {
  const blocks: Array<{ symbol: string; lines: string[] }> = [];
  let open: { symbol: string; lines: string[] } | undefined;
  for (const line of output.split("\n")) {
    if (line.startsWith("│")) {
      const text = line.slice(1).trim();
      if (open && text) open.lines.push(text);
      continue;
    }
    open = { symbol: line[0], lines: [line.slice(1).trim()] };
    blocks.push(open);
  }
  return blocks;
}

/**
 * Each `▲` warning as one string. A warning that lists things continues on
 * `│` lines, which are joined back on with newlines.
 */
export function cliWarnings(output: string): string[] {
  return cliBlocks(output)
    .filter((b) => b.symbol === "▲")
    .map((b) => b.lines.join("\n"));
}

let installedVersion: string | undefined;

/**
 * The installed CLI's version, e.g. "2.3.0" or "2.3.0-beta.2", read once from
 * `apimatic --version` ("@apimatic/cli/2.3.0 win32-x64 node-v22…").
 */
export function cliVersion(): string {
  if (installedVersion === undefined) {
    const result = spawnSync("apimatic --version", { shell: true, encoding: "utf-8" });
    const match = `${result.stdout}`.match(/@apimatic\/cli\/(\S+)/);
    if (!match) {
      throw new Error(
        `Couldn't read the CLI version from \`apimatic --version\`:\n${result.stdout}${result.stderr}`,
      );
    }
    installedVersion = match[1];
  }
  return installedVersion;
}

/**
 * True when the installed CLI is `minimum` or newer, for suites that cover a
 * feature older CLIs refuse. A prerelease of `minimum` (2.3.0-beta.2) counts
 * as older, which is how semver orders them.
 *
 * A CLI built from source reports `0.0.0-semantically-released` — the
 * placeholder semantic-release replaces at publish time. That's the unreleased
 * CLI the portal-tests-cli-dev workflow installs, newer than any release, so
 * it counts as new enough for everything.
 */
export function cliAtLeast(minimum: string): boolean {
  if (isSourceBuild(cliVersion())) return true;
  const parse = (v: string) => {
    const [core, pre] = v.split("-", 2);
    return { parts: core.split(".").map(Number), pre };
  };
  const have = parse(cliVersion());
  const want = parse(minimum);
  for (let i = 0; i < 3; i++) {
    const a = have.parts[i] ?? 0;
    const b = want.parts[i] ?? 0;
    if (a !== b) return a > b;
  }
  // Same x.y.z: a prerelease is older than the release.
  return !have.pre || Boolean(want.pre);
}

/** True for the version a CLI built from source reports, before semantic-release sets one. */
export function isSourceBuild(version: string): boolean {
  return version.startsWith("0.0.0-semantically-released");
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
