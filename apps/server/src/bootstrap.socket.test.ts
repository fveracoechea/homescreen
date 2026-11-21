import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm, readdir, stat } from "node:fs/promises";
import { createTestCertificate } from "./testing-tls";
import type { HeadersInit } from "bun";
import { startServer } from "./bootstrap";
import { app } from "./main";
import { createBindings } from "./bindings";
import { Config } from "./modules/config/main";

let directory: string;
let tls: { key: string; cert: string };
let ca: string;
const servers: { stop(force: boolean): Promise<unknown> }[] = [];
const secret = "synthetic-client-secret-0123456789";
const authorization = `Bearer fixture.${secret}`;
beforeAll(async () => {
  directory = await mkdtemp("/tmp/opencode/hono-sockets-");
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
  action = false,
  encrypted = false,
) {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    ...(encrypted ? { tls } : {}),
    fetch(request) {
      calls++;
      return handler(request);
    },
  });
  servers.push(upstream);
  const settings = {
    hostname: "127.0.0.1",
    port: 0,
    ingressMs: 100,
    socketMs: 1000,
    tls,
    credentials: [
      { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
    ],
    origins: ["null", "https://development.invalid"],
    entities: { primary: "sensor.synthetic_primary" },
    upstream: {
      origin: upstream.url.origin,
      token: "synthetic-upstream-secret-0123456789",
      totalMs: 400,
      bodyMs: 200,
    },
  };
  const config = {
    host: settings,
    ...(action
      ? {
          action: {
            origin: upstream.url.origin,
            token: "synthetic-action-upstream-secret",
            entity: "input_button.synthetic_primary",
            totalMs: 400,
            bodyMs: 200,
            ...(encrypted ? { ca } : {}),
          },
        }
      : {}),
  };
  const service = await startServer(Config.parse(config));
  servers.push(service.server);
  const request = (path: string, headers: HeadersInit = { authorization }, method = "GET") =>
    fetch(new URL(path, service.server.url), {
      method,
      headers,
      tls: { ca },
      proxy: false,
      signal: AbortSignal.timeout(2000),
    });
  return { service, settings, config, request, calls: () => calls };
}

test("verified TLS action sockets admit only bodyless authenticated fixed POST and rotate atomically", async () => {
  const f = await fixture(
    async (request) => {
      expect(request.method).toBe("POST");
      expect(new URL(request.url).pathname).toBe("/api/services/input_button/press");
      expect(await request.json()).toEqual({ entity_id: "input_button.synthetic_primary" });
      return Response.json([]);
    },
    true,
    true,
  );
  const path = "/actions/synthetic-press";
  for (const [headers, method, status] of [
    [{}, "POST", 401],
    [{ authorization }, "GET", 405],
    [{ authorization, origin: "https://untrusted.invalid" }, "POST", 403],
    [{ origin: "null" }, "POST", 401],
  ] as const)
    expect((await f.request(path, headers, method)).status).toBe(status);
  for (const suffix of ["?entity=other", "?service=other", "/other"])
    expect((await f.request(path + suffix, { authorization }, "POST")).status).toBe(404);
  expect(
    await rawRequest(
      f.service.server.port,
      `POST ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: ${authorization}\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n`,
    ),
  ).toContain("413");
  expect(
    await rawRequest(
      f.service.server.port,
      `POST ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: ${authorization}\r\nContent-Length: 1\r\n\r\n`,
    ),
  ).toContain("413");
  expect(f.calls()).toBe(0);
  const untrusted = createBindings(
    Config.parse({
      ...f.config,
      action: { ...f.config.action, ca: undefined },
    }),
  );
  expect(
    await (
      await app.request(path, { method: "POST", headers: { authorization } }, untrusted)
    ).json(),
  ).toEqual({ outcome: "unknown" });
  expect(f.calls()).toBe(0);
  const preflight = await f.request(
    path,
    {
      origin: "null",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization",
    },
    "OPTIONS",
  );
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-methods")).toBe("POST");
  expect(
    (
      await f.request(
        path,
        {
          origin: "null",
          "access-control-request-method": "GET",
          "access-control-request-headers": "authorization",
        },
        "OPTIONS",
      )
    ).status,
  ).toBe(403);
  expect(await (await f.request(path, { authorization, origin: "null" }, "POST")).json()).toEqual({
    outcome: "accepted",
  });
  expect(f.calls()).toBe(1);
  const next = "synthetic-rotated-secret-0123456789";
  expect(() => f.service.replaceCredentials([])).toThrow();
  expect(await (await f.request(path, { authorization }, "POST")).json()).toEqual({
    outcome: "accepted",
  });
  f.service.replaceCredentials([
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(next).digest("hex") },
  ]);
  expect((await f.request(path, { authorization }, "POST")).status).toBe(401);
  expect(
    await (await f.request(path, { authorization: `Bearer next.${next}` }, "POST")).json(),
  ).toEqual({ outcome: "accepted" });
  expect(f.calls()).toBe(3);
});

