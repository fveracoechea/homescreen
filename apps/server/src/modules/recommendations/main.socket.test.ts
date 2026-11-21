import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { createTestCertificate } from "../../testing-tls";
import type { HeadersInit } from "bun";
import { startServer } from "../../bootstrap";
import { Config } from "../config/main";

let directory: string;
let tls: { key: string; cert: string };
let ca: string;
const servers: { stop(force: boolean): Promise<unknown> }[] = [];
const secret = "synthetic-client-secret-0123456789";
const authorization = `Bearer fixture.${secret}`;
beforeAll(async () => {
  directory = await mkdtemp("/tmp/opencode/recommendation-sockets-");
  const material = await createTestCertificate(directory);
  tls = { key: await material.tls.key.text(), cert: await material.tls.cert.text() };
  ca = await Bun.file(material.caPath).text();
});
afterEach(async () => {
  for (const server of servers.splice(0).reverse()) await server.stop(true);
});
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function fixture(
  handler: (request: Request) => Response | Promise<Response>,
  options: {
    trustedUpstream?: boolean;
    bodyMs?: number;
    upstreamHostname?: "127.0.0.1" | "::1";
  } = {},
) {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: options.upstreamHostname ?? "127.0.0.1",
    port: 0,
    ...(options.trustedUpstream ? { tls } : {}),
    fetch(request) {
      calls++;
      return handler(request);
    },
  });
  servers.push(upstream);
  const settings = {
    host: {
      hostname: "127.0.0.1",
      port: 0,
      tls,
      credentials: [
        { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
      ],
      origins: ["null"],
      entities: { primary: "sensor.synthetic_primary" },
      upstream: { origin: "http://127.0.0.1:1", token: "synthetic-status-token-0123456789" },
    },
    recommendations: {
      origin: upstream.url.origin,
      accountId: "synthetic-account",
      credentials: {
        TMDB_API_ACCESS_TOKEN: "synthetic-tmdb-token",
        TMDB_API_KEY: "synthetic-tmdb-key",
      },
      totalMs: 300,
      bodyMs: options.bodyMs ?? 100,
      maxBytes: 2048,
      ...(options.trustedUpstream ? { ca } : {}),
    },
  };
  const starting = Promise.resolve().then(() => startServer(Config.parse(settings)));
  expect(await starting.catch(() => undefined)).toBeDefined();
  const service = await starting;
  servers.push(service.server);
  const request = (path = "/recommendations/movies", headers: HeadersInit = { authorization }) =>
    fetch(new URL(path, service.server.url), {
      headers,
      tls: { ca },
      proxy: false,
      signal: AbortSignal.timeout(2000),
    });
  return { service, settings, request, calls: () => calls };
}

test("the running Hono server validates authenticated recommendation success and cache reuse over trusted TLS", async () => {
  const requests: { path: string; query: string; authorization: string | null }[] = [];
  const f = await fixture((request) => {
    const url = new URL(request.url);
    requests.push({
      path: url.pathname,
      query: url.search,
      authorization: request.headers.get("authorization"),
    });
    return Response.json({ results: [{ id: 12, title: "Synthetic film" }], unknown: "discard" });
  });
  expect((await f.request(undefined, {})).status).toBe(401);
  for (let i = 0; i < 2; i++) {
    const response = await f.request();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      availability: "available",
      data: { results: [{ id: 12, title: "Synthetic film" }] },
    });
  }
  expect(requests).toEqual([
    {
      path: "/4/account/synthetic-account/movie/recommendations",
      query: "?page=1&language=en-US",
      authorization: "Bearer synthetic-tmdb-token",
    },
  ]);
  expect(f.calls()).toBe(1);
  for (const path of [
    "/recommendations/movies?account=other",
    "/recommendations/movies?url=https://api.themoviedb.org",
    "/recommendations/movies?authorization=other",
    "/recommendations/movies?route=other",
  ])
    expect((await f.request(path)).status).toBe(404);
  expect(f.calls()).toBe(1);
  expect(await (await f.request("/health")).json()).toEqual({
    availability: "available",
    version: 1,
  });
});

test("the configured recommendation upstream uses its explicit certificate trust", async () => {
  const f = await fixture(() => Response.json({ page: 1 }), { trustedUpstream: true });
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 1 },
  });
  expect(f.calls()).toBe(1);
});

test("the authenticated route retains synthetic numeric IPv6 loopback upstream support", async () => {
  const f = await fixture(() => Response.json({ page: 1 }), { upstreamHostname: "::1" });
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 1 },
  });
  expect(f.calls()).toBe(1);
});

test("matching listener configurations keep recommendation caches and retirement isolated", async () => {
  const f = await fixture(() => Response.json({ page: f.calls() }));
  const second = await startServer(Config.parse(f.settings));
  servers.push(second.server);
  const readSecond = async () =>
    (
      await fetch(new URL("/recommendations/movies", second.server.url), {
        headers: { authorization },
        tls: { ca },
        proxy: false,
        signal: AbortSignal.timeout(2000),
      })
    ).json();
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 1 },
  });
  expect(await readSecond()).toEqual({ availability: "available", data: { page: 2 } });
  f.service.replaceCredentials(f.settings.host.credentials);
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 3 },
  });
  expect(await readSecond()).toEqual({ availability: "available", data: { page: 2 } });
  expect(f.calls()).toBe(3);
});

