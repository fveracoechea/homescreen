import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
// The bootstrap opens its listener through the host TLS boundary.
import * as tlsRuntime from "node:tls";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";
import { buildDesktop } from "../../build/build";
import { runCase } from "../browser";
import { scenarios } from "./home-control";

let directory: string;
let built = false;
let completed = 0;
beforeAll(async () => {
  directory = await mkdtemp("/tmp/opencode/status-fixture-unit-");
  await buildDesktop(`${directory}/page`);
  const result = await Bun.build({
    entrypoints: ["apps/tv/src/modules/home-control/status.browser.tsx"],
    outdir: `${directory}/page`,
    target: "browser",
    format: "iife",
    splitting: false,
    jsx: { runtime: "automatic", importSource: "preact" },
    env: "disable",
    define: { "process.env.NODE_ENV": '"production"' },
    naming: "main.js",
  });
  built = result.success;
});
afterAll(async () => {
  if (directory && completed === 5) await rm(directory, { recursive: true, force: true });
  else console.error(`Status fixture failure evidence: ${directory}`);
});

test("tooling resolves the native Hono app and bootstrap exports, with no retired status entry", () => {
  expect(Bun.fileURLToPath(import.meta.resolve("@homescreen/server/main"))).toBe(
    `${process.cwd()}/apps/server/src/main.ts`,
  );
  expect(Bun.fileURLToPath(import.meta.resolve("@homescreen/server/bootstrap"))).toBe(
    `${process.cwd()}/apps/server/src/bootstrap.ts`,
  );
  expect(Bun.fileURLToPath(import.meta.resolve("@homescreen/server/config"))).toBe(
    `${process.cwd()}/apps/server/src/modules/config/main.ts`,
  );
  expect(() => import.meta.resolve("@homescreen/server/status-server")).toThrow();
});

test("the actual registered home-control-status scenario validates its wire and cleans up", async () => {
  const name = "home-control-status";
  expect(built).toBe(true);
  const artifacts = `${directory}/${name}`;
  const result = await runCase(
    "scenario",
    Bun.pathToFileURL(`${directory}/page/index.html`).href,
    artifacts,
    6500,
    undefined,
    { module: "packages/tooling/src/testing/fixtures/home-control.ts", name },
  );
  if (process.env.__STRYKER_ACTIVE_MUTANT__) {
    const parsed = z.object({ id: z.string(), source: z.string() }).safeParse(
      await Bun.file(`${artifacts}/host-mutation.json`)
        .json()
        .catch(() => undefined),
    );
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const delivery = parsed.data;
      expect(delivery.id).toBe(process.env.__STRYKER_ACTIVE_MUTANT__);
      expect(delivery.source).toBe(
        `${process.cwd()}/packages/tooling/src/testing/fixtures/home-control.ts`,
      );
      const path = `/tmp/opencode/home-control-mutant-${process.pid}-${delivery.id}-${name}.json`;
      await Bun.write(
        path,
        JSON.stringify({
          delivery,
          scenario: name,
          exit: result.exit,
          timedOut: result.timedOut,
        }),
      );
      console.log(JSON.stringify({ mutantDelivery: delivery, evidence: path }));
    }
  }
  expect(result.timedOut).toBe(false);
  expect(result.exit).toBe(0);
  const evidence = Bun.file(`${artifacts}/configured.png`);
  expect(await evidence.exists()).toBe(true);
  completed += 1;
}, 10000);

