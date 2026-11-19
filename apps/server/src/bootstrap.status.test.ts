import { afterEach, expect, test } from "bun:test";
import type { HeadersInit } from "bun";
import { startServer } from "./bootstrap";
import { Config } from "./modules/config/main";
import { HomeStatus } from "./modules/home-status/main";
import { readdir, stat, rmdir } from "node:fs/promises";
import {
  certificate,
  configuration,
  clientSecret,
  upstreamSecret,
  cleanupDirectories,
} from "./modules/access/security.fixture";

const servers: { stop(force: boolean): Promise<void> }[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

test("the real typed client reads an authenticated TLS app server and configured synthetic upstream", async () => {
  expect(process.exitCode ?? 0).toBe(0);
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls++;
      expect(request.headers.get("authorization")).toBe(`Bearer ${upstreamSecret}`);
      expect(new URL(request.url).pathname).toBe("/api/states/sensor.synthetic_primary");
      return Response.json({ entity_id: "sensor.synthetic_primary", state: "on" });
    },
  });
  servers.push(upstream);
  const tls = await certificate();
  expect(typeof startServer).toBe("function");
  const service = await startServer(
    Config.parse({ host: configuration(upstream.url.origin, tls) }),
  ).catch(() => null);
  expect(typeof service?.server?.stop).toBe("function");
  if (!service) throw new Error("App server did not start");
  servers.push(service.server);
  const read = HomeStatus.client({
    origin: service.server.url.origin,
    token: `fixture.${clientSecret}`,
    ca: tls.cert,
  });
  expect(
    await read({
      route: "@get/status/:key",
      options: { params: { key: "primary" }, query: {} },
    }).catch(() => ({
      rejected: true,
    })),
  ).toEqual({
    availability: "available",
    state: "on",
  });
  expect(calls).toBe(1);
});

async function fixture(
  handler: (request: Request) => Response | Promise<Response>,
  upstreamMs = 100,
) {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls++;
      return handler(request);
    },
  });
  servers.push(upstream);
  const tls = await certificate();
  const input = configuration(upstream.url.origin, tls);
  input.upstream.totalMs = upstreamMs;
  input.upstream.bodyMs = upstreamMs / 2;
  const service = await startServer(Config.parse({ host: input }));
  servers.push(service.server);
  const request = (path = "/status/primary", headers: HeadersInit = {}, method = "GET") =>
    fetch(new URL(path, service.server.url), {
      method,
      headers,
      tls: { ca: tls.cert },
      proxy: false,
      signal: AbortSignal.timeout(2000),
    });
  return { service, tls, request, calls: () => calls };
}

test("TLS reads deny missing, wrong, revoked credentials and unconfigured routes with zero upstream requests", async () => {
  const f = await fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "on" }),
  );
  for (const token of ["", "fixture.wrong", `revoked.${clientSecret}`]) {
    const response = await f.request(
      "/status/primary",
      token ? { authorization: `Bearer ${token}` } : {},
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("connection")).toBe("close");
    expect(response.headers.get("content-type")).toBe("text/plain; charset=UTF-8");
    expect(await response.text()).toBe("Request denied");
  }
  for (const path of [
    "/actions",
    "/status/unknown",
    "/status/primary?entity=sensor.synthetic_other",
    "/status/primary?url=https://untrusted.invalid",
  ]) {
    const response = await f.request(path, { authorization: `Bearer fixture.${clientSecret}` });
    expect(response.status).toBe(404);
  }
  const disallowed = await f.request("/status/primary", {
    authorization: `Bearer fixture.${clientSecret}`,
    origin: "https://untrusted.invalid",
  });
  expect(disallowed.status).toBe(403);
  expect(f.calls()).toBe(0);
});

test("abandoning an accepted TLS read cancels its real upstream operation", async () => {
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
  }, 500);
  const controller = new AbortController();
  const read = HomeStatus.client({
    origin: f.service.server.url.origin,
    token: `fixture.${clientSecret}`,
    ca: f.tls.cert,
  });
  const pending = read({
    route: "@get/status/:key",
    options: {
      params: { key: "primary" },
      query: {},
      signal: controller.signal,
    },
  }).catch((error: unknown) => error);
  await started.promise;
  controller.abort();
  expect(await pending).toEqual(new Error("HTTP request failed"));
  expect(await Promise.race([cancelled.promise, Bun.sleep(100).then(() => "not cancelled")])).toBe(
    "cancelled",
  );
  expect(f.calls()).toBe(1);
});