test.each([
  () => Response.json({ state: "on", token: "secret-canary" }),
  () => new Response("secret-canary", { status: 503 }),
  async () => {
    await Bun.sleep(500);
    return Response.json([]);
  },
])("socket action failure returns unknown with exactly one attempt %#", async (handler) => {
  const f = await fixture(handler, true);
  const response = await f.request("/actions/synthetic-press", { authorization }, "POST");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ outcome: "unknown" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(f.calls()).toBe(1);
});

test("action socket disconnect cancels upstream work without replay or rollback", async () => {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  const f = await fixture((request) => {
    request.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), { once: true });
    started.resolve();
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("["));
        },
      }),
    );
  }, true);
  const controller = new AbortController();
  const pending = fetch(new URL("/actions/synthetic-press", f.service.server.url), {
    method: "POST",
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

test("actual CLI action startup works without TMDB keys and stops without secret diagnostics", async () => {
  const f = await fixture(() => Response.json([]), true);
  const port = f.service.server.port;
  await f.service.server.stop();
  const child = Bun.spawn([process.execPath, "--no-env-file", "run", "app-server:start"], {
    env: {
      PATH: process.env.PATH,
      NO_COLOR: "1",
      APP_SERVER_CONFIG: JSON.stringify({ ...f.config, host: { ...f.settings, port } }),
      ...(process.env.__STRYKER_ACTIVE_MUTANT__
        ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
        : {}),
    },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5000,
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100 && !ready; attempt++) {
      ready = await f
        .request("/health")
        .then((response) => response.status === 200)
        .catch(() => false);
      if (!ready) await Bun.sleep(10);
    }
    expect(ready).toBe(true);
    expect((await f.request("/actions/synthetic-press", {}, "POST")).status).toBe(401);
    expect(
      await (await f.request("/actions/synthetic-press", { authorization }, "POST")).json(),
    ).toEqual({ outcome: "accepted" });
    expect(f.calls()).toBe(1);
    child.kill("SIGTERM");
    expect(await child.exited).toBe(0);
    const output = await new Response(child.stdout).text();
    expect(output.replace(/ [\d,.]+(?:ms|s)\n/g, "\n")).toBe(
      "<-- GET /health\n--> GET /health 200\n<-- POST /actions/synthetic-press\n--> POST /actions/synthetic-press 401\n<-- POST /actions/synthetic-press\n--> POST /actions/synthetic-press 200\n",
    );
    expect(await new Response(child.stderr).text()).toBe(
      "$ bun --no-env-file apps/server/src/bootstrap.ts\n",
    );
  } finally {
    child.kill("SIGTERM");
    await child.exited;
  }
});

test("the running Hono app serves authenticated health and schema-backed status over verified TLS", async () => {
  const f = await fixture((request) => {
    expect(new URL(request.url).pathname).toBe("/api/states/sensor.synthetic_primary");
    expect(request.headers.get("authorization")).toBe(
      "Bearer synthetic-upstream-secret-0123456789",
    );
    return Response.json({ entity_id: "sensor.synthetic_primary", state: "on" });
  });
  const health = await f.request("/health");
  expect(health.status).toBe(200);
  expect(await health.json()).toEqual({ availability: "available", version: 1 });
  expect(f.calls()).toBe(0);
  const response = await f.request("/status/primary");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ availability: "available", state: "on" });
  expect(f.calls()).toBe(1);
  expect(response.headers.get("connection")).toBe("close");
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("desktop TLS requests deny credentials, methods, origins, bodies and unknown routes before upstream work", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  for (const path of ["/health", "/status/primary"]) {
    for (const [headers, method, status] of [
      [{}, "GET", 401],
      [{ authorization: "Bearer fixture.wrong" }, "GET", 401],
      [{ authorization }, "POST", 405],
      [{ authorization }, "HEAD", 405],
      [{ authorization, origin: "https://untrusted.invalid" }, "GET", 403],
      [{ origin: "null" }, "GET", 401],
      [{ authorization, "x-large": "a".repeat(5000) }, "GET", 431],
    ] as const) {
      const response = await f.request(path, headers, method);
      expect(response.status).toBe(status);
      await response.text();
    }
  }
  for (const path of ["/actions", "/status/unknown", "/health?config=canary"])
    expect((await f.request(path)).status).toBe(404);
  const body = await fetch(new URL("/health", f.service.server.url), {
    method: "POST",
    headers: { authorization },
    body: "canary",
    tls: { ca },
    proxy: false,
  });
  expect(body.status).toBe(413);
  expect(f.calls()).toBe(0);
});

test("health origins are admission policy, not credentials, and preflight never authenticates a read", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  for (const origin of ["null", "https://development.invalid"]) {
    const preflight = await f.request(
      "/health",
      {
        origin,
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
      "OPTIONS",
    );
    expect(preflight.status).toBe(204);
    expect(await preflight.text()).toBe("");
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
    expect(preflight.headers.get("access-control-allow-credentials")).toBeNull();
    expect((await f.request("/health", { origin })).status).toBe(401);
    const response = await f.request("/health", { origin, authorization });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    await response.text();
  }
  expect((await f.request("/health", {}, "OPTIONS")).status).toBe(403);
  expect(f.calls()).toBe(0);
});

test("atomic credential rotation revokes both routes and invalid replacement keeps the current credentials", async () => {
  const f = await fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "off" }),
  );
  const nextSecret = "synthetic-rotated-secret-0123456789";
  f.service.replaceCredentials([
    { id: "rotated", sha256: new Bun.CryptoHasher("sha256").update(nextSecret).digest("hex") },
  ]);
  expect(() => f.service.replaceCredentials([])).toThrow("Invalid app server host configuration");
  for (const path of ["/health", "/status/primary"]) {
    expect((await f.request(path)).status).toBe(401);
    const response = await f.request(path, { authorization: `Bearer rotated.${nextSecret}` });
    expect(response.status).toBe(200);
    await response.text();
  }
  expect(f.calls()).toBe(1);
});