test("the real app server fixture gates upstream reads, stalls pending state and stops its listeners", async () => {
  const host = `${directory}/host`;
  await Bun.write(`${host}/index.html`, Bun.file(`${directory}/page/index.html`));
  const scenario = scenarios[0];
  if (!scenario) throw new Error("Missing status fixture");
  const instance = await scenario.setup({
    fileUrl: Bun.pathToFileURL(`${host}/index.html`).href,
    directory: host,
    home: `${host}/home`,
    artifacts: host,
  });
  const { fixture } = instance;
  const configuration = fixture.config();
  const url = `${configuration.origin}/status/primary`;
  const tls = { ca: await Bun.file(`${host}/tls/ca.pem`).text() };
  const headers = { origin: "null", authorization: `Bearer ${configuration.credential}` };
  async function request() {
    return fetch(url, { headers, tls, signal: AbortSignal.timeout(500) });
  }
  try {
    const html = await Bun.file(`${host}/index.html`).text();
    expect(html.indexOf('<head><meta http-equiv="Content-Security-Policy"')).toBeGreaterThan(0);
    expect(html).toContain("script-src 'self'");
    expect(fixture.calls()).toBe(0);
    const health = await fetch(`${configuration.origin}/health`, { headers, tls });
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ availability: "available", version: 1 });
    const recommendations = await fetch(`${configuration.origin}/recommendations/movies`, {
      headers,
      tls,
    });
    expect(recommendations.status).toBe(200);
    expect(await recommendations.json()).toEqual({ availability: "unavailable" });
    const action = await fetch(`${configuration.origin}/actions/synthetic-press`, {
      method: "POST",
      headers,
      tls,
    });
    expect(action.status).toBe(200);
    expect(await action.json()).toEqual({ outcome: "not_submitted" });
    expect(fixture.calls()).toBe(0);
    expect(() => fixture.release()).not.toThrow();
    expect(await (await request()).json()).toEqual({
      availability: "available",
      state: "synthetic idle",
    });
    expect(fixture.calls()).toBe(1);
    fixture.state("pending");
    let settled = false;
    const pending = request().then(
      (response) => {
        settled = true;
        return response;
      },
      () => {
        settled = true;
        return undefined;
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(fixture.calls()).toBe(2);
    expect(settled).toBe(false);
    fixture.release();
    const pendingResponse = await pending;
    expect(pendingResponse?.ok).toBe(true);
    if (pendingResponse)
      expect(await pendingResponse.json()).toEqual({ availability: "available", state: "pending" });
    expect(fixture.paths()).toEqual([
      "/api/states/sensor.synthetic_desktop_status",
      "/api/states/sensor.synthetic_desktop_status",
    ]);
    const denied = await fetch(url, {
      tls,
      headers: { ...headers, authorization: "Bearer invalid" },
    });
    expect(denied.status).toBe(401);
    const wrongOrigin = await fetch(`${fixture.deniedOrigin}/status/primary`, { headers, tls });
    expect(wrongOrigin.status).toBe(403);
    expect(fixture.calls()).toBe(2);
  } finally {
    await instance.stop();
  }
  expect(
    await request().then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  completed += 1;
}, 10000);

test.each([0, 1])(
  "partial app server startup failure preserves its rejection and closes the upstream %i",
  async (started) => {
    const host = `${directory}/startup-${started}`;
    await Bun.write(`${host}/index.html`, Bun.file(`${directory}/page/index.html`));
    const scenario = scenarios[0];
    if (!scenario) throw new Error("Missing status fixture");
    const original = tlsRuntime.createSecureContext;
    const serve = Bun.serve;
    const servers = spyOn(Bun, "serve").mockImplementation(serve);
    const tls = spyOn(tlsRuntime, "createSecureContext");
    for (let index = 0; index < started; index += 1) tls.mockImplementationOnce(original);
    tls.mockImplementationOnce(() => {
      throw new Error("Synthetic TLS startup failure");
    });
    try {
      const result = await scenario
        .setup({
          fileUrl: Bun.pathToFileURL(`${host}/index.html`).href,
          directory: host,
          home: `${host}/home`,
          artifacts: host,
        })
        .catch((error: unknown) => error);
      expect(result).toEqual(new Error("Invalid app server host configuration"));
      const upstream = servers.mock.results[0];
      expect(upstream?.type).toBe("return");
      if (upstream?.type === "return")
        expect(
          await fetch(upstream.value.url, { signal: AbortSignal.timeout(100) }).then(
            () => "listening",
            () => "closed",
          ),
        ).toBe("closed");
      completed += 1;
    } finally {
      tls.mockRestore();
      servers.mockRestore();
    }
  },
  10000,
);

test("the status fixture can stop before any pending read exists", async () => {
  const host = `${directory}/idle-stop`;
  await Bun.write(`${host}/index.html`, Bun.file(`${directory}/page/index.html`));
  const scenario = scenarios[0];
  if (!scenario) throw new Error("Missing status fixture");
  const instance = await scenario.setup({
    fileUrl: Bun.pathToFileURL(`${host}/index.html`).href,
    directory: host,
    home: `${host}/home`,
    artifacts: host,
  });
  expect(await instance.stop().catch((error: unknown) => error)).toBeUndefined();
  completed += 1;
}, 10000);
