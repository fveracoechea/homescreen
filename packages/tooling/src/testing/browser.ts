// Bun has no directory creation, temporary directory or recursive removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { buildDesktop } from "../build/build";
import { StaticMedia } from "../build/static-media";
import { runIsolated } from "./process";
import { createTlsFixture } from "@homescreen/server/testing/tls";
import { z } from "zod";
import { loadScenarios, validateFixturePath } from "./scenario";

export function selectFixtures(paths: readonly string[], registered: readonly string[] = []) {
  if (!paths.length) throw new Error("No browser fixtures discovered");
  const registeredSources = new Set(registered);
  return paths.map((source) => {
    if (source === "apps/tv/src/components/button.browser.tsx") return { source, kind: "button" };
    if (source === "apps/tv/src/App.browser.tsx") return { source, kind: "compatibility" };
    if (registeredSources.has(source)) return { source, kind: "scenario" };
    throw new Error(`Unsupported browser fixture: ${source}`);
  });
}

export async function runCase(
  kind: string,
  url: string,
  directory: string,
  deadline = 15000,
  home = `${directory}/home`,
  scenario?: { module: string; name: string },
) {
  await mkdir(directory, { recursive: true });
  await mkdir(home, { recursive: true });
  await mkdir(`${directory}/fixture`, { recursive: true, mode: 0o700 });
  // Chromium's Unix socket path includes TMPDIR and must fit sockaddr_un.
  const runtime = await mkdtemp("/tmp/opencode/hb-");
  const readyFile = `${directory}/ready-${crypto.randomUUID()}.json`;
  await Bun.write(
    `${runtime}/dbus.conf`,
    `<busconfig><type>session</type><listen>unix:path=${runtime}/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow user="*"/><allow own="*"/><allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>`,
  );
  const env = {
    PATH: process.env.PATH ?? "",
    ...(process.env.BUN_CHROME_PATH ? { BUN_CHROME_PATH: process.env.BUN_CHROME_PATH } : {}),
    HOME: home,
    XDG_CONFIG_HOME: `${home}/config`,
    XDG_CACHE_HOME: `${home}/cache`,
    XDG_DATA_HOME: `${home}/.local/share`,
    TMPDIR: runtime,
    HOMESCREEN_BROWSER_READY_FILE: readyFile,
    ...(process.env.__STRYKER_ACTIVE_MUTANT__
      ? {
          __STRYKER_ACTIVE_MUTANT__: z
            .string()
            .regex(/^\d+$/)
            .parse(process.env.__STRYKER_ACTIVE_MUTANT__),
        }
      : {}),
  };
  try {
    const result = await runIsolated(
      [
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
      { deadline: 30000, readyFile },
    );
    await Bun.write(`${directory}/process.log`, result.output);
    await Bun.write(`${directory}/result.json`, JSON.stringify(result, null, 2));
    const processesFile = Bun.file(`${directory}/processes.json`);
    if (await processesFile.exists()) {
      const processes = z
        .object({ processInfo: z.array(z.object({ id: z.number() })) })
        .parse(await processesFile.json());
      for (const child of processes.processInfo) {
        const stat = await Bun.file(`/proc/${child.id}/stat`)
          .text()
          .catch(() => "");
        if (stat && !/\) Z /.test(stat))
          throw new Error(`Browser process ${child.id} survived cleanup`);
      }
    }
    console.log(`${kind}: exit=${result.exit} timeout=${result.timedOut} pid=${result.pid}`);
    return result;
  } finally {
    await rm(`${directory}/profile`, { recursive: true, force: true });
    await rm(`${directory}/fixture`, { recursive: true, force: true });
    await rm(runtime, { recursive: true, force: true });
    if (home === `${directory}/home`) await rm(home, { recursive: true, force: true });
  }
}