test("live listeners own independent credentials even when started from the same provisioned bearer", async () => {
  const first = await fixture(() => Response.json({ state: "on" }));
  const second = await fixture(() => Response.json({ state: "off" }));
  const nextSecret = "synthetic-rotated-secret-0123456789";
  first.service.replaceCredentials([
    { id: "rotated", sha256: new Bun.CryptoHasher("sha256").update(nextSecret).digest("hex") },
  ]);
  const next = { authorization: `Bearer rotated.${nextSecret}` };
  expect((await first.request("/health")).status).toBe(401);
  expect((await first.request("/health", next)).status).toBe(200);
  expect((await second.request("/health")).status).toBe(200);
  expect((await second.request("/health", next)).status).toBe(401);
  expect(first.calls()).toBe(0);
  expect(second.calls()).toBe(0);
});

test.each([
  () => new Response("synthetic-secret-canary", { status: 503 }),
  () => new Response("{malformed-json-canary", { headers: { "content-type": "application/json" } }),
  () => Response.json({ entity_id: "sensor.synthetic_other", state: "on", token: "canary" }),
  () => new Response("synthetic-secret-canary".repeat(2000)),
  () =>
    new Response(Bun.gzipSync("synthetic-secret-canary".repeat(2000)), {
      headers: { "content-encoding": "gzip" },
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
    await Bun.sleep(600);
    return Response.json({ state: "on" });
  },
])(
  "malformed, failing, expanded, redirected or stalled upstream produces only unavailable %#",
  async (handler) => {
    const f = await fixture(handler);
    const response = await f.request("/status/primary");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ availability: "unavailable" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(f.calls()).toBe(1);
  },
);

test("disconnect cancels the Hono status read all the way to its real upstream socket", async () => {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  const f = await fixture((request) => {
    request.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), { once: true });
    started.resolve();
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("{"));
        },
      }),
    );
  });
  const controller = new AbortController();
  const pending = fetch(new URL("/status/primary", f.service.server.url), {
    headers: { authorization },
    tls: { ca },
    proxy: false,
    signal: controller.signal,
  }).catch(() => "cancelled");
  await started.promise;
  controller.abort();
  expect(await pending).toBe("cancelled");
  expect(await Promise.race([cancelled.promise, Bun.sleep(150).then(() => "not cancelled")])).toBe(
    "cancelled",
  );
  expect(f.calls()).toBe(1);
});