test("configured opaque and development origins never replace authentication", async () => {
  const f = await fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "on" }),
  );
  for (const origin of ["null", "https://development.invalid"]) {
    expect((await f.request("/status/primary", { origin })).status).toBe(401);
    const response = await f.request("/status/primary", {
      origin,
      authorization: `Bearer fixture.${clientSecret}`,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(response.headers.get("access-control-allow-credentials")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("vary")).toBe("Origin");
    await response.text();
  }
  const preflight = await f.request(
    "/status/primary",
    {
      origin: "null",
      "access-control-request-method": "GET",
      "access-control-request-headers": "authorization",
    },
    "OPTIONS",
  );
  expect(preflight.status).toBe(204);
  expect(await preflight.text()).toBe("");
  expect(f.calls()).toBe(2);
});

test("live rotation revokes previous TLS credentials without reopening the upstream", async () => {
  const f = await fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "off" }),
  );
  const secret = "synthetic-rotated-secret-0123456789";
  f.service.replaceCredentials([
    { id: "rotated", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
  ]);
  expect(
    (await f.request("/status/primary", { authorization: `Bearer fixture.${clientSecret}` }))
      .status,
  ).toBe(401);
  expect(f.calls()).toBe(0);
  const read = HomeStatus.client({
    origin: f.service.server.url.origin,
    token: `rotated.${secret}`,
    ca: f.tls.cert,
  });
  expect(
    await read({ route: "@get/status/:key", options: { params: { key: "primary" }, query: {} } }),
  ).toEqual({
    availability: "available",
    state: "off",
  });
  expect(f.calls()).toBe(1);
});

test.each([
  () => new Response("synthetic-upstream-secret-canary", { status: 503 }),
  () => Response.json({ secret: "synthetic-upstream-secret-canary" }),
  () => new Response("synthetic-upstream-secret-canary".repeat(1000)),
  async () => {
    await Bun.sleep(200);
    return Response.json({ state: "on" });
  },
])("upstream failure returns only honest unavailable status %#", async (handler) => {
  const f = await fixture(handler);
  const read = HomeStatus.client({
    origin: f.service.server.url.origin,
    token: `fixture.${clientSecret}`,
    ca: f.tls.cert,
  });
  expect(
    await read({ route: "@get/status/:key", options: { params: { key: "primary" }, query: {} } }),
  ).toEqual({
    availability: "unavailable",
  });
  expect(f.calls()).toBe(1);
});

test("untrusted TLS is rejected rather than downgraded to plaintext", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  const read = HomeStatus.client({
    origin: f.service.server.url.origin,
    token: `fixture.${clientSecret}`,
  });
  expect(
    await read({
      route: "@get/status/:key",
      options: { params: { key: "primary" }, query: {} },
    }).catch((error: unknown) => error),
  ).toEqual(new Error("HTTP request failed"));
  expect(f.calls()).toBe(0);
});

test("large ingress headers and unsupported methods cause no upstream work", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  expect((await f.request("/status/primary", { "x-oversized": "a".repeat(5000) })).status).toBe(
    431,
  );
  expect((await f.request("/status/primary", {}, "POST")).status).toBe(405);
  expect(f.calls()).toBe(0);
});

test("startup without explicit configuration fails with only a fixed diagnostic", async () => {
  const child = Bun.spawn([process.execPath, "--no-env-file", "apps/server/src/bootstrap.ts"], {
    env: { ...Bun.env, APP_SERVER_CONFIG: '{"secret":"synthetic-startup-canary"}' },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 500,
    killSignal: "SIGKILL",
  });
  expect(await child.exited).toBe(1);
  expect(await new Response(child.stdout).text()).toBe("");
  expect(await new Response(child.stderr).text()).toBe("App server startup failed\n");
  expect(() => Config.parse(undefined)).toThrow("Invalid app server configuration");
});

test("TMDB-enabled app-server startup refuses missing credentials before opening a listener", async () => {
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", "apps/server/src/bootstrap.ts", "--tmdb"],
    {
      env: process.env.__STRYKER_ACTIVE_MUTANT__
        ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
        : {},
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
    },
  );
  expect(await child.exited).toBe(1);
  expect(await new Response(child.stdout).text()).toBe("");
  expect(await new Response(child.stderr).text()).toBe(
    "Invalid app-server environment: TMDB_API_ACCESS_TOKEN, TMDB_API_KEY\n",
  );
});