test.each([
  () => new Response("synthetic-tmdb-token", { status: 503 }),
  () => new Response("{secret-malformed", { headers: { "content-type": "application/json" } }),
  () => Response.json({ results: [{ id: "invalid", title: "synthetic-tmdb-token" }] }),
  () => Response.json({ results: [{ title: "synthetic-tmdb-token" }] }),
  () => Response.json({ results: [{ title: "canary".repeat(2000) }] }),
  () =>
    new Response(Bun.gzipSync(JSON.stringify({ results: [{ title: "canary".repeat(2000) }] })), {
      headers: { "content-encoding": "gzip", "content-type": "application/json" },
    }),
  () => Response.redirect("http://127.0.0.1:1/secret"),
  () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("{"));
        },
      }),
    ),
  async () => {
    await Bun.sleep(450);
    return Response.json({});
  },
])(
  "upstream failure/malformed/secret/redirect/expanded/stalled response stays section unavailable without retries %#",
  async (handler) => {
    const f = await fixture(handler);
    for (let i = 0; i < 2; i++) {
      const response = await f.request();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ availability: "unavailable" });
    }
    expect(f.calls()).toBe(2);
  },
);

test("client disconnect cancels the actual recommendation upstream body without caching it", async () => {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  const f = await fixture(
    (request) => {
      request.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), {
        once: true,
      });
      started.resolve();
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("{"));
          },
        }),
      );
    },
    { bodyMs: 300 },
  );
  const controller = new AbortController();
  const pending = fetch(new URL("/recommendations/movies", f.service.server.url), {
    headers: { authorization },
    tls: { ca },
    proxy: false,
    signal: controller.signal,
  }).catch(() => "cancelled");
  await started.promise;
  controller.abort();
  expect(await pending).toBe("cancelled");
  expect(await Promise.race([cancelled.promise, Bun.sleep(200).then(() => "not cancelled")])).toBe(
    "cancelled",
  );
  expect(f.calls()).toBe(1);
});

test("actual server credential generations retire cached data even when the same bearer returns", async () => {
  let page = 1;
  const f = await fixture(() => Response.json({ page }));
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 1 },
  });
  page = 2;
  expect(() => f.service.replaceCredentials([])).toThrow("Invalid app server host configuration");
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 1 },
  });
  expect(f.calls()).toBe(1);
  expect(() =>
    f.service.replaceCredentials([
      {
        id: "other",
        sha256: new Bun.CryptoHasher("sha256")
          .update("synthetic-other-client-secret-0123")
          .digest("hex"),
      },
    ]),
  ).not.toThrow();
  expect((await f.request()).status).toBe(401);
  expect(() => f.service.replaceCredentials(f.settings.host.credentials)).not.toThrow();
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 2 },
  });
  expect(f.calls()).toBe(2);
});

test("rotation aborts old socket work and late completion cannot enter the restored-bearer generation", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  let first = true;
  const f = await fixture(async (request) => {
    if (first) {
      first = false;
      request.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), {
        once: true,
      });
      started.resolve();
      await release.promise;
      return Response.json({ page: 1 });
    }
    return Response.json({ page: 2 });
  });
  const old = f.request();
  await started.promise;
  expect(() => f.service.replaceCredentials([])).toThrow();
  expect(() =>
    f.service.replaceCredentials([
      {
        id: "other",
        sha256: new Bun.CryptoHasher("sha256")
          .update("synthetic-other-client-secret-0123")
          .digest("hex"),
      },
    ]),
  ).not.toThrow();
  expect(() => f.service.replaceCredentials(f.settings.host.credentials)).not.toThrow();
  expect(await (await old).json()).toEqual({ availability: "unavailable" });
  expect(await Promise.race([cancelled.promise, Bun.sleep(200).then(() => "not cancelled")])).toBe(
    "cancelled",
  );
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 2 },
  });
  release.resolve();
  expect(await (await f.request()).json()).toEqual({
    availability: "available",
    data: { page: 2 },
  });
  expect(f.calls()).toBe(2);
});

test("the actual CLI starts with explicit synthetic recommendation configuration and serves the cached read", async () => {
  const f = await fixture(() => Response.json({ results: [{}] }));
  const port = f.service.server.port;
  await f.service.server.stop();
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", "run", "app-server:start", "--tmdb"],
    {
      env: {
        PATH: process.env.PATH,
        NO_COLOR: "1",
        APP_SERVER_CONFIG: JSON.stringify({ ...f.settings, host: { ...f.settings.host, port } }),
        TMDB_API_ACCESS_TOKEN: "synthetic-tmdb-token",
        TMDB_API_KEY: "synthetic-tmdb-key",
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 4000,
    },
  );
  const output = new Response(child.stdout).text();
  const diagnostic = new Response(child.stderr).text();
  try {
    let ready = false;
    for (let attempt = 0; attempt < 50 && !ready; attempt++) {
      ready = await f
        .request("/health")
        .then(async (response) => {
          await response.text();
          return response.status === 200;
        })
        .catch(() => false);
      if (!ready) await Bun.sleep(10);
    }
    let startupFailure = "";
    if (!ready) {
      child.kill("SIGTERM");
      await child.exited;
      startupFailure = `CLI exit ${child.exitCode}: ${await diagnostic}`;
    }
    expect(ready, startupFailure).toBe(true);
    for (let i = 0; i < 2; i++)
      expect(await (await f.request()).json()).toEqual({
        availability: "available",
        data: { results: [{}] },
      });
    expect(f.calls()).toBe(1);
    child.kill("SIGTERM");
    expect(await child.exited).toBe(0);
    expect((await output).replace(/ [\d,.]+(?:ms|s)\n/g, "\n")).toBe(
      "<-- GET /health\n--> GET /health 200\n<-- GET /recommendations/movies\n--> GET /recommendations/movies 200\n<-- GET /recommendations/movies\n--> GET /recommendations/movies 200\n",
    );
    expect(await diagnostic).toBe("$ bun --no-env-file apps/server/src/bootstrap.ts --tmdb\n");
  } finally {
    child.kill("SIGTERM");
    await child.exited;
  }
});