async function rawRequest(port: number, message: string, encrypted = true) {
  const result = Promise.withResolvers<string>();
  let text = "";
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port,
    ...(encrypted ? { tls: { ca } } : {}),
    socket: {
      open(socket) {
        if (!encrypted) socket.write(message);
      },
      handshake(socket, success, error) {
        if (!success) {
          result.reject(error);
          return;
        }
        socket.write(message);
      },
      data(_socket, bytes) {
        text += new TextDecoder().decode(bytes);
        result.resolve(text);
      },
      close() {
        result.resolve(text);
      },
      end(socket) {
        socket.terminate();
        result.resolve(text);
      },
      error(_socket, error) {
        result.reject(error);
      },
    },
  });
  const timer = setTimeout(
    () => result.reject(new Error("Socket fixture exceeded deadline")),
    2000,
  );
  try {
    return await result.promise;
  } finally {
    clearTimeout(timer);
    socket.terminate();
  }
}

test("Hono ingress retains partial header, handshake, body and encrypted-byte bounds", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  const declaredBody = await rawRequest(
    f.service.server.port,
    `GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: ${authorization}\r\nContent-Length: 1\r\n\r\n`,
  );
  expect(declaredBody).toContain("413");
  expect(await rawRequest(f.service.server.port, "GET /health HTTP/1.1\r\nHost:")).toBe("");
  expect(await rawRequest(f.service.server.port, "", false)).toBe("");
  expect(await rawRequest(f.service.server.port, "x".repeat(16385), false)).toBe("");
  expect(f.calls()).toBe(0);
});

test("Hono uses private per-connection TLS endpoints and shutdown removes its owned directory", async () => {
  const before = new Set(await readdir("/tmp/opencode"));
  const f = await fixture(() => Response.json({ state: "on" }));
  const created = (await readdir("/tmp/opencode")).filter(
    (name) => name.startsWith(`app-server-${process.pid}-`) && !before.has(name),
  );
  expect(created).toHaveLength(1);
  const owned = `/tmp/opencode/${created[0]}`;
  expect((await stat(owned)).mode & 0o777).toBe(0o700);
  const connected = Promise.withResolvers<void>();
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port: f.service.server.port,
    tls: { ca },
    socket: {
      data() {},
      handshake() {
        connected.resolve();
      },
    },
  });
  try {
    await connected.promise;
    const endpoints = await readdir(owned);
    expect(endpoints).toHaveLength(1);
    expect((await stat(`${owned}/${endpoints[0]}`)).mode & 0o777).toBe(0o600);
    await f.service.server.stop();
    expect(await stat(owned).catch(() => null)).toBeNull();
    expect(f.calls()).toBe(0);
  } finally {
    socket.terminate();
  }
});

