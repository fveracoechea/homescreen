import { afterEach, expect, test } from "bun:test";
import { HomeStatus } from "./main";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

test.each(["unknown", "unavailable"])(
  "upstream state %s is not a physical observation",
  async (state) => {
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch() {
        return Response.json({ entity_id: "sensor.synthetic_primary", state });
      },
    });
    servers.push(server);
    const settings = {
      entities: { primary: "sensor.synthetic_primary" },
      upstream: { origin: server.url.origin, token: "u".repeat(32), totalMs: 100, bodyMs: 50 },
    };
    await Promise.resolve(
      expect(HomeStatus.read({ settings, key: "primary" })).resolves.toEqual({
        availability: "unavailable",
      }),
    );
  },
);

test("an unavailable upstream leaves the read unavailable without throwing transport details", async () => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      return new Response();
    },
  });
  const origin = server.url.origin;
  await server.stop(true);
  expect(
    await HomeStatus.read({
      settings: {
        entities: { primary: "sensor.synthetic_primary" },
        upstream: {
          origin,
          token: "u".repeat(32),
          totalMs: 100,
          bodyMs: 50,
        },
      },
      key: "primary",
    }),
  ).toEqual({ availability: "unavailable" });
});

test("a configured public key resolves to only its synthetic entity through the typed upstream read", async () => {
  let calls = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls++;
      expect(new URL(request.url).pathname).toBe("/api/states/sensor.synthetic_primary");
      expect(request.headers.get("authorization")).toBe(`Bearer ${"u".repeat(32)}`);
      return Response.json({ entity_id: "sensor.synthetic_primary", state: "on" });
    },
  });
  servers.push(server);
  const settings = {
    entities: { primary: "sensor.synthetic_primary" },
    upstream: {
      origin: server.url.origin,
      token: "u".repeat(32),
      totalMs: 200,
      bodyMs: 100,
    },
  };
  expect(await HomeStatus.read({ settings, key: "primary" })).toEqual({
    availability: "available",
    state: "on",
  });
  expect(await HomeStatus.read({ settings, key: "sensor.synthetic_primary" })).toEqual({
    availability: "unavailable",
  });
  expect(calls).toBe(1);
});

test("concurrent runtimes keep their origins, synthetic mappings and credentials isolated", async () => {
  const firstServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      expect(new URL(request.url).pathname).toBe("/api/states/sensor.synthetic_first");
      expect(request.headers.get("authorization")).toBe(`Bearer ${"a".repeat(32)}`);
      return Response.json({ entity_id: "sensor.synthetic_first", state: "on" });
    },
  });
  servers.push(firstServer);
  const secondServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      expect(new URL(request.url).pathname).toBe("/api/states/sensor.synthetic_second");
      expect(request.headers.get("authorization")).toBe(`Bearer ${"b".repeat(32)}`);
      return Response.json({ entity_id: "sensor.synthetic_second", state: "off" });
    },
  });
  servers.push(secondServer);
  const first = {
    entities: { primary: "sensor.synthetic_first" },
    upstream: {
      origin: firstServer.url.origin,
      token: "a".repeat(32),
      totalMs: 200,
      bodyMs: 100,
    },
  };
  const second = {
    entities: { primary: "sensor.synthetic_second" },
    upstream: {
      origin: secondServer.url.origin,
      token: "b".repeat(32),
      totalMs: 200,
      bodyMs: 100,
    },
  };
  expect(
    await Promise.all([
      HomeStatus.read({ settings: first, key: "primary" }),
      HomeStatus.read({ settings: second, key: "primary" }),
      HomeStatus.read({ settings: first, key: "primary" }),
    ]),
  ).toEqual([
    { availability: "available", state: "on" },
    { availability: "available", state: "off" },
    { availability: "available", state: "on" },
  ]);
});

test("the public status client reads the configured key with only its own credential", async () => {
  const requests: { path: string; token: string | null }[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(incoming) {
      requests.push({
        path: new URL(incoming.url).pathname,
        token: incoming.headers.get("authorization"),
      });
      return Response.json({ availability: "available", state: "on" });
    },
  });
  servers.push(server);
  const read = HomeStatus.client({ origin: server.url.origin, token: "synthetic-client-token" });
  await Promise.resolve(
    expect(
      read({
        route: "@get/status/:key",
        options: { params: { key: "primary" }, query: {} },
      }),
    ).resolves.toEqual({ availability: "available", state: "on" }),
  );
  expect(requests).toEqual([{ path: "/status/primary", token: "Bearer synthetic-client-token" }]);
});
