import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { Effect, Schema } from "effect";
import { buildDesktop } from "../build/build";
import { StaticMedia } from "../build/static-media";
import { runIsolated } from "./process";
import { loadScenarios, validateFixturePath } from "./scenario";

const decodeProcesses = Schema.decodeUnknownSync(
  Schema.Struct({ processInfo: Schema.Array(Schema.Struct({ id: Schema.Finite })) }),
);

export function selectFixtures(paths: readonly string[], registered: readonly string[] = []) {
  if (!paths.length) throw new Error("No browser fixtures discovered");
  const registeredSources = new Set(registered);
  return paths.map((source) => {
    if (source === "apps/tv/src/components/button/button.browser.tsx")
      return { source, kind: "button" };
    if (registeredSources.has(source)) return { source, kind: "scenario" };
    throw new Error(`Unsupported browser fixture: ${source}`);
  });
}

interface ScenarioAddress {
  module: string;
  name: string;
}

interface CaseInput {
  kind: string;
  url: string;
  directory: string;
  deadline?: number;
  home?: string;
  scenario?: ScenarioAddress | undefined;
  signal?: AbortSignal | undefined;
}

/** Chromium requires its Unix socket path, including TMPDIR, to fit sockaddr_un. */
export async function runCase(input: CaseInput) {
  const { kind, url, directory, scenario, signal } = input;
  const { deadline = 15000, home = `${directory}/home` } = input;
  signal?.throwIfAborted();
  await mkdir(directory, { recursive: true });
  await mkdir(home, { recursive: true });
  await mkdir(`${directory}/fixture`, { recursive: true, mode: 0o700 });
  const runtime = await mkdtemp("/tmp/opencode/hb-");
  const readyFile = `${directory}/ready-${crypto.randomUUID()}.json`;
  const env = {
    PATH: process.env.PATH ?? "",
    ...(process.env.BUN_CHROME_PATH ? { BUN_CHROME_PATH: process.env.BUN_CHROME_PATH } : {}),
    HOME: home,
    XDG_CONFIG_HOME: `${home}/config`,
    XDG_CACHE_HOME: `${home}/cache`,
    XDG_DATA_HOME: `${home}/.local/share`,
    TMPDIR: runtime,
    HOMESCREEN_BROWSER_READY_FILE: readyFile,
  };
  try {
    await Bun.write(
      `${runtime}/dbus.conf`,
      `<busconfig><type>session</type><listen>unix:path=${runtime}/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow user="*"/><allow own="*"/><allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>`,
    );
    const result = await runIsolated({
      command: [
        "dbus-run-session",
        `--config-file=${runtime}/dbus.conf`,
        "--",
        process.execPath,
        "packages/tooling/src/testing/browser-case.ts",
        kind,
        url,
        directory,
        ...(scenario ? [scenario.module, scenario.name] : []),
      ],
      deadline,
      env,
      startup: { deadline: 30000, readyFile },
      signal,
      recordResult: async (result) => {
        await Bun.write(`${directory}/process.log`, result.output);
        await Bun.write(`${directory}/result.json`, JSON.stringify(result, null, 2));
      },
    });
    const processesFile = Bun.file(`${directory}/processes.json`);
    if (await processesFile.exists()) {
      const processes = await processesFile
        .json()
        .then(decodeProcesses)
        .catch((cause: unknown) => {
          throw new Error(`Invalid ${directory}/processes.json: ${String(cause)}`, { cause });
        });
      for (const child of processes.processInfo) {
        const stat = await Bun.file(`/proc/${child.id}/stat`)
          .text()
          .catch(() => "");
        if (stat && !/\) Z /.test(stat))
          throw new Error(`Browser process ${child.id} survived cleanup`);
      }
    }
    console.log(
      `${kind}: exit=${result.exit} timeout=${result.timedOut} pid=${result.pid}${result.timeoutPhase ? ` phase=${result.timeoutPhase}` : ""}`,
    );
    return result;
  } finally {
    await rm(`${directory}/profile`, { recursive: true, force: true });
    await rm(`${directory}/fixture`, { recursive: true, force: true });
    await rm(runtime, { recursive: true, force: true });
    if (home === `${directory}/home`) await rm(home, { recursive: true, force: true });
  }
}

interface RunBrowserSuiteInput {
  signal?: AbortSignal;
  scenarioName?: string | undefined;
}