async function rawIngress(
  service: Awaited<ReturnType<typeof startServer>>,
  ca: string,
  message: string,
  encrypted = true,
) {
  const completion = Promise.withResolvers<string>();
  let response = "";
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port: service.server.port,
    ...(encrypted ? { tls: { ca } } : {}),
    socket: {
      open(socket) {
        if (!encrypted) socket.write(message);
      },
      handshake(socket, success, error) {
        if (!success) {
          completion.reject(error);
          socket.terminate();
          return;
        }
        socket.write(message);
      },
      data(socket, data) {
        response += new TextDecoder().decode(data);
        completion.resolve(response);
      },
      close() {
        completion.resolve(response);
      },
      end(socket) {
        completion.resolve(response);
        socket.terminate();
      },
      error(_socket, error) {
        completion.reject(error);
      },
    },
  });
  const timer = setTimeout(
    () => completion.reject(new Error("Ingress fixture exceeded deadline")),
    2500,
  );
  try {
    return await completion.promise;
  } finally {
    clearTimeout(timer);
    socket.terminate();
  }
}

test("TLS ingress refuses a declared body without waiting for its bytes", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  const result = await rawIngress(
    f.service,
    f.tls.cert,
    `GET /status/primary HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer fixture.${clientSecret}\r\nContent-Length: 1\r\n\r\n`,
  );
  expect(result).toContain("413");
  expect(result).not.toContain(upstreamSecret);
  expect(f.calls()).toBe(0);
});

test("an idle incomplete TLS request closes without reaching upstream", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  expect(await rawIngress(f.service, f.tls.cert, "GET /status/primary HTTP/1.1\r\nHost:")).toBe("");
  expect(f.calls()).toBe(0);
});

test("an incomplete TLS handshake closes before accepting HTTP or accessing upstream", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  expect(await rawIngress(f.service, f.tls.cert, "", false)).toBe("");
  expect(f.calls()).toBe(0);
});

test("each read closes its connection and later reads have no stale header timer", async () => {
  const f = await fixture(() =>
    Response.json({ entity_id: "sensor.synthetic_primary", state: "on" }),
  );
  for (let index = 0; index < 2; index++) {
    const response = await f.request("/status/primary", {
      authorization: `Bearer fixture.${clientSecret}`,
      connection: "keep-alive",
    });
    expect(response.headers.get("connection")).toBe("close");
    expect(response.status).toBe(200);
    await response.text();
    await Bun.sleep(60);
  }
  expect(f.calls()).toBe(2);
});

test("shutdown destroys sockets with incomplete headers and clears their timers", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  const closed = Promise.withResolvers<void>();
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port: f.service.server.port,
    tls: { ca: f.tls.cert },
    socket: {
      data() {},
      close() {
        closed.resolve();
      },
      end(socket) {
        socket.terminate();
        closed.resolve();
      },
      handshake(socket) {
        socket.write("GET /status/primary HTTP/1.1\r\nHost:");
      },
    },
  });
  try {
    await f.service.server.stop(true);
    servers.pop();
    await closed.promise;
    expect(f.calls()).toBe(0);
  } finally {
    socket.terminate();
  }
});

test("internal TLS uses only private Unix sockets and shutdown removes only its owned directory", async () => {
  const before = new Set(await readdir("/tmp/opencode"));
  const f = await fixture(() => Response.json({ state: "on" }));
  const created = (await readdir("/tmp/opencode")).filter(
    (name) => name.startsWith(`app-server-${process.pid}-`) && !before.has(name),
  );
  expect(created).toHaveLength(1);
  const directory = `/tmp/opencode/${created[0]}`;
  expect((await stat(directory)).mode & 0o777).toBe(0o700);
  const connected = Promise.withResolvers<void>();
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port: f.service.server.port,
    tls: { ca: f.tls.cert },
    socket: {
      data() {},
      handshake() {
        connected.resolve();
      },
    },
  });
  try {
    await connected.promise;
    const paths = await readdir(directory);
    expect(paths).toHaveLength(1);
    const endpoint = await stat(`${directory}/${paths[0]}`);
    expect(endpoint.isSocket()).toBe(true);
    expect(endpoint.mode & 0o777).toBe(0o600);
    await f.service.server.stop(true);
    servers.pop();
    expect(await stat(directory).catch(() => null)).toBeNull();
  } finally {
    socket.terminate();
  }
});