test("untrusted TLS and invalid configuration never bypass Hono admission", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  expect(
    await fetch(new URL("/health", f.service.server.url), {
      headers: { authorization },
      proxy: false,
    }).then(
      () => "accepted",
      () => "rejected",
    ),
  ).toBe("rejected");
  for (const changed of [
    { hostname: "0.0.0.0" },
    { entities: { primary: "sensor.real_house" } },
    { tls: { key: "synthetic-bad-key-canary", cert: "synthetic-bad-cert-canary" } },
  ]) {
    const result = await Promise.resolve()
      .then(() => startServer(Config.parse({ host: { ...f.settings, ...changed } })))
      .catch((error: unknown) => error);
    expect(result).toBeInstanceOf(Error);
    expect(String(result)).not.toContain("canary");
  }
  expect(f.calls()).toBe(0);
});

test.each([
  { signal: "SIGINT", tmdb: false },
  { signal: "SIGTERM", tmdb: false },
  { signal: "SIGTERM", tmdb: true },
] as const)(
  "the actual configured start command serves health/status and shuts down cleanly %#",
  async ({ signal, tmdb }) => {
    const f = await fixture(() =>
      Response.json({ entity_id: "sensor.synthetic_primary", state: "off" }),
    );
    const port = f.service.server.port;
    await f.service.server.stop();
    const settings = { ...f.settings, port };
    const child = Bun.spawn(
      [process.execPath, "--no-env-file", "run", "app-server:start", ...(tmdb ? ["--tmdb"] : [])],
      {
        env: {
          PATH: process.env.PATH,
          NO_COLOR: "1",
          BUN_PORT: new URL(f.settings.upstream.origin).port,
          APP_SERVER_CONFIG: JSON.stringify({ host: settings }),
          ...(process.env.__STRYKER_ACTIVE_MUTANT__
            ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
            : {}),
          ...(tmdb
            ? {
                TMDB_API_ACCESS_TOKEN: "synthetic-token-sentinel",
                TMDB_API_KEY: "synthetic-key-sentinel",
              }
            : {}),
        },
        stdout: "pipe",
        stderr: "pipe",
        timeout: 4000,
      },
    );
    try {
      let ready = false;
      for (let attempt = 0; attempt < 50 && !ready; attempt++) {
        ready = await f
          .request("/health")
          .then(async (response) => {
            expect(await response.json()).toEqual({ availability: "available", version: 1 });
            return response.status === 200;
          })
          .catch(() => false);
        if (!ready) await Bun.sleep(10);
      }
      expect(ready).toBe(true);
      expect(await (await f.request("/status/primary")).json()).toEqual({
        availability: "available",
        state: "off",
      });
      expect((await f.request("/health", {})).status).toBe(401);
      child.kill(signal);
      expect(await child.exited).toBe(0);
      const output = await new Response(child.stdout).text();
      expect(output.replace(/ [\d,.]+(?:ms|s)\n/g, "\n")).toBe(
        "<-- GET /health\n--> GET /health 200\n<-- GET /status/primary\n--> GET /status/primary 200\n<-- GET /health\n--> GET /health 401\n",
      );
      const diagnostic = await new Response(child.stderr).text();
      expect(diagnostic).toBe(
        `$ bun --no-env-file apps/server/src/bootstrap.ts${tmdb ? " --tmdb" : ""}\n`,
      );
      expect(
        (await readdir("/tmp/opencode")).filter((name) =>
          name.startsWith(`app-server-${child.pid}-`),
        ),
      ).toEqual([]);
    } finally {
      child.kill("SIGTERM");
      await child.exited;
    }
  },
);
