import { afterEach, expect, spyOn, test } from "bun:test";
import { app } from "./main";
import { createBindings, replaceCredentials } from "./bindings";
import { Access } from "./modules/access/main";
import { Config } from "./modules/config/main";

const secret = "synthetic-client-secret-0123456789";
const authorization = `Bearer fixture.${secret}`;
const host = {
  hostname: "127.0.0.1",
  port: 0,
  tls: { key: "synthetic", cert: "synthetic" },
  credentials: [
    { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
  ],
  origins: ["null"],
  entities: { primary: "sensor.synthetic_primary" },
  upstream: { origin: "http://127.0.0.1:1", token: "synthetic-status-upstream-0123456789" },
};
const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

test.each([
  {
    action: {
      origin: "http://127.0.0.1:1",
      token: "synthetic-action-upstream-secret",
      entity: "input_button.forbidden",
    },
  },
  {
    action: {
      origin: "https://example.invalid",
      token: "synthetic-action-upstream-secret",
      entity: "input_button.synthetic_primary",
    },
  },
  { host: { ...host, upstream: { ...host.upstream, extra: true } } },
  { host: { ...host, entities: { primary: "sensor.household" } } },
])("Hono composition rejects invalid configuration before serving %#", (override) => {
  expect(() => Config.parse({ host, ...override })).toThrow("Invalid app server configuration");
});

test("denied action inputs cause zero writes and unconfigured execution reports not submitted", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls++;
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const bindings = createBindings(
    Config.parse({
      host,
      action: {
        origin: upstream.url.origin,
        token: "synthetic-action-upstream-secret",
        entity: "input_button.synthetic_primary",
      },
    }),
  );
  const path = "/actions/synthetic-press";
  for (const [suffix, options, expected] of [
    [path, { method: "POST" }, 401],
    [path, { method: "POST", headers: { authorization: "Bearer fixture.wrong" } }, 401],
    [path, { method: "POST", headers: { authorization, origin: "https://denied.invalid" } }, 403],
    [path, { method: "GET", headers: { authorization } }, 405],
    [path, { method: "PUT", headers: { authorization } }, 405],
    [path, { method: "POST", headers: { authorization }, body: "{}" }, 413],
    [path, { method: "POST", headers: { authorization, "content-length": "1" } }, 413],
    [path, { method: "POST", headers: { authorization, "transfer-encoding": "chunked" } }, 413],
    [path + "?entity=input_button.other", { method: "POST", headers: { authorization } }, 404],
    [path + "?parameters={}", { method: "POST", headers: { authorization } }, 404],
    ["/actions/unknown", { method: "POST", headers: { authorization } }, 404],
    [path + "/", { method: "POST", headers: { authorization } }, 404],
  ] as const) {
    const result = await app.request(suffix, options, bindings);
    expect(result.status).toBe(expected);
    expect(await result.text()).toBe("Request denied");
  }
  const unconfigured = createBindings(Config.parse({ host }));
  const result = await app.request(
    path,
    {
      method: "POST",
      headers: { authorization },
    },
    unconfigured,
  );
  expect(await result.json()).toEqual({ outcome: "not_submitted" });
  expect(calls).toBe(0);
});

test("credential revocation prevents pending submission but cannot undo an admitted upstream action", async () => {
  let calls = 0;
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch() {
      calls++;
      started.resolve();
      await release.promise;
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const bindings = createBindings(
    Config.parse({
      host,
      action: {
        origin: upstream.url.origin,
        token: "synthetic-action-upstream-secret",
        entity: "input_button.synthetic_primary",
      },
    }),
  );
  const next = "synthetic-rotated-secret-0123456789";
  const credentials = [
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(next).digest("hex") },
  ];
  const admitted = Promise.withResolvers<void>();
  const admit = Access.admit.bind(Access);
  const admission = spyOn(Access, "admit").mockImplementation((state, request) => {
    const result = admit(state, request);
    if (result.status === 200) admitted.resolve();
    return result;
  });
  const pending = app.request(
    "/actions/synthetic-press",
    {
      method: "POST",
      headers: { authorization },
    },
    bindings,
  );
  await admitted.promise;
  admission.mockRestore();
  replaceCredentials(bindings, credentials);
  expect(await (await pending).json()).toEqual({ outcome: "not_submitted" });
  expect(calls).toBe(0);
  const submitted = Promise.resolve(
    app.request(
      "/actions/synthetic-press",
      {
        method: "POST",
        headers: { authorization: `Bearer next.${next}` },
      },
      bindings,
    ),
  );
  expect(await Promise.race([started.promise.then(() => true), submitted.then(() => false)])).toBe(
    true,
  );
  replaceCredentials(bindings, host.credentials);
  release.resolve();
  expect(await (await submitted).json()).toEqual({ outcome: "accepted" });
  expect(calls).toBe(1);
});