test("encrypted ingress byte and concurrent connection limits cannot cause upstream work", async () => {
  const f = await fixture(() => Response.json({ state: "on" }));
  expect(await rawIngress(f.service, f.tls.cert, "x".repeat(16385), false)).toBe("");
  const held: Bun.Socket<undefined>[] = [];
  try {
    for (let index = 0; index < 8; index++)
      held.push(
        await Bun.connect({
          hostname: "127.0.0.1",
          port: f.service.server.port,
          socket: { data() {} },
        }),
      );
    const read = HomeStatus.client({
      origin: f.service.server.url.origin,
      token: `fixture.${clientSecret}`,
      ca: f.tls.cert,
      totalMs: 200,
    });
    expect(
      await read({
        route: "@get/status/:key",
        options: { params: { key: "primary" }, query: {} },
      }).catch((error: unknown) => error),
    ).toEqual(new Error("HTTP request failed"));
    expect(f.calls()).toBe(0);
  } finally {
    for (const socket of held) socket.terminate();
  }
});

test("invalid TLS key material fails startup before exposing a listener", async () => {
  const result = await startServer(
    Config.parse({ host: configuration("http://127.0.0.1:1") }),
  ).catch((error: unknown) => error);
  expect(result).toBeInstanceOf(Error);
});

test.each([
  { signal: "SIGINT", corrupt: false, tmdb: false },
  { signal: "SIGTERM", corrupt: false, tmdb: false },
  { signal: "SIGTERM", corrupt: true, tmdb: false },
  { signal: "SIGTERM", corrupt: false, tmdb: true },
] as const)(
  "the actual Bun entry cleans its sockets and reports shutdown errors %#",
  async ({ signal, corrupt, tmdb }) => {
    const reserved = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch() {
        return new Response();
      },
    });
    const port = reserved.port;
    await reserved.stop(true);
    const tls = await certificate();
    const input = { ...configuration("http://127.0.0.1:1", tls), port };
    const before = new Set(await readdir("/tmp/opencode"));
    const child = Bun.spawn(
      [
        process.execPath,
        "--no-env-file",
        "apps/server/src/bootstrap.ts",
        ...(tmdb ? ["--tmdb"] : []),
      ],
      {
        env: {
          APP_SERVER_CONFIG: JSON.stringify({ host: input }),
          NO_COLOR: "1",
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
        timeout: 400,
        killSignal: "SIGKILL",
      },
    );
    try {
      let ready = false;
      for (let attempt = 0; attempt < 20 && !ready; attempt++) {
        ready = await fetch(`https://127.0.0.1:${port}/status/primary`, {
          tls: { ca: tls.cert },
          proxy: false,
          signal: AbortSignal.timeout(50),
        })
          .then(async (response) => {
            await response.text();
            return response.status === 401;
          })
          .catch(() => false);
        if (!ready) await Bun.sleep(10);
      }
      expect(ready).toBe(true);
      if (corrupt) {
        const owned = (await readdir("/tmp/opencode")).filter((path) =>
          path.startsWith(`app-server-${child.pid}-`),
        );
        expect(owned).toHaveLength(1);
        const path = `/tmp/opencode/${owned[0]}`;
        for (let attempt = 0; attempt < 50 && (await readdir(path)).length; attempt++)
          await Bun.sleep(5);
        await rmdir(path);
      }
      child.kill(signal);
      expect(await child.exited).toBe(corrupt ? 1 : 0);
      const output = await new Response(child.stdout).text();
      expect(output.replace(/ [\d,.]+(?:ms|s)\n/g, "\n")).toBe(
        "<-- GET /status/primary\n--> GET /status/primary 401\n",
      );
      expect(await new Response(child.stderr).text()).toBe(
        corrupt ? "App server shutdown failed\n" : "",
      );
      expect(
        (await readdir("/tmp/opencode")).filter(
          (path) => path.startsWith(`app-server-${child.pid}-`) && !before.has(path),
        ),
      ).toEqual([]);
    } finally {
      child.kill("SIGKILL");
      await child.exited;
      await cleanupDirectories(child.pid, before);
    }
  },
);