export async function runBrowserSuite(input: RunBrowserSuiteInput) {
  const { signal, scenarioName } = input;
  const registered = await loadScenarios(
    Array.from(new Bun.Glob("packages/tooling/src/testing/fixtures/*.ts").scanSync()).filter(
      (path) => !/\.[^.]+\.ts$/.test(path),
    ),
  );
  const declarations =
    scenarioName === undefined
      ? registered
      : registered.filter(({ scenario }) => scenario.name === scenarioName);
  if (scenarioName !== undefined && declarations.length === 0)
    throw new Error(`Unknown browser scenario: ${JSON.stringify(scenarioName)}`);

  const sources = declarations.map(({ scenario }) => scenario.source);
  const fixtures = selectFixtures(
    scenarioName === undefined
      ? Array.from(new Bun.Glob("apps/tv/src/**/*.browser.tsx").scanSync())
      : sources,
    sources,
  );
  await mkdir("/tmp/opencode", { recursive: true });
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-");
  console.log(`Browser evidence: ${directory}`);
  const desktop = `${directory}/desktop`;
  await buildDesktop(desktop);
  const file = Bun.pathToFileURL(`${desktop}/index.html`).href;
  const productRoutes =
    scenarioName === undefined
      ? [
          ["overview", ""],
          ["settings", "?route=%2Fsettings"],
          ["unknown", "?route=%2Fmissing"],
        ]
      : [];
  const cases: CaseInput[] = productRoutes.map(([name, suffix]) => ({
    kind: "product",
    url: `${file}${suffix}`,
    directory: `${directory}/${name}`,
    signal,
  }));

  for (const fixture of fixtures) {
    signal?.throwIfAborted();
    await validateFixturePath(fixture.source, "browser");
    const output = `${directory}/fixtures/${fixture.source}`;
    const result = await Bun.build({
      entrypoints: [fixture.source],
      outdir: output,
      target: "browser",
      format: "iife",
      splitting: false,
      jsx: { runtime: "automatic", importSource: "react" },
      env: "disable",
      define: { "process.env.NODE_ENV": '"production"' },
      naming: "main.js",
    });
    if (!result.success) throw new Error("Browser fixture build failed");
    await Bun.write(`${output}/index.html`, Bun.file("apps/tv/index.html"));
    await Bun.write(`${output}/styles.css`, Bun.file(`${desktop}/styles.css`));
    await StaticMedia.copy(output);
    const entries =
      fixture.kind === "scenario"
        ? declarations.filter(({ scenario }) => scenario.source === fixture.source)
        : [{ module: "", scenario: { name: fixture.kind } }];
    for (const entry of entries) {
      cases.push({
        kind: fixture.kind,
        url: Bun.pathToFileURL(`${output}/index.html`).href,
        directory: `${directory}/${entry.scenario.name}/run`,
        scenario:
          fixture.kind === "scenario"
            ? { module: entry.module, name: entry.scenario.name }
            : undefined,
        signal,
      });
    }
  }

  const [, failures] = await Effect.runPromise(
    Effect.partition(
      cases,
      (input) =>
        Effect.tryPromise({
          try: async () => {
            const result = await runCase(input);
            if (result.exit !== 0 || result.timedOut)
              throw new Error(`Browser case exited with status ${result.exit}`);
          },
          catch: (cause) => new Error(`Browser case failed. See ${input.directory}`, { cause }),
        }),
      { concurrency: 2 },
    ),
  );
  signal?.throwIfAborted();
  if (failures.length)
    throw new AggregateError(failures, `${failures.length} browser cases failed`);
  console.log(`Passed app browser scenarios. Evidence: ${directory}`);
}

if (import.meta.main) {
  const args = Bun.argv.slice(Bun.argv[2] === "--" ? 3 : 2);
  const [option, scenarioName] = args;
  if (args.length !== 0 && (args.length !== 2 || option !== "--scenario" || !scenarioName))
    throw new Error("Usage: bun run test:browser [-- --scenario <name>]");

  const controller = new AbortController();
  const interrupt = () => {
    process.exitCode = 130;
    controller.abort();
  };
  const terminate = () => {
    process.exitCode = 143;
    controller.abort();
  };
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", terminate);
  try {
    await runBrowserSuite({ signal: controller.signal, scenarioName });
  } catch (error) {
    if (!controller.signal.aborted || error !== controller.signal.reason) throw error;
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", terminate);
  }
}