export async function runBrowserSuite() {
  const declarations = await loadScenarios(
    Array.from(new Bun.Glob("packages/tooling/src/testing/fixtures/*.ts").scanSync()).filter(
      (path) => !/\.[^.]+\.ts$/.test(path),
    ),
  );
  const fixtures = selectFixtures(
    Array.from(new Bun.Glob("apps/tv/src/**/*.browser.tsx").scanSync()),
    declarations.map(({ scenario }) => scenario.source),
  );
  await mkdir("/tmp/opencode", { recursive: true });
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-");
  console.log(`Browser evidence: ${directory}`);
  await buildDesktop();
  const file = Bun.pathToFileURL(`${process.cwd()}/apps/tv/dist/index.html`).href;
  for (const [name, suffix] of [
    ["overview", ""],
    ["settings", "?route=%2Fsettings"],
    ["unknown", "?route=%2Fmissing"],
  ]) {
    const result = await runCase("product", file + suffix, `${directory}/${name}`);
    if (result.exit !== 0 || result.timedOut)
      throw new Error(`Product browser scenario failed. See ${directory}/${name}`);
  }
  for (const fixture of fixtures) {
    await validateFixturePath(fixture.source, "browser");
    const output = `${directory}/${fixture.kind}/page`;
    const result = await Bun.build({
      entrypoints: [fixture.source],
      outdir: output,
      target: "browser",
      format: "iife",
      splitting: false,
      jsx: { runtime: "automatic", importSource: "preact" },
      env: "disable",
      define: { "process.env.NODE_ENV": '"production"' },
      naming: "main.js",
    });
    if (!result.success) throw new Error("Browser fixture build failed");
    await Bun.write(`${output}/index.html`, Bun.file("apps/tv/index.html"));
    await Bun.write(`${output}/styles.css`, Bun.file("apps/tv/dist/styles.css"));
    await StaticMedia.copy(output);
    const registered =
      fixture.kind === "scenario"
        ? declarations.filter(({ scenario }) => scenario.source === fixture.source)
        : [{ module: "", scenario: { name: fixture.kind } }];
    for (const entry of registered) {
      const scenario = await runCase(
        fixture.kind,
        Bun.pathToFileURL(`${output}/index.html`).href,
        `${directory}/${entry.scenario.name}/run`,
        15000,
        undefined,
        fixture.kind === "scenario"
          ? { module: entry.module, name: entry.scenario.name }
          : undefined,
      );
      if (scenario.exit !== 0 || scenario.timedOut)
        throw new Error(`Browser fixture failed. See ${directory}/${entry.scenario.name}`);
    }
  }
  await trustProbes(directory);
  await teardownProbes(file, directory);
  console.log(
    `Passed product, fixture and trust scenarios plus failure/timeout cleanup probes. Evidence: ${directory}`,
  );
}

async function trustProbes(directory: string) {
  const tlsDirectory = `${directory}/tls`;
  let fixture: Awaited<ReturnType<typeof createTlsFixture>> | undefined;
  try {
    fixture = await createTlsFixture(tlsDirectory);
    for (const kind of ["storage-write", "storage-read"]) {
      const result = await runCase(kind, fixture.url, `${directory}/${kind}`, 15000, fixture.home);
      if (result.exit !== 0 || result.timedOut)
        throw new Error(`Storage isolation failed. See ${directory}/${kind}`);
    }
    const untrusted = await runCase("untrusted", fixture.url, `${directory}/untrusted`);
    if (untrusted.exit !== 0 || untrusted.timedOut)
      throw new Error("Untrusted test CA was not rejected");
  } finally {
    await fixture?.stop();
    await rm(tlsDirectory, { recursive: true, force: true });
  }
}

async function teardownProbes(file: string, directory: string) {
  const failure = await runCase("failure", file, `${directory}/failure`);
  if (failure.exit === 0 || failure.timedOut)
    throw new Error("Injected browser failure was not preserved");
  if (!(await Bun.file(`${directory}/failure/failure.json`).exists()))
    throw new Error("Injected failure did not reach browser assertions");
  const timeout = await runCase("timeout", file, `${directory}/timeout`, 5000);
  if (!timeout.timedOut || timeout.exit === 0)
    throw new Error("Injected browser timeout was not bounded");
  if (!(await Bun.file(`${directory}/timeout/pending.json`).exists()))
    throw new Error("Timeout did not reach the pending browser operation");
}

if (import.meta.main) await runBrowserSuite();
