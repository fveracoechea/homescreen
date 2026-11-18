import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";
import { buildDesktop } from "../../build/build";
import { runCase } from "../browser";
import { scenarios } from "./home-control-wire";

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
  if (directory && completed === 3) await rm(directory, { recursive: true, force: true });
  else console.error(`Status fixture failure evidence: ${directory}`);
});

async function assertStalls(
  fixture: { mode(value: string): void; cancelled(): number },
  request: (deadline?: number) => Promise<Response>,
) {
  const beforeHeaders = fixture.cancelled();
  fixture.mode("headers");
  expect(
    await request(30).then(
      () => "completed",
      () => "cancelled",
    ),
  ).toBe("cancelled");
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(fixture.cancelled()).toBeGreaterThan(beforeHeaders);
  fixture.mode("body");
  const before = fixture.cancelled();
  const response = await request(200).catch(() => undefined);
  expect(response?.headers.get("access-control-allow-origin")).toBe("null");
  expect(response?.headers.get("content-type")).toBe("application/json");
  expect(
    await response?.text().then(
      () => "completed",
      () => "cancelled",
    ),
  ).toBe("cancelled");
  await new Promise((resolve) => setTimeout(resolve, 25));
  expect(fixture.cancelled()).toBeGreaterThan(before);
}

test("the actual registered home-control-wire-errors scenario validates its wire and cleans up", async () => {
  const name = "home-control-wire-errors";
  expect(built).toBe(true);
  const artifacts = `${directory}/${name}`;
  const result = await runCase(
    "scenario",
    Bun.pathToFileURL(`${directory}/page/index.html`).href,
    artifacts,
    6500,
    undefined,
    { module: "packages/tooling/src/testing/fixtures/home-control-wire.ts", name },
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
        `${process.cwd()}/packages/tooling/src/testing/fixtures/home-control-wire.ts`,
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
  const evidence = Bun.file(`${artifacts}/invalid-output.png`);
  expect(await evidence.exists()).toBe(true);
  completed += 1;
}, 10000);

test("the HTTPS fault wire preserves distinct headers, bodies, authentication observations and cleanup", async () => {
  const host = `${directory}/wire`;
  const scenario = scenarios[0];
  if (!scenario) throw new Error("Missing wire fixture");
  const instance = await scenario.setup({
    fileUrl: Bun.pathToFileURL(`${directory}/page/index.html`).href,
    directory: host,
    home: `${host}/home`,
    artifacts: host,
  });
  const { fixture } = instance;
  const configuration = fixture.config();
  const url = `${configuration.origin}/status/primary`;
  const tls = { ca: await Bun.file(fixture.caPath).text() };
  const headers = { authorization: `Bearer ${configuration.credential}` };
  let pending: Promise<string> | undefined;
  async function request(deadline = 500) {
    return fetch(url, { headers, tls, signal: AbortSignal.timeout(deadline) });
  }
  try {
    const preflight = await fetch(url, { method: "OPTIONS", tls });
    expect(preflight.status).toBe(204);
    expect(await preflight.text()).toBe("");
    expect(preflight.headers.get("access-control-allow-origin")).toBe("null");
    expect(preflight.headers.get("access-control-allow-methods")).toBe("GET");
    expect(preflight.headers.get("access-control-allow-headers")).toBe("Authorization");
    expect(fixture.authorizations()).toEqual([]);
    const valid = await request();
    expect(valid.status).toBe(200);
    expect(valid.headers.get("content-type")).toBe("application/json");
    const content = '{"availability":"available","state":"synthetic wire"}';
    expect(await valid.text()).toBe(content);
    expect(fixture.authorizations()).toEqual([true]);
    await (await fetch(url, { tls })).text();
    expect(fixture.authorizations()).toEqual([true, false]);
    for (const mode of [
      "invalid",
      "non-json",
      "http-error",
      "error-overflow",
      "gzip-overflow",
      "limit",
    ]) {
      fixture.mode(mode);
      const response = await request();
      expect(response.headers.get("access-control-allow-origin")).toBe("null");
      expect(response.headers.get("content-type")).toBe("application/json");
      expect(response.status).toBe(mode === "http-error" || mode === "error-overflow" ? 500 : 200);
      const body = await response.text();
      if (mode === "invalid")
        expect(JSON.parse(body)).toEqual({ availability: "invalid", secret: "never shown" });
      if (mode === "non-json" || mode === "http-error") expect(body).toBe("never shown");
      if (mode === "error-overflow") expect(body).toBe("\0".repeat(4097));
      if (mode === "gzip-overflow") {
        expect(response.headers.get("content-encoding")).toBe("gzip");
        expect(body).toBe(content.padEnd(16385));
      }
      if (mode === "limit") expect(body).toBe(content.padEnd(16384));
    }
    const untrustedTls = { ca: await Bun.file(fixture.untrustedCaPath).text() };
    const untrustedUrl = `${fixture.untrustedOrigin}/status/primary`;
    const untrusted = await fetch(untrustedUrl, {
      tls: untrustedTls,
      signal: AbortSignal.timeout(500),
    });
    expect(await untrusted.json()).toEqual({ availability: "unavailable" });
    expect(untrusted.headers.get("access-control-allow-origin")).toBe("null");
    await fixture.stopUntrusted();
    expect(
      await fetch(untrustedUrl, { tls: untrustedTls }).then(
        () => false,
        () => true,
      ),
    ).toBe(true);
    await assertStalls(fixture, request);
    fixture.mode("body");
    pending = request().then(
      (response) =>
        response.text().then(
          () => "completed",
          () => "cancelled",
        ),
      () => "cancelled",
    );
    await new Promise((resolve) => setTimeout(resolve, 25));
  } finally {
    const stopped = instance.stop();
    if (pending)
      expect(
        await Promise.race([
          pending,
          new Promise<string>((resolve) => setTimeout(() => resolve("still pending"), 100)),
        ]),
      ).toBe("cancelled");
    await stopped;
  }
  expect(
    await request().then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  completed += 1;
}, 10000);

test("partial wire startup failure rejects after stopping the trusted listener", async () => {
  const host = `${directory}/startup-failure`;
  const scenario = scenarios[0];
  if (!scenario) throw new Error("Missing wire fixture");
  const original = Bun.serve;
  const server = spyOn(Bun, "serve")
    .mockImplementationOnce(original)
    .mockImplementationOnce(() => {
      throw new Error("Synthetic listener startup failure");
    });
  try {
    const result = await scenario
      .setup({
        fileUrl: Bun.pathToFileURL(`${directory}/page/index.html`).href,
        directory: host,
        home: `${host}/home`,
        artifacts: host,
      })
      .catch((error: unknown) => error);
    expect(result).toEqual(new Error("Synthetic listener startup failure"));
    const trusted = server.mock.results[0];
    expect(trusted?.type).toBe("return");
    if (trusted?.type === "return")
      expect(
        await fetch(trusted.value.url, {
          tls: { ca: await Bun.file(`${host}/tls/ca.pem`).text() },
          signal: AbortSignal.timeout(100),
        }).then(
          () => "listening",
          () => "closed",
        ),
      ).toBe("closed");
    completed += 1;
  } finally {
    server.mockRestore();
  }
}, 10000);