test("one authenticated bodyless action submits only the immutable configured synthetic operation", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      calls++;
      expect(request.method).toBe("POST");
      expect(new URL(request.url).pathname).toBe("/api/services/input_button/press");
      expect(request.headers.get("authorization")).toBe("Bearer synthetic-action-upstream-secret");
      expect(await request.json()).toEqual({ entity_id: "input_button.synthetic_primary" });
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const action = {
    origin: upstream.url.origin,
    token: "synthetic-action-upstream-secret",
    entity: "input_button.synthetic_primary",
  };
  const bindings = createBindings(Config.parse({ host, action }));
  action.entity = "input_button.forbidden";
  const response = await app.request(
    "/actions/synthetic-press",
    {
      method: "POST",
      headers: { authorization },
    },
    bindings,
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ outcome: "accepted" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(calls).toBe(1);
});

test("concurrent Hono operations keep startup settings, credentials and submission outcomes isolated", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let arrivals = 0;
  function fixture(input: { suffix: string; state: string }) {
    const { suffix, state } = input;
    const token = `synthetic-upstream-${suffix}-0123456789`;
    const entity = `sensor.synthetic_${suffix}`;
    const requests: { path: string; authorization: string | null; body: unknown }[] = [];
    let submissions = 0;
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        const path = new URL(request.url).pathname;
        const action = request.method === "POST";
        const submission = action ? ++submissions : 0;
        requests.push({
          path,
          authorization: request.headers.get("authorization"),
          body: action ? await request.json() : null,
        });
        if (++arrivals === 6) started.resolve();
        await release.promise;
        if (!action) return Response.json({ entity_id: entity, state });
        if (suffix === "first" && submission === 1) return new Response("canary", { status: 503 });
        return Response.json([]);
      },
    });
    servers.push(server);
    const config = {
      host: {
        ...host,
        entities: { primary: entity },
        upstream: { origin: server.url.origin, token, totalMs: 2000, bodyMs: 500 },
      },
      action: {
        origin: server.url.origin,
        token,
        entity: "input_button.synthetic_primary",
        totalMs: 2000,
        bodyMs: 500,
      },
    };
    const bindings = createBindings(Config.parse(config));
    config.host.upstream.token = "synthetic-mutated-token-0123456789";
    config.host.entities.primary = "sensor.synthetic_mutated";
    config.action.origin = "http://127.0.0.1:1";
    return { bindings, requests, token, entity };
  }
  const first = fixture({ suffix: "first", state: "on" });
  const second = fixture({ suffix: "second", state: "off" });
  const pending = Promise.all([
    app.request(
      "/actions/synthetic-press",
      {
        method: "POST",
        headers: { authorization },
      },
      first.bindings,
    ),
    app.request(
      "/actions/synthetic-press",
      {
        method: "POST",
        headers: { authorization },
      },
      first.bindings,
    ),
    app.request(
      "/actions/synthetic-press",
      {
        method: "POST",
        headers: { authorization },
      },
      second.bindings,
    ),
    app.request(
      "/actions/synthetic-press",
      {
        method: "POST",
        headers: { authorization },
      },
      second.bindings,
    ),
    app.request("/status/primary", { headers: { authorization } }, first.bindings),
    app.request("/status/primary", { headers: { authorization } }, second.bindings),
  ]);
  try {
    await started.promise;
    replaceCredentials(first.bindings, [
      {
        id: "rotated",
        sha256: new Bun.CryptoHasher("sha256")
          .update("synthetic-rotated-client-0123456789")
          .digest("hex"),
      },
    ]);
  } finally {
    release.resolve();
  }
  const responses = await pending;
  const results: unknown[] = await Promise.all(responses.map((response) => response.json()));
  expect(results.slice(0, 2)).toContainEqual({ outcome: "unknown" });
  expect(results.slice(0, 2)).toContainEqual({ outcome: "accepted" });
  expect(results.slice(2)).toEqual([
    { outcome: "accepted" },
    { outcome: "accepted" },
    { availability: "available", state: "on" },
    { availability: "available", state: "off" },
  ]);
  for (const scope of [first, second]) {
    expect(scope.requests).toHaveLength(3);
    expect(scope.requests).toContainEqual({
      path: `/api/states/${scope.entity}`,
      authorization: `Bearer ${scope.token}`,
      body: null,
    });
    for (const request of scope.requests) {
      expect(request.authorization).toBe(`Bearer ${scope.token}`);
      if (request.path === `/api/states/${scope.entity}`) continue;
      expect(request.path).toBe("/api/services/input_button/press");
      expect(request.body).toEqual({ entity_id: "input_button.synthetic_primary" });
    }
  }
  expect(
    (await app.request("/status/primary", { headers: { authorization } }, first.bindings)).status,
  ).toBe(401);
  const unaffected = await app.request(
    "/actions/synthetic-press",
    {
      method: "POST",
      headers: { authorization },
    },
    second.bindings,
  );
  expect(await unaffected.json()).toEqual({ outcome: "accepted" });
  expect(second.requests).toHaveLength(4);
  expect(first.requests).toHaveLength(3);
});
